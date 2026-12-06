import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('renaming and deleting a category keeps its prompts and renames or removes its table', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-category-lifecycle-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const remoteStatePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(remoteStatePath, JSON.stringify({
    tables: [{ table_id: 'tbl_ai', name: 'AI 出图' }],
    records: [{
      record_id: 'rec_ai',
      tableId: 'tbl_ai',
      fields: {
        '提示词ID': 'pv_ai',
        '标题': 'AI 提示词',
        '正文': 'ai',
        '分类': 'AI 出图',
        '标签': '',
        '更新时间': '1',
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
appendFileSync(${JSON.stringify(logPath)}, args.join(' ') + '\\n')
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (args.includes('+table-list')) {
  console.log(JSON.stringify({ items: state.tables }))
} else if (args.includes('+table-create')) {
  const table = { table_id: 'tbl_uncategorized', name: argValue('--name') }
  state.tables.push(table)
  save()
  console.log(JSON.stringify({ table_id: table.table_id }))
} else if (args.includes('+table-update')) {
  const table = state.tables.find((item) => item.table_id === argValue('--table-id'))
  if (table) table.name = argValue('--name')
  save()
  console.log('{}')
} else if (args.includes('+table-delete')) {
  const tableId = argValue('--table-id')
  state.tables = state.tables.filter((table) => table.table_id !== tableId)
  state.records = state.records.filter((record) => record.tableId !== tableId)
  save()
  console.log('{}')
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
    const recordId = tableId === 'tbl_uncategorized' ? 'rec_moved' : 'rec_' + state.records.length
    state.records.push({ record_id: recordId, tableId, fields })
    return recordId
  })
  save()
  console.log(JSON.stringify({ record_id_list: ids }))
} else if (args.includes('+record-batch-update')) {
  const tableId = argValue('--table-id')
  const payload = JSON.parse(argValue('--json'))
  for (const [recordId, fields] of Object.entries(payload.update_records)) {
    const record = state.records.find((item) => item.record_id === recordId && item.tableId === tableId)
    if (record) record.fields = { ...record.fields, ...fields }
  }
  save()
  console.log('{}')
} else if (args.includes('+record-delete')) {
  const ids = args.flatMap((arg, index) => arg === '--record-id' ? [args[index + 1]] : [])
  state.records = state.records.filter((record) => !ids.includes(record.record_id))
  save()
  console.log('{}')
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)

  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [{ id: 'cat-ai', name: 'AI 出图', order: 0 }],
    prompts: [{
      id: 'pv_ai',
      title: 'AI 提示词',
      content: 'ai',
      categoryId: 'cat-ai',
      tags: [],
      createdAt: 1,
      updatedAt: 1,
      remoteId: 'rec_ai',
      remoteTableId: 'tbl_ai',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_ai',
      tableIds: { 'cat-ai': 'tbl_ai' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_ai',
      lastSyncedAt: 1,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const rename = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'rename', id: 'cat-ai', name: 'AI 设计' }),
    }))
    assert.equal(rename.status, 200)
    const renameSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    assert.equal((await renameSync.json()).ok, true)

    const remove = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id: 'cat-ai' }),
    }))
    assert.equal(remove.status, 200)
    const deleteSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const deleted = await deleteSync.json()
    assert.equal(deleted.ok, true)
    assert.equal(deleted.state.prompts.length, 1)
    assert.equal(deleted.state.prompts[0].categoryId, '')

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.tableIds['cat-ai'], undefined)
    assert.equal(saved.remote.tableIds.__uncategorized__, 'tbl_uncategorized')
    assert.equal(saved.prompts[0].remoteId, 'rec_moved')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+table-update[^\n]*--table-id tbl_ai[^\n]*--name AI 设计/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_uncategorized[^\n]*AI 提示词/)
    assert.match(log, /\+table-delete[^\n]*--table-id tbl_ai[^\n]*--yes/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
