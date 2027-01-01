import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { bumpStateSeq, dataDir } from './store.js'

const MAX_CLI_OUTPUT_BYTES = 256 * 1024
const MAX_REMOTE_PAGES = 1000
const CLIENT_ENV = {
  LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1',
  LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1',
}

export const FIELDS = [
  { name: '标题', type: 'text' },
  { name: '正文', type: 'text' },
  { name: '分类', type: 'text' },
  { name: '标签', type: 'text' },
  { name: '提示词ID', type: 'text' },
  { name: '更新时间', type: 'text' },
  { name: '已删除', type: 'checkbox' },
]

export const NOTE_FIELDS = [
  ...FIELDS,
  { name: '置顶', type: 'checkbox' },
]

export function buildCliCandidateList(options) {
  const config = options || {}
  const platform = config.platform || process.platform
  const env = config.env || process.env
  const home = config.home || os.homedir()
  const isWindows = platform === 'win32'
  const pathApi = isWindows ? path.win32 : path.posix
  const binaryNames = isWindows ? ['lark-cli.exe'] : ['lark-cli']
  const list = []
  if (env.FEISHU_PROMPT_LIBRARY_CLI) list.push(env.FEISHU_PROMPT_LIBRARY_CLI)
  const known = []
  if (isWindows) {
    const appData = env.APPDATA || pathApi.join(home, 'AppData', 'Roaming')
    const localAppData = env.LOCALAPPDATA || pathApi.join(home, 'AppData', 'Local')
    known.push(
      pathApi.join(appData, 'npm', 'node_modules', '@larksuite', 'cli', 'bin', 'lark-cli.exe'),
      pathApi.join(appData, 'npm', 'lark-cli.exe'),
      pathApi.join(localAppData, 'Programs', '@larksuite', 'cli', 'bin', 'lark-cli.exe'),
      pathApi.join(home, '.local', 'bin', 'lark-cli.exe'),
    )
  } else {
    if (platform === 'darwin') {
      known.push('/opt/homebrew/bin/lark-cli', '/usr/local/bin/lark-cli')
    }
    known.push(
      pathApi.join(home, '.local', 'bin', 'lark-cli'),
      pathApi.join(home, '.larksuite', 'bin', 'lark-cli'),
    )
  }
  list.push(...known)
  const seen = new Set()
  const delimiter = isWindows ? ';' : ':'
  const pathDirs = String(env.PATH || '').split(delimiter).filter(Boolean)
  for (const dir of pathDirs) {
    for (const binary of binaryNames) list.push(pathApi.join(dir, binary))
    if (isWindows) list.push(pathApi.join(dir, 'node_modules', '@larksuite', 'cli', 'bin', 'lark-cli.exe'))
  }
  list.push(...binaryNames)
  const unique = []
  for (const bin of list) {
    const key = isWindows ? bin.toLowerCase() : bin
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(bin)
  }
  return unique
}

