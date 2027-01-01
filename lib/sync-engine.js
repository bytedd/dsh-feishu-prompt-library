import {
  appendSyncLog,
  bumpStateSeq,
  getDataRevision,
  getStore,
  loadStore,
  saveStore,
  SYNC_REASONS,
} from './store.js'
import {
  detectLark,
  isRemoteDeletedMessage,
} from './lark-cli.js'
import {
  categoryTablePlan,
  NOTES_TABLE_KEY,
  NOTES_TABLE_NAME,
  recreateDeletedRemote,
  resetRemoteBindings,
  runSyncPass,
  UNCATEGORIZED_TABLE_KEY,
  UNCATEGORIZED_TABLE_NAME,
} from './sync-reconcile.js'
import {
  inspectRemote,
  overwriteLocalFromRemote,
} from './sync-inspect.js'

export {
  categoryTablePlan,
  inspectRemote,
  NOTES_TABLE_KEY,
  NOTES_TABLE_NAME,
  overwriteLocalFromRemote,
  resetRemoteBindings,
  UNCATEGORIZED_TABLE_KEY,
  UNCATEGORIZED_TABLE_NAME,
}

const CLIENT_ACTIVE_TTL_MS = 25_000
const AUTO_SYNC_DEBOUNCE_MS = 400
const REVISION_RETRY_DELAY_MS = 350
const MAX_REVISION_RETRIES = 5

const EXPLICIT_SYNC_REASONS = new Set(['manual', 'link', 'create'])
const REASON_PRIORITY = {
  link: 4,
  create: 4,
  manual: 3,
  'prompt-delete': 2,
  'note-delete': 2,
  'category-delete': 2,
  'prompt-save': 1,
  'note-save': 1,
  'category-create': 1,
  'category-rename': 1,
  'note-category-create': 1,
  'note-category-rename': 1,
  'note-category-delete': 1,
  edit: 1,
  'panel-open': 0,
}

const clientActivityLeases = new Map()
let activeRun = null
let debounced = null
let queued = null
let remoteChanging = false
let deferredAfterExclusive = null
let panelSyncPaused = false

function normalizeSyncReason(reason) {
  return SYNC_REASONS.has(reason) ? reason : 'manual'
}

export function mergeSyncReasons(current, incoming) {
  const a = current && SYNC_REASONS.has(current) ? current : ''
  const b = incoming && SYNC_REASONS.has(incoming) ? incoming : ''
  if (!a) return b
  if (!b) return a
  const pa = REASON_PRIORITY[a] ?? 1
  const pb = REASON_PRIORITY[b] ?? 1
  return pb >= pa ? b : a
}

export function isSyncing() {
  return Boolean(activeRun)
}

export function hasPendingSync() {
  return Boolean(debounced || queued)
}

export function isPanelSyncPaused() {
  return panelSyncPaused
}

export function pausePanelSync() {
  if (!panelSyncPaused) {
    panelSyncPaused = true
    bumpStateSeq()
  }
}

function clearDebounced() {
  if (!debounced) return null
  clearTimeout(debounced.timer)
  const prev = debounced
  debounced = null
  return prev
}

export function cancelPendingAutoSync() {
  let changed = false
  if (clearDebounced()) changed = true
  if (deferredAfterExclusive) {
    deferredAfterExclusive = null
    changed = true
  }
  if (queued && !queued.force) {
    const dropped = queued
    queued = null
    dropped.resolveAll({ ok: false, cancelled: true, message: '自动同步已取消' })
    changed = true
  }
  if (changed) bumpStateSeq()
}

export function cancelPendingSync() {
  let changed = false
  if (clearDebounced()) changed = true
  if (deferredAfterExclusive) {
    deferredAfterExclusive = null
    changed = true
  }
  if (queued) {
    const dropped = queued
    queued = null
    dropped.resolveAll({ ok: false, cancelled: true, message: '同步已取消' })
    changed = true
  }
  if (changed) bumpStateSeq()
}

