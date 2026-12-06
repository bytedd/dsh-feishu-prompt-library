import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

export const BACKUP_LIMIT = 3
export const SYNC_LOG_LIMIT = 100
export const SYNC_REASONS = new Set([
  'manual',
  'panel-open',
  'prompt-save',
  'prompt-delete',
  'category-create',
  'category-rename',
  'category-delete',
  'link',
  'create',
  'edit',
])

export const DEFAULT_CATEGORIES = [
  { id: 'cat-design', name: '设计', order: 0 },
  { id: 'cat-stock', name: '股票', order: 1 },
  { id: 'cat-writing', name: '写作', order: 2 },
  { id: 'cat-dev', name: '研发', order: 3 },
]
export const DEFAULT_CATEGORY_IDS = new Set(DEFAULT_CATEGORIES.map((c) => c.id))

export function parseTags(value) {
  const raw = Array.isArray(value)
    ? value.filter((item) => item !== null && item !== undefined).map((item) => String(item).trim())
    : String(value || '').split(/[,，]/).map((tag) => tag.trim())
  const seen = new Set()
  const unique = []
  for (const tag of raw) {
    if (!tag || seen.has(tag)) continue
    seen.add(tag)
    unique.push(tag)
  }
  return unique
}

export function homeDir() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh')
}

export function dataDir() {
  return path.join(homeDir(), 'feishu-prompt-library')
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

export function newId() {
  return 'pv' + crypto.randomBytes(6).toString('hex')
}

function defaultStore() {
  return {
    version: 1,
    revision: 0,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    prompts: [],
    settings: { autoSync: true, copyMode: 'content', backupDir: '' },
    remote: {
      baseToken: '',
      tableId: '',
      tableIds: {},
      legacyTableId: '',
      legacyTableIds: [],
      url: '',
      lastSyncedAt: 0,
      lastError: '',
      syncVersion: 0,
      syncedIds: [],
      syncTotal: 0,
      syncLog: [],
    },
  }
}

let store = null
let storeLoading = null
let quarantinedStoreHash = ''
let backupSequence = 0
let configuredBackupDir = ''
let backupConfigLoading = null
let writeChain = Promise.resolve()

export function backupDir() {
  return configuredBackupDir || defaultBackupDir()
}

export function isBackupConfigured() {
  return Boolean(configuredBackupDir)
}

export function getStore() {
  return store
}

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

export function buildOpenDirectoryCommand(directory, options) {
  const target = String(directory || '')
  if (!target) throw new Error('缺少要打开的目录')
  const platform = (options && options.platform) || process.platform
  if (platform === 'win32') return { command: 'explorer.exe', args: [target] }
  if (platform === 'darwin') return { command: 'open', args: [target] }
  if (platform === 'linux') return { command: 'xdg-open', args: [target] }
  throw new Error(`当前系统不支持打开目录：${platform}`)
}

export async function openDirectory(directory, options) {
  const config = options || {}
  const target = String(directory || '')
  if (!target) throw new Error('缺少要打开的目录')
  await fs.mkdir(target, { recursive: true })
  const { command, args } = buildOpenDirectoryCommand(target, config)
  const spawnImpl = config.spawn || spawn
  await new Promise((resolve, reject) => {
    let child
    try {
      child = spawnImpl(command, args, { stdio: 'ignore', windowsHide: true })
    } catch (error) {
      reject(error)
      return
    }
    const onError = (error) => reject(error)
    child.once('error', onError)
    child.once('spawn', () => {
      child.removeListener('error', onError)
      child.once('error', () => {})
      if (typeof child.unref === 'function') child.unref()
      resolve()
    })
  })
  return { dir: target }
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
  const tmp = `${backupConfigPath()}.tmp-${process.pid}-${Date.now()}`
  try {
    await fs.writeFile(tmp, JSON.stringify({ backupDir: directory || '' }, null, 2), 'utf8')
    await fs.rename(tmp, backupConfigPath())
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => {})
    throw error
  }
}

async function allBackupPaths(directory) {
  try {
    const names = await fs.readdir(directory)
    return names
      .filter((name) => /^(?:store|overwrite-backup)\..+\.json$/.test(name))
      .sort()
      .reverse()
      .map((name) => path.join(directory, name))
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
}

async function moveBackups(fromDirectory, toDirectory) {
  if (fromDirectory === toDirectory) return
  await fs.mkdir(toDirectory, { recursive: true })
  for (const source of await allBackupPaths(fromDirectory)) {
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
      if (error && error.code === 'ENOENT') continue
      if (!error || error.code !== 'EXDEV') throw error
      await fs.copyFile(source, target)
      await fs.rm(source, { force: true })
    }
  }
  await pruneBackups(toDirectory)
}

