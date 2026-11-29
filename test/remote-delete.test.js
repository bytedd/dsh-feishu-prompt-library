import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('a missing record from a non-empty remote table deletes the synced local prompt', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-remote-delete-'))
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
    case "$*" in
      *"--table-id tbl_uncategorized"*)
        printf '%s\\n' '{"record_id":"rec_b","fields":{"提示词ID":"pv_b","标题":"保留","正文":"B","分类":"","标签":"","更新时间":"2","已删除":false}}' > "${dataDir}/remote.ndjson"
        ;;
      *)
        : > "${dataDir}/remote.ndjson"
        ;;
    esac
    count=$(awk 'NF { n += 1 } END { print n + 0 }' "${dataDir}/remote.ndjson")
    printf '{"ok":true,"records_count":%s,"has_more":false}\\n' "$count"
    ;;
  *)
    echo '{}'
    ;;
esac
`, 'utf8')
  await chmod(fakeCli, 0o755)
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [
      {
        id: 'pv_a',
        title: '远端已删除',
        content: 'A',
        categoryId: '',
        tags: [],
        createdAt: 1,
        updatedAt: 1,
        remoteId: 'rec_a',
      },
      {
        id: 'pv_b',
        title: '保留',
        content: 'B',
        categoryId: '',
        tags: [],
        createdAt: 2,
        updatedAt: 2,
        remoteId: 'rec_b',
      },
    ],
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
    assert.equal(result.deleted, 1)
    assert.deepEqual(result.state.prompts.map((prompt) => prompt.id), ['pv_b'])

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.deepEqual(saved.prompts.map((prompt) => prompt.id), ['pv_b'])
    const log = await readFile(logPath, 'utf8')
    assert.doesNotMatch(log, /\+record-batch-create/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