async function run(bin, args, options) {
  const timeoutMs = (options && options.timeoutMs) || 20000
  try {
    await fs.mkdir(dataDir(), { recursive: true })
  } catch (error) {
    return { ok: false, code: -1, stdout: '', stderr: String((error && error.message) || error) }
  }
  if (/\.(cmd|bat)$/i.test(bin)) {
    return {
      ok: false,
      code: -1,
      stdout: '',
      stderr: 'Refusing to execute a Windows shell shim. Set FEISHU_PROMPT_LIBRARY_CLI to lark-cli.exe.',
    }
  }
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(bin, args, {
        cwd: dataDir(),
        env: { ...process.env, ...CLIENT_ENV },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      })
    } catch (error) {
      resolve({ ok: false, missing: true, code: -1, stdout: '', stderr: String(error && error.message) })
      return
    }
    const stdoutChunks = []
    const stderrChunks = []
    let stdoutBytes = 0
    let stderrBytes = 0
    let outputLimited = false
    let settled = false
    const output = () => ({
      stdout: Buffer.concat(stdoutChunks).toString('utf8'),
      stderr: Buffer.concat(stderrChunks).toString('utf8'),
    })
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve({ ...output(), ...result, outputLimited })
    }
    const destroyStreams = () => {
      try { child.stdout && child.stdout.destroy() } catch (_) {}
      try { child.stderr && child.stderr.destroy() } catch (_) {}
    }
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch (_) {}
      destroyStreams()
      stderrChunks.push(Buffer.from('\ntimeout'))
      finish({ ok: false, code: -1, timedOut: true })
    }, timeoutMs)
    const collect = (chunk, stream) => {
      if (outputLimited) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      const bytes = stream === 'stdout' ? stdoutBytes : stderrBytes
      const remaining = Math.max(0, MAX_CLI_OUTPUT_BYTES - bytes)
      if (buffer.length > remaining) {
        if (remaining) {
          const partial = buffer.subarray(0, remaining)
          if (stream === 'stdout') stdoutChunks.push(partial)
          else stderrChunks.push(partial)
        }
        if (stream === 'stdout') stdoutBytes += remaining
        else stderrBytes += remaining
        outputLimited = true
        try { child.kill('SIGKILL') } catch (_) {}
        destroyStreams()
        return
      }
      if (stream === 'stdout') {
        stdoutChunks.push(buffer)
        stdoutBytes += buffer.length
      } else {
        stderrChunks.push(buffer)
        stderrBytes += buffer.length
      }
    }
    child.stdout.on('data', (chunk) => collect(chunk, 'stdout'))
    child.stderr.on('data', (chunk) => collect(chunk, 'stderr'))
    child.on('error', (error) => {
      stderrChunks.push(Buffer.from(String(error && error.message)))
      finish({ ok: false, missing: error && error.code === 'ENOENT', code: -1 })
    })
    child.on('close', (code) => {
      finish({ ok: code === 0, code })
    })
  })
}

let resolvedCliCache = { key: '', bin: '' }

export async function runCli(args, options) {
  const envKey = String(process.env.FEISHU_PROMPT_LIBRARY_CLI || '') + '\0' + String(process.env.PATH || '')
  if (resolvedCliCache.bin && resolvedCliCache.key === envKey) {
    const cachedResult = await run(resolvedCliCache.bin, args, options)
    if (!cachedResult.missing) return { ...cachedResult, bin: resolvedCliCache.bin }
    resolvedCliCache = { key: '', bin: '' }
  }
  let last = null
  for (const bin of buildCliCandidateList()) {
    const result = await run(bin, args, options)
    if (result.missing) { last = result; continue }
    resolvedCliCache = { key: envKey, bin }
    return { ...result, bin }
  }
  return { ...(last || {}), ok: false, missing: true, code: -1, stdout: '', stderr: 'lark-cli not found' }
}

export function parseJson(text) {
  if (!text) return null
  const trimmed = String(text).trim()
  try { return JSON.parse(trimmed) } catch (_) {}
  const start = trimmed.indexOf('{')
  const end = trimmed.lastIndexOf('}')
  if (start >= 0 && end > start) {
    try { return JSON.parse(trimmed.slice(start, end + 1)) } catch (_) {}
  }
  return null
}

export function isRemoteDeletedMessage(message) {
  const text = String(message || '').trim()
  return /note has been deleted/i.test(text)
    || /(?:base|bitable|table|document|app).*(?:has been deleted|deleted|does not exist|not found|not exist)/i.test(text)
    || /(?:多维表格|数据表|文档).*(?:已被删除|已删除|不存在)/i.test(text)
    || /NOTEXIST/i.test(text)
}

export function deepFind(object, keys, depth) {
  const limit = typeof depth === 'number' ? depth : 6
  if (!object || limit < 0) return undefined
  if (typeof object !== 'object') return undefined
  for (const key of keys) {
    if (Object.hasOwn(object, key) && object[key] !== undefined && object[key] !== null && object[key] !== '') {
      return object[key]
    }
  }
  for (const value of Object.values(object)) {
    if (value && typeof value === 'object') {
      const found = deepFind(value, keys, limit - 1)
      if (found !== undefined) return found
    }
  }
  return undefined
}

let larkCache = { at: 0, seq: 0, value: null }
let detectSeqCounter = 0
let detectInFlight = null

export function cachedLarkStatus() {
  return larkCache.value || {
    installed: false,
    loggedIn: false,
    configured: false,
    checking: true,
    version: '',
    userName: '',
    detail: '',
    checkedAt: 0,
  }
}

