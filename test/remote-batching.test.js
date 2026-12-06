import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('initial sync batches more than 200 prompt creates', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-batching-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const remoteStatePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/usr/bin/env node
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
appendFileSync(${JSON.stringify(logPath)}, args.join(' ') + '\\n')
const statePath = ${JSON.stringify(remoteStatePath)}
let records = existsSync(statePath) ? JSON.parse(readFileSync(statePath, 'utf8')) : []
const argValue = (name) => args[args.indexOf(name) + 1]
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (args.includes('+table-list')) {
  console.log('{"items":[{"table_id":"tbl_test","name":"提示词"}]}')
} else if (args.includes('+table-create')) {
  console.log('{"table_id":"tbl_uncategorized"}')
} else if (args.includes('+record-list')) {
  const tableId = argValue('--table-id')
  const rows = records.filter((record) => record.tableId === tableId)
  writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((record) => JSON.stringify({
    record_id: record.record_id,
    fields: record.fields,
  })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (args.includes('+record-batch-create')) {
  const payload = JSON.parse(argValue('--json'))
  const tableId = argValue('--table-id')
  const ids = payload.create_records.map((fields) => {
    const recordId = 'rec_' + records.length
    records.push({ record_id: recordId, tableId, fields })
    return recordId
  })
  writeFileSync(statePath, JSON.stringify(records))
  console.log(JSON.stringify({ record_id_list: ids }))
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)
  const prompts = Array.from({ length: 201 }, (_, index) => ({
    id: `pv_${String(index).padStart(3, '0')}`,
    title: `提示词 ${index}`,
    content: `正文 ${index}`,
    categoryId: '',
    tags: [],
    createdAt: index + 1,
    updatedAt: index + 1,
    remoteId: '',
  }))
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts,
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_test',
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_test',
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
    assert.equal(result.created, 201)

    const log = await readFile(logPath, 'utf8')
    const batchCreates = log.split('\n').filter((line) => line.includes('+record-batch-create'))
    assert.equal(batchCreates.length, 2)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
