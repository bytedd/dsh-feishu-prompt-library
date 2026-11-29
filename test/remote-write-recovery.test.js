import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync recreates a remote Base deleted after the record list succeeds', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-write-recovery-'))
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
    case "$*" in
      *"--base-token bas_deleted"*)
        echo '{"items":[{"table_id":"tbl_deleted","name":"未分类"}]}'
        exit 0
        ;;
      *"--base-token bas_recreated"*)
        echo '{"items":[{"table_id":"tbl_recreated","name":"未分类"}]}'
        exit 0
        ;;
    esac
    exit 1
    ;;
  *"+record-list"*)
    : > "${dataDir}/remote.ndjson"
    echo '{"ok":true,"records_count":0,"has_more":false}'
    exit 0
    ;;
  *"+base-create"*)
    echo '{"base_token":"bas_recreated","table_id":"tbl_recreated","url":"https://example.feishu.cn/base/bas_recreated?table=tbl_recreated"}'
    exit 0
    ;;
  *"+record-batch-create"*)
    case "$*" in
      *"--base-token bas_deleted"*)
        echo '{"ok":false,"error":{"code":1002,"message":"note has been deleted"}}'
        exit 1
        ;;
      *"--base-token bas_recreated"*)
        echo '{"record_id_list":["rec_recovered"]}'
        exit 0
        ;;
    esac
    exit 1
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
    prompts: [{
      id: 'pv_local',
      title: '本地保留的提示词',
      content: '本地正文',
      categoryId: '',
      tags: [],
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
    assert.equal(result.recreated, true)
    assert.equal(result.created, 1)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.baseToken, 'bas_recreated')
    assert.equal(saved.remote.tableId, 'tbl_recreated')
    assert.equal(saved.remote.lastError, '')
    assert.equal(saved.prompts[0].content, '本地正文')
    assert.equal(saved.prompts[0].remoteId, 'rec_recovered')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+base-create/)
    assert.match(log, /--base-token bas_recreated/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
