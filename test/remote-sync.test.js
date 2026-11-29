import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync creates and deletes Feishu records through lark-cli while preserving content', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const previousHome = process.env.DSH_HOME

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
    echo '{"items":[{"table_id":"tbl_test","name":"提示词"},{"table_id":"tbl_target","name":"测试"}]}'
    exit 0
    ;;
  *"+record-list"*)
    : > "${dataDir}/remote.ndjson"
    echo '{"ok":true,"records_count":0,"has_more":false}'
    exit 0
    ;;
  *"+record-batch-create"*)
    echo '{"record_id_list":["rec_test"]}'
    exit 0
    ;;
  *"+record-batch-update"*)
    echo '{}'
    exit 0
    ;;
  *"+record-delete"*)
    echo '{}'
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
    categories: [{ id: 'cat-test', name: '测试', order: 0 }],
    prompts: [],
    settings: { autoSync: false, copyMode: 'content' },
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
    const content = '\n\tLine one\n\nLine two\twith tab\n'
    const createResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: {
          title: 'Sync fixture',
          content,
          categoryId: 'cat-test',
          tags: ['sync'],
        },
      }),
    }))
    const created = await createResponse.json()

    const firstSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const firstSyncBody = await firstSync.json()
    assert.equal(firstSyncBody.ok, true)
    assert.equal(firstSyncBody.created, 1)

    const afterCreate = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(afterCreate.prompts[0].remoteId, 'rec_test')
    assert.equal(afterCreate.prompts[0].content, content)

    const secondSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const secondSyncBody = await secondSync.json()
    assert.equal(secondSyncBody.ok, true)
    assert.equal(secondSyncBody.created, 1, 'an empty remote table should be repopulated from local data')

    await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: created.prompt.id }),
    }))
    const deleteSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    assert.equal((await deleteSync.json()).ok, true)

    const commandLog = await readFile(logPath, 'utf8')
    assert.match(commandLog, /\+record-batch-create/)
    assert.match(commandLog, /\+record-delete/)
    assert.match(commandLog, /--record-id rec_test/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    await rm(home, { recursive: true, force: true })
  }
})
