import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('a missing record-list summary cannot make a stale NDJSON snapshot authoritative', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-missing-summary-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/bin/sh
case "$*" in
  "--version") echo "1.0.0" ;;
  "auth status --json --verify") echo '{"verified":true,"user":{"openId":"ou_test"}}' ;;
  *"+table-list"*) echo '{"items":[{"table_id":"tbl_uncategorized","name":"未分类"}]}' ;;
  *"+record-list"*) : ;;
  *) echo '{}' ;;
esac
`, 'utf8')
  await chmod(fakeCli, 0o755)
  await writeFile(path.join(dataDir, 'remote.ndjson'), [
    JSON.stringify({
      record_id: 'rec_other',
      fields: {
        '提示词ID': 'pv_other',
        '标题': '陈旧数据',
        '正文': 'stale',
        '分类': '',
        '标签': '',
        '更新时间': '2',
        '已删除': false,
      },
    }),
    '',
  ].join('\n'), 'utf8')
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [{
      id: 'pv_local',
      title: '必须保留',
      content: 'local',
      categoryId: '',
      tags: [],
      createdAt: 1,
      updatedAt: 1,
      remoteId: 'rec_local',
      remoteTableId: 'tbl_uncategorized',
    }],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_uncategorized',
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
    assert.equal(result.ok, false)
    assert.match(result.message, /摘要|完整/)
    assert.deepEqual(result.state.prompts.map((prompt) => prompt.id), ['pv_local'])

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.deepEqual(saved.prompts.map((prompt) => prompt.id), ['pv_local'])
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
