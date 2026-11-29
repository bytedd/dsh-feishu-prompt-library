/**
 * Feishu Prompt Library — host half.
 *
 * Owns the local store (~/.dsh/feishu-prompt-library/store.json) and mirrors it into a
 * Feishu Base through lark-cli. Serves a small same-origin JSON API under
 * /feishu-prompt-library/api that the browser half calls.
 */
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'
import {
  claimDraft,
  createDraft,
  latestDraft,
  parseExactPrompt,
  pendingSummary,
} from './import-drafts.js'
import { analyzeImportSource } from './import-analysis.js'

export const name = 'feishu-prompt-library'
export const inject = ['webServer']

const API_PREFIX = '/feishu-prompt-library/api'
const SYNC_BATCH_SIZE = 200
export const MAX_API_BODY_BYTES = 20 * 1024 * 1024
const FIELDS = [
  { name: '标题', type: 'text' },
  { name: '正文', type: 'text' },
  { name: '分类', type: 'text' },
  { name: '标签', type: 'text' },
  { name: '提示词ID', type: 'text' },
  { name: '更新时间', type: 'text' },
  { name: '已删除', type: 'checkbox' },
]
const DEFAULT_CATEGORIES = [
  { id: 'cat-design', name: '设计', order: 0 },
  { id: 'cat-stock', name: '股票', order: 1 },
  { id: 'cat-writing', name: '写作', order: 2 },
  { id: 'cat-dev', name: '研发', order: 3 },
]
export const BACKUP_LIMIT = 3

function homeDir() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
}

function dataDir() {
  return path.join(homeDir(), 'feishu-prompt-library')
}

function legacyDataDir() {
  return path.join(homeDir(), 'prompt-vault')
}

function storePath() {
  return path.join(dataDir(), 'store.json')
}

function backupConfigPath() {
  return path.join(dataDir(), 'backup-config.json')
}

function defaultBackupDir() {
  return path.join(dataDir(), 'backups')
}

function backupDir() {
  return configuredBackupDir || defaultBackupDir()
}

function newId() {
  return 'pv' + crypto.randomBytes(6).toString('hex')
}

function defaultStore() {
  return {
    version: 1,
    revision: 0,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    prompts: [],
    settings: { autoSync: true, copyMode: 'content', backupDir: '' },
    remote: { baseToken: '', tableId: '', url: '', lastSyncedAt: 0, lastError: '' },
  }
}

let store = null
let storeLoading = null
let quarantinedStoreHash = ''
let backupSequence = 0
let configuredBackupDir = ''
let backupConfigLoading = null

function storeHash(text) {
  return crypto.createHash('sha256').update(String(text || '')).digest('hex')
}

