import assert from 'node:assert/strict'
import { access, chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds))

async function waitForLog(pathname, pattern, timeout = 5000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const content = await readFile(pathname, 'utf8')
      if (pattern.test(content)) return content
    } catch (_) {
      /* The first scheduled sync has not started yet. */
    }
    await sleep(50)
  }
  throw new Error('timed out waiting for automatic sync')
}

test('scheduled sync waits for an active plugin lease', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-activity-sync-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/bin/sh
echo "$*" >> "${logPath}"
case "$*" in
  "--version")
    echo "1.0.0"
    exit 0
    ;;
  "auth status --json --verify")
    echo '{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}'
    exit 0
    ;;
  *"+table-list"*)
    echo '{"items":[{"table_id":"tbl_test","name":"提示词"}]}'
    exit 0
    ;;
  *"+table-create"*)
    echo '{"table_id":"tbl_uncategorized"}'
    exit 0
    ;;
  *"+record-list"*)
    echo '{"ok":true,"records_count":0,"has_more":false}'
    exit 0
    ;;
  *"+record-batch-create"*)
    echo '{"record_id_list":["rec_test"]}'
    exit 0
    ;;
  *)
    echo '{}'
    exit 0
    ;;
esac
`, 'utf8')
  await chmod(fakeCli, 0o755)
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [],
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
    const postPrompt = (title) => host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: { title, content: title } }),
    }))

    host.setClientActivity('test-client', false)
    assert.equal((await postPrompt('离开插件时的编辑')).status, 200)
    host.setClientActivity('test-client', true)
    await sleep(2500)
    await assert.rejects(access(logPath), { code: 'ENOENT' })

    host.setClientActivity('test-client', true)
    assert.equal((await postPrompt('即将离开插件时的编辑')).status, 200)
    host.setClientActivity('test-client', false)
    await sleep(2500)
    await assert.rejects(access(logPath), { code: 'ENOENT' })

    host.setClientActivity('test-client', true)
    assert.equal((await postPrompt('停留在插件时的编辑')).status, 200)
    const log = await waitForLog(logPath, /\+record-list/, 15000)
    assert.match(log, /\+record-list/)
    // Wait for background sync to settle before finally restores DSH_HOME and removes home.
    const syncDeadline = Date.now() + 10000
    while (Date.now() < syncDeadline) {
      const stateRes = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
      const state = await stateRes.json()
      if (!state.remote.syncing) break
      await sleep(50)
    }
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
