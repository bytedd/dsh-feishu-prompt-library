/**
 * Feishu Prompt Library — host half.
 *
 * Owns the local store (~/.dsh/feishu-prompt-library/store.json) and mirrors it into a
 * Feishu Base through lark-cli. Serves a small same-origin JSON API under
 * /feishu-prompt-library/api that the browser half calls.
 */
import {
  claimDraft,
  createDraft,
  latestDraft,
  parseExactPrompt,
  pendingSummary,
} from './import-drafts.js'
import { analyzeImportSource } from './import-analysis.js'
import {
  BACKUP_LIMIT,
  DEFAULT_CATEGORY_IDS,
  SYNC_LOG_LIMIT,
  backupDir,
  buildOpenDirectoryCommand,
  changeBackupDirectory,
  extractInlineTags,
  getStateSeq,
  getStore,
  isBackupConfigured,
  listOverwriteBackups,
  loadStore,
  newId,
  newNoteCategoryId,
  newNoteId,
  openDirectory,
  parseTags,
  restoreFromBackupSnapshot,
  saveStore,
} from './store.js'
import { bindAuxiliarySlot, runAuxiliaryLlmCall } from './llm-utils.js'

let AuxiliaryModel = null
try {
  const mod = await import('@deepseek-ai/dsh-auxiliary-model')
  AuxiliaryModel = mod.AuxiliaryModel || mod.default || null
} catch (_) {
  AuxiliaryModel = null
}
import {
  buildCliCandidateList,
  cachedLarkStatus,
  createBase,
  deepFind,
  detectLark,
  ensureFields,
  isRemoteDeletedMessage,
  parseJson,
  resolveBase,
  runCli,
  searchRemoteBases,
} from './lark-cli.js'
import {
  NOTES_TABLE_NAME,
  beginExclusiveOperation,
  cancelPendingAutoSync,
  cancelPendingSync,
  categoryTablePlan,
  clientIsActive,
  endExclusiveOperation,
  hasPendingSync,
  inspectRemote,
  isPanelSyncPaused,
  isRemoteChanging,
  isSyncing,
  overwriteLocalFromRemote,
  pausePanelSync,
  scheduleSync,
  setClientActivity,
  syncNow,
} from './sync-engine.js'

export const name = 'feishu-prompt-library'
export const inject = ['webServer']
export const MAX_API_BODY_BYTES = 20 * 1024 * 1024
export {
  BACKUP_LIMIT,
  buildCliCandidateList,
  buildOpenDirectoryCommand,
  clientIsActive,
  isRemoteDeletedMessage,
  openDirectory,
  setClientActivity,
}

const API_PREFIX = '/feishu-prompt-library/api'
const CLIENT_REQUEST_HEADER = 'x-feishu-prompt-library-client'

/* --------------------------------------------------------------- HTTP helpers */

function jsonResponse(body, status) {
  return new Response(JSON.stringify(body), {
    status: status || 200,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  })
}

export function requestIsSameOrigin(request) {
  const method = request.method.toUpperCase()
  const mutation = method !== 'GET' && method !== 'HEAD'
  const origin = request.headers.get('origin')
  const trustedDesktopClient = request.headers.get(CLIENT_REQUEST_HEADER) === '1'
  if (!origin) return !mutation || trustedDesktopClient
  try {
    return origin === 'dsh-app://app'
      || new URL(origin).origin === new URL(request.url).origin
  } catch (_) {
    return false
  }
}

/**
 * WebServer 0.3 已在 handler 前完成来源和凭据准入；这里只复核传入的 Peer，
 * 不再调用已移除的 connection.requestRejection()。
 */
export function requestPeerRejectionFor(peer) {
  if (peer === undefined) return 503
  if (peer.signal?.aborted) return 401
  if (peer.principal?.kind !== 'owner') return 403
  return undefined
}

async function readJson(request, maxBytes = MAX_API_BODY_BYTES) {
  const text = await request.text()
  if (!text) return {}
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    const error = new Error('请求内容过大，超过服务端限制')
    error.status = 413
    throw error
  }
  try {
    return JSON.parse(text)
  } catch (_) {
    const error = new Error('请求 JSON 格式无效')
    error.status = 400
    throw error
  }
}

let discoverCache = { at: 0, matches: [] }

function nextUpdatedAt(previous) {
  return Math.max(Date.now(), (Number(previous) || 0) + 1)
}

