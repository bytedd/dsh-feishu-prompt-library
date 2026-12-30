import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'

test('sync reconciles remote move to uncategorized, duplicate/deleted rows, edit-wins-over-delete, and same-ms updates', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-reconcile-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = await writeStatefulCli(dataDir, {
    tables: [
      { table_id: 'tbl_dev', name: '研发' },
      { table_id: 'tbl_uncat', name: '未分类' },
    ],
    records: {
      tbl_dev: [
        // Orphan row marked deleted=true in Feishu (no local counterpart).
        {
          record_id: 'rec_orphan_deleted',
          fields: {
            '提示词ID': 'pv_orphan',
            '标题': '远端标记删除',
            '正文': 'old',
            '分类': '研发',
            '标签': '',
            '更新时间': '500',
            '已删除': true,
          },
        },
        // Duplicate rows for pv_dup (one older, one newer).
        {
          record_id: 'rec_dup_old',
          fields: {
            '提示词ID': 'pv_dup',
            '标题': '重复旧版',
            '正文': 'older body',
            '分类': '研发',
            '标签': '',
            '更新时间': '100',
            '已删除': false,
          },
        },
        {
          record_id: 'rec_dup_new',
          fields: {
            '提示词ID': 'pv_dup',
            '标题': '重复新版',
            '正文': 'newer body',
            '分类': '研发',
            '标签': 'clean',
            '更新时间': '600',
            '已删除': false,
          },
        },
        // Same-timestamp row whose local content differs.
        {
          record_id: 'rec_tie',
          fields: {
            '提示词ID': 'pv_tie',
            '标题': '旧标题',
            '正文': '旧正文',
            '分类': '研发',
            '标签': '',
            '更新时间': '700',
            '已删除': false,
          },
        },
      ],
      tbl_uncat: [
        // Prompt moved on another device from 研发 -> 未分类 (newer updatedAt).
        {
          record_id: 'rec_moved_uncat',
          fields: {
            '提示词ID': 'pv_move_uncat',
            '标题': '已移到未分类',
            '正文': 'moved body',
            '分类': '',
            '标签': '',
            '更新时间': '900',
            '已删除': false,
          },
        },
      ],
    },
  })

  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [{ id: 'cat-dev', name: '研发', order: 0 }],
    noteCategories: [],
    prompts: [
      {
        id: 'pv_move_uncat',
        title: '原本在研发',
        content: 'old body',
        categoryId: 'cat-dev',
        tags: [],
        createdAt: 100,
        updatedAt: 200,
        remoteId: 'rec_old_dev',
        remoteTableId: 'tbl_dev',
      },
      {
        id: 'pv_dup',
        title: '重复旧版',
        content: 'older body',
        categoryId: 'cat-dev',
        tags: [],
        createdAt: 100,
        updatedAt: 100,
        remoteId: 'rec_dup_old',
        remoteTableId: 'tbl_dev',
      },
      {
        id: 'pv_tie',
        title: '同毫秒新标题',
        content: '同毫秒新正文',
        categoryId: 'cat-dev',
        tags: [],
        createdAt: 100,
        updatedAt: 700,
        remoteId: 'rec_tie',
        remoteTableId: 'tbl_dev',
      },
      // Locally edited AFTER lastSyncedAt (500) even though missing on remote -> must survive & recreate!
      {
        id: 'pv_edited_locally',
        title: '本地新编辑',
        content: '不能被远端删除覆盖',
        categoryId: 'cat-dev',
        tags: ['保留'],
        createdAt: 100,
        updatedAt: 800,
        remoteId: 'rec_deleted_remotely',
        remoteTableId: 'tbl_dev',
      },
    ],
    notes: [],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_reconcile',
      tableId: 'tbl_dev',
      tableIds: { 'cat-dev': 'tbl_dev', __uncategorized__: 'tbl_uncat' },
      url: 'http://localhost/base/bas_reconcile?table=tbl_dev',
      lastSyncedAt: 500,
      lastError: '',
      syncVersion: 2,
      syncedIds: ['pv_move_uncat', 'pv_dup', 'pv_tie', 'pv_edited_locally'],
      syncedNoteIds: [],
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const res = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'manual' }),
    }))).json()

    assert.equal(res.ok, true, res.message)
    assert.equal(res.state.remote.lastError, '')

    const byId = new Map(res.state.prompts.map((p) => [p.id, p]))
    assert.equal(byId.size, 4)

    // 1. Remote move to 未分类 cleared categoryId properly!
    assert.equal(byId.get('pv_move_uncat').categoryId, '')
    assert.equal(byId.get('pv_move_uncat').title, '已移到未分类')
    assert.equal(byId.get('pv_move_uncat').remoteTableId, 'tbl_uncat')

    // 2. Duplicate remote records resolved to newer copy & older duplicate + orphan deleted row removed!
    assert.equal(byId.get('pv_dup').title, '重复新版')
    assert.equal(byId.get('pv_dup').remoteId, 'rec_dup_new')

    // 3. Same-timestamp mismatch updated remote and verified!
    assert.equal(byId.get('pv_tie').title, '同毫秒新标题')

    // 4. Local edit after lastSyncedAt survived remote deletion and was recreated in Feishu!
    assert.equal(byId.get('pv_edited_locally').title, '本地新编辑')
    assert.ok(byId.get('pv_edited_locally').remoteId)

    const remoteState = JSON.parse(await readFile(path.join(dataDir, 'remote-state.json'), 'utf8'))
    assert.equal(remoteState.records.tbl_dev.length, 3)
    assert.equal(remoteState.records.tbl_uncat.length, 1)
    assert.equal(remoteState.records.tbl_dev.some((r) => r.record_id === 'rec_orphan_deleted'), false)
    assert.equal(remoteState.records.tbl_dev.some((r) => r.record_id === 'rec_dup_old'), false)
    const remoteTie = remoteState.records.tbl_dev.find((r) => r.fields['提示词ID'] === 'pv_tie')
    assert.equal(remoteTie.fields['标题'], '同毫秒新标题')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
