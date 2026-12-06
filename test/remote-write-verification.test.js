import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync does not report success when the remote snapshot still differs after a write', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-write-verification-'))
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
    echo '{"items":[{"table_id":"tbl_uncategorized","name":"未分类"}]}'
    exit 0
    ;;
  *"+record-list"*)
    printf '%s\\n' '{"record_id":"rec_existing","fields":{"提示词ID":"pv_local","标题":"旧标题","正文":"旧正文","分类":"","标签":"","更新时间":"1","已删除":false}}' > "${dataDir}/remote.ndjson"
    echo '{"ok":true,"records_count":1,"has_more":false}'
    exit 0
    ;;
  *"+record-batch-update"*)
    echo '{"ok":true}'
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
    prompts: [{
      id: 'pv_local',
      title: '本地新标题',
      content: '本地新正文',
      categoryId: '',
      tags: [],
      createdAt: 1,
      updatedAt: 2,
      remoteId: 'rec_existing',
      remoteTableId: 'tbl_uncategorized',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_uncategorized',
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

    assert.equal(result.ok, false)
    assert.match(result.message, /校验|一致/)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.lastSyncedAt, 1)
    assert.match(saved.remote.lastError, /校验|一致/)

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+record-batch-update/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})

test('sync retries once and succeeds only after the remote snapshot matches local content', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-write-repair-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const attemptPath = path.join(dataDir, 'write-attempts')
  const remoteStatePath = path.join(dataDir, 'remote-state.ndjson')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(remoteStatePath,
    '{"record_id":"rec_existing","fields":{"提示词ID":"pv_local","标题":"旧标题","正文":"旧正文","分类":"","标签":"","更新时间":"1","已删除":false}}\n',
    'utf8')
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
    echo '{"items":[{"table_id":"tbl_uncategorized","name":"未分类"}]}'
    exit 0
    ;;
  *"+record-list"*)
    cp "${remoteStatePath}" "${dataDir}/remote.ndjson"
    echo '{"ok":true,"records_count":1,"has_more":false}'
    exit 0
    ;;
  *"+record-batch-update"*)
    attempts=0
    if [ -f "${attemptPath}" ]; then attempts=$(cat "${attemptPath}"); fi
    attempts=$((attempts + 1))
    echo "$attempts" > "${attemptPath}"
    if [ "$attempts" -ge 2 ]; then
      printf '%s\\n' '{"record_id":"rec_existing","fields":{"提示词ID":"pv_local","标题":"本地新标题","正文":"本地新正文","分类":"","标签":"","更新时间":"2","已删除":false}}' > "${remoteStatePath}"
    fi
    echo '{"ok":true}'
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
    prompts: [{
      id: 'pv_local',
      title: '本地新标题',
      content: '本地新正文',
      categoryId: '',
      tags: [],
      createdAt: 1,
      updatedAt: 2,
      remoteId: 'rec_existing',
      remoteTableId: 'tbl_uncategorized',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_uncategorized',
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

    assert.equal(result.ok, true, result.message)
    assert.equal(result.state.remote.lastError, '')
    assert.ok(result.state.remote.lastSyncedAt > 1)

    const log = await readFile(logPath, 'utf8')
    assert.equal((log.match(/\+record-batch-update/g) || []).length, 2)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
