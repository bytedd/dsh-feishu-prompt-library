import { chmod, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * Writes a stateful stand-in for lark-cli into `directory`.
 *
 * The real CLI is the only writer of the remote snapshot, so tests that assert on
 * sync results need the fake to remember what was written; otherwise post-write
 * verification would (correctly) treat every record as missing.
 */
export async function writeStatefulCli(directory, initialState) {
  const state = {
    tables: (initialState && initialState.tables) || [],
    records: (initialState && initialState.records) || {},
  }
  await writeFile(path.join(directory, 'remote-state.json'), JSON.stringify(state, null, 2), 'utf8')
  const cli = path.join(directory, 'fake-lark-cli')
  await writeFile(cli, CLI_SOURCE, 'utf8')
  await chmod(cli, 0o755)
  return cli
}

const CLI_SOURCE = `#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const argv = process.argv.slice(2)
const cwd = process.cwd()
const statePath = path.join(cwd, 'remote-state.json')

function readState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(statePath, 'utf8'))
    return {
      tables: Array.isArray(parsed.tables) ? parsed.tables : [],
      records: parsed.records && typeof parsed.records === 'object' ? parsed.records : {},
    }
  } catch (_) {
    return { tables: [], records: {} }
  }
}

const state = readState()

function save() {
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2))
}

function out(value) {
  process.stdout.write(JSON.stringify(value) + '\\n')
}

function option(name) {
  const index = argv.indexOf(name)
  return index >= 0 ? argv[index + 1] : undefined
}

function tableIdOrFail() {
  const tableId = option('--table-id')
  if (!tableId) {
    out({ error: { message: 'missing --table-id' } })
    process.exit(1)
  }
  return tableId
}

function rowsOf(tableId) {
  if (!Array.isArray(state.records[tableId])) state.records[tableId] = []
  return state.records[tableId]
}

if (argv[0] === '--version') {
  process.stdout.write('1.0.0\\n')
  process.exit(0)
}

if (argv[0] === 'auth' && argv[1] === 'status') {
  out({ verified: true, user: { openId: 'ou_test', userName: 'Tester' } })
  process.exit(0)
}

if (argv.includes('+table-list')) {
  out({ items: state.tables })
  process.exit(0)
}

if (argv.includes('+table-create')) {
  const name = option('--name') || 'untitled'
  const tableId = 'tbl_' + (state.tables.length + 1) + '_' + Date.now().toString(36)
  state.tables.push({ table_id: tableId, name })
  save()
  out({ table_id: tableId, name })
  process.exit(0)
}

if (argv.includes('+table-update')) {
  const tableId = tableIdOrFail()
  const table = state.tables.find((item) => item.table_id === tableId)
  if (table) table.name = option('--name') || table.name
  save()
  out({ ok: true })
  process.exit(0)
}

if (argv.includes('+table-delete')) {
  const tableId = tableIdOrFail()
  state.tables = state.tables.filter((item) => item.table_id !== tableId)
  delete state.records[tableId]
  save()
  out({ ok: true })
  process.exit(0)
}

if (argv.includes('+record-list')) {
  const tableId = tableIdOrFail()
  const rows = rowsOf(tableId)
  const output = option('--output') || './remote.ndjson'
  const target = path.isAbsolute(output) ? output : path.join(cwd, output)
  fs.writeFileSync(target, rows.map((row) => JSON.stringify(row)).join('\\n') + (rows.length ? '\\n' : ''))
  out({ ok: true, records_count: rows.length, has_more: false })
  process.exit(0)
}

if (argv.includes('+record-batch-create')) {
  const tableId = tableIdOrFail()
  const payload = JSON.parse(option('--json') || '{}')
  const list = Array.isArray(payload.create_records) ? payload.create_records : []
  const rows = rowsOf(tableId)
  const ids = list.map((fields, index) => {
    const recordId = 'rec_' + Date.now().toString(36) + '_' + index
    rows.push({ record_id: recordId, fields })
    return recordId
  })
  save()
  out({ record_id_list: ids })
  process.exit(0)
}

if (argv.includes('+record-batch-update')) {
  const tableId = tableIdOrFail()
  const payload = JSON.parse(option('--json') || '{}')
  const updates = payload.update_records && typeof payload.update_records === 'object' ? payload.update_records : {}
  const rows = rowsOf(tableId)
  for (const [recordId, fields] of Object.entries(updates)) {
    const row = rows.find((item) => item.record_id === recordId)
    if (row) row.fields = fields
    else rows.push({ record_id: recordId, fields })
  }
  save()
  out({ ok: true, updated: Object.keys(updates).length })
  process.exit(0)
}

if (argv.includes('+record-delete')) {
  const tableId = tableIdOrFail()
  const ids = new Set()
  for (let index = 0; index < argv.length; index += 1) {
    if (argv[index] === '--record-id') ids.add(argv[index + 1])
  }
  state.records[tableId] = rowsOf(tableId).filter((row) => !ids.has(row.record_id))
  save()
  out({ ok: true, deleted: ids.size })
  process.exit(0)
}

const DEFAULT_FIELD_NAMES = ['标题', '正文', '分类', '标签', '提示词ID', '更新时间', '已删除']

function fieldsOf(tableId) {
  if (!state.fields || typeof state.fields !== 'object') state.fields = {}
  if (!Array.isArray(state.fields[tableId])) {
    const table = state.tables.find((item) => item.table_id === tableId)
    const names = table && table.name === '使用手记'
      ? [...DEFAULT_FIELD_NAMES, '置顶']
      : [...DEFAULT_FIELD_NAMES]
    state.fields[tableId] = names.map((field_name) => ({ field_name }))
  }
  return state.fields[tableId]
}

if (argv.includes('+field-list')) {
  const tableId = tableIdOrFail()
  out({ items: fieldsOf(tableId) })
  process.exit(0)
}

if (argv.includes('+field-create')) {
  const tableId = tableIdOrFail()
  const name = option('--name') || ''
  const fields = fieldsOf(tableId)
  if (name && !fields.some((f) => f.field_name === name)) {
    fields.push({ field_name: name })
    save()
  }
  out({ ok: true, field_name: name })
  process.exit(0)
}

out({ ok: true })
`
