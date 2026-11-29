import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('renaming and deleting a category keeps its prompts and renames or removes its table', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-category-lifecycle-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const tableNamePath = path.join(dataDir, 'table-name')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(tableNamePath, 'AI 出图', 'utf8')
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
    printf '{"items":[{"table_id":"tbl_ai","name":"%s"}' "$(cat "${tableNamePath}")"
    if [ -f "${dataDir}/uncategorized-created" ]; then
      printf ',{"table_id":"tbl_uncategorized","name":"未分类"}'
    fi
    printf ']}\\n'
    ;;
  *"+table-create"*)
    case "$*" in
      *"--name 未分类"*)
        : > "${dataDir}/uncategorized-created"
        echo '{"table_id":"tbl_uncategorized"}'
        ;;
      *)
        echo '{}'
        ;;
    esac
    ;;
  *"+table-update"*)
    case "$*" in
      *"--name AI 设计"*) printf 'AI 设计' > "${tableNamePath}" ;;
    esac
    echo '{}'
    ;;
  *"+record-list"*)
    case "$*" in
      *"--table-id tbl_ai"*)
        printf '%s\\n' '{"record_id":"rec_ai","fields":{"提示词ID":"pv_ai","标题":"AI 提示词","正文":"ai","分类":"AI 出图","标签":"","更新时间":"1","已删除":false}}' > "${dataDir}/remote.ndjson"
        ;;
      *)
        : > "${dataDir}/remote.ndjson"
        ;;
    esac
    count=$(awk 'NF { n += 1 } END { print n + 0 }' "${dataDir}/remote.ndjson")
    printf '{"ok":true,"records_count":%s,"has_more":false}\\n' "$count"
    ;;
  *"+record-batch-create"*)
    echo '{"record_id_list":["rec_moved"]}'
    ;;
  *"+record-batch-update"*)
    echo '{}'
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
    categories: [{ id: 'cat-ai', name: 'AI 出图', order: 0 }],
    prompts: [{
      id: 'pv_ai',
      title: 'AI 提示词',
      content: 'ai',
      categoryId: 'cat-ai',
      tags: [],
      createdAt: 1,
      updatedAt: 1,
      remoteId: 'rec_ai',
      remoteTableId: 'tbl_ai',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_ai',
      tableIds: { 'cat-ai': 'tbl_ai' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_ai',
      lastSyncedAt: 1,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const rename = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'rename', id: 'cat-ai', name: 'AI 设计' }),
    }))
    assert.equal(rename.status, 200)
    const renameSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    assert.equal((await renameSync.json()).ok, true)

    const remove = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id: 'cat-ai' }),
    }))
    assert.equal(remove.status, 200)
    const deleteSync = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const deleted = await deleteSync.json()
    assert.equal(deleted.ok, true)
    assert.equal(deleted.state.prompts.length, 1)
    assert.equal(deleted.state.prompts[0].categoryId, '')

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.tableIds['cat-ai'], undefined)
    assert.equal(saved.remote.tableIds.__uncategorized__, 'tbl_uncategorized')
    assert.equal(saved.prompts[0].remoteId, 'rec_moved')

    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+table-update[^\n]*--table-id tbl_ai[^\n]*--name AI 设计/)
    assert.match(log, /\+record-batch-create[^\n]*--table-id tbl_uncategorized[^\n]*AI 提示词/)
    assert.match(log, /\+table-delete[^\n]*--table-id tbl_ai[^\n]*--yes/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
