import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('deleting one remote category table restores local prompts instead of deleting them', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-table-recovery-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.ndjson')
  const remoteStatePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(remoteStatePath, JSON.stringify({
    tables: [{ table_id: 'tbl_stock', name: '股票' }],
    records: [{
      record_id: 'rec_stock',
      tableId: 'tbl_stock',
      fields: {
        '提示词ID': 'pv_stock',
        '标题': '股票提示词',
        '正文': 'stock',
        '分类': '股票',
        '标签': '',
        '更新时间': '2',
        '已删除': false,
      },
    }],
  }), 'utf8')
  await writeFile(fakeCli, `#!/usr/bin/env node
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
const statePath = ${JSON.stringify(remoteStatePath)}
const state = JSON.parse(readFileSync(statePath, 'utf8'))
const argValue = (name) => args[args.indexOf(name) + 1]
const save = () => writeFileSync(statePath, JSON.stringify(state))
appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(args) + '\\n')
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (args.includes('+table-list')) {
  console.log(JSON.stringify({ items: state.tables }))
} else if (args.includes('+table-create')) {
  const table = { table_id: 'tbl_ai_new', name: argValue('--name') }
  state.tables.push(table)
  save()
  console.log(JSON.stringify({ table_id: table.table_id }))
} else if (args.includes('+record-list')) {
  const tableId = argValue('--table-id')
  const rows = state.records.filter((record) => record.tableId === tableId)
  writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((record) => JSON.stringify({
    record_id: record.record_id,
    fields: record.fields,
  })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (args.includes('+record-batch-create')) {
  const tableId = argValue('--table-id')
  const payload = JSON.parse(argValue('--json'))
  const ids = payload.create_records.map((fields) => {
    const recordId = 'rec_ai_new'
    state.records.push({ record_id: recordId, tableId, fields })
    return recordId
  })
  save()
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
      { id: 'cat-ai', name: 'AI 出图', order: 1 },
    ],
    prompts: [
      {
        id: 'pv_stock',
        title: '股票提示词',
        content: 'stock',
        categoryId: 'cat-stock',
        tags: [],
        createdAt: 1,
        updatedAt: 1,
        remoteId: 'rec_stock',
        remoteTableId: 'tbl_stock',
      },
      {
        id: 'pv_ai',
        title: 'AI 提示词',
        content: 'ai',
        categoryId: 'cat-ai',
        tags: [],
        createdAt: 2,
        updatedAt: 2,
        remoteId: 'rec_ai_old',
        remoteTableId: 'tbl_ai_old',
      },
    ],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_stock',
      tableIds: { 'cat-stock': 'tbl_stock', 'cat-ai': 'tbl_ai_old' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_stock',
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
    assert.deepEqual(result.state.prompts.map((prompt) => prompt.id), ['pv_stock', 'pv_ai'])

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.deepEqual(saved.prompts.map((prompt) => prompt.id), ['pv_stock', 'pv_ai'])
    const commands = (await readFile(logPath, 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    assert.ok(commands.some((args) => args.includes('+record-batch-create') && args.join(' ').includes('AI 提示词')))
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