export async function changeBackupDirectory(value) {
  const configured = resolveBackupDirectory(value)
  const target = configured || defaultBackupDir()
  await ensureWritableDirectory(target)
  let result
  writeChain = writeChain.catch(() => {}).then(async () => {
    const previous = backupDir()
    await moveBackups(previous, target)
    configuredBackupDir = configured
    await persistBackupConfig(configured)
    result = { configured: Boolean(configured), dir: target }
  })
  await writeChain
  return result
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

/**
 * 覆盖前的独立备份：把当前 store.json 原样另存一份。
 * 文件名不匹配 store.*.json，因此不会被 pruneBackups 清理，也不会被自动恢复流程误用。
 * 备份失败时抛错，调用方必须放弃覆盖，保证本地数据不动。
 */
export async function backupStoreForOverwrite() {
  let text
  try {
    text = await fs.readFile(storePath(), 'utf8')
  } catch (error) {
    if (error && error.code === 'ENOENT') return ''
    throw error
  }
  await fs.mkdir(backupDir(), { recursive: true })
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  backupSequence += 1
  const sequence = String(backupSequence).padStart(6, '0')
  const backupPath = path.join(backupDir(), `overwrite-backup.${stamp}-${process.pid}-${sequence}.json`)
  await fs.writeFile(backupPath, text, 'utf8')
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
  const tmp = `${storePath()}.tmp-${process.pid}-${Date.now()}`
  try {
    await fs.writeFile(tmp, JSON.stringify(store, null, 2), 'utf8')
    await fs.rename(tmp, storePath())
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => {})
    throw error
  }
}

function normalizeSyncLog(raw) {
  if (!Array.isArray(raw)) return []
  const entries = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const at = Number(item.at) || 0
    if (at <= 0) continue
    const entry = {
      at,
      reason: typeof item.reason === 'string' && SYNC_REASONS.has(item.reason) ? item.reason : 'manual',
      ok: item.ok !== false,
      changed: item.changed === true,
      created: Math.max(0, Number(item.created) || 0),
      updated: Math.max(0, Number(item.updated) || 0),
      pulled: Math.max(0, Number(item.pulled) || 0),
      removed: Math.max(0, Number(item.removed) || 0),
      deleted: Math.max(0, Number(item.deleted) || 0),
      recreated: item.recreated === true,
      durationMs: Math.max(0, Number(item.durationMs) || 0),
    }
    if (item.ok === false) entry.error = String(item.error || '同步失败').slice(0, 200)
    entries.push(entry)
  }
  return entries.slice(-SYNC_LOG_LIMIT)
}

export function normalizeStore(raw) {
  const base = defaultStore()
  if (!raw || typeof raw !== 'object') return base
  const remote = { ...base.remote, ...(raw.remote || {}) }
  remote.tableIds = remote.tableIds && typeof remote.tableIds === 'object' ? remote.tableIds : {}
  remote.legacyTableIds = Array.isArray(remote.legacyTableIds)
    ? remote.legacyTableIds.filter(Boolean).map(String)
    : []
  remote.syncVersion = Math.max(0, Number(remote.syncVersion) || 0)
  remote.syncedIds = Array.isArray(remote.syncedIds) ? remote.syncedIds.filter(Boolean).map(String) : []
  remote.syncLog = normalizeSyncLog(remote.syncLog)
  remote.syncTotal = Math.max(Number(remote.syncTotal) || 0, remote.syncLog.length)
  return {
    version: 1,
    revision: Number(raw.revision) || 0,
    categories: Array.isArray(raw.categories)
      ? raw.categories.filter((item) => item && typeof item === 'object')
      : base.categories,
    prompts: Array.isArray(raw.prompts)
      ? raw.prompts.filter((item) => item && typeof item === 'object')
      : [],
    settings: { ...base.settings, ...(raw.settings || {}) },
    remote,
  }
}

export async function loadStore() {
  await loadBackupConfig()
  if (store) return store
  if (!storeLoading) {
    storeLoading = (async () => {
      try {
        const text = await fs.readFile(storePath(), 'utf8')
        store = normalizeStore(JSON.parse(text))
      } catch (error) {
        if (error && error.code === 'ENOENT') {
          store = defaultStore()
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

export function saveStore(options = {}) {
  const bumpRevision = options.bumpRevision !== false
  if (store && bumpRevision) {
    store.revision = (store.revision || 0) + 1
  }
  writeChain = writeChain.catch(() => {}).then(async () => {
    if (bumpRevision) await backupCurrentStore()
    await writeStoreFile()
  })
  return writeChain
}

/** Keeps at most SYNC_LOG_LIMIT entries; syncTotal counts every attempt ever recorded. */
export function appendSyncLog(entry) {
  if (!store) return
  const log = Array.isArray(store.remote.syncLog) ? store.remote.syncLog : (store.remote.syncLog = [])
  log.push(entry)
  if (log.length > SYNC_LOG_LIMIT) log.splice(0, log.length - SYNC_LOG_LIMIT)
  store.remote.syncTotal = (Number(store.remote.syncTotal) || 0) + 1
}
