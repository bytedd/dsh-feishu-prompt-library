import { chmod, writeFile } from 'node:fs/promises'
import path from 'node:path'

/**
 * 覆盖/探查测试用的假 lark-cli：远端状态全部放在 remote-state.json，
 * 每次调用都写进 fake-cli.log，便于断言「覆盖全程没有写入远端」。
 *
 * 支持只读命令（url-resolve / table-list / field-list / record-list）以及全部写入命令；
 * 通过 options.failRecordList / options.failFieldList 注入读取失败。
 */
export async function writeInspectableCli(directory, options) {
  const config = options || {}
  const statePath = path.join(directory, 'remote-state.json')
  const logPath = path.join(directory, 'fake-cli.log')
  await writeFile(statePath, JSON.stringify(config.state || { tables: [], fields: {}, records: {} }, null, 2), 'utf8')
  await writeFile(logPath, '', 'utf8')
  const cli = path.join(directory, 'fake-lark-cli')
  await writeFile(cli, CLI_SOURCE
    .replace('__STATE_PATH__', JSON.stringify(statePath))
    .replace('__LOG_PATH__', JSON.stringify(logPath))
    .replace('__BASE_TOKEN__', JSON.stringify(config.baseToken || 'bas_test'))
    .replace('__TABLE_ID__', JSON.stringify(config.tableId || 'tbl_a'))
    .replace('__FAIL_RECORD_LIST__', JSON.stringify(Boolean(config.failRecordList)))
    .replace('__FAIL_FIELD_LIST__', JSON.stringify(Boolean(config.failFieldList))), 'utf8')
  await chmod(cli, 0o755)
  return { cli, statePath, logPath }
}

const CLI_SOURCE = `#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const cmd = args.join(' ')
const statePath = __STATE_PATH__
const logPath = __LOG_PATH__
const baseToken = __BASE_TOKEN__
const defaultTableId = __TABLE_ID__
const failRecordList = __FAIL_RECORD_LIST__
const failFieldList = __FAIL_FIELD_LIST__

fs.appendFileSync(logPath, cmd + '\\n')

const state = JSON.parse(fs.readFileSync(statePath, 'utf8'))
if (!state.tables) state.tables = []
if (!state.fields) state.fields = {}
if (!state.records) state.records = {}

function save() {
  fs.writeFileSync(statePath, JSON.stringify(state, null, 2))
}

function out(value) {
  process.stdout.write(JSON.stringify(value) + '\\n')
}

function fail(message) {
  out({ ok: false, error: { message } })
  process.exit(1)
}

function option(name) {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : undefined
}

function rowsOf(tableId) {
  if (!Array.isArray(state.records[tableId])) state.records[tableId] = []
  return state.records[tableId]
}

if (cmd === '--version') {
  process.stdout.write('1.0.0\\n')
  process.exit(0)
}

if (args[0] === 'auth' && args[1] === 'status') {
  out({ verified: true, user: { openId: 'ou_test', userName: 'Tester' } })
  process.exit(0)
}

if (args.includes('+url-resolve')) {
  out({ base_token: baseToken, table_id: defaultTableId })
  process.exit(0)
}

if (args.includes('+table-list')) {
  out({ items: state.tables })
  process.exit(0)
}

if (args.includes('+field-list')) {
  if (failFieldList) fail('permission denied')
  const tableId = option('--table-id')
  const names = state.fields[tableId] || []
  out({ items: names.map((name) => ({ field_name: name })) })
  process.exit(0)
}

if (args.includes('+record-list')) {
  if (failRecordList) fail('permission denied')
  const tableId = option('--table-id')
  const rows = rowsOf(tableId)
  const output = option('--output') || './remote.ndjson'
  const target = path.isAbsolute(output) ? output : path.join(process.cwd(), output)
  fs.writeFileSync(target, rows.map((row) => JSON.stringify(row)).join('\\n') + (rows.length ? '\\n' : ''))
  out({ ok: true, records_count: rows.length, has_more: false })
  process.exit(0)
}

if (args.includes('+field-create')) {
  const tableId = option('--table-id')
  const created = JSON.parse(option('--json') || '[]')
  state.fields[tableId] = (state.fields[tableId] || []).concat(created.map((field) => field.name))
  save()
  out({ ok: true })
  process.exit(0)
}

if (args.includes('+table-create')) {
  const tableId = 'tbl_created_' + (state.tables.length + 1)
  state.tables.push({ table_id: tableId, name: option('--name') || 'untitled' })
  state.fields[tableId] = state.fields[defaultTableId] || []
  state.records[tableId] = []
  save()
  out({ table_id: tableId, name: option('--name') || 'untitled' })
  process.exit(0)
}

if (args.includes('+table-update')) {
  const tableId = option('--table-id')
  const table = state.tables.find((item) => item.table_id === tableId)
  if (table) table.name = option('--name') || table.name
  save()
  out({ ok: true })
  process.exit(0)
}

if (args.includes('+table-delete')) {
  const tableId = option('--table-id')
  state.tables = state.tables.filter((item) => item.table_id !== tableId)
  delete state.records[tableId]
  save()
  out({ ok: true })
  process.exit(0)
}

if (args.includes('+record-batch-create')) {
  const tableId = option('--table-id')
  const payload = JSON.parse(option('--json') || '{}')
  const rows = rowsOf(tableId)
  const ids = (payload.create_records || []).map((fields, index) => {
    const recordId = 'rec_created_' + rows.length + '_' + index
    rows.push({ record_id: recordId, fields })
    return recordId
  })
  save()
  out({ record_id_list: ids })
  process.exit(0)
}

if (args.includes('+record-batch-update')) {
  const tableId = option('--table-id')
  const payload = JSON.parse(option('--json') || '{}')
  const updates = payload.update_records || {}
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

if (args.includes('+record-delete')) {
  const tableId = option('--table-id')
  const ids = new Set()
  for (let index = 0; index < args.length; index += 1) {
    if (args[index] === '--record-id') ids.add(args[index + 1])
  }
  state.records[tableId] = rowsOf(tableId).filter((row) => !ids.has(row.record_id))
  save()
  out({ ok: true, deleted: ids.size })
  process.exit(0)
}

out({ ok: true })
`
