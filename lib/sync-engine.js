import {
  appendSyncLog,
  backupRemoteBeforeWrite,
  backupStoreForOverwrite,
  bumpStateSeq,
  DEFAULT_CATEGORY_IDS,
  getDataRevision,
  getStore,
  loadStore,
  newId,
  newNoteCategoryId,
  saveStore,
  SYNC_REASONS,
} from './store.js'
import {
  createBase,
  createRemoteTable,
  deepFind,
  deleteRemoteTables,
  detectLark,
  ensureFields,
  FIELDS,
  isRemoteDeletedMessage,
  listBaseTables,
  listRemote,
  listTableFields,
  NOTE_FIELDS,
  parseJson,
  renameRemoteTable,
  runCli,
} from './lark-cli.js'

const SYNC_BATCH_SIZE = 200
export const UNCATEGORIZED_TABLE_KEY = '__uncategorized__'
export const UNCATEGORIZED_TABLE_NAME = '未分类'
export const NOTES_TABLE_KEY = '__notes__'
export const NOTES_TABLE_NAME = '使用手记'
const CLIENT_ACTIVE_TTL_MS = 25_000
const AUTO_SYNC_DEBOUNCE_MS = 400
const REVISION_RETRY_DELAY_MS = 350
const MAX_REVISION_RETRIES = 5

const EXPLICIT_WIPE_REASONS = new Set(['manual', 'prompt-delete', 'note-delete', 'category-delete'])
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

export function isRemoteChanging() {
  return remoteChanging
}

