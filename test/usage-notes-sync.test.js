import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { normalizeStore } from '../lib/store.js'
import { NOTES_TABLE_KEY, NOTES_TABLE_NAME, inspectRemote, overwriteLocalFromRemote } from '../lib/sync-engine.js'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'

test('usage notes sync bidirectionally with the reserved Feishu table and support inspect/overwrite', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-notes-sync-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = await writeStatefulCli(dataDir, {
    tables: [{ table_id: 'tbl_uncategorized', name: '未分类' }],
    records: {},
  })
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    noteCategories: [{ id: 'nc_work', name: '编程协作', order: 0 }],
    prompts: [{
      id: 'pv_1',
      title: '代码评审',
      content: '请审查这段代码',
      categoryId: '',
      tags: ['研发'],
      createdAt: 10,
      updatedAt: 20,
      remoteId: '',
      remoteTableId: '',
    }],
    notes: [{
      id: 'nt_1',
      title: '上下文控制',
      content: '长对话前先让模型总结当前状态',
      categoryId: 'nc_work',
      tags: ['上下文', '经验'],
      pinned: true,
      createdAt: 30,
      updatedAt: 40,
      remoteId: '',
      remoteTableId: '',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: 'bas_notes_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'http://localhost/base/bas_notes_test?table=tbl_uncategorized',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const syncResp = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'note-save' }),
    }))).json()
    assert.equal(syncResp.ok, true)
    assert.equal(syncResp.created, 2)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    const notesTableId = saved.remote.tableIds[NOTES_TABLE_KEY]
    assert.ok(notesTableId)
    assert.equal(saved.notes.length, 1)
    assert.ok(saved.notes[0].remoteId)
    assert.equal(saved.notes[0].remoteTableId, notesTableId)
    assert.deepEqual(saved.remote.syncedNoteIds, ['nt_1'])

    const inspected = await inspectRemote('bas_notes_test', 'tbl_uncategorized')
    assert.equal(inspected.ok, true)
    assert.equal(inspected.overwrite.available, true)
    assert.equal(inspected.notesTableId, notesTableId)
    assert.equal(inspected.activeNoteCount, 1)
    assert.equal(inspected.noteRecords[0].pinned, true)
    assert.equal(inspected.noteRecords[0].category, '编程协作')
    assert.equal(inspected.tables.some((t) => t.name === NOTES_TABLE_NAME), true)

    const localTarget = normalizeStore({
      categories: [],
      prompts: [],
      notes: [{ id: 'nt_local_only', title: '', content: '仅本地手记', tags: [], pinned: false }],
      remote: {},
    })
    const overwritten = await overwriteLocalFromRemote(localTarget, {
      baseToken: 'bas_notes_test',
      tableId: 'tbl_uncategorized',
      url: 'http://localhost/base/bas_notes_test',
    })
    assert.equal(overwritten.ok, true)
    assert.equal(overwritten.removedLocalNotes, 1)
    assert.equal(localTarget.categories.length, 0)
    assert.equal(localTarget.noteCategories.length, 1)
    assert.equal(localTarget.noteCategories[0].name, '编程协作')
    assert.equal(localTarget.prompts.length, 1)
    assert.equal(localTarget.notes.length, 1)
    assert.equal(localTarget.notes[0].pinned, true)
    assert.equal(localTarget.notes[0].categoryId, localTarget.noteCategories[0].id)
    assert.equal(localTarget.remote.tableIds[NOTES_TABLE_KEY], notesTableId)

    // Deleting the last note in Feishu should delete it locally rather than resurrecting it.
    const remoteStatePath = path.join(dataDir, 'remote-state.json')
    const remoteState = JSON.parse(await readFile(remoteStatePath, 'utf8'))
    remoteState.records[notesTableId] = []
    await writeFile(remoteStatePath, JSON.stringify(remoteState, null, 2), 'utf8')

    const syncAfterRemoteDelete = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'manual' }),
    }))).json()
    assert.equal(syncAfterRemoteDelete.ok, true)
    assert.equal(syncAfterRemoteDelete.deleted, 1)
    assert.equal(syncAfterRemoteDelete.state.notes.length, 0)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