export async function detectLark(force) {
  const now = Date.now()
  if (!force && larkCache.value && now - larkCache.at < 15000) return larkCache.value
  if (detectInFlight && !force) return detectInFlight
  const task = (async () => {
    const seq = ++detectSeqCounter
    const checkedAt = Date.now()
    const version = await runCli(['--version'], { timeoutMs: 8000 })
    const installed = !version.missing
    const state = {
      installed,
      version: installed ? String(version.stdout || '').trim().split('\n').pop() : '',
      loggedIn: false,
      userName: '',
      configured: false,
      checking: false,
      detail: '',
      checkedAt,
    }
    if (!installed) {
      state.detail = version.stderr || 'lark-cli not found'
      if (seq >= larkCache.seq) {
        larkCache = { at: checkedAt, seq, value: state }
        bumpStateSeq()
      }
      return state
    }
    const status = await runCli(['auth', 'status', '--json', '--verify'], { timeoutMs: 20000 })
    const parsed = parseJson(status.stdout)
    state.detail = String(status.stderr || status.stdout || '').trim().slice(0, 800)
    if (parsed) {
      const identities = parsed.identities || parsed.data || parsed
      const user = identities.user || identities
      const userStatus = String((user && (user.status || user.tokenStatus || user.state)) || '')
      const userName = (user && (user.userName || user.name || user.email)) || ''
      state.configured = Boolean(parsed.appId || parsed.configured || (user && user.openId))
      state.loggedIn = parsed.verified === true
        || (user && user.verified === true)
        || /valid|active|logged|ready|needs_refresh|ok/i.test(userStatus)
      state.userName = String(userName || '')
      if (!state.loggedIn && userStatus === '') {
        state.loggedIn = Boolean(user && (user.openId || user.userName))
      }
      if (state.loggedIn) state.configured = true
    }
    if (seq >= larkCache.seq) {
      larkCache = { at: checkedAt, seq, value: state }
      bumpStateSeq()
    }
    return state
  })()
  detectInFlight = task
  try {
    return await task
  } finally {
    if (detectInFlight === task) detectInFlight = null
  }
}

export async function resolveBase(url) {
  const result = await runCli(['base', '+url-resolve', '--url', url, '--as', 'user', '--format', 'json'], { timeoutMs: 25000 })
  if (!result.ok) {
    const parsed = parseJson(result.stdout)
    const message = (parsed && parsed.error && parsed.error.message) || result.stderr || '解析失败'
    return { ok: false, message: String(message).trim().slice(0, 400) }
  }
  const parsed = parseJson(result.stdout) || {}
  const baseToken = deepFind(parsed, ['base_token', 'app_token'])
  let tableId = deepFind(parsed, ['table_id'])
  if (!baseToken) return { ok: false, message: '没能从链接里解析出 Base，请确认是 /base/ 链接' }
  if (!tableId) {
    const tables = await runCli(['base', '+table-list', '--base-token', String(baseToken), '--as', 'user', '--format', 'json'], { timeoutMs: 25000 })
    const tableParsed = parseJson(tables.stdout) || {}
    const items = deepFind(tableParsed, ['items', 'tables', 'table_list'])
    const list = Array.isArray(items) ? items : (Array.isArray(tableParsed) ? tableParsed : [])
    const first = list[0]
    tableId = first && (first.table_id || first.id)
  }
  if (!tableId) return { ok: false, message: '这个 Base 里没有可用的数据表' }
  return { ok: true, baseToken: String(baseToken), tableId: String(tableId) }
}

export async function listBaseTables(baseToken) {
  const result = await runCli([
    'base', '+table-list',
    '--base-token', baseToken,
    '--as', 'user',
    '--format', 'json',
  ], { timeoutMs: 25000 })
  const parsed = parseJson(result.stdout) || {}
  if (!result.ok) {
    const message = (parsed.error && parsed.error.message) || result.stderr || '读取数据表失败'
    return { ok: false, message: String(message).trim().slice(0, 400) }
  }
  const items = deepFind(parsed, ['items', 'tables', 'table_list'])
  const list = Array.isArray(items) ? items : (Array.isArray(parsed) ? parsed : [])
  return {
    ok: true,
    tables: list.map((table) => ({
      tableId: String(table.table_id || table.id || ''),
      name: String(table.name || table.table_name || ''),
    })).filter((table) => table.tableId),
  }
}