async function backupPaths(directory = backupDir()) {
  try {
    const names = await fs.readdir(directory)
    return names
      .filter((name) => /^store\..+\.json$/.test(name))
      .sort()
      .reverse()
      .map((name) => path.join(directory, name))
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
}

async function pruneBackups(directory = backupDir()) {
  const paths = await backupPaths(directory)
  await Promise.all(paths.slice(BACKUP_LIMIT).map((backupPath) => fs.rm(backupPath, { force: true })))
}

function resolveBackupDirectory(value) {
  const text = String(value || '').trim()
  if (!text) return ''
  let expanded = text
  if (text === '~') expanded = os.homedir()
  else if (text.startsWith('~/') || text.startsWith('~\\')) expanded = path.join(os.homedir(), text.slice(2))
  if (!path.isAbsolute(expanded)) throw new Error('备份目录必须是绝对路径，或以 ~/ 开头')
  return path.normalize(expanded)
}

async function ensureWritableDirectory(directory) {
  await fs.mkdir(directory, { recursive: true })
  const testFile = path.join(directory, `.write-test-${process.pid}-${Date.now()}`)
  await fs.writeFile(testFile, 'ok', 'utf8')
  await fs.rm(testFile, { force: true })
}

async function loadBackupConfig() {
  if (backupConfigLoading) return backupConfigLoading
  backupConfigLoading = (async () => {
    try {
      const parsed = JSON.parse(await fs.readFile(backupConfigPath(), 'utf8'))
      const configured = resolveBackupDirectory(parsed.backupDir)
      if (configured) {
        await ensureWritableDirectory(configured)
        configuredBackupDir = configured
      }
    } catch (error) {
      if (error && error.code !== 'ENOENT') {
        console.warn('[feishu-prompt-library] cannot use backup directory:', error.message)
      }
      configuredBackupDir = ''
    }
  })()
  return backupConfigLoading
}

async function persistBackupConfig(directory) {
  await fs.mkdir(dataDir(), { recursive: true })
  const tmp = backupConfigPath() + '.tmp'
  await fs.writeFile(tmp, JSON.stringify({ backupDir: directory || '' }, null, 2), 'utf8')
  await fs.rename(tmp, backupConfigPath())
}

async function moveBackups(fromDirectory, toDirectory) {
  if (fromDirectory === toDirectory) return
  await fs.mkdir(toDirectory, { recursive: true })
  for (const source of await backupPaths(fromDirectory)) {
    let target = path.join(toDirectory, path.basename(source))
    let suffix = 1
    while (true) {
      try {
        await fs.access(target)
        target = path.join(toDirectory, `${path.basename(source)}.${suffix}`)
        suffix += 1
      } catch (_) {
        break
      }
    }
    try {
      await fs.rename(source, target)
    } catch (error) {
      if (!error || error.code !== 'EXDEV') throw error
      await fs.copyFile(source, target)
      await fs.rm(source, { force: true })
    }
  }
  await pruneBackups(toDirectory)
}

async function changeBackupDirectory(value) {
  const configured = resolveBackupDirectory(value)
  const target = configured || defaultBackupDir()
  await ensureWritableDirectory(target)
  const previous = backupDir()
  await moveBackups(previous, target)
  configuredBackupDir = configured
  await persistBackupConfig(configured)
  return { configured: Boolean(configured), dir: target }
}

async function backupCurrentStore() {
  let text
  try {
    text = await fs.readFile(storePath(), 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return ''
    throw error
  }
  let valid = false
  try {
    JSON.parse(text)
    valid = true
  } catch (_) {}
  const hash = storeHash(text)
  if (!valid && quarantinedStoreHash === hash) return ''
  await fs.mkdir(backupDir(), { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  backupSequence += 1
  const sequence = String(backupSequence).padStart(6, '0')
  const backupPath = path.join(backupDir(), `store.${stamp}-${process.pid}-${sequence}.json`)
  await fs.writeFile(backupPath, text, 'utf8')
  if (!valid) quarantinedStoreHash = hash
  await pruneBackups()
  return backupPath
}

async function newestValidBackup() {
  for (const backupPath of await backupPaths()) {
    try {
      const parsed = JSON.parse(await fs.readFile(backupPath, 'utf8'))
      return { backupPath, value: normalizeStore(parsed) }
    } catch (_) {
      /* Try the next newest backup. */
    }
  }
  return null
}

async function writeStoreFile() {
  await fs.mkdir(dataDir(), { recursive: true })
  const tmp = storePath() + '.tmp'
  await fs.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8')
  await fs.rename(tmp, storePath())
}

function normalizeStore(raw) {
  const base = defaultStore()
  if (!raw || typeof raw !== 'object') return base
  return {
    version: 1,
    revision: Number(raw.revision) || 0,
    categories: Array.isArray(raw.categories) ? raw.categories : base.categories,
    prompts: Array.isArray(raw.prompts) ? raw.prompts : [],
    settings: { ...base.settings, ...(raw.settings || {}) },
    remote: { ...base.remote, ...(raw.remote || {}) },
  }
}

async function loadStore() {
  await loadBackupConfig()
  if (store) return store
  if (!storeLoading) {
    storeLoading = (async () => {
      try {
        const text = await fs.readFile(storePath(), 'utf8')
        store = normalizeStore(JSON.parse(text))
      } catch (error) {
        if (error && error.code === 'ENOENT') {
          try {
            const legacyText = await fs.readFile(path.join(legacyDataDir(), 'store.json'), 'utf8')
            store = normalizeStore(JSON.parse(legacyText))
            await fs.mkdir(dataDir(), { recursive: true })
            await fs.writeFile(storePath(), JSON.stringify(store, null, 2), 'utf8')
          } catch (_legacyError) {
            store = defaultStore()
          }
        } else {
          console.warn('[feishu-prompt-library] cannot read store:', error.message)
          try {
            await backupCurrentStore()
            const recovered = await newestValidBackup()
            if (recovered) {
              store = recovered.value
              await writeStoreFile()
              console.warn('[feishu-prompt-library] restored store from', recovered.backupPath)
            } else {
              store = defaultStore()
            }
          } catch (recoveryError) {
            console.warn('[feishu-prompt-library] cannot recover store:', recoveryError.message)
            store = defaultStore()
          }
        }
      }
      return store
    })()
  }
  return storeLoading
}

let writeChain = Promise.resolve()

function saveStore() {
  writeChain = writeChain.catch(() => {}).then(async () => {
    await backupCurrentStore()
    store.revision = (store.revision || 0) + 1
    await writeStoreFile()
  })
  return writeChain
}

/* ------------------------------------------------------------------ lark-cli */

const CLIENT_ENV = {
  LARKSUITE_CLI_NO_UPDATE_NOTIFIER: '1',
  LARKSUITE_CLI_NO_SKILLS_NOTIFIER: '1',
}

export function buildCliCandidateList(options) {
  const config = options || {}
  const platform = config.platform || process.platform
  const env = config.env || process.env
  const home = config.home || os.homedir()
  const isWindows = platform === 'win32'
  const pathApi = isWindows ? path.win32 : path.posix
  const binaryNames = isWindows
    ? ['lark-cli.exe']
    : ['lark-cli']
  const list = []
  if (env.FEISHU_PROMPT_LIBRARY_CLI) list.push(env.FEISHU_PROMPT_LIBRARY_CLI)
  if (env.FEISHU_PROMPT_VAULT_CLI) list.push(env.FEISHU_PROMPT_VAULT_CLI)
  if (env.PROMPT_VAULT_PRO_CLI) list.push(env.PROMPT_VAULT_PRO_CLI)
  if (env.PROMPT_VAULT_CLI) list.push(env.PROMPT_VAULT_CLI)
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

function cliCandidates() {
  return buildCliCandidateList()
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
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (result) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(result)
    }
    const timer = setTimeout(() => {
      try { child.kill('SIGKILL') } catch (_) {}
      finish({ ok: false, code: -1, timedOut: true, stdout, stderr: stderr + '\ntimeout' })
    }, timeoutMs)
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', (error) => {
      finish({ ok: false, missing: error && error.code === 'ENOENT', code: -1, stdout, stderr: String(error && error.message) })
    })
    child.on('close', (code) => {
      finish({ ok: code === 0, code, stdout, stderr })
    })
  })
}

