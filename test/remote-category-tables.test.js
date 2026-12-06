import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync moves a legacy table into one Feishu table per category', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-category-tables-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const statePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(statePath, JSON.stringify({
    tables: [{ table_id: 'tbl_legacy', name: '提示词' }],
    records: [
      {
        tableId: 'tbl_legacy',
        record_id: 'rec_old_stock',
        fields: { '提示词ID': 'pv_stock', '标题': '股票提示词', '正文': 'stock', '分类': '股票', '标签': '', '更新时间': '1', '已删除': false },
      },
      {
        tableId: 'tbl_legacy',
        record_id: 'rec_old_ai',
        fields: { '提示词ID': 'pv_ai', '标题': 'AI 提示词', '正文': 'ai', '分类': 'AI出图', '标签': '', '更新时间': '1', '已删除': false },
      },
    ],
  }), 'utf8')
  await writeFile(fakeCli, `#!${process.execPath}
import fs from 'node:fs'
const args = process.argv.slice(2)
fs.appendFileSync(${JSON.stringify(logPath)}, args.join(' ') + '\\n')
const cmd = args.join(' ')
const argVal = (flag) => {
  const idx = args.indexOf(flag)
  return idx >= 0 ? args[idx + 1] : ''
}
const readState = () => JSON.parse(fs.readFileSync(${JSON.stringify(statePath)}, 'utf8'))
const writeState = (s) => fs.writeFileSync(${JSON.stringify(statePath)}, JSON.stringify(s))
const tableMap = { '股票': 'tbl_stock', 'AI出图': 'tbl_ai', '视频': 'tbl_video', '未分类': 'tbl_uncategorized' }

if (cmd === '--version') {
  console.log('1.0.0')
} else if (cmd === 'auth status --json --verify') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (cmd.includes('+table-list')) {
  console.log(JSON.stringify({ items: readState().tables }))
} else if (cmd.includes('+table-create')) {
  const name = argVal('--name')
  const tableId = tableMap[name] || ('tbl_' + name)
  const state = readState()
  if (!state.tables.some((t) => t.table_id === tableId)) state.tables.push({ table_id: tableId, name })
  writeState(state)
  console.log(JSON.stringify({ table_id: tableId }))
} else if (cmd.includes('+table-delete')) {
  const tableId = argVal('--table-id')
  const state = readState()
  state.tables = state.tables.filter((t) => t.table_id !== tableId)
  state.records = state.records.filter((r) => r.tableId !== tableId)
  writeState(state)
  console.log('{}')
} else if (cmd.includes('+field-list')) {
  console.log('{"items":[]}')
} else if (cmd.includes('+record-list')) {
  const tableId = argVal('--table-id')
  const rows = readState().records.filter((r) => r.tableId === tableId)
  fs.writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((r) => JSON.stringify({ record_id: r.record_id, fields: r.fields })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (cmd.includes('+record-batch-create')) {
  const tableId = argVal('--table-id')
  const payload = JSON.parse(argVal('--json'))
  const state = readState()
  const ids = []
  for (const fields of payload.create_records || []) {
    const id = 'rec_migrated_' + (fields['提示词ID'] || state.records.length)
    state.records.push({ tableId, record_id: id, fields })
    ids.push(id)
  }
  writeState(state)
  console.log(JSON.stringify({ record_id_list: ids }))
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)

  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [
      { id: 'cat-stock', name: '股票', order: 0 },
      { id: 'cat-ai', name: 'AI出图', order: 1 },
      { id: 'cat-video', name: '视频', order: 2 },
    ],
    prompts: [
      {
        id: 'pv_stock',
        title: '股票提示词',
        content: 'stock',
        categoryId: 'cat-stock',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: 'rec_old_stock',
      },
      {
        id: 'pv_ai',
        title: 'AI 提示词',
        content: 'ai',
        categoryId: 'cat-ai',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: 'rec_old_ai',
      },
      {
        id: 'pv_uncategorized',
        title: '未分类提示词',
        content: 'misc',
        categoryId: '',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: '',
      },
    ],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_legacy',
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_legacy',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const result = await response.json()

    assert.equal(result.ok, true)
    assert.equal(result.created, 3)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.tableIds['cat-stock'], 'tbl_stock')
    assert.equal(saved.remote.tableIds['cat-ai'], 'tbl_ai')
    assert.equal(saved.remote.tableIds['cat-video'], 'tbl_video')
    assert.equal(saved.remote.tableIds.__uncategorized__, 'tbl_uncategorized')
    assert.equal(saved.remote.legacyTableId, '')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+table-create[^\n]*--name 股票/)
    assert.match(log, /\+table-create[^\n]*--name AI出图/)
    assert.match(log, /\+table-create[^\n]*--name 视频/)
    assert.match(log, /\+table-create[^\n]*--name 未分类/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_stock[^\n]*股票提示词/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_ai[^\n]*AI 提示词/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_uncategorized[^\n]*未分类提示词/)
    assert.match(log, /\+table-delete[^\n]*--table-id tbl_legacy[^\n]*--yes/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
