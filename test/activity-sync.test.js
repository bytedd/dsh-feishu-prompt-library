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

async function waitForSyncIdle(host, timeout = 10000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const stateRes = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
    const state = await stateRes.json()
    if (!state.remote.syncing) return state
    await sleep(50)
  }
  throw new Error('timed out waiting for sync to settle')
}

test('explicit prompt and note saves always trigger automatic sync when autoSync is enabled', posixCliTest, async () => {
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
    echo '{"items":[{"table_id":"tbl_test","name":"未分类"},{"table_id":"tbl_notes","name":"使用手记"}]}'
    exit 0
    ;;
  *"+field-list"*)
    echo '{"items":[{"field_name":"标题"},{"field_name":"正文"},{"field_name":"分类"},{"field_name":"标签"},{"field_name":"提示词ID"},{"field_name":"更新时间"},{"field_name":"已删除"},{"field_name":"置顶"}]}'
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
    noteCategories: [{ id: 'nc_ai', name: 'AI', order: 0 }],
    prompts: [],
    notes: [],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_test',
      tableIds: { __uncategorized__: 'tbl_test', __notes__: 'tbl_notes' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_test',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const postNote = (note) => host.handle(new Request('http://localhost/feishu-prompt-library/api/note', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ note }),
    }))
    const postSettings = (patch) => host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    }))

    // When autoSync is disabled, saving a note does not trigger automatic sync.
    host.setClientActivity('test-client', false)
    const disabledRes = await postNote({ title: '模型分工策略', content: '主任务用好模型', categoryId: '' })
    assert.equal(disabledRes.status, 200)
    const disabledBody = await disabledRes.json()
    assert.equal(disabledBody.state.remote.syncing, false)

    async function mutateLocally(route, body) {
      const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api' + route, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }))
      const result = await response.json()
      assert.equal(result.ok, true, route)
      assert.equal(result.state.remote.syncing, false, route)
      return result
    }

    // Every local mutation keeps saving without scheduling a remote sync.
    const { category } = await mutateLocally('/category', { action: 'create', name: '本地目录' })
    const { prompt } = await mutateLocally('/prompt', { prompt: { title: '本地提示词', content: '正文', categoryId: category.id } })
    await mutateLocally('/prompt', { prompt: { ...prompt, title: '本地修改' } })
    await mutateLocally('/category', { action: 'rename', id: category.id, name: '重命名目录' })
    await mutateLocally('/category', { action: 'delete', id: category.id })
    await mutateLocally('/prompt/delete', { id: prompt.id })
    const noteCategory = (await mutateLocally('/note-category', { action: 'create', name: '临时手记目录' })).category
    await mutateLocally('/note', { note: { ...disabledBody.note, categoryId: noteCategory.id, pinned: true } })
    await mutateLocally('/note-category', { action: 'rename', id: noteCategory.id, name: '重命名手记目录' })
    await mutateLocally('/note-category', { action: 'delete', id: noteCategory.id })

    const savedNote = (await mutateLocally('/note', { note: { content: '临时手记' } })).note
    await mutateLocally('/note/delete', { id: savedNote.id })
    const definitions = new Map()
    const dispose = host.registerImportCommands({
      register(definition) {
        definitions.set(definition.name, definition)
        return () => definitions.delete(definition.name)
      },
    })
    const commandResult = await definitions.get('save-note').handler({ rawInput: '命令保存的本地手记' })
    dispose()
    assert.equal(commandResult.kind, 'success')
    const localStore = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(localStore.prompts.find((item) => item.id === prompt.id).title, '本地修改')
    assert.equal(localStore.notes.find((item) => item.id === disabledBody.note.id).pinned, true)
    const commandNote = localStore.notes.find((item) => item.content === '命令保存的本地手记')
    assert.ok(commandNote)
    await mutateLocally('/note/delete', { id: commandNote.id })
    await sleep(900)
    await assert.rejects(access(logPath), { code: 'ENOENT' })

    // Re-enable autoSync: updating the note's category triggers automatic sync even when no
    // panel activity lease is active (e.g. window blurred immediately after saving).
    assert.equal((await postSettings({ autoSync: true })).status, 200)
    host.setClientActivity('test-client', false)
    const updatedRes = await postNote({
      id: disabledBody.note.id,
      title: '模型分工策略',
      content: '主任务用好模型',
      categoryId: 'nc_ai',
    })
    assert.equal(updatedRes.status, 200)
    const updatedBody = await updatedRes.json()
    assert.equal(updatedBody.state.remote.syncing, true)
    const log = await waitForLog(logPath, /\+record-batch-create/, 15000)
    assert.match(log, /"分类":"AI"/)

    await waitForSyncIdle(host)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