async function runCli(args, options) {
  let last = null
  for (const bin of cliCandidates()) {
    const result = await run(bin, args, options)
    if (result.missing) { last = result; continue }
    return { ...result, bin }
  }
  return { ...(last || {}), ok: false, missing: true, code: -1, stdout: '', stderr: 'lark-cli not found' }
}

function parseJson(text) {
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

function deepFind(object, keys, depth) {
  const limit = typeof depth === 'number' ? depth : 6
  if (!object || limit < 0) return undefined
  if (typeof object !== 'object') return undefined
  for (const key of keys) {
    if (object[key] !== undefined && object[key] !== null && object[key] !== '') return object[key]
  }
  for (const value of Object.values(object)) {
    if (value && typeof value === 'object') {
      const found = deepFind(value, keys, limit - 1)
      if (found !== undefined) return found
    }
  }
  return undefined
}

let larkCache = { at: 0, value: null }

async function detectLark(force) {
  const now = Date.now()
  if (!force && larkCache.value && now - larkCache.at < 15000) return larkCache.value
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
    checkedAt: now,
  }
  if (!installed) {
    state.detail = version.stderr || 'lark-cli not found'
    larkCache = { at: now, value: state }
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
  larkCache = { at: now, value: state }
  return state
}

/* --------------------------------------------------------------- Feishu Base */

async function resolveBase(url) {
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

async function ensureFields(baseToken, tableId) {
  const listed = await runCli(['base', '+field-list', '--base-token', baseToken, '--table-id', tableId, '--as', 'user', '--format', 'json'], { timeoutMs: 25000 })
  if (!listed.ok) {
    const failed = parseJson(listed.stdout)
    const message = (failed && failed.error && failed.error.message) || listed.stderr || '读取字段失败'
    return { ok: false, message: '读取字段失败：' + String(message).trim().slice(0, 400) }
  }
  const parsed = parseJson(listed.stdout) || {}
  const items = deepFind(parsed, ['items', 'fields', 'field_list'])
  const existing = new Set((Array.isArray(items) ? items : []).map((f) => f && (f.field_name || f.name)).filter(Boolean))
  const missing = FIELDS.filter((f) => !existing.has(f.name))
  if (!missing.length) return { ok: true, created: 0 }
  const created = await runCli(['base', '+field-create', '--base-token', baseToken, '--table-id', tableId, '--json', JSON.stringify(missing), '--as', 'user'], { timeoutMs: 30000 })
  if (!created.ok) {
    return { ok: false, message: '创建字段失败：' + String(created.stderr || created.stdout || '').trim().slice(0, 400) }
  }
  return { ok: true, created: missing.length }
}

async function createBase() {
  const result = await runCli([
    'base', '+base-create',
    '--name', '飞书云词库',
    '--table-name', '提示词',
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
  return { ok: true, baseToken: String(baseToken), tableId: String(tableId || ''), url: String(url || '') }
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

async function listRemote() {
  await fs.mkdir(dataDir(), { recursive: true })
  const result = await runCli([
    'base', '+record-list',
    '--base-token', store.remote.baseToken,
    '--table-id', store.remote.tableId,
    '--format', 'ndjson',
    '--output', './remote.ndjson',
    '--overwrite',
    '--as', 'user',
  ], { timeoutMs: 60000 })
  if (!result.ok) {
    const parsed = parseJson(result.stdout)
    const message = (parsed && parsed.error && parsed.error.message) || result.stderr || '读取记录失败'
    return { ok: false, message: String(message).trim().slice(0, 400) }
  }
  const file = path.join(dataDir(), 'remote.ndjson')
  let text = ''
  try { text = await fs.readFile(file, 'utf8') } catch (_) {}
  const records = []
  for (const line of text.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed) continue
    const row = parseJson(trimmed)
    if (!row) continue
    const fields = recordFields(row)
    const id = textOf(fields['提示词ID']).trim()
    if (!id) continue
    records.push({
      recordId: String(row.record_id || row.id || ''),
      id,
      title: textOf(fields['标题']),
      content: textOf(fields['正文']),
      category: textOf(fields['分类']),
      tags: textOf(fields['标签']).split(/[,，]/).map((t) => t.trim()).filter(Boolean),
      updatedAt: Number(textOf(fields['更新时间'])) || 0,
      deleted: Boolean(fields['已删除']),
    })
  }
  return { ok: true, records }
}

function findCategory(name) {
  const wanted = String(name || '').trim()
  if (!wanted) return ''
  let found = store.categories.find((c) => c.name === wanted)
  if (!found) {
    found = { id: newId(), name: wanted, order: store.categories.length }
    store.categories.push(found)
  }
  return found.id
}

function pullRemote(records) {
  let changed = 0
  let deleted = 0
  const activeRecords = records.filter((record) => !record.deleted)
  const activeById = new Map(activeRecords.map((record) => [record.id, record]))
  if (activeRecords.length) {
    const before = store.prompts.length
    store.prompts = store.prompts.filter((prompt) => {
      if (prompt.deletedAt || !prompt.remoteId) return true
      return activeById.has(prompt.id)
    })
    deleted += before - store.prompts.length
  }
  for (const record of activeRecords) {
    const local = store.prompts.find((p) => p.id === record.id)
    if (!local) {
      store.prompts.push({
        id: record.id,
        title: record.title || '未命名',
        content: record.content || '',
        categoryId: findCategory(record.category),
        tags: record.tags,
        createdAt: record.updatedAt || Date.now(),
        updatedAt: record.updatedAt || Date.now(),
        remoteId: record.recordId,
      })
      changed += 1
      continue
    }
    if (record.recordId) local.remoteId = record.recordId
    if (record.updatedAt > (local.updatedAt || 0)) {
      local.title = record.title || local.title
      local.content = record.content || local.content
      local.categoryId = findCategory(record.category) || local.categoryId
      local.tags = record.tags
      local.updatedAt = record.updatedAt
      changed += 1
    }
  }
  return { changed, deleted }
}

function remotePayload(prompt) {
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

async function pushRemote(records) {
  const byId = new Map()
  for (const record of records) byId.set(record.id, record)
  const creates = []
  const updates = {}
  let touched = 0
  for (const prompt of store.prompts) {
    if (prompt.deletedAt) continue
    const remote = byId.get(prompt.id)
    if (!remote) {
      creates.push(remotePayload(prompt))
      touched += 1
      continue
    }
    if (!prompt.remoteId && remote.recordId) prompt.remoteId = remote.recordId
    if (remote.deleted && remote.recordId) {
      updates[remote.recordId] = remotePayload(prompt)
      touched += 1
      continue
    }
    if ((prompt.updatedAt || 0) > (remote.updatedAt || 0) && prompt.remoteId) {
      updates[prompt.remoteId] = remotePayload(prompt)
      touched += 1
    }
  }
  let createdCount = 0
  for (let offset = 0; offset < creates.length; offset += SYNC_BATCH_SIZE) {
    const chunk = creates.slice(offset, offset + SYNC_BATCH_SIZE)
    const result = await runCli([
      'base', '+record-batch-create',
      '--base-token', store.remote.baseToken,
      '--table-id', store.remote.tableId,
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
        if (prompt && id) prompt.remoteId = typeof id === 'string' ? id : ((id && (id.record_id || id.id)) || '')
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
      '--table-id', store.remote.tableId,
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

async function removeRemote(recordIds) {
  if (!recordIds.length) return { ok: true }
  const args = ['base', '+record-delete', '--base-token', store.remote.baseToken, '--table-id', store.remote.tableId]
  for (const id of recordIds) args.push('--record-id', id)
  args.push('--yes', '--as', 'user')
  const result = await runCli(args, { timeoutMs: 40000 })
  return { ok: result.ok, message: result.ok ? '' : String(result.stderr || '').slice(0, 300) }
}

let syncing = false

async function syncNow() {
  await loadStore()
  if (!store.remote.baseToken || !store.remote.tableId) {
    return { ok: false, message: '还没有关联多维表格' }
  }
  const lark = await detectLark()
  if (!lark.installed) return { ok: false, message: '未安装 lark-cli' }
  if (!lark.loggedIn) return { ok: false, message: '飞书登录已失效，请先授权' }
  if (syncing) return { ok: false, message: '正在同步中' }
  syncing = true
  try {
    let remote = await listRemote()
    let recreated = false
    if (!remote.ok && isRemoteDeletedMessage(remote.message)) {
      const replacement = await createBase()
      if (!replacement.ok || !replacement.baseToken || !replacement.tableId) {
        const reason = replacement.message || '新表缺少 Base token 或数据表 ID'
        store.remote.lastError = '远程飞书文档已删除，自动重建失败：' + reason
        await saveStore()
        return { ok: false, message: store.remote.lastError }
      }
      store.remote.baseToken = replacement.baseToken
      store.remote.tableId = replacement.tableId
      store.remote.url = replacement.url || ('https://feishu.cn/base/' + encodeURIComponent(replacement.baseToken))
      store.remote.lastSyncedAt = 0
      store.remote.lastError = ''
      for (const prompt of store.prompts) prompt.remoteId = ''
      await saveStore()
      remote = await listRemote()
      recreated = true
    }
    if (!remote.ok) {
      store.remote.lastError = remote.message
      await saveStore()
      return { ok: false, message: remote.message }
    }
    const pulled = pullRemote(remote.records)
    const pushed = await pushRemote(remote.records)
    if (!pushed.ok) {
      store.remote.lastError = pushed.message
      await saveStore()
      return { ok: false, message: pushed.message }
    }
    let latestRecords = remote.records
    if (pushed.created) {
      const again = await listRemote()
      if (again.ok) {
        latestRecords = again.records
        const byId = new Map()
        for (const record of again.records) byId.set(record.id, record)
        for (const prompt of store.prompts) {
          const record = byId.get(prompt.id)
          if (record && record.recordId) prompt.remoteId = record.recordId
        }
      }
    }
    const remoteById = new Map()
    for (const record of latestRecords) remoteById.set(record.id, record)
    const removals = []
    for (const prompt of store.prompts) {
      if (!prompt.deletedAt) continue
      const recordId = prompt.remoteId || (remoteById.get(prompt.id) || {}).recordId
      if (recordId) removals.push(recordId)
    }
    if (removals.length) {
      const removed = await removeRemote(removals)
      if (!removed.ok) {
        store.remote.lastError = removed.message || '删除远端记录失败'
        await saveStore()
        return { ok: false, message: store.remote.lastError }
      }
    }
    store.prompts = store.prompts.filter((p) => !p.deletedAt)
    store.remote.lastSyncedAt = Date.now()
    store.remote.lastError = ''
    await saveStore()
    return { ok: true, pulled: pulled.changed, deleted: pulled.deleted, pushed: pushed.touched, created: pushed.created, recreated }
  } catch (error) {
    store.remote.lastError = String((error && error.message) || error)
    await saveStore()
    return { ok: false, message: store.remote.lastError }
  } finally {
    syncing = false
  }
}

let syncTimer = null
const CLIENT_ACTIVE_TTL_MS = 25_000
const clientActivityLeases = new Map()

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

function scheduleSync() {
  if (!store || !store.settings.autoSync) return
  if (!store.remote.baseToken) return
  if (!clientIsActive()) return
  if (syncTimer) clearTimeout(syncTimer)
  syncTimer = setTimeout(() => {
    syncTimer = null
    if (!clientIsActive()) return
    syncNow().catch(() => {})
  }, 1200)
}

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
  if (!origin) return !mutation
  try {
    return new URL(origin).host === new URL(request.url).host
  } catch (_) {
    return false
  }
}

async function readJson(request, maxBytes = MAX_API_BODY_BYTES) {
  const text = await request.text()
  if (!text) return {}
  if (Buffer.byteLength(text, 'utf8') > maxBytes) {
    const error = new Error('请求内容过大，超过服务端限制')
    error.status = 413
    throw error
  }
  return JSON.parse(text)
}

function snapshot() {
  const lark = larkCache.value || {
    installed: false,
    loggedIn: false,
    configured: false,
    checking: true,
    version: '',
    userName: '',
    detail: '',
    checkedAt: 0,
  }
  return {
    revision: store.revision,
    categories: [...store.categories].sort((a, b) => (a.order || 0) - (b.order || 0)),
    prompts: store.prompts.filter((p) => !p.deletedAt),
    settings: store.settings,
    backup: {
      configured: Boolean(configuredBackupDir),
      dir: backupDir(),
    },
    remote: {
      linked: Boolean(store.remote.baseToken && store.remote.tableId),
      url: store.remote.url,
      baseToken: store.remote.baseToken,
      tableId: store.remote.tableId,
      lastSyncedAt: store.remote.lastSyncedAt,
      lastError: store.remote.lastError,
      syncing,
    },
    lark,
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
  return () => {
    disposeExact()
    disposeOrganize()
  }
}

let hostLlm = null

function fallbackTitle(content) {
  const first = String(content || '').split('\n').map((line) => line.trim()).find(Boolean) || '未命名提示词'
  const cleaned = first.replace(/^[#>\-\*\d.、\s]+/, '').replace(/[。！？!?:：；;，,]+$/, '')
  const short = cleaned.slice(0, 18)
  return short || '未命名提示词'
}

let titleDebug = null

async function generateTitle(content) {
  const text = String(content || '').trim().slice(0, 2000)
  if (!text) return { title: '未命名提示词', source: 'fallback' }
  const llm = hostLlm
  titleDebug = { hasLlm: Boolean(llm), stream: Boolean(llm && typeof llm.stream === 'function'), providers: null, provider: '', model: '', error: '' }
  if (llm && typeof llm.stream === 'function') {
    try {
      const providers = typeof llm.listProviders === 'function' ? await llm.listProviders() : []
      const ids = (Array.isArray(providers) ? providers : []).map((p) => (typeof p === 'string' ? p : (p && (p.id || p.provider)) || '')).filter(Boolean)
      titleDebug.providers = ids
      let provider = ''
      let model = ''
      for (const id of ids) {
        try {
          const models = typeof llm.listModels === 'function' ? await llm.listModels(id) : []
          const list = Array.isArray(models) ? models : []
          const item = list[0]
          const found = typeof item === 'string' ? item : (item && (item.id || item.model)) || ''
          if (found) {
            provider = id
            model = found
            titleDebug.models = list.slice(0, 3).map((m) => (typeof m === 'string' ? m : (m && (m.id || m.model)) || '?'))
            break
          }
        } catch (_providerFailure) {
          /* try the next provider */
        }
      }
      if (!model && ids.length) {
        provider = ids.indexOf('deepseek-account') >= 0 ? 'deepseek-account' : ids[0]
        model = 'deepseek-flash'
        titleDebug.models = ['(assumed) deepseek-flash']
      }
      titleDebug.provider = provider
      titleDebug.model = model
      if (provider && model) {
        const prompt = '为下面这段提示词起一个不超过 12 个汉字的中文标题，只输出标题本身，不要引号、不要句号。\n\n' + text
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 15000)
        let output = ''
        const seen = []
        try {
          const stream = llm.stream({
            provider,
            model,
            messages: [{ role: 'user', content: [{ type: 'text', text: prompt }] }],
            maxTokens: 1200,
            signal: controller.signal,
          })
          for await (const chunk of stream) {
            if (!chunk) continue
            if (seen.length < 8) seen.push(String(chunk.type || '?'))
            const delta = chunk.text || chunk.delta || (chunk.content && chunk.content.text) || ''
            if (delta && (chunk.type === 'text-delta' || chunk.type === 'text' || chunk.type === 'content-delta')) output += delta
            if (output.length > 40) break
          }
        } finally {
          titleDebug.chunks = seen
          titleDebug.output = output.slice(0, 60)
          clearTimeout(timer)
        }
        const title = output.replace(/[\n"“”『』《》]/g, '').replace(/^标题[:：\s]*/, '').trim().slice(0, 20)
        if (title) return { title, source: 'ai' }
      }
    } catch (failure) {
      titleDebug.error = String((failure && failure.message) || failure)
    }
  }
  return { title: fallbackTitle(text), source: 'fallback' }
}

export async function handle(request) {
  const url = new URL(request.url)
  const route = url.pathname.slice(API_PREFIX.length) || '/'
  const method = request.method.toUpperCase()
  await loadStore()

  if (route === '/import/pending' && method === 'GET') {
    return jsonResponse({ ok: true, pending: pendingSummary(latestDraft()) })
  }

  const claimMatch = /^\/import\/pending\/([^/]+)\/claim$/.exec(route)
  if (claimMatch && method === 'POST') {
    const draft = claimDraft(decodeURIComponent(claimMatch[1]))
    if (!draft) return jsonResponse({ ok: false, message: '待处理内容已失效，请重新发起' }, 404)
    return jsonResponse({ ok: true, draft })
  }

  if (route === '/import/analyze' && method === 'POST') {
    const body = await readJson(request)
    if (!body.source || typeof body.source !== 'object') {
      return jsonResponse({ ok: false, message: '缺少要整理的数据源' }, 400)
    }
    try {
      const draft = await analyzeImportSource({
        source: body.source,
        instruction: body.instruction,
        categories: store.categories,
        llm: hostLlm,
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
    return jsonResponse({ ok: true, active: clientIsActive(), autoSync: store.settings.autoSync })
  }

  if (route === '/state' && method === 'GET') {
    return jsonResponse(snapshot())
  }

  if (route === '/lark/status' && (method === 'GET' || method === 'POST')) {
    await detectLark(url.searchParams.get('force') === '1')
    return jsonResponse({ ok: true, lark: larkCache.value, state: snapshot() })
  }

  if (route === '/prompt' && method === 'POST') {
    const body = await readJson(request)
    const input = body.prompt || {}
    const now = Date.now()
    let prompt = input.id ? store.prompts.find((p) => p.id === input.id) : null
    if (!prompt) {
      prompt = { id: input.id || newId(), createdAt: now, remoteId: '', tags: [] }
      store.prompts.push(prompt)
    }
    prompt.title = String(input.title || '').trim() || '未命名提示词'
    prompt.content = String(input.content || '')
    prompt.categoryId = String(input.categoryId || '')
    prompt.tags = Array.isArray(input.tags)
      ? input.tags.filter(Boolean).map(String)
      : String(input.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean)
    prompt.updatedAt = now
    delete prompt.deletedAt
    await saveStore()
    scheduleSync()
    return jsonResponse({ ok: true, prompt, state: snapshot() })
  }

  if (route === '/prompt/delete' && method === 'POST') {
    const body = await readJson(request)
    const prompt = store.prompts.find((p) => p.id === body.id)
    if (prompt) {
      prompt.deletedAt = Date.now()
      prompt.updatedAt = Date.now()
      await saveStore()
      scheduleSync()
    }
    return jsonResponse({ ok: true, state: snapshot() })
  }

  if (route === '/category' && method === 'POST') {
    const body = await readJson(request)
    if (body.action === 'create') {
      const category = { id: newId(), name: String(body.name || '').trim() || '新分类', order: store.categories.length }
      store.categories.push(category)
      await saveStore()
      return jsonResponse({ ok: true, category, state: snapshot() })
    }
    if (body.action === 'rename') {
      const category = store.categories.find((c) => c.id === body.id)
      if (category) {
        category.name = String(body.name || '').trim() || category.name
        const now = Date.now()
        for (const prompt of store.prompts) {
          if (prompt.categoryId === category.id) prompt.updatedAt = now
        }
        await saveStore()
        scheduleSync()
      }
      return jsonResponse({ ok: true, state: snapshot() })
    }
    if (body.action === 'delete') {
      store.categories = store.categories.filter((c) => c.id !== body.id)
      const now = Date.now()
      for (const prompt of store.prompts) {
        if (prompt.categoryId === body.id) {
          prompt.categoryId = ''
          prompt.updatedAt = now
        }
      }
      await saveStore()
      scheduleSync()
      return jsonResponse({ ok: true, state: snapshot() })
    }
    return jsonResponse({ ok: false, message: 'unknown action' }, 400)
  }

  if (route === '/settings' && method === 'POST') {
    const body = await readJson(request)
    if (typeof body.autoSync === 'boolean') store.settings.autoSync = body.autoSync
    if (body.copyMode === 'content' || body.copyMode === 'title+content') store.settings.copyMode = body.copyMode
    if (Object.prototype.hasOwnProperty.call(body, 'backupDir')) {
      try {
        const backup = await changeBackupDirectory(body.backupDir)
        store.settings.backupDir = backup.configured ? backup.dir : ''
      } catch (error) {
        return jsonResponse({ ok: false, message: String((error && error.message) || error) }, 400)
      }
    }
    await saveStore()
    return jsonResponse({ ok: true, state: snapshot() })
  }

  if (route === '/remote/link' && method === 'POST') {
    const body = await readJson(request)
    const lark = await detectLark(true)
    if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
    if (!lark.loggedIn) return jsonResponse({ ok: false, message: '飞书登录已失效，请先授权' }, 400)
    const resolved = await resolveBase(String(body.url || '').trim())
    if (!resolved.ok) return jsonResponse(resolved, 400)
    const fields = await ensureFields(resolved.baseToken, resolved.tableId)
    if (!fields.ok) return jsonResponse(fields, 400)
    store.remote.baseToken = resolved.baseToken
    store.remote.tableId = resolved.tableId
    store.remote.url = String(body.url || '').trim()
    store.remote.lastError = ''
    for (const prompt of store.prompts) prompt.remoteId = ''
    await saveStore()
    const synced = await syncNow()
    return jsonResponse({
      ok: synced.ok,
      message: synced.ok ? '' : (synced.message || '关联成功，但首次同步失败'),
      state: snapshot(),
      sync: synced,
    }, synced.ok ? 200 : 502)
  }

  if (route === '/remote/create' && method === 'POST') {
    const lark = await detectLark(true)
    if (!lark.installed) return jsonResponse({ ok: false, message: '未安装 lark-cli，请先安装' }, 400)
    if (!lark.loggedIn) return jsonResponse({ ok: false, message: '飞书登录已失效，请先授权' }, 400)
    const created = await createBase()
    if (!created.ok) return jsonResponse(created, 400)
    store.remote.baseToken = created.baseToken
    store.remote.tableId = created.tableId
    store.remote.url = created.url || ('https://feishu.cn/base/' + encodeURIComponent(created.baseToken))
    store.remote.lastError = ''
    for (const prompt of store.prompts) prompt.remoteId = ''
    await saveStore()
    const synced = await syncNow()
    return jsonResponse({
      ok: synced.ok,
      message: synced.ok ? '' : (synced.message || '新建成功，但首次同步失败'),
      state: snapshot(),
      sync: synced,
    }, synced.ok ? 200 : 502)
  }

  if (route === '/title' && method === 'POST') {
    const body = await readJson(request)
    const generated = await generateTitle(body.content)
    const payload = { ok: true, title: generated.title, source: generated.source }
    if (url.searchParams.get('debug') === '1') payload.debug = titleDebug
    return jsonResponse(payload)
  }

  if (route === '/sync' && method === 'POST') {
    const result = await syncNow()
    return jsonResponse({
      ok: result.ok,
      message: result.message || '',
      created: result.created || 0,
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

export async function serveNode(req, res) {
  const method = String(req.method || 'GET').toUpperCase()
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
  ctx.inject(['llm'], (scoped) => {
    hostLlm = scoped.llm
    scoped.effect(() => () => { hostLlm = null }, 'feishu-prompt-library: llm link')
  })
  if (options.cliPath && typeof options.cliPath === 'string') process.env.FEISHU_PROMPT_LIBRARY_CLI = options.cliPath
  ctx.inject(['webServer'], (scoped) => {
    scoped.effect(() => scoped.webServer.register({
      kind: 'prefix',
      path: API_PREFIX,
      handler: serveNode,
    }), 'feishu-prompt-library: api routes')
  })
  ctx.inject(['commands'], (scoped) => {
    const commands = scoped.commands
    scoped.effect(() => registerImportCommands(commands), 'feishu-prompt-library: import commands')
  })
}