/** 只读：列出某张数据表已有的字段名，不做任何写入。 */
export async function listTableFields(baseToken, tableId) {
  const listed = await runCli(['base', '+field-list', '--base-token', baseToken, '--table-id', tableId, '--as', 'user', '--format', 'json'], { timeoutMs: 25000 })
  if (!listed.ok) {
    const failed = parseJson(listed.stdout)
    const message = (failed && failed.error && failed.error.message) || listed.stderr || '读取字段失败'
    return { ok: false, message: String(message).trim().slice(0, 400) }
  }
  const parsed = parseJson(listed.stdout) || {}
  const items = deepFind(parsed, ['items', 'fields', 'field_list'])
  const names = new Set((Array.isArray(items) ? items : []).map((f) => f && (f.field_name || f.name)).filter(Boolean))
  return { ok: true, names }
}

export async function ensureFields(baseToken, tableId, requiredFields = FIELDS) {
  const fields = await listTableFields(baseToken, tableId)
  if (!fields.ok) return { ok: false, message: '读取字段失败：' + fields.message }
  const existing = fields.names
  const missing = requiredFields.filter((f) => !existing.has(f.name))
  if (!missing.length) return { ok: true, created: 0 }
  const created = await runCli(['base', '+field-create', '--base-token', baseToken, '--table-id', tableId, '--json', JSON.stringify(missing), '--as', 'user'], { timeoutMs: 30000 })
  if (!created.ok) {
    return { ok: false, message: '创建字段失败：' + String(created.stderr || created.stdout || '').trim().slice(0, 400) }
  }
  return { ok: true, created: missing.length }
}

export async function createRemoteTable(baseToken, table) {
  const schema = Array.isArray(table && table.fields) ? table.fields : FIELDS
  const result = await runCli([
    'base', '+table-create',
    '--base-token', baseToken,
    '--name', table.name,
    '--fields', JSON.stringify(schema),
    '--as', 'user',
    '--format', 'json',
  ], { timeoutMs: 40000 })
  const parsed = parseJson(result.stdout) || {}
  if (!result.ok) {
    const message = (parsed.error && parsed.error.message) || result.stderr || '创建数据表失败'
    return { ok: false, message: '创建「' + table.name + '」表失败：' + String(message).trim().slice(0, 300) }
  }
  const tableId = String(deepFind(parsed, ['table_id', 'id']) || '')
  if (!tableId) return { ok: false, message: '创建「' + table.name + '」表成功但没拿到 table ID' }
  return { ok: true, tableId }
}

export async function renameRemoteTable(baseToken, tableId, name) {
  const renamed = await runCli([
    'base', '+table-update',
    '--base-token', baseToken,
    '--table-id', tableId,
    '--name', name,
    '--as', 'user',
    '--format', 'json',
  ], { timeoutMs: 25000 })
  if (!renamed.ok) {
    const parsed = parseJson(renamed.stdout) || {}
    const message = (parsed.error && parsed.error.message) || renamed.stderr || '重命名数据表失败'
    return { ok: false, message: '重命名「' + name + '」表失败：' + String(message).trim().slice(0, 300) }
  }
  return { ok: true }
}

export async function createBase(initialTable) {
  const result = await runCli([
    'base', '+base-create',
    '--name', '飞书云词库',
    '--table-name', initialTable.name,
    '--fields', JSON.stringify(FIELDS),
    '--as', 'user',
    '--format', 'json',
  ], { timeoutMs: 40000 })
  if (!result.ok) {
    const parsed = parseJson(result.stdout)
    const message = (parsed && parsed.error && parsed.error.message) || result.stderr || '创建失败'
    return { ok: false, message: String(message).trim().slice(0, 400) }
  }
  const parsed = parseJson(result.stdout) || {}
  const baseToken = deepFind(parsed, ['base_token', 'app_token'])
  let tableId = deepFind(parsed, ['table_id'])
  const url = deepFind(parsed, ['url', 'base_url'])
  if (!baseToken) return { ok: false, message: '新建成功但没拿到 base token，请手动粘贴链接' }
  if (!tableId) {
    const tables = await runCli(['base', '+table-list', '--base-token', String(baseToken), '--as', 'user', '--format', 'json'], { timeoutMs: 25000 })
    const tableParsed = parseJson(tables.stdout) || {}
    const items = deepFind(tableParsed, ['items', 'tables', 'table_list'])
    const first = Array.isArray(items) ? items[0] : null
    tableId = first && (first.table_id || first.id)
  }
  return {
    ok: true,
    baseToken: String(baseToken),
    tableId: String(tableId || ''),
    tableKey: initialTable.key,
    url: String(url || ''),
  }
}