export function disposeSyncEngine() {
  cancelPendingSync()
  clientActivityLeases.clear()
}

export function isRemoteChanging() {
  return remoteChanging
}

export function beginExclusiveOperation(options = {}) {
  if (remoteChanging || activeRun) return false
  remoteChanging = true
  if (options.cancelPending !== false) cancelPendingSync()
  bumpStateSeq()
  return true
}

export function endExclusiveOperation(options = {}) {
  const resumeDeferred = options.resumeDeferred !== false
  const deferred = deferredAfterExclusive
  deferredAfterExclusive = null
  remoteChanging = false
  bumpStateSeq()
  if (resumeDeferred && deferred) {
    scheduleSync(deferred.reason)
  }
}

export function setRemoteChanging(value) {
  if (value) {
    remoteChanging = true
    bumpStateSeq()
  } else {
    endExclusiveOperation({ resumeDeferred: true })
  }
}

export function setClientActivity(clientId, active, now = Date.now()) {
  const id = String(clientId || '').slice(0, 128)
  if (!id) return
  if (active) clientActivityLeases.set(id, now + CLIENT_ACTIVE_TTL_MS)
  else clientActivityLeases.delete(id)
}

export function clientIsActive(now = Date.now()) {
  for (const [clientId, expiresAt] of clientActivityLeases) {
    if (expiresAt <= now) clientActivityLeases.delete(clientId)
  }
  return clientActivityLeases.size > 0
}

function absorbPendingAutoSyncReason() {
  let absorbed = ''
  const prevDebounced = clearDebounced()
  if (prevDebounced) absorbed = mergeSyncReasons(absorbed, prevDebounced.reason)
  if (queued && !queued.force) {
    absorbed = mergeSyncReasons(absorbed, queued.reason)
    const dropped = queued
    queued = null
    dropped.resolveAll({ ok: true, absorbed: true })
  }
  if (absorbed) bumpStateSeq()
  return absorbed
}

function enqueueFollowUp(trigger, options = {}) {
  const force = Boolean(options.force)
  const skipIfSynced = options.skipIfSynced !== undefined ? Boolean(options.skipIfSynced) : !force
  const rev = getDataRevision()
  if (!queued) {
    let resolveAll
    const promise = new Promise((resolve) => { resolveAll = resolve })
    queued = {
      reason: trigger,
      force,
      skipIfSynced,
      targetDataRevision: rev,
      promise,
      resolveAll,
    }
  } else {
    queued.reason = mergeSyncReasons(queued.reason, trigger)
    queued.force = queued.force || force
    queued.skipIfSynced = queued.skipIfSynced && skipIfSynced
    queued.targetDataRevision = Math.max(queued.targetDataRevision, rev)
  }
  bumpStateSeq()
  return queued.promise
}

