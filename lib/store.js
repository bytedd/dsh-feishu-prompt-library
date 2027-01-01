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
  'note-save',
  'note-delete',
  'category-create',
  'category-rename',
  'category-delete',
  'note-category-create',
  'note-category-rename',
  'note-category-delete',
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

export function newNoteId() {
  return 'nt' + crypto.randomBytes(6).toString('hex')
}

export function newNoteCategoryId() {
  return 'nc' + crypto.randomBytes(6).toString('hex')
}

function defaultStore() {
  return {
    version: 1,
    revision: 0,
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    noteCategories: [],
    prompts: [],
    notes: [],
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
      syncedNoteIds: [],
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
let dataRevision = 0
let stateSeq = 0

export function getDataRevision() {
  return dataRevision
}

export function getStateSeq() {
  return stateSeq
}

export function bumpStateSeq() {
  stateSeq += 1
  return stateSeq
}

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

function backupPattern(prefix) {
  const escaped = String(prefix || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp(`^${escaped}\\..+\\.json$`)
}

async function backupPathsByPrefix(prefix, directory = backupDir()) {
  const pattern = backupPattern(prefix)
  try {
    const names = await fs.readdir(directory)
    return names
      .filter((name) => pattern.test(name))
      .sort()
      .reverse()
      .map((name) => path.join(directory, name))
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
}

async function backupPaths(directory = backupDir()) {
  return backupPathsByPrefix('store', directory)
}

async function pruneBackupsByPrefix(prefix, directory = backupDir()) {
  const paths = await backupPathsByPrefix(prefix, directory)
  await Promise.all(paths.slice(BACKUP_LIMIT).map((backupPath) => fs.rm(backupPath, { force: true })))
}

async function pruneBackups(directory = backupDir()) {
  await pruneBackupsByPrefix('store', directory)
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
  await writeAtomicJsonFile(backupConfigPath(), JSON.stringify({ backupDir: directory || '' }, null, 2))
}

async function allBackupPaths(directory) {
  try {
    const names = await fs.readdir(directory)
    return names
      .filter((name) => /^(?:store|overwrite-backup|remote-backup)\..+\.json$/.test(name))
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
    const basename = path.basename(source)
    const stem = basename.endsWith('.json') ? basename.slice(0, -5) : basename
    let target = path.join(toDirectory, basename)
    let suffix = 1
    while (true) {
      try {
        await fs.access(target)
        target = path.join(toDirectory, `${stem}-${suffix}.json`)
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
  await pruneBackupsByPrefix('overwrite-backup', toDirectory)
  await pruneBackupsByPrefix('remote-backup', toDirectory)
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
    bumpStateSeq()
    result = { configured: Boolean(configured), dir: target }
  })
  await writeChain
  return result
}

async function renameWithWindowsRetry(source, target) {
  const maxAttempts = process.platform === 'win32' ? 4 : 1
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      await fs.rename(source, target)
      return
    } catch (error) {
      const retryable = error && (error.code === 'EPERM' || error.code === 'EBUSY' || error.code === 'EACCES')
      if (!retryable || attempt === maxAttempts - 1) throw error
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)))
    }
  }
}