function recordFields(record) {
  if (!record || typeof record !== 'object') return {}
  const raw = record.fields && typeof record.fields === 'object' ? record.fields : record
  const fields = {}
  for (const [key, value] of Object.entries(raw)) {
    if (key === 'record_id' || key === 'fields') continue
    fields[key] = value
  }
  return fields
}

function textOf(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (Array.isArray(value)) return value.map((item) => (typeof item === 'string' ? item : (item && item.text) || '')).join('')
  if (typeof value === 'object') return String(value.text || value.name || '')
  return String(value)
}

let remoteListChain = Promise.resolve()

export function listRemote(baseToken, table) {
  const runTask = () => listRemoteUnlocked(baseToken, table)
  const next = remoteListChain.catch(() => {}).then(runTask)
  remoteListChain = next
  return next
}

async function cleanupRemoteTempFiles(file) {
  await Promise.all([
    fs.rm(file, { force: true }).catch(() => {}),
    fs.rm(file + '.manifest.json', { force: true }).catch(() => {}),
    fs.rm(file.replace(/\.ndjson$/, '.manifest.json'), { force: true }).catch(() => {}),
  ])
}

async function listRemoteUnlocked(baseToken, table) {
  await fs.mkdir(dataDir(), { recursive: true })
  const file = path.join(dataDir(), 'remote.ndjson')
  const records = []
  let offset = 0
  let revision
  let pages = 0
  try {
    while (true) {
      pages += 1
      if (pages > MAX_REMOTE_PAGES) {
        return { ok: false, message: '远端记录分页次数超过上限，已中止同步' }
      }
      const args = [
        'base', '+record-list',
        '--base-token', baseToken,
        '--table-id', table.tableId,
        '--format', 'ndjson',
        '--output', './remote.ndjson',
        '--overwrite',
        '--as', 'user',
      ]
      if (offset) args.push('--offset', String(offset))
      await cleanupRemoteTempFiles(file)
      const result = await runCli(args, { timeoutMs: 60000 })
      if (!result.ok) {
        const parsed = parseJson(result.stdout)
        const message = (parsed && parsed.error && parsed.error.message) || result.stderr || '读取记录失败'
        return { ok: false, message: String(message).trim().slice(0, 400) }
      }
      const summary = parseJson(result.stdout)
      if (!result.stdout.trim() || !summary) {
        return { ok: false, message: '远端记录摘要缺失或无法解析，已中止同步' }
      }
      let text = ''
      try { text = await fs.readFile(file, 'utf8') } catch (_) {}
      let manifest = null
      for (const manifestPath of [file + '.manifest.json', file.replace(/\.ndjson$/, '.manifest.json')]) {
        try {
          manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'))
          break
        } catch (_) {}
      }
      const lines = text.split('\n')
      let pageRecords = 0
      for (let lineNumber = 0; lineNumber < lines.length; lineNumber += 1) {
        const trimmed = lines[lineNumber].trim()
        if (!trimmed) continue
        pageRecords += 1
        const row = parseJson(trimmed)
        if (!row || typeof row !== 'object' || Array.isArray(row)) {
          return {
            ok: false,
            message: '远端记录 NDJSON 不完整：第 ' + (lineNumber + 1) + ' 行无法解析',
          }
        }
        const fields = recordFields(row)
        const id = textOf(fields['提示词ID']).trim()
        if (!id) {
          return {
            ok: false,
            message: '远端记录缺少提示词ID：第 ' + (lineNumber + 1) + ' 行，已中止同步',
          }
        }
        records.push({
          recordId: String(row.record_id || row.id || ''),
          id,
          title: textOf(fields['标题']),
          content: textOf(fields['正文']),
          category: table.authoritativeCategory ? table.categoryName : textOf(fields['分类']),
          tags: textOf(fields['标签']).split(/[,，]/).map((t) => t.trim()).filter(Boolean),
          pinned: Boolean(fields['置顶']),
          updatedAt: Number(textOf(fields['更新时间'])) || 0,
          deleted: Boolean(fields['已删除']),
          tableId: table.tableId,
          authoritativeCategory: Boolean(table.authoritativeCategory),
        })
      }
      const count = Number(deepFind(summary, ['records_count']))
      if (!Number.isInteger(count) || count !== pageRecords) {
        return { ok: false, message: '远端记录数量和 NDJSON 内容不一致，已中止同步' }
      }
      const hasMore = deepFind(summary, ['has_more'])
      if (typeof hasMore !== 'boolean') {
        return { ok: false, message: '远端记录摘要缺少分页状态，已中止同步' }
      }
      if (offset > 0 || hasMore) {
        const manifestCount = Number(deepFind(manifest || {}, ['records_count']))
        const manifestHasMore = deepFind(manifest || {}, ['has_more'])
        const pageRevision = deepFind(manifest || {}, ['rev'])
        if (!manifest || manifestCount !== pageRecords || typeof manifestHasMore !== 'boolean'
          || manifestHasMore !== hasMore || pageRevision === undefined) {
          return { ok: false, message: '远端记录 manifest 不完整，已中止同步' }
        }
        if (revision === undefined) revision = pageRevision
        if (String(pageRevision) !== String(revision)) {
          return { ok: false, message: '远端记录在分页读取期间发生变化，请重试同步' }
        }
      }
      if (!hasMore) break
      const nextOffset = Number(deepFind(summary, ['next_offset']))
      if (!Number.isInteger(nextOffset) || nextOffset <= offset) {
        return { ok: false, message: '远端记录分页位置无效，已中止同步' }
      }
      offset = nextOffset
    }
    return { ok: true, records }
  } finally {
    await cleanupRemoteTempFiles(file)
  }
}

