import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeInspectableCli } from './helpers/inspectable-lark-cli.mjs'

const STANDARD_FIELDS = ['标题', '正文', '分类', '标签', '提示词ID', '更新时间', '已删除']
const WRITE_COMMAND = /\+(?:field-create|table-create|table-update|table-delete|record-batch-create|record-batch-update|record-delete)/

function remoteRecord(id, values) {
  return {
    record_id: 'rec_' + id,
    fields: {
      '标题': values.title,
      '正文': values.content,
      '分类': values.category,
      '标签': (values.tags || []).join(','),
      '提示词ID': id,
      '更新时间': String(values.updatedAt),
      '已删除': false,
    },
  }
}

test('overwrite link replaces local with remote, backs up local-only prompts and never writes to the Base', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-overwrite-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const storePath = path.join(dataDir, 'store.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })

  const { cli, statePath, logPath } = await writeInspectableCli(home, {
    baseToken: 'bas_test',
    tableId: 'tbl_a',
    state: {
      tables: [
        { table_id: 'tbl_a', name: '写作' },
        { table_id: 'tbl_b', name: '未分类' },
      ],
      fields: { tbl_a: STANDARD_FIELDS, tbl_b: STANDARD_FIELDS },
      records: {
        tbl_a: [
          remoteRecord('pv_remote_1', { title: '远端标题一', content: '远端正文一', category: '写作', tags: ['远端'], updatedAt: 1700000000000 }),
          remoteRecord('pv_remote_2', { title: '远端标题二', content: '远端正文二', category: '写作', tags: [], updatedAt: 1700000001000 }),
        ],
        tbl_b: [
          remoteRecord('pv_remote_3', { title: '远端标题三', content: '远端正文三', category: '', tags: [], updatedAt: 1700000002000 }),
        ],
      },
    },
  })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = cli

  await writeFile(storePath, JSON.stringify({
    version: 1,
    revision: 3,
    categories: [{ id: 'cat_local', name: '本地分类', order: 0 }],
    prompts: [
      {
        id: 'pv_local_only',
        title: '本地独有',
        content: 'only on this machine',
        categoryId: 'cat_local',
        tags: ['本地'],
        createdAt: 1,
        updatedAt: 2,
        remoteId: '',
        remoteTableId: '',
      },
      {
        id: 'pv_remote_1',
        title: '本地旧标题',
        content: 'local stale copy',
        categoryId: 'cat_local',
        tags: ['旧'],
        createdAt: 1,
        updatedAt: 1900000000000,
        remoteId: '',
        remoteTableId: '',
      },
    ],
    settings: { autoSync: false, copyMode: 'content' },
    remote: {
      baseToken: '',
      tableId: '',
      tableIds: {},
      legacyTableId: '',
      legacyTableIds: [],
      url: '',
      lastSyncedAt: 0,
      lastError: '',
      syncVersion: 0,
      syncedIds: [],
      syncTotal: 0,
      syncLog: [],
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const remoteBefore = await readFile(statePath, 'utf8')

    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.feishu.cn/base/bas_test?table=tbl_a',
        mode: 'overwrite',
      }),
    }))
    const result = await response.json()

    assert.equal(response.status, 200)
    assert.equal(result.ok, true)
    assert.equal(result.mode, 'overwrite')
    assert.equal(result.removedLocal, 1)
    assert.equal(result.pulled, 3)

    const stored = JSON.parse(await readFile(storePath, 'utf8'))
    const byId = new Map(stored.prompts.map((prompt) => [prompt.id, prompt]))
    assert.deepEqual([...byId.keys()].sort(), ['pv_remote_1', 'pv_remote_2', 'pv_remote_3'])
    assert.equal(byId.get('pv_remote_1').title, '远端标题一')
    assert.equal(byId.get('pv_remote_1').content, '远端正文一')
    assert.deepEqual(byId.get('pv_remote_1').tags, ['远端'])
    assert.equal(byId.get('pv_remote_1').updatedAt, 1700000000000)
    assert.equal(byId.get('pv_remote_1').remoteId, 'rec_pv_remote_1')
    assert.equal(byId.get('pv_remote_1').remoteTableId, 'tbl_a')
    assert.equal(byId.get('pv_remote_3').categoryId, '')
    assert.equal(byId.get('pv_remote_3').remoteTableId, 'tbl_b')
    assert.deepEqual(stored.categories.map((category) => category.name), ['写作'])
    const writingCategoryId = stored.categories[0].id
    assert.equal(byId.get('pv_remote_1').categoryId, writingCategoryId)

    assert.equal(stored.remote.baseToken, 'bas_test')
    assert.equal(stored.remote.tableId, 'tbl_a')
    assert.equal(stored.remote.tableIds[writingCategoryId], 'tbl_a')
    assert.equal(stored.remote.tableIds.__uncategorized__, 'tbl_b')
    assert.deepEqual(stored.remote.legacyTableIds, [])
    assert.equal(stored.remote.lastError, '')
    assert.equal(result.state.remote.linked, true)

    // 本地独有的内容必须先备份再移除。
    const backupNames = (await readdir(path.join(dataDir, 'backups')))
      .filter((name) => name.startsWith('overwrite-backup.'))
    assert.equal(backupNames.length, 1)
    assert.equal(result.backupPath, path.join(dataDir, 'backups', backupNames[0]))
    const backup = JSON.parse(await readFile(path.join(dataDir, 'backups', backupNames[0]), 'utf8'))
    assert.ok(backup.prompts.some((prompt) => prompt.id === 'pv_local_only'))

    // 覆盖全程不写远端，也不改远端结构。
    assert.equal(await readFile(statePath, 'utf8'), remoteBefore)
    const log = await readFile(logPath, 'utf8')
    assert.match(log, /\+record-list/)
    assert.doesNotMatch(log, WRITE_COMMAND)

    // 覆盖之后的一次普通同步应当是空操作，仍然不碰远端。
    const syncResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'manual' }),
    }))
    const synced = await syncResponse.json()
    assert.equal(synced.ok, true)
    assert.equal(synced.created, 0)
    assert.equal(synced.removed, 0)
    assert.equal(await readFile(statePath, 'utf8'), remoteBefore)
    assert.doesNotMatch(await readFile(logPath, 'utf8'), WRITE_COMMAND)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