async function writeAtomicJsonFile(filePath, text) {
  const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`
  try {
    await fs.writeFile(tmp, text, 'utf8')
    await renameWithWindowsRetry(tmp, filePath)
  } catch (error) {
    await fs.rm(tmp, { force: true }).catch(() => {})
    throw error
  }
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
  await writeAtomicJsonFile(backupPath, text)
  if (!valid) quarantinedStoreHash = hash
  await pruneBackups()
  return backupPath
}

/**
 * 覆盖前的本地备份：把当前 store.json 原样另存为 overwrite-backup.*.json。
 * 与 store.*.json 独立滚动，最多保留 BACKUP_LIMIT (3) 份，不会被常规写入备份挤掉。
 * 备份失败时抛错，调用方必须放弃覆盖，保证本地数据不动。
 */
export async function backupStoreForOverwrite() {
  let resultPath = ''
  writeChain = writeChain.catch(() => {}).then(async () => {
    let text
    try {
      text = await fs.readFile(storePath(), 'utf8')
    } catch (error) {
      if (error && error.code === 'ENOENT') {
        resultPath = ''
        return
      }
      throw error
    }
    await fs.mkdir(backupDir(), { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    backupSequence += 1
    const sequence = String(backupSequence).padStart(6, '0')
    const backupPath = path.join(backupDir(), `overwrite-backup.${stamp}-${process.pid}-${sequence}.json`)
    await writeAtomicJsonFile(backupPath, text)
    await pruneBackupsByPrefix('overwrite-backup')
    resultPath = backupPath
  })
  await writeChain
  return resultPath
}

function buildRemoteBackupPayload(snapshotData) {
  const input = snapshotData || {}
  const now = Date.now()
  const rawRecords = Array.isArray(input.records) ? input.records.filter((r) => r && !r.deleted) : []
  const rawNoteRecords = Array.isArray(input.noteRecords) ? input.noteRecords.filter((r) => r && !r.deleted) : []
  const rawTables = Array.isArray(input.tables) ? input.tables : []

  const categoryByName = new Map()
  const categories = []
  const ensureCategory = (name) => {
    const clean = String(name || '').trim()
    if (!clean || clean === '未分类' || clean === '提示词' || clean === '使用手记') return ''
    let existing = categoryByName.get(clean)
    if (!existing) {
      existing = { id: newId(), name: clean, order: categories.length }
      categoryByName.set(clean, existing)
      categories.push(existing)
    }
    return existing.id
  }

  for (const table of rawTables) {
    if (table && table.name) ensureCategory(table.name)
  }

  const prompts = []
  const seenPromptIds = new Set()
  for (const record of rawRecords) {
    const id = String(record.id || newId())
    if (seenPromptIds.has(id)) continue
    seenPromptIds.add(id)
    const categoryId = ensureCategory(record.category)
    prompts.push({
      id,
      title: String(record.title || '未命名'),
      content: String(record.content || ''),
      categoryId,
      tags: parseTags(record.tags),
      createdAt: Number(record.updatedAt) || now,
      updatedAt: Number(record.updatedAt) || now,
      remoteId: String(record.recordId || ''),
      remoteTableId: String(record.tableId || ''),
    })
  }

  const noteCategoryByName = new Map()
  const noteCategories = []
  const ensureNoteCategory = (name) => {
    const clean = String(name || '').trim()
    if (!clean || clean === '未分类' || clean === '使用手记') return ''
    let existing = noteCategoryByName.get(clean)
    if (!existing) {
      existing = { id: newNoteCategoryId(), name: clean, order: noteCategories.length }
      noteCategoryByName.set(clean, existing)
      noteCategories.push(existing)
    }
    return existing.id
  }

  const notes = []
  const seenNoteIds = new Set()
  for (const record of rawNoteRecords) {
    const id = String(record.id || newNoteId())
    if (seenNoteIds.has(id)) continue
    seenNoteIds.add(id)
    notes.push({
      id,
      title: String(record.title || '').trim(),
      content: String(record.content || ''),
      categoryId: ensureNoteCategory(record.category),
      tags: parseTags(record.tags),
      pinned: Boolean(record.pinned),
      createdAt: Number(record.updatedAt) || now,
      updatedAt: Number(record.updatedAt) || now,
      remoteId: String(record.recordId || ''),
      remoteTableId: String(record.tableId || ''),
    })
  }

  return {
    version: 1,
    kind: 'remote-before-overwrite',
    createdAt: now,
    reason: String(input.reason || 'sync'),
    baseToken: String(input.baseToken || ''),
    url: String(input.url || ''),
    tableCount: rawTables.length,
    categories: categories.length ? categories : DEFAULT_CATEGORIES.map((c) => ({ ...c })),
    noteCategories,
    prompts,
    notes,
  }
}

/**
 * 写入/删除远端前的独立快照备份：把远端原有有效数据落盘为 remote-backup.*.json。
 * 与 store.*.json、overwrite-backup.*.json 独立滚动，最多保留 BACKUP_LIMIT (3) 份。
 * 备份失败时抛错，调用方必须中止远端写操作（fail-closed）。
 */
export async function backupRemoteBeforeWrite(snapshotData) {
  const payload = buildRemoteBackupPayload(snapshotData)
  let resultPath = ''
  writeChain = writeChain.catch(() => {}).then(async () => {
    await fs.mkdir(backupDir(), { recursive: true })
    const stamp = new Date().toISOString().replace(/[:.]/g, '-')
    backupSequence += 1
    const sequence = String(backupSequence).padStart(6, '0')
    const backupPath = path.join(backupDir(), `remote-backup.${stamp}-${process.pid}-${sequence}.json`)
    await writeAtomicJsonFile(backupPath, JSON.stringify(payload, null, 2))
    await pruneBackupsByPrefix('remote-backup')
    resultPath = backupPath
  })
  await writeChain
  return resultPath
}

const SNAPSHOT_FILENAME_PATTERN = /^(?:overwrite-backup|remote-backup)\.[A-Za-z0-9._-]+\.json$/

export async function listOverwriteBackups(directory = backupDir()) {
  let names
  try {
    names = await fs.readdir(directory)
  } catch (error) {
    if (error && error.code === 'ENOENT') return []
    throw error
  }
  const matched = names
    .filter((name) => SNAPSHOT_FILENAME_PATTERN.test(name))
    .sort()
    .reverse()
  const items = []
  for (const name of matched) {
    const filePath = path.join(directory, name)
    try {
      const [stat, text] = await Promise.all([fs.stat(filePath), fs.readFile(filePath, 'utf8')])
      const parsed = JSON.parse(text)
      if (!parsed || typeof parsed !== 'object') continue
      const isRemote = name.startsWith('remote-backup.')
      const prompts = Array.isArray(parsed.prompts)
        ? parsed.prompts.filter((p) => p && typeof p === 'object' && !p.deletedAt)
        : []
      const notes = Array.isArray(parsed.notes)
        ? parsed.notes.filter((n) => n && typeof n === 'object' && !n.deletedAt)
        : []
      const categories = Array.isArray(parsed.categories)
        ? parsed.categories.filter((c) => c && typeof c === 'object')
        : []
      items.push({
        id: name,
        kind: isRemote ? 'remote' : 'local',
        createdAt: Number(parsed.createdAt) || Math.round(stat.mtimeMs) || Date.now(),
        reason: String(parsed.reason || (isRemote ? 'sync' : 'overwrite')),
        promptCount: prompts.length,
        noteCount: notes.length,
        categoryCount: categories.length,
        sizeBytes: Number(stat.size) || 0,
      })
    } catch (_) {
      /* Skip unreadable or corrupted snapshot files without breaking the list. */
    }
  }
  return items.sort((a, b) => (b.createdAt - a.createdAt) || b.id.localeCompare(a.id))
}

/**
 * 从指定的 overwrite-backup.* 或 remote-backup.* 快照恢复到本地 store。
 * 恢复前会自动备份当前 store.json，并清空 restored 项的 remoteId 与 syncedIds 基线，
 * 确保仅恢复到本地而不自动推送，且用户后续手动点击「立即同步」时不会被远端反删。
 */
export async function restoreFromBackupSnapshot(filename) {
  const name = String(filename || '').trim()
  if (!SNAPSHOT_FILENAME_PATTERN.test(name)) {
    throw new Error('无效的快照文件名')
  }
  const baseDirectory = path.resolve(backupDir())
  const filePath = path.resolve(baseDirectory, name)
  if (path.dirname(filePath) !== baseDirectory) {
    throw new Error('无效的快照文件名')
  }
  let parsed
  try {
    parsed = JSON.parse(await fs.readFile(filePath, 'utf8'))
  } catch (error) {
    if (error && error.code === 'ENOENT') throw new Error('快照文件不存在或已被清理')
    throw new Error('快照文件无法解析：' + String((error && error.message) || error))
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('快照内容格式无效')
  }

  const current = await loadStore()
  const normalized = normalizeStore(parsed)
  const now = Date.now()

  const restoredCategories = normalized.categories.length
    ? normalized.categories.map((cat, index) => ({
      id: String(cat.id || newId()),
      name: String(cat.name || '未命名目录').trim() || '未命名目录',
      order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : index,
    }))
    : DEFAULT_CATEGORIES.map((c) => ({ ...c }))

  const categoryIds = new Set(restoredCategories.map((c) => c.id))
  const restoredPrompts = normalized.prompts
    .filter((p) => !p.deletedAt)
    .map((p) => ({
      id: String(p.id || newId()),
      title: String(p.title || '').trim() || '未命名提示词',
      content: String(p.content || ''),
      categoryId: p.categoryId && categoryIds.has(p.categoryId) ? p.categoryId : '',
      tags: parseTags(p.tags),
      createdAt: Number(p.createdAt) || now,
      updatedAt: now,
      remoteId: '',
      remoteTableId: '',
    }))

  const restoredNoteCategories = (normalized.noteCategories || []).map((cat, index) => ({
    id: String(cat.id || newNoteCategoryId()),
    name: String(cat.name || '未命名目录').trim() || '未命名目录',
    order: Number.isFinite(Number(cat.order)) ? Number(cat.order) : index,
  }))
  const noteCategoryIds = new Set(restoredNoteCategories.map((c) => c.id))
  const restoredNotes = (normalized.notes || [])
    .filter((n) => !n.deletedAt)
    .map((n) => ({
      id: String(n.id || newNoteId()),
      title: String(n.title || '').trim(),
      content: String(n.content || ''),
      categoryId: n.categoryId && noteCategoryIds.has(n.categoryId) ? n.categoryId : '',
      tags: parseTags(n.tags),
      pinned: Boolean(n.pinned),
      createdAt: Number(n.createdAt) || now,
      updatedAt: now,
      remoteId: '',
      remoteTableId: '',
    }))

  const backupPath = await backupStoreForOverwrite()

  current.categories = restoredCategories
  current.noteCategories = restoredNoteCategories
  current.prompts = restoredPrompts
  current.notes = restoredNotes
  current.remote = {
    ...current.remote,
    lastError: '',
    syncVersion: 0,
    syncedIds: [],
    syncedNoteIds: [],
  }
  await saveStore({ backup: false })
  return {
    ok: true,
    kind: name.startsWith('remote-backup.') ? 'remote' : 'local',
    backupPath,
    restoredPrompts: restoredPrompts.length,
    restoredNotes: restoredNotes.length,
    restoredCategories: restoredCategories.length,
  }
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
  await writeAtomicJsonFile(storePath(), JSON.stringify(store, null, 2))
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

const INLINE_TAG_IGNORE = new Set([
  'include', 'define', 'ifdef', 'ifndef', 'endif', 'pragma', 'undef', 'if', 'else', 'elif',
])

export function extractInlineTags(text) {
  const raw = String(text || '')
  const found = []
  const cleaned = raw
    .split('\n')
    .map((line) => line.replace(/(^|[ \t])#([a-zA-Z\u4e00-\u9fff][a-zA-Z0-9\u4e00-\u9fff_-]{0,23})(?=$|[ \t,，、;；])/g, (match, lead, tag) => {
      const lower = tag.toLowerCase()
      if (INLINE_TAG_IGNORE.has(lower)) return match
      if (/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(lower)) return match
      found.push(tag)
      return lead
    }).replace(/[ \t]{2,}/g, ' ').trimEnd())
    .join('\n')
    .trim()
  return {
    content: cleaned || raw.trim(),
    tags: parseTags(found),
  }
}

function normalizeCategory(item, index) {
  return {
    id: String(item.id || newId()),
    name: String(item.name || '').trim().slice(0, 80) || '未命名目录',
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
  }
}

function normalizePrompt(item) {
  const prompt = {
    id: String(item.id || newId()),
    title: String(item.title || '').trim() || '未命名提示词',
    content: item.content === null || item.content === undefined ? '' : String(item.content),
    categoryId: String(item.categoryId || ''),
    tags: parseTags(item.tags),
    createdAt: Number(item.createdAt) || 0,
    updatedAt: Number(item.updatedAt) || 0,
    remoteId: String(item.remoteId || ''),
    remoteTableId: String(item.remoteTableId || ''),
  }
  const deletedAt = Number(item.deletedAt) || 0
  if (deletedAt > 0) prompt.deletedAt = deletedAt
  return prompt
}

function normalizeNoteCategory(item, index) {
  return {
    id: String(item.id || newNoteCategoryId()),
    name: String(item.name || '').trim().slice(0, 80) || '未命名目录',
    order: Number.isFinite(Number(item.order)) ? Number(item.order) : index,
  }
}

function normalizeNote(item) {
  const note = {
    id: String(item.id || newNoteId()),
    title: String(item.title || '').trim(),
    content: String(item.content || ''),
    categoryId: String(item.categoryId || ''),
    tags: parseTags(item.tags),
    pinned: Boolean(item.pinned),
    createdAt: Number(item.createdAt) || 0,
    updatedAt: Number(item.updatedAt) || 0,
    remoteId: String(item.remoteId || ''),
    remoteTableId: String(item.remoteTableId || ''),
  }
  const deletedAt = Number(item.deletedAt) || 0
  if (deletedAt > 0) note.deletedAt = deletedAt
  return note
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
  remote.syncedIds = Array.isArray(remote.syncedIds)
    ? [...new Set(remote.syncedIds.filter(Boolean).map(String))]
    : []
  remote.syncedNoteIds = Array.isArray(remote.syncedNoteIds)
    ? [...new Set(remote.syncedNoteIds.filter(Boolean).map(String))]
    : []
  remote.syncLog = normalizeSyncLog(remote.syncLog)
  remote.syncTotal = Math.max(Number(remote.syncTotal) || 0, remote.syncLog.length)
  const seenNoteCatNames = new Set()
  const noteCategories = []
  if (Array.isArray(raw.noteCategories)) {
    for (const item of raw.noteCategories) {
      if (!item || typeof item !== 'object') continue
      const normalized = normalizeNoteCategory(item, noteCategories.length)
      if (!normalized.name || seenNoteCatNames.has(normalized.name)) continue
      seenNoteCatNames.add(normalized.name)
      noteCategories.push(normalized)
    }
  }
  const validNoteCategoryIds = new Set(noteCategories.map((c) => c.id))
  const notes = Array.isArray(raw.notes)
    ? raw.notes.filter((item) => item && typeof item === 'object').map((item) => {
      const normalized = normalizeNote(item)
      if (normalized.categoryId && !validNoteCategoryIds.has(normalized.categoryId)) {
        normalized.categoryId = ''
      }
      return normalized
    })
    : []
  const categories = Array.isArray(raw.categories)
    ? raw.categories.filter((item) => item && typeof item === 'object').map((item, index) => normalizeCategory(item, index))
    : base.categories
  const prompts = Array.isArray(raw.prompts)
    ? raw.prompts.filter((item) => item && typeof item === 'object').map((item) => normalizePrompt(item))
    : []
  return {
    version: 1,
    revision: Number(raw.revision) || 0,
    categories,
    noteCategories,
    prompts,
    notes,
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
  const bumpData = options.bumpData !== undefined ? Boolean(options.bumpData) : bumpRevision
  const backup = options.backup !== undefined ? Boolean(options.backup) : bumpData
  if (store && bumpRevision) {
    store.revision = (store.revision || 0) + 1
  }
  if (bumpData) {
    dataRevision += 1
  }
  bumpStateSeq()
  writeChain = writeChain.catch(() => {}).then(async () => {
    if (backup) await backupCurrentStore()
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
