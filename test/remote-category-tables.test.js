import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('sync moves a legacy table into one Feishu table per category', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-category-tables-'))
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
    echo '{"items":[{"table_id":"tbl_legacy","name":"提示词"}]}'
    ;;
  *"+table-create"*)
    case "$*" in
      *"--name 股票"*) echo '{"table_id":"tbl_stock"}' ;;
      *"--name AI出图"*) echo '{"table_id":"tbl_ai"}' ;;
      *"--name 视频"*) echo '{"table_id":"tbl_video"}' ;;
      *"--name 未分类"*) echo '{"table_id":"tbl_uncategorized"}' ;;
      *) echo '{}' ;;
    esac
    ;;
  *"+field-list"*)
    echo '{"items":[]}'
    ;;
  *"+record-list"*)
    case "$*" in
      *"--table-id tbl_legacy"*)
        printf '%s\\n' '{"record_id":"rec_old_stock","fields":{"提示词ID":"pv_stock","标题":"股票提示词","正文":"stock","分类":"股票","标签":"","更新时间":"1","已删除":false}}' > "${dataDir}/remote.ndjson"
        printf '%s\\n' '{"record_id":"rec_old_ai","fields":{"提示词ID":"pv_ai","标题":"AI 提示词","正文":"ai","分类":"AI出图","标签":"","更新时间":"1","已删除":false}}' >> "${dataDir}/remote.ndjson"
        ;;
      *)
        : > "${dataDir}/remote.ndjson"
        ;;
    esac
    count=$(awk 'NF { n += 1 } END { print n + 0 }' "${dataDir}/remote.ndjson")
    printf '{"ok":true,"records_count":%s,"has_more":false}\\n' "$count"
    ;;
  *"+record-batch-create"*)
    echo '{"record_id_list":["rec_migrated"]}'
    ;;
  *"+table-delete"*)
    echo '{}'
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
    categories: [
      { id: 'cat-stock', name: '股票', order: 0 },
      { id: 'cat-ai', name: 'AI出图', order: 1 },
      { id: 'cat-video', name: '视频', order: 2 },
    ],
    prompts: [
      {
        id: 'pv_stock',
        title: '股票提示词',
        content: 'stock',
        categoryId: 'cat-stock',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: 'rec_old_stock',
      },
      {
        id: 'pv_ai',
        title: 'AI 提示词',
        content: 'ai',
        categoryId: 'cat-ai',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: 'rec_old_ai',
      },
      {
        id: 'pv_uncategorized',
        title: '未分类提示词',
        content: 'misc',
        categoryId: '',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
        remoteId: '',
      },
    ],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_legacy',
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_legacy',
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
    assert.equal(result.created, 3)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.tableIds['cat-stock'], 'tbl_stock')
    assert.equal(saved.remote.tableIds['cat-ai'], 'tbl_ai')
    assert.equal(saved.remote.tableIds['cat-video'], 'tbl_video')
    assert.equal(saved.remote.tableIds.__uncategorized__, 'tbl_uncategorized')
    assert.equal(saved.remote.legacyTableId, '')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+table-create[^\n]*--name 股票/)
    assert.match(log, /\+table-create[^\n]*--name AI出图/)
    assert.match(log, /\+table-create[^\n]*--name 视频/)
    assert.match(log, /\+table-create[^\n]*--name 未分类/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_stock[^\n]*股票提示词/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_ai[^\n]*AI 提示词/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_uncategorized[^\n]*未分类提示词/)
    assert.match(log, /\+table-delete[^\n]*--table-id tbl_legacy[^\n]*--yes/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
