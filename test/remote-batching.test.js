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
    ;;
  "auth status --json --verify")
    echo '{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}'
    ;;
  *"+table-list"*)
    echo '{"items":[{"table_id":"tbl_test","name":"提示词"}]}'
    ;;
  *"+table-create"*)
    echo '{"table_id":"tbl_uncategorized"}'
    ;;
  *"+record-list"*)
    : > "${dataDir}/remote.ndjson"
    echo '{"ok":true,"records_count":0,"has_more":false}'
    ;;
  *)
    echo '{}'
    ;;
esac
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