function snapshot() {
  const store = getStore()
  const activePrompts = store.prompts.filter((p) => !p.deletedAt)
  const activeNotes = (store.notes || []).filter((n) => !n.deletedAt)
  const linked = Boolean(store.remote.baseToken && store.remote.tableId)
  const isFreshEmpty = !linked
    && activePrompts.length === 0
    && activeNotes.length === 0
    && (store.noteCategories || []).length === 0
    && store.categories.every((c) => DEFAULT_CATEGORY_IDS.has(c.id))
  return {
    revision: store.revision,
    stateSeq: getStateSeq(),
    localState: linked ? 'linked' : (isFreshEmpty ? 'fresh-empty' : 'local-only'),
    categories: [...store.categories].sort((a, b) => (a.order || 0) - (b.order || 0)),
    noteCategories: [...(store.noteCategories || [])].sort((a, b) => (a.order || 0) - (b.order || 0)),
    prompts: activePrompts,
    notes: activeNotes,
    settings: store.settings,
    backup: {
      configured: isBackupConfigured(),
      dir: backupDir(),
    },
    remote: {
      linked,
      url: store.remote.url,
      baseToken: store.remote.baseToken,
      tableId: store.remote.tableId,
      tableIds: { ...(store.remote.tableIds || {}) },
      legacyTableIds: [...(store.remote.legacyTableIds || [])],
      lastSyncedAt: store.remote.lastSyncedAt,
      lastError: store.remote.lastError,
      syncTotal: Number(store.remote.syncTotal) || 0,
      syncLog: Array.isArray(store.remote.syncLog) ? store.remote.syncLog.slice(-SYNC_LOG_LIMIT) : [],
      syncing: isSyncing() || hasPendingSync(),
    },
    lark: cachedLarkStatus(),
  }
}

export function registerImportCommands(commands) {
  const disposeExact = commands.register({
    name: 'save-prompt',
    description: '存提示词：把已经写好的完整提示词加入飞书云词库',
    input: { hint: '标题、分组、标签、---、提示词正文' },
    handler(invocation) {
      const parsed = parseExactPrompt(invocation.rawInput)
      if (!String(parsed.content || '').trim()) {
        return { kind: 'error', text: '请在命令后提供完整提示词正文。' }
      }
      createDraft({
        kind: 'text',
        mode: 'exact',
        value: parsed.content,
        title: parsed.title,
        categoryName: parsed.categoryName,
        tags: parsed.tags,
      }, 'exact')
      return { kind: 'success', text: '已接收完整提示词，正在打开飞书云词库确认面板。' }
    },
  })
  const disposeOrganize = commands.register({
    name: 'organize-prompt',
    description: '整理提示词：分析文字、网页、图片或视频链接并生成提示词草稿',
    input: { hint: '文本或 URL' },
    handler(invocation) {
      const input = String(invocation.rawInput || '').trim()
      if (!input) return { kind: 'error', text: '请提供要整理的文字或链接。' }
      createDraft({ kind: 'auto', mode: 'organize', value: input }, 'organize')
      return { kind: 'success', text: '已接收内容，正在打开飞书云词库整理面板。' }
    },
  })
  const disposeNote = commands.register({
    name: 'save-note',
    description: '记一条使用手记：随手记录 AI 使用经验（支持用 #标签 打标）',
    input: { hint: '一段经验心得，可选附带 #标签' },
    async handler(invocation) {
      const raw = String(invocation.rawInput || '').trim()
      if (!raw) return { kind: 'error', text: '请在命令后输入要记录的使用手记内容。' }
      if (isRemoteChanging()) {
        return { kind: 'error', text: '正在切换远程多维表格或恢复快照，请稍后再试。' }
      }
      const extracted = extractInlineTags(raw)
      const store = await loadStore()
      if (!Array.isArray(store.notes)) store.notes = []
      const noteCategories = Array.isArray(store.noteCategories) ? store.noteCategories : []
      let generatedTitle = ''
      let generatedCategoryId = ''
      let aiFailureHint = ''
      if (hostLlm) {
        const meta = await generateMetadata({
          kind: 'note',
          content: extracted.content,
          categories: noteCategories,
          needTitle: true,
          needCategory: noteCategories.length > 0,
        })
        if (meta.ok) {
          generatedTitle = meta.title
          generatedCategoryId = meta.categoryId
        } else {
          aiFailureHint = '（AI 自动生成标题和分类失败：' + (meta.error || '请检查网络或模型额度') + '，已按未设置标题和分类保存）'
        }
      }
      if (isRemoteChanging()) {
        return { kind: 'error', text: '正在切换远程多维表格或恢复快照，请稍后再试。' }
      }
      const now = Date.now()
      store.notes.push({
        id: newNoteId(),
        title: generatedTitle,
        content: extracted.content,
        categoryId: generatedCategoryId,
        tags: extracted.tags,
        pinned: false,
        createdAt: now,
        updatedAt: now,
        remoteId: '',
        remoteTableId: '',
      })
      await saveStore()
      scheduleSync('note-save')
      const tagHint = extracted.tags.length ? '（标签：' + extracted.tags.join('、') + '）' : ''
      return { kind: 'success', text: '已记入「使用手记」' + tagHint + aiFailureHint + '。' }
    },
  })
  const disposeOrganizeNote = commands.register({
    name: 'organize-note',
    description: '整理使用手记：分析文字、网页、图片或视频链接并提炼手记草稿',
    input: { hint: '文本或 URL' },
    handler(invocation) {
      const input = String(invocation.rawInput || '').trim()
      if (!input) return { kind: 'error', text: '请提供要整理的文字或链接。' }
      createDraft({ kind: 'auto', mode: 'organize', value: input }, 'organize', Date.now(), 'note')
      return { kind: 'success', text: '已接收内容，正在打开飞书云词库手记整理面板。' }
    },
  })
  return () => {
    disposeExact()
    disposeOrganize()
    disposeNote()
    disposeOrganizeNote()
  }
}