export function beginExclusiveOperation(options = {}) {
  if (remoteChanging) return false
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

function uniqueTableName(value, usedNames) {
  const clean = String(value || '').trim().slice(0, 80) || '未命名目录'
  let candidate = clean
  let suffix = 2
  while (usedNames.has(candidate)) {
    candidate = clean + ' (' + suffix + ')'
    suffix += 1
  }
  usedNames.add(candidate)
  return candidate
}

export function categoryTablePlan(store) {
  const usedNames = new Set([NOTES_TABLE_NAME])
  const categoryIds = new Set(store.categories.map((category) => category.id))
  const plan = [...store.categories]
    .sort((a, b) => (a.order || 0) - (b.order || 0))
    .map((category) => ({
      key: category.id,
      categoryId: category.id,
      name: uniqueTableName(category.name, usedNames),
    }))
  const hasUncategorized = store.prompts.some((prompt) => {
    if (prompt.deletedAt) return false
    return !prompt.categoryId || !categoryIds.has(prompt.categoryId)
  })
  if (hasUncategorized || !plan.length) {
    plan.push({
      key: UNCATEGORIZED_TABLE_KEY,
      categoryId: '',
      name: uniqueTableName(UNCATEGORIZED_TABLE_NAME, usedNames),
      categoryName: '',
      authoritativeCategory: true,
    })
  }
  return plan
}

async function ensureRemoteTables(store, baseToken) {
  const desired = categoryTablePlan(store)
  const listed = await listBaseTables(baseToken)
  if (!listed.ok) return listed
  const tablesById = new Map(listed.tables.map((table) => [table.tableId, table]))
  const observedTableIds = new Set(tablesById.keys())
  const claimed = new Set()
  const previousMapping = store.remote.tableIds && typeof store.remote.tableIds === 'object'
    ? store.remote.tableIds
    : {}
  const nextMapping = {}

  for (const table of desired) {
    let tableId = String(previousMapping[table.key] || '')
    if (!tableId || !tablesById.has(tableId)) {
      const matching = listed.tables.find((item) => !claimed.has(item.tableId) && item.name === table.name)
      tableId = matching ? matching.tableId : ''
    }
    if (!tableId) {
      const created = await createRemoteTable(baseToken, table)
      if (!created.ok) return created
      tableId = created.tableId
      tablesById.set(tableId, { tableId, name: table.name })
    }
    claimed.add(tableId)
    const remoteTable = tablesById.get(tableId)
    if (remoteTable && remoteTable.name !== table.name) {
      const renamed = await renameRemoteTable(baseToken, tableId, table.name)
      if (!renamed.ok) return renamed
    }
    nextMapping[table.key] = tableId
    table.tableId = tableId
  }

  let notesTable = null
  const hasActiveNotes = (store.notes || []).some((note) => !note.deletedAt)
  let notesTableId = String(previousMapping[NOTES_TABLE_KEY] || '')
  if (!notesTableId || !tablesById.has(notesTableId) || claimed.has(notesTableId)) {
    const matchingNotes = listed.tables.find((item) => !claimed.has(item.tableId) && item.name === NOTES_TABLE_NAME)
    notesTableId = matchingNotes ? matchingNotes.tableId : ''
  }
  if (!notesTableId && hasActiveNotes) {
    const createdNotes = await createRemoteTable(baseToken, {
      key: NOTES_TABLE_KEY,
      name: NOTES_TABLE_NAME,
      fields: NOTE_FIELDS,
    })
    if (!createdNotes.ok) return createdNotes
    notesTableId = createdNotes.tableId
    tablesById.set(notesTableId, { tableId: notesTableId, name: NOTES_TABLE_NAME })
  }
  if (notesTableId) {
    claimed.add(notesTableId)
    const remoteNotesTable = tablesById.get(notesTableId)
    if (remoteNotesTable && remoteNotesTable.name !== NOTES_TABLE_NAME) {
      const renamedNotes = await renameRemoteTable(baseToken, notesTableId, NOTES_TABLE_NAME)
      if (!renamedNotes.ok) return renamedNotes
    }
    nextMapping[NOTES_TABLE_KEY] = notesTableId
    notesTable = { key: NOTES_TABLE_KEY, name: NOTES_TABLE_NAME, tableId: notesTableId, fields: NOTE_FIELDS }
  }

  const staleCandidates = []
  for (const [key, tableId] of Object.entries(previousMapping)) {
    if (tableId && key !== NOTES_TABLE_KEY) staleCandidates.push({ key, tableId: String(tableId) })
  }
  const rememberedStale = [
    store.remote.legacyTableId,
    ...(store.remote.legacyTableIds || []),
    store.remote.tableId,
  ].filter(Boolean).map(String)
  for (const tableId of rememberedStale) staleCandidates.push({ key: '', tableId })

  const staleTables = []
  const staleIds = new Set()
  for (const candidate of staleCandidates) {
    if (claimed.has(candidate.tableId) || staleIds.has(candidate.tableId) || !tablesById.has(candidate.tableId)) continue
    staleIds.add(candidate.tableId)
    const categoryStillExists = candidate.key && candidate.key !== UNCATEGORIZED_TABLE_KEY
      && store.categories.some((category) => category.id === candidate.key)
    staleTables.push({
      tableId: candidate.tableId,
      categoryName: categoryStillExists ? tablesById.get(candidate.tableId).name : '',
      authoritativeCategory: Boolean(candidate.key),
    })
  }

  const staleIdSet = new Set(staleTables.map((table) => table.tableId))
  const unclaimedTables = listed.tables
    .filter((table) => !claimed.has(table.tableId) && !staleIdSet.has(table.tableId))
    .map((table) => ({
      tableId: table.tableId,
      name: table.name,
      categoryName: table.name === UNCATEGORIZED_TABLE_NAME || table.name === '提示词' ? '' : table.name,
      authoritativeCategory: table.name === UNCATEGORIZED_TABLE_NAME,
    }))

  store.remote.tableIds = nextMapping
  store.remote.tableId = desired[0] ? desired[0].tableId : ''
  store.remote.legacyTableIds = staleTables.map((table) => table.tableId)
  store.remote.legacyTableId = store.remote.legacyTableIds[0] || ''
  return { ok: true, tables: desired, notesTable, staleTables, unclaimedTables, observedTableIds }
}

function findCategory(store, name) {
  const wanted = String(name || '').trim()
  if (!wanted) return ''
  let found = store.categories.find((c) => c.name === wanted)
  if (!found) {
    found = { id: newId(), name: wanted, order: store.categories.length }
    store.categories.push(found)
  }
  return found.id
}

function isBetterRemoteRecord(candidate, existing, preferredTableId, preferredRecordId) {
  if (!existing) return true
  const candDeleted = Boolean(candidate.deleted)
  const existDeleted = Boolean(existing.deleted)
  if (candDeleted !== existDeleted) return !candDeleted
  if (preferredTableId) {
    const candMatchTable = candidate.tableId === preferredTableId
    const existMatchTable = existing.tableId === preferredTableId
    if (candMatchTable !== existMatchTable) return candMatchTable
  }
  const candUpdated = Number(candidate.updatedAt) || 0
  const existUpdated = Number(existing.updatedAt) || 0
  if (candUpdated !== existUpdated) return candUpdated > existUpdated
  if (preferredRecordId) {
    const candMatchId = candidate.recordId === preferredRecordId
    const existMatchId = existing.recordId === preferredRecordId
    if (candMatchId !== existMatchId) return candMatchId
  }
  return false
}

function pullRemote(store, records, observedTableIds, passStartedAt) {
  let changed = 0
  let deleted = 0
  const activeRecords = records.filter((record) => !record.deleted)
  const localById = new Map(store.prompts.map((prompt) => [prompt.id, prompt]))
  const activeById = new Map()
  for (const record of activeRecords) {
    const local = localById.get(record.id)
    const existing = activeById.get(record.id)
    if (isBetterRemoteRecord(record, existing, local && local.remoteTableId, local && local.remoteId)) {
      activeById.set(record.id, record)
    }
  }
  if (activeRecords.length) {
    const hasBaseline = (Number(store.remote.syncVersion) || 0) > 0 && Array.isArray(store.remote.syncedIds)
    const baselineSet = hasBaseline ? new Set(store.remote.syncedIds) : null
    const lastSyncedAt = Number(store.remote.lastSyncedAt) || 0
    const before = store.prompts.length
    store.prompts = store.prompts.filter((prompt) => {
      if (prompt.deletedAt || !prompt.remoteId) return true
      if ((prompt.updatedAt || 0) > passStartedAt) return true
      if (lastSyncedAt > 0 && (prompt.updatedAt || 0) > lastSyncedAt) return true
      if (baselineSet && !baselineSet.has(prompt.id)) return true
      const sourceTableId = prompt.remoteTableId || store.remote.legacyTableId || store.remote.tableId
      if (!observedTableIds.has(sourceTableId)) return true
      return activeById.has(prompt.id)
    })
    deleted += before - store.prompts.length
  }
  for (const record of activeById.values()) {
    const local = store.prompts.find((p) => p.id === record.id)
    if (!local) {
      store.prompts.push({
        id: record.id,
        title: record.title || '未命名',
        content: record.content || '',
        categoryId: findCategory(store, record.category),
        tags: record.tags,
        createdAt: record.updatedAt || Date.now(),
        updatedAt: record.updatedAt || Date.now(),
        remoteId: record.recordId,
        remoteTableId: record.tableId,
      })
      changed += 1
      continue
    }
    if (record.recordId) local.remoteId = record.recordId
    if (record.tableId) local.remoteTableId = record.tableId
    if (local.deletedAt) continue
    if (record.updatedAt > (local.updatedAt || 0)) {
      local.title = record.title || local.title
      local.content = record.content || local.content
      local.categoryId = record.authoritativeCategory
        ? findCategory(store, record.category)
        : (findCategory(store, record.category) || local.categoryId)
      local.tags = record.tags
      local.updatedAt = record.updatedAt
      changed += 1
    }
  }
  return { changed, deleted }
}

function remotePayload(store, prompt) {
  const category = store.categories.find((c) => c.id === prompt.categoryId)
  return {
    '标题': prompt.title,
    '正文': prompt.content,
    '分类': category ? category.name : '',
    '标签': (prompt.tags || []).join(','),
    '提示词ID': prompt.id,
    '更新时间': String(prompt.updatedAt || Date.now()),
    '已删除': false,
  }
}

function promptBelongsToTable(store, prompt, table) {
  const categoryIds = new Set(store.categories.map((category) => category.id))
  if (table.key === UNCATEGORIZED_TABLE_KEY) {
    return !prompt.categoryId || !categoryIds.has(prompt.categoryId)
  }
  return prompt.categoryId === table.categoryId
}

function promptDiffersFromRemote(store, prompt, remote) {
  const category = store.categories.find((c) => c.id === prompt.categoryId)
  const expectedCategory = category ? category.name : ''
  const expectedTags = (prompt.tags || []).join(',')
  return (remote.title || '') !== (prompt.title || '')
    || (remote.content || '') !== (prompt.content || '')
    || (remote.category || '') !== expectedCategory
    || (remote.tags || []).join(',') !== expectedTags
    || (remote.updatedAt || 0) !== (prompt.updatedAt || 0)
    || Boolean(remote.deleted)
}

async function pushRemote(store, table, records) {
  const byId = new Map()
  for (const record of records) byId.set(record.id, record)
  const creates = []
  const updates = {}
  let touched = 0
  for (const prompt of store.prompts) {
    if (prompt.deletedAt || !promptBelongsToTable(store, prompt, table)) continue
    const remote = byId.get(prompt.id)
    if (!remote) {
      creates.push(remotePayload(store, prompt))
      touched += 1
      continue
    }
    if (remote.recordId) {
      prompt.remoteId = remote.recordId
      prompt.remoteTableId = table.tableId
    }
    if (remote.deleted && remote.recordId) {
      updates[remote.recordId] = remotePayload(store, prompt)
      touched += 1
      continue
    }
    const localUpdated = prompt.updatedAt || 0
    const remoteUpdated = remote.updatedAt || 0
    if (remote.recordId && (localUpdated > remoteUpdated
      || (localUpdated === remoteUpdated && promptDiffersFromRemote(store, prompt, remote)))) {
      updates[remote.recordId] = remotePayload(store, prompt)
      touched += 1
    }
  }
  let createdCount = 0
  for (let offset = 0; offset < creates.length; offset += SYNC_BATCH_SIZE) {
    const chunk = creates.slice(offset, offset + SYNC_BATCH_SIZE)
    const result = await runCli([
      'base', '+record-batch-create',
      '--base-token', store.remote.baseToken,
      '--table-id', table.tableId,
      '--json', JSON.stringify({ create_records: chunk }),
      '--as', 'user',
    ], { timeoutMs: 60000 })
    if (!result.ok) {
      const parsed = parseJson(result.stdout)
      return { ok: false, message: '写入新提示词失败：' + String((parsed && parsed.error && parsed.error.message) || result.stderr || '').trim().slice(0, 300) }
    }
    const parsed = parseJson(result.stdout) || {}
    const ids = deepFind(parsed, ['record_id_list', 'record_ids', 'records'])
    if (Array.isArray(ids)) {
      chunk.forEach((payload, index) => {
        const prompt = store.prompts.find((p) => p.id === payload['提示词ID'])
        const id = ids[index]
        if (prompt && id) {
          prompt.remoteId = typeof id === 'string' ? id : ((id && (id.record_id || id.id)) || '')
          prompt.remoteTableId = table.tableId
        }
      })
    }
    createdCount += chunk.length
  }
  const updateEntries = Object.entries(updates)
  for (let offset = 0; offset < updateEntries.length; offset += SYNC_BATCH_SIZE) {
    const chunk = Object.fromEntries(updateEntries.slice(offset, offset + SYNC_BATCH_SIZE))
    const result = await runCli([
      'base', '+record-batch-update',
      '--base-token', store.remote.baseToken,
      '--table-id', table.tableId,
      '--json', JSON.stringify({ update_records: chunk }),
      '--as', 'user',
    ], { timeoutMs: 60000 })
    if (!result.ok) {
      const parsed = parseJson(result.stdout)
      return { ok: false, message: '更新远端失败：' + String((parsed && parsed.error && parsed.error.message) || result.stderr || '').trim().slice(0, 300) }
    }
  }
  return { ok: true, touched, created: createdCount }
}

function findNoteCategory(store, name) {
  const wanted = String(name || '').trim()
  if (!wanted || wanted === NOTES_TABLE_NAME || wanted === UNCATEGORIZED_TABLE_NAME) return ''
  if (!Array.isArray(store.noteCategories)) store.noteCategories = []
  let found = store.noteCategories.find((c) => c.name === wanted)
  if (!found) {
    found = { id: newNoteCategoryId(), name: wanted, order: store.noteCategories.length }
    store.noteCategories.push(found)
  }
  return found.id
}

function noteRemotePayload(store, note) {
  const category = (store.noteCategories || []).find((c) => c.id === note.categoryId)
  return {
    '标题': note.title || '',
    '正文': note.content || '',
    '分类': category ? category.name : '',
    '标签': (note.tags || []).join(','),
    '提示词ID': note.id,
    '更新时间': String(note.updatedAt || Date.now()),
    '已删除': false,
    '置顶': Boolean(note.pinned),
  }
}

function pullRemoteNotes(store, records, observedTableIds, passStartedAt) {
  if (!Array.isArray(store.notes)) store.notes = []
  if (!Array.isArray(store.noteCategories)) store.noteCategories = []
  let changed = 0
  let deleted = 0
  const activeRecords = records.filter((record) => !record.deleted)
  const localById = new Map(store.notes.map((note) => [note.id, note]))
  const activeById = new Map()
  for (const record of activeRecords) {
    const local = localById.get(record.id)
    const existing = activeById.get(record.id)
    if (isBetterRemoteRecord(record, existing, local && local.remoteTableId, local && local.remoteId)) {
      activeById.set(record.id, record)
    }
  }
  const hasBaseline = (Number(store.remote.syncVersion) || 0) > 0 && Array.isArray(store.remote.syncedNoteIds)
  const baselineSet = hasBaseline ? new Set(store.remote.syncedNoteIds) : null
  const lastSyncedAt = Number(store.remote.lastSyncedAt) || 0
  if (activeRecords.length || (baselineSet && baselineSet.size > 0)) {
    const before = store.notes.length
    store.notes = store.notes.filter((note) => {
      if (note.deletedAt || !note.remoteId) return true
      if ((note.updatedAt || 0) > passStartedAt) return true
      if (lastSyncedAt > 0 && (note.updatedAt || 0) > lastSyncedAt) return true
      if (baselineSet && !baselineSet.has(note.id)) return true
      const sourceTableId = note.remoteTableId || (store.remote.tableIds && store.remote.tableIds[NOTES_TABLE_KEY]) || ''
      if (!observedTableIds.has(sourceTableId)) return true
      return activeById.has(note.id)
    })
    deleted += before - store.notes.length
  }
  for (const record of activeById.values()) {
    const local = store.notes.find((n) => n.id === record.id)
    if (!local) {
      store.notes.push({
        id: record.id,
        title: record.title || '',
        content: record.content || '',
        categoryId: findNoteCategory(store, record.category),
        tags: record.tags,
        pinned: Boolean(record.pinned),
        createdAt: record.updatedAt || Date.now(),
        updatedAt: record.updatedAt || Date.now(),
        remoteId: record.recordId,
        remoteTableId: record.tableId,
      })
      changed += 1
      continue
    }
    if (record.recordId) local.remoteId = record.recordId
    if (record.tableId) local.remoteTableId = record.tableId
    if (local.deletedAt) continue
    if (record.updatedAt > (local.updatedAt || 0)) {
      local.title = record.title || ''
      local.content = record.content || local.content
      local.categoryId = findNoteCategory(store, record.category)
      local.tags = record.tags
      local.pinned = Boolean(record.pinned)
      local.updatedAt = record.updatedAt
      changed += 1
    }
  }
  return { changed, deleted }
}

function noteDiffersFromRemote(store, note, remote) {
  const category = (store.noteCategories || []).find((c) => c.id === note.categoryId)
  const expectedCategory = category ? category.name : ''
  const actualCategory = remote.category === NOTES_TABLE_NAME ? '' : (remote.category || '')
  const expectedTags = (note.tags || []).join(',')
  return (remote.title || '') !== (note.title || '')
    || (remote.content || '') !== (note.content || '')
    || actualCategory !== expectedCategory
    || (remote.tags || []).join(',') !== expectedTags
    || Boolean(remote.pinned) !== Boolean(note.pinned)
    || (remote.updatedAt || 0) !== (note.updatedAt || 0)
    || Boolean(remote.deleted)
}

async function pushRemoteNotes(store, notesTable, records) {
  if (!notesTable) return { ok: true, touched: 0, created: 0 }
  const byId = new Map()
  for (const record of records) byId.set(record.id, record)
  const creates = []
  const updates = {}
  let touched = 0
  for (const note of store.notes || []) {
    if (note.deletedAt) continue
    const remote = byId.get(note.id)
    if (!remote) {
      creates.push(noteRemotePayload(store, note))
      touched += 1
      continue
    }
    if (remote.recordId) {
      note.remoteId = remote.recordId
      note.remoteTableId = notesTable.tableId
    }
    if (remote.deleted && remote.recordId) {
      updates[remote.recordId] = noteRemotePayload(store, note)
      touched += 1
      continue
    }
    const localUpdated = note.updatedAt || 0
    const remoteUpdated = remote.updatedAt || 0
    if (remote.recordId && (localUpdated > remoteUpdated
      || (localUpdated === remoteUpdated && noteDiffersFromRemote(store, note, remote)))) {
      updates[remote.recordId] = noteRemotePayload(store, note)
      touched += 1
    }
  }
  const updateEntries = Object.entries(updates)
  if (creates.length || updateEntries.length) {
    const ensuredFields = await ensureFields(store.remote.baseToken, notesTable.tableId, NOTE_FIELDS)
    if (!ensuredFields.ok) return ensuredFields
  }
  let createdCount = 0
  for (let offset = 0; offset < creates.length; offset += SYNC_BATCH_SIZE) {
    const chunk = creates.slice(offset, offset + SYNC_BATCH_SIZE)
    const result = await runCli([
      'base', '+record-batch-create',
      '--base-token', store.remote.baseToken,
      '--table-id', notesTable.tableId,
      '--json', JSON.stringify({ create_records: chunk }),
      '--as', 'user',
    ], { timeoutMs: 60000 })
    if (!result.ok) {
      const parsed = parseJson(result.stdout)
      return { ok: false, message: '写入使用手记失败：' + String((parsed && parsed.error && parsed.error.message) || result.stderr || '').trim().slice(0, 300) }
    }
    const parsed = parseJson(result.stdout) || {}
    const ids = deepFind(parsed, ['record_id_list', 'record_ids', 'records'])
    if (Array.isArray(ids)) {
      chunk.forEach((payload, index) => {
        const note = store.notes.find((n) => n.id === payload['提示词ID'])
        const id = ids[index]
        if (note && id) {
          note.remoteId = typeof id === 'string' ? id : ((id && (id.record_id || id.id)) || '')
          note.remoteTableId = notesTable.tableId
        }
      })
    }
    createdCount += chunk.length
  }
  for (let offset = 0; offset < updateEntries.length; offset += SYNC_BATCH_SIZE) {
    const chunk = Object.fromEntries(updateEntries.slice(offset, offset + SYNC_BATCH_SIZE))
    const result = await runCli([
      'base', '+record-batch-update',
      '--base-token', store.remote.baseToken,
      '--table-id', notesTable.tableId,
      '--json', JSON.stringify({ update_records: chunk }),
      '--as', 'user',
    ], { timeoutMs: 60000 })
    if (!result.ok) {
      const parsed = parseJson(result.stdout)
      return { ok: false, message: '更新使用手记失败：' + String((parsed && parsed.error && parsed.error.message) || result.stderr || '').trim().slice(0, 300) }
    }
  }
  return { ok: true, touched, created: createdCount }
}

async function removeRemote(baseToken, removals) {
  if (!removals.length) return { ok: true }
  const byTable = new Map()
  for (const removal of removals) {
    if (!removal.tableId || !removal.recordId) continue
    if (!byTable.has(removal.tableId)) byTable.set(removal.tableId, [])
    byTable.get(removal.tableId).push(removal.recordId)
  }
  for (const [tableId, recordIds] of byTable) {
    for (let offset = 0; offset < recordIds.length; offset += SYNC_BATCH_SIZE) {
      const chunk = recordIds.slice(offset, offset + SYNC_BATCH_SIZE)
      const args = ['base', '+record-delete', '--base-token', baseToken, '--table-id', tableId]
      for (const id of chunk) args.push('--record-id', id)
      args.push('--yes', '--as', 'user')
      const result = await runCli(args, { timeoutMs: 40000 })
      if (!result.ok) return { ok: false, message: String(result.stderr || result.stdout || '').trim().slice(0, 300) }
    }
  }
  return { ok: true }
}

function updateRemoteUrl(store, tableId) {
  try {
    const url = new URL(store.remote.url || ('https://feishu.cn/base/' + encodeURIComponent(store.remote.baseToken)))
    url.pathname = '/base/' + encodeURIComponent(store.remote.baseToken)
    if (tableId) url.searchParams.set('table', tableId)
    else url.searchParams.delete('table')
    url.hash = ''
    store.remote.url = url.toString()
  } catch (_) {
    store.remote.url = 'https://feishu.cn/base/' + encodeURIComponent(store.remote.baseToken)
      + (tableId ? '?table=' + encodeURIComponent(tableId) : '')
  }
}

async function recreateDeletedRemote(store) {
  const initial = categoryTablePlan(store)[0] || {
    key: UNCATEGORIZED_TABLE_KEY,
    categoryId: '',
    name: UNCATEGORIZED_TABLE_NAME,
  }
  const replacement = await createBase(initial)
  if (!replacement.ok || !replacement.baseToken || !replacement.tableId) {
    const reason = replacement.message || '新表缺少 Base token 或数据表 ID'
    store.remote.lastError = '远程飞书文档已删除，自动重建失败：' + reason
    await saveStore()
    return { ok: false, message: store.remote.lastError }
  }
  store.remote.baseToken = replacement.baseToken
  store.remote.tableId = replacement.tableId
  store.remote.tableIds = replacement.tableKey && replacement.tableId
    ? { [replacement.tableKey]: replacement.tableId }
    : {}
  store.remote.legacyTableId = ''
  store.remote.legacyTableIds = []
  store.remote.url = replacement.url || ('https://feishu.cn/base/' + encodeURIComponent(replacement.baseToken))
  store.remote.lastSyncedAt = 0
  store.remote.lastError = ''
  store.remote.syncVersion = 0
  store.remote.syncedIds = []
  store.remote.syncedNoteIds = []
  for (const prompt of store.prompts) {
    prompt.remoteId = ''
    prompt.remoteTableId = ''
  }
  for (const note of store.notes || []) {
    note.remoteId = ''
    note.remoteTableId = ''
  }
  await saveStore({ bumpRevision: true, bumpData: false, backup: false })
  return { ok: true }
}

async function verifyRemoteSnapshot(store, tables, expectedTableIdForPrompt, notesTable) {
  const records = []
  for (const table of tables) {
    const listed = await listRemote(store.remote.baseToken, table)
    if (!listed.ok) return listed
    records.push(...listed.records)
  }

  const activePrompts = store.prompts.filter((prompt) => !prompt.deletedAt)
  const recordsById = new Map()
  let duplicateCount = 0
  for (const record of records) {
    if (recordsById.has(record.id)) duplicateCount += 1
    else recordsById.set(record.id, record)
  }

  const categoryNames = new Map(store.categories.map((category) => [category.id, category.name]))
  let mismatchedCount = 0
  for (const prompt of activePrompts) {
    const record = recordsById.get(prompt.id)
    if (!record) {
      mismatchedCount += 1
      continue
    }
    const promptTableId = expectedTableIdForPrompt(prompt)
    const expectedCategory = categoryNames.get(prompt.categoryId) || ''
    const expectedTags = (prompt.tags || []).join(',')
    if (record.tableId !== promptTableId
      || record.recordId !== prompt.remoteId
      || record.title !== prompt.title
      || record.content !== prompt.content
      || record.category !== expectedCategory
      || record.tags.join(',') !== expectedTags
      || record.updatedAt !== (prompt.updatedAt || 0)
      || record.deleted) {
      mismatchedCount += 1
    }
  }
  const activePromptIds = new Set(activePrompts.map((prompt) => prompt.id))
  let extraCount = 0
  for (const id of recordsById.keys()) {
    if (!activePromptIds.has(id)) extraCount += 1
  }

  const activeNotes = (store.notes || []).filter((note) => !note.deletedAt)
  if (notesTable) {
    const listedNotes = await listRemote(store.remote.baseToken, notesTable)
    if (!listedNotes.ok) return listedNotes
    const noteRecordsById = new Map()
    for (const record of listedNotes.records) {
      if (noteRecordsById.has(record.id)) duplicateCount += 1
      else noteRecordsById.set(record.id, record)
    }
    const noteCategoryNames = new Map((store.noteCategories || []).map((c) => [c.id, c.name]))
    for (const note of activeNotes) {
      const record = noteRecordsById.get(note.id)
      if (!record) {
        mismatchedCount += 1
        continue
      }
      const expectedTags = (note.tags || []).join(',')
      const expectedCategory = noteCategoryNames.get(note.categoryId) || ''
      const actualCategory = record.category === NOTES_TABLE_NAME ? '' : (record.category || '')
      if (record.tableId !== notesTable.tableId
        || record.recordId !== note.remoteId
        || (record.title || '') !== (note.title || '')
        || record.content !== note.content
        || actualCategory !== expectedCategory
        || record.tags.join(',') !== expectedTags
        || Boolean(record.pinned) !== Boolean(note.pinned)
        || record.updatedAt !== (note.updatedAt || 0)
        || record.deleted) {
        mismatchedCount += 1
      }
    }
    const activeNoteIds = new Set(activeNotes.map((note) => note.id))
    for (const id of noteRecordsById.keys()) {
      if (!activeNoteIds.has(id)) extraCount += 1
    }
  } else if (activeNotes.length) {
    mismatchedCount += activeNotes.length
  }

  if (mismatchedCount || extraCount || duplicateCount) {
    const details = []
    if (mismatchedCount) details.push(mismatchedCount + ' 条内容或位置未同步')
    if (extraCount) details.push(extraCount + ' 条远端记录不在本地')
    if (duplicateCount) details.push(duplicateCount + ' 条远端记录重复')
    return {
      ok: false,
      verification: true,
      message: '远端写入后校验不一致：' + details.join('，') + '，请重试同步',
    }
  }
  return { ok: true }
}

async function adoptRemoteCategoriesOnFreshLink(store) {
  if (store.prompts.some((prompt) => !prompt.deletedAt)) return { ok: true }
  const isDefaultCategories = store.categories.every((category) => DEFAULT_CATEGORY_IDS.has(category.id))
  if (!isDefaultCategories) return { ok: true }
  const listed = await listBaseTables(store.remote.baseToken)
  if (!listed.ok) return listed
  const hasStructuredTables = listed.tables.some(
    (table) => table.name && table.name !== '提示词' && table.name !== '数据表' && table.name !== NOTES_TABLE_NAME,
  )
  if (!hasStructuredTables) return { ok: true }

  const existingByName = new Map(store.categories.map((category) => [category.name, category]))
  const adopted = []
  const nextMapping = {}
  for (const table of listed.tables) {
    if (table.name === '提示词' || table.name === '数据表') continue
    if (table.name === NOTES_TABLE_NAME) {
      nextMapping[NOTES_TABLE_KEY] = table.tableId
      continue
    }
    if (table.name === UNCATEGORIZED_TABLE_NAME) {
      nextMapping[UNCATEGORIZED_TABLE_KEY] = table.tableId
      continue
    }
    const existing = existingByName.get(table.name)
    const category = existing
      ? { ...existing, order: adopted.length }
      : { id: newId(), name: table.name, order: adopted.length }
    adopted.push(category)
    nextMapping[category.id] = table.tableId
  }
  store.categories = adopted
  store.remote.tableIds = nextMapping
  store.remote.legacyTableId = ''
  store.remote.legacyTableIds = []
  return { ok: true }
}

function cloneSyncDraft(store) {
  return {
    categories: structuredClone(store.categories),
    noteCategories: structuredClone(store.noteCategories || []),
    prompts: structuredClone(store.prompts),
    notes: structuredClone(store.notes || []),
    remote: structuredClone(store.remote),
  }
}

async function runSyncPass(store, options = {}) {
  const startedAt = options.startedAt || Date.now()
  const passStartedAt = Date.now()
  const localDataRevision = getDataRevision()
  const draft = cloneSyncDraft(store)
  const tombstoneSnapshot = new Map()
  for (const prompt of draft.prompts) {
    if (prompt.deletedAt) tombstoneSnapshot.set(prompt.id, prompt.deletedAt)
  }
  const noteTombstoneSnapshot = new Map()
  for (const note of draft.notes) {
    if (note.deletedAt) noteTombstoneSnapshot.set(note.id, note.deletedAt)
  }

  if (options.reason === 'link') {
    const adopted = await adoptRemoteCategoriesOnFreshLink(draft)
    if (!adopted.ok) return adopted
  }

  let ensured = await ensureRemoteTables(draft, draft.remote.baseToken)
  if (!ensured.ok) return ensured

  const records = []
  for (const table of ensured.tables) {
    const listed = await listRemote(draft.remote.baseToken, table)
    if (!listed.ok) return listed
    records.push(...listed.records)
  }
  for (const table of ensured.staleTables) {
    const listed = await listRemote(draft.remote.baseToken, table)
    if (!listed.ok) return listed
    records.push(...listed.records)
  }
  for (const table of ensured.unclaimedTables) {
    const listed = await listRemote(draft.remote.baseToken, table)
    if (!listed.ok) return listed
    records.push(...listed.records)
  }
  const noteRecords = []
  if (ensured.notesTable) {
    const listedNotes = await listRemote(draft.remote.baseToken, ensured.notesTable)
    if (!listedNotes.ok) return listedNotes
    noteRecords.push(...listedNotes.records)
  }

  const pulledPrompts = pullRemote(draft, records, ensured.observedTableIds, passStartedAt)
  const pulledNotes = ensured.notesTable
    ? pullRemoteNotes(draft, noteRecords, ensured.observedTableIds, passStartedAt)
    : { changed: 0, deleted: 0 }
  const pulled = {
    changed: pulledPrompts.changed + pulledNotes.changed,
    deleted: pulledPrompts.deleted + pulledNotes.deleted,
  }
  const planBefore = ensured.tables.map((table) => table.key + ':' + table.name).join('|')
  const planAfter = categoryTablePlan(draft).map((table) => table.key + ':' + table.name).join('|')
  if (planBefore !== planAfter) {
    ensured = await ensureRemoteTables(draft, draft.remote.baseToken)
    if (!ensured.ok) return ensured
  }

  const staleIds = new Set(ensured.staleTables.map((table) => table.tableId))
  const desiredByKey = new Map(ensured.tables.map((table) => [table.key, table]))
  const categoryIds = new Set(draft.categories.map((category) => category.id))
  const expectedTableId = (prompt) => {
    const key = prompt.categoryId && categoryIds.has(prompt.categoryId)
      ? prompt.categoryId
      : UNCATEGORIZED_TABLE_KEY
    const table = desiredByKey.get(key)
    return table ? table.tableId : ''
  }

  const removals = []
  const removalKeys = new Set()
  const addRemoval = (tableId, recordId) => {
    if (!tableId || !recordId) return
    const key = tableId + ':' + recordId
    if (removalKeys.has(key)) return
    removalKeys.add(key)
    removals.push({ tableId, recordId })
  }

  const promptById = new Map(draft.prompts.map((item) => [item.id, item]))
  const canonicalPromptRecord = new Map()
  for (const record of records) {
    if (staleIds.has(record.tableId)) continue
    const prompt = promptById.get(record.id)
    if (!prompt || prompt.deletedAt || record.tableId !== expectedTableId(prompt)) continue
    const existing = canonicalPromptRecord.get(prompt.id)
    if (isBetterRemoteRecord(record, existing, record.tableId, prompt.remoteId)) {
      canonicalPromptRecord.set(prompt.id, record)
    }
  }
  for (const record of records) {
    if (staleIds.has(record.tableId)) continue
    const prompt = promptById.get(record.id)
    if (!prompt) {
      if (record.deleted) addRemoval(record.tableId, record.recordId)
      continue
    }
    if (prompt.deletedAt || record.tableId !== expectedTableId(prompt)) {
      addRemoval(record.tableId, record.recordId)
      continue
    }
    const canonical = canonicalPromptRecord.get(prompt.id)
    if (canonical && (canonical.tableId !== record.tableId || canonical.recordId !== record.recordId)) {
      addRemoval(record.tableId, record.recordId)
    }
  }
  for (const prompt of draft.prompts) {
    if (!prompt.deletedAt || !prompt.remoteId || !prompt.remoteTableId || staleIds.has(prompt.remoteTableId)) continue
    addRemoval(prompt.remoteTableId, prompt.remoteId)
  }

  const noteById = new Map(draft.notes.map((item) => [item.id, item]))
  const canonicalNoteRecord = new Map()
  for (const record of noteRecords) {
    const note = noteById.get(record.id)
    if (!note || note.deletedAt) continue
    const existing = canonicalNoteRecord.get(note.id)
    if (isBetterRemoteRecord(record, existing, record.tableId, note.remoteId)) {
      canonicalNoteRecord.set(note.id, record)
    }
  }
  for (const record of noteRecords) {
    const note = noteById.get(record.id)
    if (!note) {
      if (record.deleted) addRemoval(record.tableId, record.recordId)
      continue
    }
    if (note.deletedAt) {
      addRemoval(record.tableId, record.recordId)
      continue
    }
    const canonical = canonicalNoteRecord.get(note.id)
    if (canonical && (canonical.tableId !== record.tableId || canonical.recordId !== record.recordId)) {
      addRemoval(record.tableId, record.recordId)
    }
  }
  for (const note of draft.notes) {
    if (!note.deletedAt || !note.remoteId || !note.remoteTableId) continue
    addRemoval(note.remoteTableId, note.remoteId)
  }

  const activeRemoteCount = records.filter((r) => !r.deleted).length + noteRecords.filter((r) => !r.deleted).length
  const activeLocalCount = draft.prompts.filter((p) => !p.deletedAt).length + (draft.notes || []).filter((n) => !n.deletedAt).length
  const willDeleteRemote = removals.length > 0 || ensured.staleTables.length > 0
  if (activeLocalCount === 0 && activeRemoteCount > 0 && willDeleteRemote && !EXPLICIT_WIPE_REASONS.has(options.reason)) {
    return {
      ok: false,
      guarded: true,
      message: '检测到本地词库为空但远端仍有数据，已拦截本次自动同步以防止误清空远端。如确需清空，请点击「立即同步」手动确认。',
    }
  }

  const backupState = options.remoteBackupState || { done: false }
  if (!backupState.done && activeRemoteCount > 0 && (willDeleteRemote || options.reason === 'link')) {
    try {
      await backupRemoteBeforeWrite({
        reason: options.reason || 'sync',
        baseToken: draft.remote.baseToken,
        url: draft.remote.url,
        tables: [...ensured.tables, ...ensured.staleTables, ...ensured.unclaimedTables],
        records,
        noteRecords,
      })
      backupState.done = true
    } catch (error) {
      return {
        ok: false,
        message: '远端数据备份失败，已中止同步写入：' + String((error && error.message) || error),
      }
    }
  }

  let created = 0
  let touched = 0
  for (const table of ensured.tables) {
    const tableRecords = records.filter((record) => record.tableId === table.tableId
      && !removalKeys.has(record.tableId + ':' + record.recordId))
    const pushedTable = await pushRemote(draft, table, tableRecords)
    if (!pushedTable.ok) return pushedTable
    created += pushedTable.created
    touched += pushedTable.touched
  }
  if (ensured.notesTable) {
    const survivingNoteRecords = noteRecords.filter((record) => !removalKeys.has(record.tableId + ':' + record.recordId))
    const pushedNotes = await pushRemoteNotes(draft, ensured.notesTable, survivingNoteRecords)
    if (!pushedNotes.ok) return pushedNotes
    created += pushedNotes.created
    touched += pushedNotes.touched
  }

  if (removals.length) {
    const removed = await removeRemote(draft.remote.baseToken, removals)
    if (!removed.ok) return { ok: false, message: removed.message || '删除远端记录失败' }
  }

  if (ensured.staleTables.length) {
    const cleaned = await deleteRemoteTables(draft.remote.baseToken, ensured.staleTables)
    if (!cleaned.ok) return cleaned
    draft.remote.legacyTableId = ''
    draft.remote.legacyTableIds = []
  }

  // Check for concurrent local data mutations BEFORE verifying snapshot or committing draft.
  if (getDataRevision() !== localDataRevision) {
    return {
      ok: false,
      revisionChanged: true,
      message: '同步期间本地内容发生了变化，请重试同步',
    }
  }

  const verified = await verifyRemoteSnapshot(draft, ensured.tables, expectedTableId, ensured.notesTable)
  if (!verified.ok) return verified

  // Final check after verifyRemoteSnapshot in case a local mutation arrived during verification.
  if (getDataRevision() !== localDataRevision) {
    return {
      ok: false,
      revisionChanged: true,
      message: '同步期间本地内容发生了变化，请重试同步',
    }
  }

  // Only purge tombstones that existed when this verified pass started.
  draft.prompts = draft.prompts.filter((prompt) => {
    if (!prompt.deletedAt) return true
    const snapDeletedAt = tombstoneSnapshot.get(prompt.id)
    return !(snapDeletedAt !== undefined && snapDeletedAt === prompt.deletedAt)
  })
  draft.notes = draft.notes.filter((note) => {
    if (!note.deletedAt) return true
    const snapDeletedAt = noteTombstoneSnapshot.get(note.id)
    return !(snapDeletedAt !== undefined && snapDeletedAt === note.deletedAt)
  })
  updateRemoteUrl(draft, draft.remote.tableId)

  const removed = removals.length
  const recreated = Boolean(options.recreated)
  const updatedCount = Math.max(0, touched - created)
  let maxItemUpdatedAt = 0
  for (const prompt of draft.prompts) {
    if (!prompt.deletedAt && (prompt.updatedAt || 0) > maxItemUpdatedAt) maxItemUpdatedAt = prompt.updatedAt
  }
  for (const note of draft.notes) {
    if (!note.deletedAt && (note.updatedAt || 0) > maxItemUpdatedAt) maxItemUpdatedAt = note.updatedAt
  }
  const syncedAt = Math.max(Date.now(), maxItemUpdatedAt)
  draft.remote.syncVersion = (Number(draft.remote.syncVersion) || 0) + 1
  draft.remote.syncedIds = draft.prompts.filter((p) => !p.deletedAt && p.remoteId).map((p) => p.id)
  draft.remote.syncedNoteIds = draft.notes.filter((n) => !n.deletedAt && n.remoteId).map((n) => n.id)
  draft.remote.lastSyncedAt = syncedAt
  draft.remote.lastError = ''

  // Commit verified draft atomically to live store.
  store.categories = draft.categories
  store.noteCategories = draft.noteCategories
  store.prompts = draft.prompts
  store.notes = draft.notes
  store.remote = {
    ...draft.remote,
    syncLog: store.remote.syncLog,
    syncTotal: store.remote.syncTotal,
  }
  appendSyncLog({
    at: syncedAt,
    reason: options.reason || 'manual',
    ok: true,
    changed: recreated || created > 0 || updatedCount > 0 || pulled.changed > 0 || removed > 0 || pulled.deleted > 0,
    created,
    updated: updatedCount,
    pulled: pulled.changed,
    removed,
    deleted: pulled.deleted,
    recreated,
    durationMs: Math.max(0, syncedAt - startedAt),
  })
  if (options.run) options.run.syncedDataRevision = localDataRevision
  await saveStore({ bumpRevision: true, bumpData: false, backup: false })
  return {
    ok: true,
    pulled: pulled.changed,
    deleted: pulled.deleted,
    pushed: touched,
    created,
    removed,
  }
}

/**
 * 只读快照：列出 Base 里的全部数据表和记录，并判断能否在完全不改远端的前提下覆盖本地。
 * 只调用 table-list / field-list / record-list，不创建字段、不建表、不改记录。
 */
export async function inspectRemote(baseToken, preferredTableId) {
  const listed = await listBaseTables(baseToken)
  if (!listed.ok) return { ok: false, message: listed.message }
  const tables = listed.tables
  if (!tables.length) return { ok: false, message: '这个 Base 里没有可用的数据表' }

  // 覆盖后必须能 1:1 映射回远端，否则下一次同步就会建表、改名或搬运记录。
  const problems = new Set()
  const seenNames = new Set()
  for (const table of tables) {
    if (!table.name) problems.add('存在没有名称的数据表')
    else if (seenNames.has(table.name)) problems.add('数据表名称重复：' + table.name)
    seenNames.add(table.name)
  }

  const notesTable = tables.find((table) => table.name === NOTES_TABLE_NAME) || null
  const promptTables = tables.filter((table) => table.name !== NOTES_TABLE_NAME)
  const records = []
  const noteRecords = []
  for (const table of tables) {
    const fields = await listTableFields(baseToken, table.tableId)
    if (!fields.ok) return { ok: false, message: '读取「' + table.name + '」表字段失败：' + fields.message }
    const requiredFields = notesTable && table.tableId === notesTable.tableId ? NOTE_FIELDS : FIELDS
    const missing = requiredFields.filter((field) => !fields.names.has(field.name)).map((field) => field.name)
    if (missing.length) problems.add('「' + table.name + '」表缺少字段：' + missing.join('、'))
    const rows = await listRemote(baseToken, {
      tableId: table.tableId,
      name: table.name,
      categoryName: table.name,
      authoritativeCategory: false,
    })
    if (!rows.ok) return { ok: false, message: '读取「' + table.name + '」表记录失败：' + rows.message }
    if (notesTable && table.tableId === notesTable.tableId) noteRecords.push(...rows.records)
    else records.push(...rows.records)
  }

  const tableById = new Map(tables.map((table) => [table.tableId, table]))
  const seenIds = new Set()
  const uncategorizedTables = new Set()
  let hasUncategorizedCategory = false
  for (const record of records) {
    if (record.deleted) problems.add('远端存在标记为「已删除」的记录')
    if (seenIds.has(record.id)) problems.add('远端存在重复的提示词ID：' + record.id)
    seenIds.add(record.id)
    const tableName = (tableById.get(record.tableId) || {}).name || ''
    if (record.category && record.category !== tableName) {
      problems.add('「' + tableName + '」表里有记录的分类「' + record.category + '」与表名不一致')
    }
    if (!record.category) uncategorizedTables.add(record.tableId)
    if (record.category === UNCATEGORIZED_TABLE_NAME) hasUncategorizedCategory = true
  }
  const seenNoteIds = new Set()
  for (const record of noteRecords) {
    if (record.deleted) problems.add('远端存在标记为「已删除」的使用手记')
    if (seenNoteIds.has(record.id)) problems.add('远端存在重复的使用手记ID：' + record.id)
    seenNoteIds.add(record.id)
  }

  let uncategorizedTableId = ''
  if (uncategorizedTables.size === 1) {
    uncategorizedTableId = [...uncategorizedTables][0]
    const name = (tableById.get(uncategorizedTableId) || {}).name || ''
    if (name !== UNCATEGORIZED_TABLE_NAME) {
      problems.add('未分类记录不在「' + UNCATEGORIZED_TABLE_NAME + '」表里（当前在「' + name + '」）')
    }
  } else if (uncategorizedTables.size > 1) {
    problems.add('未分类记录分散在多张数据表里')
  } else if (!hasUncategorizedCategory) {
    const emptyUncategorized = promptTables.find((table) => table.name === UNCATEGORIZED_TABLE_NAME)
    if (emptyUncategorized) uncategorizedTableId = emptyUncategorized.tableId
  }
  if (uncategorizedTables.size && hasUncategorizedCategory) {
    problems.add('远端同时存在「' + UNCATEGORIZED_TABLE_NAME + '」分类和未分类记录')
  }

  const reason = [...problems].join('；')
  return {
    ok: true,
    tables,
    records,
    noteRecords,
    notesTableId: notesTable ? notesTable.tableId : '',
    activeCount: records.filter((record) => !record.deleted).length,
    activeNoteCount: noteRecords.filter((record) => !record.deleted).length,
    uncategorizedTableId,
    preferredTableId: tableById.has(String(preferredTableId || ''))
      ? String(preferredTableId)
      : (promptTables[0] ? promptTables[0].tableId : tables[0].tableId),
    overwrite: { available: problems.size === 0, reason },
  }
}

/**
 * 覆盖：只改本地，让本地词库与远端完全一致。
 * 先做只读快照和结构校验，再备份本地 store，最后一次性替换本地数据与远程配置；
 * 全程不调用任何写入远端的命令，也不触发同步。
 */
export async function overwriteLocalFromRemote(store, options) {
  const config = options || {}
  const startedAt = Date.now()
  const inspected = await inspectRemote(config.baseToken, config.tableId)
  if (!inspected.ok) {
    return { ok: false, unavailable: true, message: '远端读取失败，已放弃覆盖：' + inspected.message }
  }
  if (!inspected.overwrite.available) {
    return { ok: false, unavailable: true, message: '远端不是标准词库结构，已放弃覆盖：' + inspected.overwrite.reason }
  }

  const now = Date.now()
  const categoryIdByTableId = new Map()
  const categories = []
  for (const table of inspected.tables) {
    if (table.tableId === inspected.uncategorizedTableId || table.tableId === inspected.notesTableId) continue
    const category = { id: newId(), name: table.name, order: categories.length }
    categories.push(category)
    categoryIdByTableId.set(table.tableId, category.id)
  }
  const prompts = inspected.records.map((record) => ({
    id: record.id,
    title: record.title || '未命名',
    content: record.content || '',
    categoryId: record.category ? (categoryIdByTableId.get(record.tableId) || '') : '',
    tags: Array.isArray(record.tags) ? record.tags : [],
    createdAt: record.updatedAt || now,
    updatedAt: record.updatedAt || now,
    remoteId: record.recordId || '',
    remoteTableId: record.tableId,
  }))
  const noteCategories = []
  const noteCategoryByName = new Map()
  const ensureOverwriteNoteCategory = (name) => {
    const clean = String(name || '').trim()
    if (!clean || clean === NOTES_TABLE_NAME || clean === UNCATEGORIZED_TABLE_NAME) return ''
    let found = noteCategoryByName.get(clean)
    if (!found) {
      found = { id: newNoteCategoryId(), name: clean, order: noteCategories.length }
      noteCategoryByName.set(clean, found)
      noteCategories.push(found)
    }
    return found.id
  }
  const notes = (inspected.noteRecords || []).map((record) => ({
    id: record.id,
    title: record.title || '',
    content: record.content || '',
    categoryId: ensureOverwriteNoteCategory(record.category),
    tags: Array.isArray(record.tags) ? record.tags : [],
    pinned: Boolean(record.pinned),
    createdAt: record.updatedAt || now,
    updatedAt: record.updatedAt || now,
    remoteId: record.recordId || '',
    remoteTableId: record.tableId,
  }))

  const tableIds = {}
  for (const [tableId, categoryId] of categoryIdByTableId) tableIds[categoryId] = tableId
  if (inspected.uncategorizedTableId) tableIds[UNCATEGORIZED_TABLE_KEY] = inspected.uncategorizedTableId
  if (inspected.notesTableId) tableIds[NOTES_TABLE_KEY] = inspected.notesTableId

  const remoteIds = new Set(prompts.map((prompt) => prompt.id))
  let removedLocal = 0
  for (const prompt of store.prompts) {
    if (!prompt.deletedAt && !remoteIds.has(prompt.id)) removedLocal += 1
  }
  const remoteNoteIds = new Set(notes.map((note) => note.id))
  let removedLocalNotes = 0
  for (const note of store.notes || []) {
    if (!note.deletedAt && !remoteNoteIds.has(note.id)) removedLocalNotes += 1
  }

  let backupPath = ''
  try {
    backupPath = await backupStoreForOverwrite()
  } catch (error) {
    return {
      ok: false,
      unavailable: false,
      message: '本地备份失败，已放弃覆盖：' + String((error && error.message) || error),
    }
  }

  store.categories = categories
  store.noteCategories = noteCategories
  store.prompts = prompts
  store.notes = notes
  store.remote = {
    ...store.remote,
    baseToken: String(config.baseToken || ''),
    tableId: inspected.preferredTableId,
    tableIds,
    legacyTableId: '',
    legacyTableIds: [],
    url: String(config.url || ''),
    lastSyncedAt: now,
    lastError: '',
    syncVersion: Math.max(1, (Number(store.remote.syncVersion) || 0) + 1),
    syncedIds: prompts.map((prompt) => prompt.id),
    syncedNoteIds: notes.map((note) => note.id),
  }
  appendSyncLog({
    at: now,
    reason: 'link',
    ok: true,
    changed: true,
    created: 0,
    updated: 0,
    pulled: prompts.length + notes.length,
    removed: 0,
    deleted: removedLocal + removedLocalNotes,
    recreated: false,
    durationMs: Math.max(0, now - startedAt),
  })
  await saveStore()
  return {
    ok: true,
    backupPath,
    removedLocal,
    removedLocalNotes,
    pulled: prompts.length,
    pulledNotes: notes.length,
    tableCount: inspected.tables.length,
  }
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
        // Wait briefly for rapid burst edits/deletes to settle and absorb any pending auto-sync reason.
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

  // If a sync is already running, join passive panel-open when clean or coalesce into one follow-up pass.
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
