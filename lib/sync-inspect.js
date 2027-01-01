import {
  appendSyncLog,
  backupStoreForOverwrite,
  newId,
  newNoteCategoryId,
  saveStore,
} from './store.js'
import {
  FIELDS,
  listBaseTables,
  listRemote,
  listTableFields,
  NOTE_FIELDS,
} from './lark-cli.js'
import {
  NOTES_TABLE_KEY,
  NOTES_TABLE_NAME,
  UNCATEGORIZED_TABLE_KEY,
  UNCATEGORIZED_TABLE_NAME,
} from './sync-reconcile.js'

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
  await saveStore({ backup: false })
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