let hostLlm = null
let hostAuxiliarySlot = null

function formatAiError(failure) {
  if (!failure) return 'AI 调用失败'
  if (failure.name === 'AbortError') return 'AI 请求超时'
  const message = String(failure.message || failure).trim()
  return message || 'AI 调用失败'
}

function cleanGeneratedTitle(raw) {
  return String(raw || '')
    .replace(/[\r\n"“”『』《》]/g, '')
    .replace(/^标题[:：\s]*/, '')
    .replace(/[。！？!?:：；;，,]+$/, '')
    .trim()
    .slice(0, 20)
}

function parseMetadataJson(output) {
  let text = String(output || '').trim()
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有返回有效 JSON')
  let value
  try {
    value = JSON.parse(text.slice(start, end + 1))
  } catch (_) {
    throw new Error('模型没有返回有效 JSON')
  }
  if (!value || typeof value !== 'object') throw new Error('模型没有返回有效 JSON')
  return {
    title: typeof value.title === 'string' ? cleanGeneratedTitle(value.title) : '',
    categoryId: typeof value.categoryId === 'string' ? value.categoryId.trim() : '',
  }
}

async function generateMetadata(options = {}) {
  const kind = options.kind === 'note' ? 'note' : 'prompt'
  const text = String(options.content || '').trim().slice(0, 2000)
  const categories = Array.isArray(options.categories) ? options.categories : []
  const needTitle = Boolean(options.needTitle)
  const needCategory = Boolean(options.needCategory) && categories.length > 0
  if (!needTitle && !needCategory) {
    return { ok: true, title: '', categoryId: '', source: 'skipped', error: '', debug: null }
  }
  if (!text) {
    return { ok: false, title: '', categoryId: '', source: 'failed', error: '正文为空', debug: null }
  }
  const llm = hostLlm
  const debug = {
    hasLlm: Boolean(llm),
    hasAuxiliarySlot: Boolean(hostAuxiliarySlot),
    stream: Boolean(llm && (typeof llm.prepareCall === 'function' || typeof llm.stream === 'function')),
    providers: null,
    provider: '',
    model: '',
    viaAuxiliary: false,
    error: '',
  }
  if (!llm || (typeof llm.prepareCall !== 'function' && typeof llm.stream !== 'function')) {
    debug.error = '没有可用的 DSH 模型'
    return { ok: false, title: '', categoryId: '', source: 'failed', error: debug.error, debug }
  }

  const categoryList = categories.map((item) => ({ id: item.id, name: item.name }))
  const targetLabel = kind === 'note' ? 'AI 使用手记' : '提示词'
  const rules = [
    '根据下面这段' + targetLabel + '生成元数据，返回严格 JSON，不要输出 Markdown 代码围栏或 JSON 之外的文字。',
    needTitle ? '字段 title：不超过 12 个汉字的简洁中文标题，不要引号、不要句号。' : '字段 title：返回空字符串 ""。',
    needCategory
      ? '字段 categoryId：只能从给定目录列表的 id 中选择最匹配的一项；如果没有合适目录，返回空字符串 ""。'
      : '字段 categoryId：返回空字符串 ""。',
    needCategory ? '可用目录：' + JSON.stringify(categoryList) : '',
    targetLabel + '正文：\n' + text,
  ].filter(Boolean).join('\n\n')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 15000)
  const seen = []
  let output = ''
  try {
    const result = await runAuxiliaryLlmCall({
      llm,
      auxiliarySlot: hostAuxiliarySlot,
      messages: [{ role: 'user', content: [{ type: 'text', text: rules }] }],
      maxTokens: 400,
      signal: controller.signal,
      fallbackModel: 'deepseek-flash',
      maxChars: 600,
      seenTypes: seen,
    })
    output = result.output
    debug.providers = result.providers
    debug.models = result.models
    debug.provider = result.provider
    debug.model = result.model
    debug.viaAuxiliary = result.viaAuxiliary
    const parsed = parseMetadataJson(output)
    const validCategoryIds = new Set(categories.map((item) => item.id))
    const title = needTitle ? parsed.title : ''
    const categoryId = needCategory && validCategoryIds.has(parsed.categoryId) ? parsed.categoryId : ''
    if (needTitle && !title) throw new Error('AI 未返回有效标题')
    return { ok: true, title, categoryId, source: 'ai', error: '', debug }
  } catch (failure) {
    debug.error = formatAiError(failure)
    return { ok: false, title: '', categoryId: '', source: 'failed', error: debug.error, debug }
  } finally {
    debug.chunks = seen
    debug.output = output.slice(0, 120)
    clearTimeout(timer)
  }
}

export async function handle(request) {
  const url = new URL(request.url)
  const route = url.pathname.slice(API_PREFIX.length) || '/'
  const method = request.method.toUpperCase()
  const store = await loadStore()

  if (route === '/import/pending' && method === 'GET') {
    return jsonResponse({ ok: true, pending: pendingSummary(latestDraft()) })
  }

  const claimMatch = /^\/import\/pending\/([^/]+)\/claim$/.exec(route)
  if (claimMatch && method === 'POST') {
    let draftId
    try {
      draftId = decodeURIComponent(claimMatch[1])
    } catch (_) {
      return jsonResponse({ ok: false, message: '无效的草稿标识' }, 400)
    }
    const draft = claimDraft(draftId)
    if (!draft) return jsonResponse({ ok: false, message: '待处理内容已失效，请重新发起' }, 404)
    return jsonResponse({ ok: true, draft })
  }

  if (route === '/import/analyze' && method === 'POST') {
    const body = await readJson(request)
    if (!body.source || typeof body.source !== 'object') {
      return jsonResponse({ ok: false, message: '缺少要整理的数据源' }, 400)
    }
    const kind = body.kind === 'note' ? 'note' : 'prompt'
    try {
      const draft = await analyzeImportSource({
        kind,
        source: body.source,
        instruction: body.instruction,
        categories: kind === 'note' ? (store.noteCategories || []) : store.categories,
        llm: hostLlm,
        auxiliarySlot: hostAuxiliarySlot,
      })
      return jsonResponse({ ok: true, draft })
    } catch (error) {
      return jsonResponse({ ok: false, message: String((error && error.message) || error) }, 400)
    }
  }

  if (route === '/activity' && method === 'POST') {
    const body = await readJson(request)
    const clientId = String(body.clientId || '').trim()
    if (!clientId) return jsonResponse({ ok: false, message: '缺少客户端标识' }, 400)
    setClientActivity(clientId, body.active === true)
    return jsonResponse({
      ok: true,
      active: clientIsActive(),
      autoSync: store.settings.autoSync,
      linked: Boolean(store.remote.baseToken && store.remote.tableId),
      lastSyncedAt: Number(store.remote.lastSyncedAt) || 0,
      syncing: isSyncing() || hasPendingSync(),
      panelSyncPaused: isPanelSyncPaused(),
    })
  }

  if (route === '/state' && method === 'GET') {
    return jsonResponse(snapshot())
  }

  if (route === '/backup/open' && method === 'POST') {
    try {
      const opened = await openDirectory(backupDir())
      return jsonResponse({ ok: true, dir: opened.dir })
    } catch (error) {
      return jsonResponse({
        ok: false,
        message: '打开备份目录失败：' + String((error && error.message) || error),
      }, 500)
    }
  }

  if (route === '/backup/snapshots' && method === 'GET') {
    try {
      const snapshots = await listOverwriteBackups()
      return jsonResponse({ ok: true, dir: backupDir(), limit: BACKUP_LIMIT, snapshots })
    } catch (error) {
      return jsonResponse({
        ok: false,
        message: '读取灾备快照失败：' + String((error && error.message) || error),
      }, 500)
    }
  }

  if (route === '/backup/restore' && method === 'POST') {
    if (isSyncing() || isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    const id = String(body.id || '').trim()
    if (!id) {
      return jsonResponse({ ok: false, message: '缺少要恢复的快照标识' }, 400)
    }
    if (!beginExclusiveOperation({ cancelPending: true })) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    let succeeded = false
    try {
      const restored = await restoreFromBackupSnapshot(id)
      succeeded = true
      cancelPendingSync()
      pausePanelSync()
      return jsonResponse({
        ok: true,
        kind: restored.kind,
        backupPath: restored.backupPath,
        restoredPrompts: restored.restoredPrompts,
        restoredNotes: restored.restoredNotes,
        restoredCategories: restored.restoredCategories,
        state: snapshot(),
      })
    } catch (error) {
      return jsonResponse({ ok: false, message: String((error && error.message) || error) }, 400)
    } finally {
      endExclusiveOperation({ resumeDeferred: !succeeded })
    }
  }

  if (route === '/lark/status' && (method === 'GET' || method === 'POST')) {
    const lark = await detectLark(url.searchParams.get('force') === '1')
    return jsonResponse({ ok: true, lark, state: snapshot() })
  }

  if (route === '/prompt' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    const input = body.prompt || {}
    const requestedId = typeof input.id === 'string' ? input.id.trim() : ''
    if (requestedId && (!/^[a-zA-Z0-9_-]{1,64}$/.test(requestedId) || (store.notes || []).some((n) => n.id === requestedId))) {
      return jsonResponse({ ok: false, message: '无效的提示词标识' }, 400)
    }
    const now = Date.now()
    let prompt = requestedId ? store.prompts.find((p) => p.id === requestedId) : null
    if (!prompt) {
      prompt = { id: requestedId || newId(), createdAt: now, remoteId: '', tags: [] }
      store.prompts.push(prompt)
    }
    prompt.title = String(input.title || '').trim() || '未命名提示词'
    prompt.content = String(input.content || '')
    prompt.categoryId = String(input.categoryId || '')
    prompt.tags = parseTags(input.tags)
    prompt.updatedAt = nextUpdatedAt(prompt.updatedAt)
    delete prompt.deletedAt
    await saveStore()
    scheduleSync('prompt-save')
    return jsonResponse({ ok: true, prompt, state: snapshot() })
  }

  if (route === '/prompt/delete' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    const prompt = store.prompts.find((p) => p.id === body.id)
    if (prompt && !prompt.deletedAt) {
      const ts = nextUpdatedAt(prompt.updatedAt)
      prompt.deletedAt = ts
      prompt.updatedAt = ts
      await saveStore()
      scheduleSync('prompt-delete')
    }
    return jsonResponse({ ok: true, state: snapshot() })
  }

  if (route === '/note' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    const input = body.note || {}
    const content = String(input.content || '').trim()
    if (!content) return jsonResponse({ ok: false, message: '手记内容不能为空' }, 400)
    if (!Array.isArray(store.notes)) store.notes = []
    const requestedId = typeof input.id === 'string' ? input.id.trim() : ''
    if (requestedId && (!/^[a-zA-Z0-9_-]{1,64}$/.test(requestedId) || store.prompts.some((p) => p.id === requestedId))) {
      return jsonResponse({ ok: false, message: '无效的手记标识' }, 400)
    }
    const now = Date.now()
    let note = requestedId ? store.notes.find((n) => n.id === requestedId) : null
    if (!note) {
      note = { id: newNoteId(), createdAt: now, remoteId: '', remoteTableId: '', categoryId: '', tags: [], pinned: false }
      store.notes.push(note)
    }
    const rawCategoryId = String(input.categoryId || '').trim()
    const validCategory = rawCategoryId && (store.noteCategories || []).some((c) => c.id === rawCategoryId)
    note.title = String(input.title || '').trim().slice(0, 80)
    note.content = String(input.content || '')
    note.categoryId = validCategory ? rawCategoryId : ''
    note.tags = parseTags(input.tags)
    if (typeof input.pinned === 'boolean') note.pinned = input.pinned
    note.updatedAt = nextUpdatedAt(note.updatedAt)
    delete note.deletedAt
    await saveStore()
    scheduleSync('note-save')
    return jsonResponse({ ok: true, note, state: snapshot() })
  }

  if (route === '/note-category' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    if (!Array.isArray(store.noteCategories)) store.noteCategories = []
    if (body.action === 'create') {
      const name = (String(body.name || '').trim() || '新目录').slice(0, 80)
      if (name === NOTES_TABLE_NAME || name === '未分类') {
        return jsonResponse({ ok: false, message: '「' + name + '」为系统保留名称，请换一个目录名' }, 400)
      }
      if (store.noteCategories.some((c) => c.name === name)) {
        return jsonResponse({ ok: false, message: '手记目录「' + name + '」已存在，请换一个名称' }, 400)
      }
      const category = { id: newNoteCategoryId(), name, order: store.noteCategories.length }
      store.noteCategories.push(category)
      await saveStore()
      return jsonResponse({ ok: true, category, state: snapshot() })
    }
    if (body.action === 'rename') {
      const category = store.noteCategories.find((c) => c.id === body.id)
      if (category) {
        const nextName = (String(body.name || '').trim() || category.name).slice(0, 80)
        if (nextName === NOTES_TABLE_NAME || nextName === '未分类') {
          return jsonResponse({ ok: false, message: '「' + nextName + '」为系统保留名称，请换一个目录名' }, 400)
        }
        if (store.noteCategories.some((c) => c.id !== category.id && c.name === nextName)) {
          return jsonResponse({ ok: false, message: '手记目录「' + nextName + '」已存在，请换一个名称' }, 400)
        }
        if (nextName !== category.name) {
          category.name = nextName
          let affected = 0
          for (const note of store.notes || []) {
            if (note.categoryId === category.id && !note.deletedAt) {
              note.updatedAt = nextUpdatedAt(note.updatedAt)
              affected += 1
            }
          }
          await saveStore()
          if (affected > 0) scheduleSync('note-category-rename')
        }
      }
      return jsonResponse({ ok: true, state: snapshot() })
    }
    if (body.action === 'delete') {
      const existed = store.noteCategories.some((c) => c.id === body.id)
      if (existed) {
        store.noteCategories = store.noteCategories.filter((c) => c.id !== body.id)
        let affected = 0
        for (const note of store.notes || []) {
          if (note.categoryId === body.id && !note.deletedAt) {
            note.categoryId = ''
            note.updatedAt = nextUpdatedAt(note.updatedAt)
            affected += 1
          }
        }
        await saveStore()
        if (affected > 0) scheduleSync('note-category-delete')
      }
      return jsonResponse({ ok: true, state: snapshot() })
    }
    return jsonResponse({ ok: false, message: 'unknown action' }, 400)
  }

  if (route === '/note/delete' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    const note = (store.notes || []).find((n) => n.id === body.id)
    if (note && !note.deletedAt) {
      const ts = nextUpdatedAt(note.updatedAt)
      note.deletedAt = ts
      note.updatedAt = ts
      await saveStore()
      scheduleSync('note-delete')
    }
    return jsonResponse({ ok: true, state: snapshot() })
  }

  if (route === '/category' && method === 'POST') {
    if (isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试', state: snapshot() }, 409)
    }
    const body = await readJson(request)
    if (body.action === 'create') {
      const name = (String(body.name || '').trim() || '新分类').slice(0, 80)
      if (name === NOTES_TABLE_NAME || name === '未分类') {
        return jsonResponse({ ok: false, message: '「' + name + '」为系统保留名称，请换一个目录名' }, 400)
      }
      if (store.categories.some((c) => c.name === name)) {
        return jsonResponse({ ok: false, message: '目录「' + name + '」已存在，请换一个名称' }, 400)
      }
      const category = { id: newId(), name, order: store.categories.length }
      store.categories.push(category)
      await saveStore()
      scheduleSync('category-create')
      return jsonResponse({ ok: true, category, state: snapshot() })
    }
    if (body.action === 'rename') {
      const category = store.categories.find((c) => c.id === body.id)
      if (category) {
        const nextName = (String(body.name || '').trim() || category.name).slice(0, 80)
        if (nextName === NOTES_TABLE_NAME || nextName === '未分类') {
          return jsonResponse({ ok: false, message: '「' + nextName + '」为系统保留名称，请换一个目录名' }, 400)
        }
        if (store.categories.some((c) => c.id !== category.id && c.name === nextName)) {
          return jsonResponse({ ok: false, message: '目录「' + nextName + '」已存在，请换一个名称' }, 400)
        }
        if (nextName !== category.name) {
          category.name = nextName
          for (const prompt of store.prompts) {
            if (prompt.categoryId === category.id && !prompt.deletedAt) {
              prompt.updatedAt = nextUpdatedAt(prompt.updatedAt)
            }
          }
          await saveStore()
          scheduleSync('category-rename')
        }
      }
      return jsonResponse({ ok: true, state: snapshot() })
    }
    if (body.action === 'delete') {
      const existed = store.categories.some((c) => c.id === body.id)
      if (existed) {
        store.categories = store.categories.filter((c) => c.id !== body.id)
        for (const prompt of store.prompts) {
          if (prompt.categoryId === body.id && !prompt.deletedAt) {
            prompt.categoryId = ''
            prompt.updatedAt = nextUpdatedAt(prompt.updatedAt)
          }
        }
        await saveStore()
        scheduleSync('category-delete')
      }
      return jsonResponse({ ok: true, state: snapshot() })
    }
    return jsonResponse({ ok: false, message: 'unknown action' }, 400)
  }

  if (route === '/settings' && method === 'POST') {
    const body = await readJson(request)
    if (typeof body.autoSync === 'boolean') {
      store.settings.autoSync = body.autoSync
      if (!body.autoSync) cancelPendingAutoSync()
    }
    if (body.copyMode === 'content' || body.copyMode === 'title+content') store.settings.copyMode = body.copyMode
    if (Object.prototype.hasOwnProperty.call(body, 'backupDir')) {
      try {
        const backup = await changeBackupDirectory(body.backupDir)
        store.settings.backupDir = backup.configured ? backup.dir : ''
      } catch (error) {
        return jsonResponse({ ok: false, message: String((error && error.message) || error) }, 400)
      }
    }
    await saveStore({ bumpRevision: true, bumpData: false, backup: false })
    return jsonResponse({ ok: true, state: snapshot() })
  }

  if (route === '/remote/discover' && method === 'GET') {
    if (store.remote.baseToken) {
      return jsonResponse({ ok: true, matches: [] })
    }
    const force = url.searchParams.get('force') === '1'
    const now = Date.now()
    if (!force && discoverCache.at && now - discoverCache.at < 30_000) {
      return jsonResponse({ ok: true, matches: discoverCache.matches })
    }
    const lark = await detectLark(false)
    if (!lark.installed || !lark.loggedIn) {
      return jsonResponse({ ok: true, matches: [] })
    }
    const found = await searchRemoteBases('飞书云词库')
    if (found.ok) discoverCache = { at: now, matches: found.matches || [] }
    return jsonResponse({ ok: found.ok, matches: found.matches || [] })
  }

  if (route === '/remote/inspect' && method === 'POST') {
    const body = await readJson(request)
    if (isSyncing() || isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试' }, 409)
    }
    const lark = await detectLark(true)
    if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
    if (!lark.loggedIn) return jsonResponse({ ok: false, message: '飞书登录已失效，请先授权' }, 400)
    const resolved = await resolveBase(String(body.url || '').trim())
    if (!resolved.ok) return jsonResponse({ ok: false, message: resolved.message }, 400)
    const localCount = store.prompts.filter((prompt) => !prompt.deletedAt).length
    const localNoteCount = (store.notes || []).filter((note) => !note.deletedAt).length
    const inspected = await inspectRemote(resolved.baseToken, resolved.tableId)
    if (!inspected.ok) {
      // 读不到远端就没法保证覆盖后不动远端：只提示，覆盖不可用，本地与远端配置都不变。
      return jsonResponse({
        ok: true,
        readable: false,
        message: '远端读取失败：' + inspected.message,
        localCount,
        localNoteCount,
        remoteCount: null,
        remoteNoteCount: null,
        tableCount: 0,
        overwriteAvailable: false,
        reason: '远端读取失败，无法确认覆盖后不会改动远端',
      })
    }
    return jsonResponse({
      ok: true,
      readable: true,
      message: '',
      localCount,
      localNoteCount,
      remoteCount: inspected.activeCount,
      remoteNoteCount: inspected.activeNoteCount,
      tableCount: inspected.tables.length,
      overwriteAvailable: inspected.overwrite.available,
      reason: inspected.overwrite.reason,
    })
  }

  if (route === '/remote/link' && method === 'POST') {
    const body = await readJson(request)
    const mode = body.mode === undefined || body.mode === null || body.mode === '' ? 'merge' : String(body.mode)
    if (mode !== 'merge' && mode !== 'overwrite') {
      return jsonResponse({ ok: false, message: '未知的关联方式', state: snapshot() }, 400)
    }
    if (isSyncing() || isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    if (!beginExclusiveOperation({ cancelPending: true })) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    let released = false
    let switched = false
    try {
      const lark = await detectLark(true)
      if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
      if (!lark.loggedIn) return jsonResponse({ ok: false, message: '飞书登录已失效，请先授权' }, 400)
      const resolved = await resolveBase(String(body.url || '').trim())
      if (!resolved.ok) return jsonResponse(resolved, 400)
      if (mode === 'overwrite') {
        cancelPendingSync()
        // 覆盖只改本地：先只读校验远端结构，备份本地后再替换，不建字段、不建表、不写记录、不触发同步。
        const overwritten = await overwriteLocalFromRemote(store, {
          baseToken: resolved.baseToken,
          tableId: resolved.tableId,
          url: String(body.url || '').trim(),
        })
        if (!overwritten.ok) {
          return jsonResponse({
            ok: false,
            mode,
            overwriteUnavailable: Boolean(overwritten.unavailable),
            message: overwritten.message,
            state: snapshot(),
          }, 400)
        }
        switched = true
        cancelPendingSync()
        return jsonResponse({
          ok: true,
          mode,
          message: '',
          backupPath: overwritten.backupPath,
          removedLocal: overwritten.removedLocal,
          removedLocalNotes: overwritten.removedLocalNotes,
          pulled: overwritten.pulled,
          pulledNotes: overwritten.pulledNotes,
          state: snapshot(),
        })
      }
      const fields = await ensureFields(resolved.baseToken, resolved.tableId)
      if (!fields.ok) return jsonResponse(fields, 400)
      store.remote.baseToken = resolved.baseToken
      store.remote.tableId = resolved.tableId
      store.remote.tableIds = {}
      store.remote.legacyTableId = resolved.tableId
      store.remote.legacyTableIds = [resolved.tableId]
      store.remote.url = String(body.url || '').trim()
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
      await saveStore()
      switched = true
      released = true
      endExclusiveOperation({ resumeDeferred: false })
      const synced = await syncNow('link')
      return jsonResponse({
        ok: synced.ok,
        message: synced.ok ? '' : (synced.message || '关联成功，但首次同步失败'),
        state: snapshot(),
        sync: synced,
      }, synced.ok ? 200 : 502)
    } finally {
      if (!released) endExclusiveOperation({ resumeDeferred: !switched })
    }
  }

  if (route === '/remote/create' && method === 'POST') {
    if (isSyncing() || isRemoteChanging()) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    if (!beginExclusiveOperation({ cancelPending: true })) {
      return jsonResponse({ ok: false, message: '同步或远程配置切换正在进行，请稍后重试', state: snapshot() }, 409)
    }
    let released = false
    let switched = false
    try {
      const lark = await detectLark(true)
      if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
      if (!lark.loggedIn) return jsonResponse({ ok: false, message: '飞书登录已失效，请先授权' }, 400)
      const initial = categoryTablePlan(store)[0] || {
        key: '__uncategorized__',
        categoryId: '',
        name: '未分类',
      }
      const created = await createBase(initial)
      if (!created.ok) return jsonResponse(created, 400)
      store.remote.baseToken = created.baseToken
      store.remote.tableId = created.tableId
      store.remote.tableIds = created.tableKey && created.tableId
        ? { [created.tableKey]: created.tableId }
        : {}
      store.remote.legacyTableId = ''
      store.remote.legacyTableIds = []
      store.remote.url = created.url || ('https://feishu.cn/base/' + encodeURIComponent(created.baseToken))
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
      await saveStore()
      switched = true
      released = true
      endExclusiveOperation({ resumeDeferred: false })
      const synced = await syncNow('create')
      return jsonResponse({
        ok: synced.ok,
        message: synced.ok ? '' : (synced.message || '新建成功，但首次同步失败'),
        state: snapshot(),
        sync: synced,
      }, synced.ok ? 200 : 502)
    } finally {
      if (!released) endExclusiveOperation({ resumeDeferred: !switched })
    }
  }

  if (route === '/metadata' && method === 'POST') {
    const body = await readJson(request)
    const kind = body.kind === 'note' ? 'note' : 'prompt'
    const categories = kind === 'note' ? (store.noteCategories || []) : (store.categories || [])
    const generated = await generateMetadata({
      kind,
      content: body.content,
      categories,
      needTitle: body.needTitle !== false,
      needCategory: Boolean(body.needCategory),
    })
    const payload = {
      ok: generated.ok,
      title: generated.title,
      categoryId: generated.categoryId,
      source: generated.source,
      error: generated.error || '',
    }
    if (url.searchParams.get('debug') === '1') payload.debug = generated.debug
    return jsonResponse(payload)
  }

  if (route === '/title' && method === 'POST') {
    const body = await readJson(request)
    const generated = await generateMetadata({
      kind: 'prompt',
      content: body.content,
      categories: [],
      needTitle: true,
      needCategory: false,
    })
    const payload = {
      ok: generated.ok,
      title: generated.title,
      source: generated.source,
      error: generated.error || '',
    }
    if (url.searchParams.get('debug') === '1') payload.debug = generated.debug
    return jsonResponse(payload)
  }

  if (route === '/sync' && method === 'POST') {
    const body = await readJson(request)
    const result = await syncNow(body.reason)
    return jsonResponse({
      ok: result.ok,
      ...(result.skipped || result.cancelled ? { skipped: true } : {}),
      message: result.message || '',
      created: result.created || 0,
      removed: result.removed || 0,
      deleted: result.deleted || 0,
      recreated: Boolean(result.recreated),
      state: snapshot(),
    })
  }

  if (route === '/lark/login' && method === 'POST') {
    const lark = await detectLark(true)
    if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
    const result = await runCli(['auth', 'login', '--recommend', '--no-wait'], { timeoutMs: 30000 })
    const parsed = parseJson(result.stdout) || {}
    const verificationUrl = deepFind(parsed, ['verification_url', 'verification_uri_complete', 'verification_uri'])
    if (!verificationUrl) {
      return jsonResponse({
        ok: false,
        message: '没能获取授权链接，请在终端执行：lark-cli auth login --recommend',
        detail: String(result.stderr || result.stdout || '').trim().slice(0, 600),
      }, 400)
    }
    return jsonResponse({ ok: true, url: String(verificationUrl) })
  }

  return jsonResponse({ ok: false, message: 'not found' }, 404)
}

export async function serveNode(req, res, peer) {
  const method = String(req.method || 'GET').toUpperCase()
  const rejection = requestPeerRejectionFor(peer)
  if (rejection !== undefined) {
    res.writeHead(rejection, { 'content-type': 'text/plain; charset=utf-8' })
    res.end(rejection === 401
      ? 'unauthorized'
      : rejection === 503 ? 'authentication unavailable' : 'forbidden')
    return
  }
  const host = req.headers.host || 'localhost'
  const target = new URL(req.url || '/', 'http://' + host)
  const chunks = []
  let size = 0
  let tooLarge = false
  if (method !== 'GET' && method !== 'HEAD') {
    for await (const chunk of req) {
      size += chunk.length
      if (size > MAX_API_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        continue
      }
      if (!tooLarge) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
    }
  }
  let response
  if (tooLarge) {
    response = jsonResponse({ ok: false, message: '请求内容过大，超过服务端限制' }, 413)
  } else try {
    const request = new Request(target, {
      method,
      headers: new Headers(req.headers),
      body: method === 'GET' || method === 'HEAD' ? undefined : Buffer.concat(chunks),
    })
    if (!requestIsSameOrigin(request)) {
      response = jsonResponse({ ok: false, message: 'forbidden' }, 403)
    } else {
      response = await handle(request)
    }
  } catch (error) {
    response = jsonResponse(
      { ok: false, message: String((error && error.message) || error) },
      Number(error && error.status) || 500,
    )
  }
  const text = await response.text()
  const headers = {}
  response.headers.forEach((value, key) => { headers[key] = value })
  res.writeHead(response.status, headers)
  res.end(method === 'HEAD' ? undefined : text)
}

export function apply(ctx, config) {
  const options = config || {}
  const slot = bindAuxiliarySlot(ctx, AuxiliaryModel)
  if (slot) {
    hostAuxiliarySlot = slot
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => () => {
        if (hostAuxiliarySlot === slot) hostAuxiliarySlot = null
      }, 'feishu-prompt-library: auxiliary model slot')
    }
  }
  ctx.inject(['llm'], (scoped) => {
    hostLlm = scoped.llm
    scoped.effect(() => () => { hostLlm = null }, 'feishu-prompt-library: llm link')
  })
  if (options.cliPath && typeof options.cliPath === 'string') process.env.FEISHU_PROMPT_LIBRARY_CLI = options.cliPath
  ctx.inject(['webServer'], (scoped) => {
    scoped.effect(() => scoped.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      auth: 'required',
      handler: (req, res, peer) => serveNode(req, res, peer),
    }), 'feishu-prompt-library: api routes')
  })
  ctx.inject(['commands'], (scoped) => {
    const commands = scoped.commands
    scoped.effect(() => registerImportCommands(commands), 'feishu-prompt-library: import commands')
  })
}