async function executeSync(initialReason, run) {
  const startedAt = Date.now()
  let effectiveTrigger = normalizeSyncReason(initialReason)
  let failureLogged = false

  async function recordFailure(store, result, trigger) {
    if (failureLogged) return result
    failureLogged = true
    const message = String((result && result.message) || '同步失败')
    store.remote.lastError = message
    appendSyncLog({
      at: Date.now(),
      reason: trigger,
      ok: false,
      changed: false,
      durationMs: Math.max(0, Date.now() - startedAt),
      error: message,
    })
    await saveStore({ bumpRevision: true, bumpData: false, backup: false })
    return result
  }

  const store = await loadStore()
  if (!store.remote.baseToken) {
    return { ok: false, message: '还没有关联多维表格' }
  }
  let lark = await detectLark(false)
  if ((!lark.installed || !lark.loggedIn) && effectiveTrigger === 'manual') {
    lark = await detectLark(true)
  }
  if (!lark.installed) return { ok: false, message: '未安装 lark-cli' }
  if (!lark.loggedIn) return { ok: false, message: '飞书登录已失效，请先授权' }

  async function recoverDeletedRemoteAndSync(trigger) {
    const previousRemoteSnapshot = {
      remote: {
        ...store.remote,
        tableIds: { ...(store.remote.tableIds || {}) },
        legacyTableIds: [...(store.remote.legacyTableIds || [])],
        syncedIds: [...(store.remote.syncedIds || [])],
        syncedNoteIds: [...(store.remote.syncedNoteIds || [])],
      },
      promptRemote: new Map(store.prompts.map((p) => [p.id, { remoteId: p.remoteId || '', remoteTableId: p.remoteTableId || '' }])),
      noteRemote: new Map((store.notes || []).map((n) => [n.id, { remoteId: n.remoteId || '', remoteTableId: n.remoteTableId || '' }])),
    }
    const recovered = await recreateDeletedRemote(store)
    if (!recovered.ok) return { result: recovered, recreated: false, abort: true }
    const nextResult = await runSyncPass(store, { reason: trigger, startedAt, recreated: true, run })
    if (!nextResult.ok && !nextResult.verification && !nextResult.revisionChanged) {
      store.remote = { ...previousRemoteSnapshot.remote, syncLog: store.remote.syncLog, syncTotal: store.remote.syncTotal }
      for (const p of store.prompts) {
        const prev = previousRemoteSnapshot.promptRemote.get(p.id)
        if (prev) { p.remoteId = prev.remoteId; p.remoteTableId = prev.remoteTableId }
      }
      for (const n of store.notes || []) {
        const prev = previousRemoteSnapshot.noteRemote.get(n.id)
        if (prev) { n.remoteId = prev.remoteId; n.remoteTableId = prev.remoteTableId }
      }
      return { result: nextResult, recreated: false, abort: false }
    }
    return { result: nextResult, recreated: true, abort: false }
  }

  try {
    let recreated = false
    const remoteBackupState = { done: false }
    let result = await runSyncPass(store, { reason: effectiveTrigger, startedAt, remoteBackupState, run })
    if (!result.ok && isRemoteDeletedMessage(result.message)) {
      const attempt = await recoverDeletedRemoteAndSync(effectiveTrigger)
      if (attempt.abort) return recordFailure(store, attempt.result, effectiveTrigger)
      result = attempt.result
      recreated = attempt.recreated
    }

    let retries = 0
    while (!result.ok && (result.verification || result.revisionChanged) && retries < MAX_REVISION_RETRIES) {
      retries += 1
      if (result.revisionChanged) {
        await new Promise((resolve) => setTimeout(resolve, REVISION_RETRY_DELAY_MS))
        const absorbed = absorbPendingAutoSyncReason()
        if (absorbed) effectiveTrigger = mergeSyncReasons(effectiveTrigger, absorbed)
      }
      result = await runSyncPass(store, { reason: effectiveTrigger, startedAt, recreated, remoteBackupState, run })
      if (!result.ok && isRemoteDeletedMessage(result.message)) {
        const attempt = await recoverDeletedRemoteAndSync(effectiveTrigger)
        if (attempt.abort) return recordFailure(store, attempt.result, effectiveTrigger)
        result = attempt.result
        recreated = attempt.recreated
      }
    }

    if (!result.ok && result.revisionChanged && store.settings.autoSync
      && !EXPLICIT_SYNC_REASONS.has(effectiveTrigger)) {
      if (run) run.deferAutoResyncReason = effectiveTrigger
      return { ok: true, deferred: true }
    }

    if (!result.ok) return recordFailure(store, result, effectiveTrigger)
    return { ...result, recreated }
  } catch (error) {
    return recordFailure(store, { ok: false, message: String((error && error.message) || error) }, effectiveTrigger)
  }
}

