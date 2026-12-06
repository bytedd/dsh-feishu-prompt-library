import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync recreates a deleted remote Base and restores local prompts', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-recovery-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const statePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(statePath, '[]', 'utf8')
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
const writeState = (rows) => fs.writeFileSync(${JSON.stringify(statePath)}, JSON.stringify(rows))

if (cmd === '--version') {
  console.log('1.0.0')
} else if (cmd === 'auth status --json --verify') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (cmd.includes('+table-list')) {
  if (argVal('--base-token') === 'bas_deleted') {
    console.log('{"ok":false,"error":{"code":1002,"message":"note has been deleted"}}')
    process.exit(1)
  }
  console.log('{"items":[{"table_id":"tbl_recreated","name":"测试"}]}')
} else if (cmd.includes('+record-list')) {
  if (argVal('--base-token') === 'bas_deleted') {
    console.log('{"ok":false,"error":{"code":1002,"message":"note has been deleted"}}')
    process.exit(1)
  }
  const tableId = argVal('--table-id')
  const rows = readState().filter((r) => r.tableId === tableId)
  fs.writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((r) => JSON.stringify({ record_id: r.record_id, fields: r.fields })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (cmd.includes('+base-create')) {
  console.log('{"base_token":"bas_recreated","table_id":"tbl_recreated","url":"https://example.feishu.cn/base/bas_recreated?table=tbl_recreated"}')
} else if (cmd.includes('+record-batch-create')) {
  const tableId = argVal('--table-id')
  const payload = JSON.parse(argVal('--json'))
  const rows = readState()
  const ids = []
  for (const fields of payload.create_records || []) {
    const id = 'rec_recovered'
    rows.push({ tableId, record_id: id, fields })
    ids.push(id)
  }
  writeState(rows)
  console.log(JSON.stringify({ record_id_list: ids }))
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)
  await writeFile(path.join(dataDir, 'remote.ndjson'), JSON.stringify({
    record_id: 'rec_deleted',
    fields: {
      '提示词ID': 'pv_local',
      '标题': '本地保留的提示词',
      '正文': '\t第一行\n\n第二行',
      '分类': '测试',
      '标签': '恢复',
      '更新时间': '2',
      '已删除': false,
    },
  }) + '\n', 'utf8')
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [{ id: 'cat-test', name: '测试', order: 0 }],
    prompts: [{
      id: 'pv_local',
      title: '本地保留的提示词',
      content: '\t第一行\n\n第二行',
      categoryId: 'cat-test',
      tags: ['恢复'],
      createdAt: 1,
      updatedAt: 2,
      remoteId: 'rec_deleted',
    }],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_deleted',
      tableId: 'tbl_deleted',
      url: 'https://example.feishu.cn/base/bas_deleted?table=tbl_deleted',
      lastSyncedAt: 1,
      lastError: 'note has been deleted',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const result = await response.json()

    assert.equal(result.ok, true)
    assert.equal(result.recreated, true)
    assert.equal(result.created, 1)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.baseToken, 'bas_recreated')
    assert.equal(saved.remote.tableId, 'tbl_recreated')
    assert.equal(saved.remote.url, 'https://example.feishu.cn/base/bas_recreated?table=tbl_recreated')
    assert.equal(saved.remote.lastError, '')
    assert.equal(saved.prompts[0].content, '\t第一行\n\n第二行')
    assert.equal(saved.prompts[0].remoteId, 'rec_recovered')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+base-create/)
    assert.match(log, /--base-token bas_recreated/)
    assert.match(log, /\+record-batch-create/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
