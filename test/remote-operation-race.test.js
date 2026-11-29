import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

async function waitForFileText(filename, pattern) {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    try {
      if (pattern.test(await readFile(filename, 'utf8'))) return
    } catch (_) {}
    await new Promise((resolve) => setTimeout(resolve, 20))
  }
  throw new Error('timed out waiting for fake lark-cli activity')
}

test('remote Base changes are rejected while synchronization is active', { ...posixCliTest, timeout: 30000 }, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-operation-race-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/usr/bin/env node
import { appendFileSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
appendFileSync(${JSON.stringify(logPath)}, args.join(' ') + '\\n')
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test"}}')
} else if (args.includes('+table-list')) {
  await new Promise((resolve) => setTimeout(resolve, 700))
  console.log('{"items":[{"table_id":"tbl_old","name":"未分类"}]}')
} else if (args.includes('+url-resolve')) {
  console.log('{"base_token":"bas_new","table_id":"tbl_new"}')
} else if (args.includes('+field-list')) {
  console.log(JSON.stringify({ items: [
    { field_name: '标题' },
    { field_name: '正文' },
    { field_name: '分类' },
    { field_name: '标签' },
    { field_name: '提示词ID' },
    { field_name: '更新时间' },
    { field_name: '已删除' }
  ] }))
} else if (args.includes('+record-list')) {
  writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, '')
  console.log('{"ok":true,"records_count":0,"has_more":false}')
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_old',
      tableId: 'tbl_old',
      tableIds: { __uncategorized__: 'tbl_old' },
      url: 'https://example.feishu.cn/base/bas_old?table=tbl_old',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const syncing = host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    await waitForFileText(logPath, /\+table-list/)
    const linking = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.feishu.cn/base/bas_new?table=tbl_new' }),
    }))
    const linkResult = await linking.json()
    const syncResult = await (await syncing).json()
    assert.equal(linking.status, 409)
    assert.equal(linkResult.ok, false)
    assert.equal(linkResult.state.remote.baseToken, 'bas_old')

    assert.equal(syncResult.ok, true)
    assert.equal(syncResult.state.remote.baseToken, 'bas_old')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