function startRun(trigger) {
  if (EXPLICIT_SYNC_REASONS.has(trigger)) {
    panelSyncPaused = false
  }
  const run = {
    trigger,
    startedAt: Date.now(),
    startedDataRevision: getDataRevision(),
    syncedDataRevision: -1,
    deferAutoResyncReason: '',
    promise: null,
  }
  activeRun = run
  bumpStateSeq()

  run.promise = executeSync(trigger, run).finally(() => {
    if (activeRun === run) activeRun = null
    const nextQueued = queued
    queued = null
    bumpStateSeq()

    if (!nextQueued) {
      if (run.deferAutoResyncReason && !remoteChanging) {
        scheduleSync(run.deferAutoResyncReason)
      }
      return
    }
    if (remoteChanging) {
      nextQueued.resolveAll({ ok: false, message: '正在切换远程多维表格' })
      return
    }
    const store = getStore()
    const canAutoRun = Boolean(store && store.settings.autoSync && store.remote.baseToken)
    if (nextQueued.skipIfSynced && run.syncedDataRevision >= nextQueued.targetDataRevision) {
      nextQueued.resolveAll({ ok: true, skipped: true })
      return
    }
    if (!nextQueued.force && !canAutoRun) {
      nextQueued.resolveAll({ ok: false, skipped: true })
      return
    }
    const nextReason = run.deferAutoResyncReason
      ? mergeSyncReasons(nextQueued.reason, run.deferAutoResyncReason)
      : nextQueued.reason
    const followUp = startRun(nextReason)
    followUp.then(nextQueued.resolveAll, (error) => {
      nextQueued.resolveAll({ ok: false, message: String((error && error.message) || error) })
    })
  })

  return run.promise
}

export async function syncNow(reason) {
  const trigger = normalizeSyncReason(reason)
  const force = EXPLICIT_SYNC_REASONS.has(trigger)
  const store = getStore() || await loadStore()
  if (!force && !store.settings.autoSync) {
    return { ok: false, skipped: true, message: '自动同步已关闭' }
  }
  if (trigger === 'panel-open' && panelSyncPaused) {
    return { ok: false, skipped: true, message: '恢复快照后请先手动同步' }
  }
  if (remoteChanging) return { ok: false, message: '正在切换远程多维表格' }

  const prevDebounced = clearDebounced()
  const mergedTrigger = prevDebounced ? mergeSyncReasons(trigger, prevDebounced.reason) : trigger

  if (activeRun) {
    if (mergedTrigger === 'panel-open' && !prevDebounced && getDataRevision() === activeRun.startedDataRevision) {
      return activeRun.promise
    }
    return enqueueFollowUp(mergedTrigger, {
      force,
      skipIfSynced: trigger === 'panel-open',
    })
  }

  return startRun(mergedTrigger)
}

/** Coalesces local writes into one sync shortly after; queues a follow-up if a sync is already running. */
export function scheduleSync(reason) {
  const store = getStore()
  if (!store || !store.settings.autoSync) return
  if (!store.remote.baseToken) return
  const trigger = normalizeSyncReason(reason || 'edit')
  const rev = getDataRevision()

  if (remoteChanging) {
    deferredAfterExclusive = {
      reason: mergeSyncReasons(deferredAfterExclusive && deferredAfterExclusive.reason, trigger),
      targetDataRevision: rev,
    }
    return
  }

  const mergedReason = mergeSyncReasons(debounced && debounced.reason, trigger)
  if (debounced) clearTimeout(debounced.timer)
  const timer = setTimeout(() => {
    if (!debounced || debounced.timer !== timer) return
    const fired = debounced
    debounced = null
    const currentStore = getStore()
    if (!currentStore || !currentStore.settings.autoSync || !currentStore.remote.baseToken) {
      bumpStateSeq()
      return
    }
    if (remoteChanging) {
      deferredAfterExclusive = {
        reason: mergeSyncReasons(deferredAfterExclusive && deferredAfterExclusive.reason, fired.reason),
        targetDataRevision: fired.targetDataRevision,
      }
      bumpStateSeq()
      return
    }
    if (activeRun) {
      enqueueFollowUp(fired.reason, { force: false })
      return
    }
    startRun(fired.reason).catch(() => {})
  }, AUTO_SYNC_DEBOUNCE_MS)

  debounced = { timer, reason: mergedReason, targetDataRevision: rev }
  bumpStateSeq()
}