export async function deleteRemoteTables(baseToken, tables) {
  for (const table of tables) {
    const result = await runCli([
      'base', '+table-delete',
      '--base-token', baseToken,
      '--table-id', table.tableId,
      '--yes',
      '--as', 'user',
      '--format', 'json',
    ], { timeoutMs: 40000 })
    if (!result.ok) {
      const parsed = parseJson(result.stdout) || {}
      const message = (parsed.error && parsed.error.message) || result.stderr || '删除旧数据表失败'
      return { ok: false, message: '删除旧表失败：' + String(message).trim().slice(0, 300) }
    }
  }
  return { ok: true }
}

export async function searchRemoteBases(query = '飞书云词库') {
  const keyword = String(query || '').trim().slice(0, 30) || '飞书云词库'
  const result = await runCli([
    'drive', '+search',
    '--query', keyword,
    '--doc-types', 'bitable',
    '--only-title',
    '--page-size', '10',
    '--as', 'user',
    '--format', 'json',
  ], { timeoutMs: 20000 })
  if (!result.ok) {
    const parsed = parseJson(result.stdout) || {}
    const message = (parsed.error && parsed.error.message) || result.stderr || '搜索云文档失败'
    return { ok: false, matches: [], message: String(message).trim().slice(0, 300) }
  }
  const parsed = parseJson(result.stdout) || {}
  const rawList = deepFind(parsed, ['docs_entities', 'items', 'files', 'entities'])
  const items = Array.isArray(rawList) ? rawList : (Array.isArray(parsed) ? parsed : [])
  const matches = []
  const seen = new Set()
  for (const item of items) {
    if (!item || typeof item !== 'object') continue
    const token = String(item.token || item.obj_token || item.base_token || item.app_token || '').trim()
    if (!token || seen.has(token)) continue
    const docType = String(item.docs_type || item.doc_type || item.type || 'bitable').toLowerCase()
    if (docType && docType !== 'bitable' && docType !== 'base') continue
    const title = String(item.title || item.name || '').trim()
    if (!title || !title.toLowerCase().includes(keyword.toLowerCase())) continue
    seen.add(token)
    const rawUrl = String(item.url || '').trim()
    const url = /^https?:\/\//i.test(rawUrl)
      ? rawUrl
      : ('https://feishu.cn/base/' + encodeURIComponent(token))
    matches.push({
      token,
      title,
      url,
      updatedAt: Number(item.edit_time || item.update_time || item.updated_at || 0) || 0,
    })
  }
  matches.sort((a, b) => {
    const aExact = a.title === keyword ? 1 : 0
    const bExact = b.title === keyword ? 1 : 0
    if (aExact !== bExact) return bExact - aExact
    return (b.updatedAt || 0) - (a.updatedAt || 0)
  })
  return { ok: true, matches }
}

