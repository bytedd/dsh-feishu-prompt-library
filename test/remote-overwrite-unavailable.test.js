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
      '更新时间': String(values.updatedAt || 1700000000000),
      '已删除': Boolean(values.deleted),
    },
  }
}

function localStore() {
  return {
    version: 1,
    revision: 7,
    categories: [{ id: 'cat_local', name: '本地分类', order: 0 }],
    prompts: [
      {
        id: 'pv_local_only',
        title: '本地独有',
        content: 'only on this machine',
        categoryId: 'cat_local',
        tags: [],
        createdAt: 1,
        updatedAt: 2,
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
  }
}

test('overwrite is refused for a non-standard remote and leaves local data and remote config untouched', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-overwrite-blocked-'))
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
      // tbl_b 缺字段；tbl_a 里有分类与表名不一致、提示词ID 重复的记录；tbl_b 里有已删除记录。
      fields: { tbl_a: STANDARD_FIELDS, tbl_b: STANDARD_FIELDS.filter((name) => name !== '标签') },
      records: {
        tbl_a: [
          remoteRecord('pv_remote_1', { title: '正常', content: 'ok', category: '写作' }),
          remoteRecord('pv_remote_2', { title: '错位', content: 'moved', category: '其他' }),
          remoteRecord('pv_remote_1', { title: '重复', content: 'duplicate id', category: '写作' }),
        ],
        tbl_b: [
          remoteRecord('pv_remote_3', { title: '已删除', content: 'gone', category: '', deleted: true }),
        ],
      },
    },
  })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = cli
  await writeFile(storePath, JSON.stringify(localStore(), null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const storeBefore = await readFile(storePath, 'utf8')
    const remoteBefore = await readFile(statePath, 'utf8')

    const inspectResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/inspect', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.feishu.cn/base/bas_test?table=tbl_a' }),
    }))
    const inspected = await inspectResponse.json()
    assert.equal(inspectResponse.status, 200)
    assert.equal(inspected.ok, true)
    assert.equal(inspected.readable, true)
    assert.equal(inspected.localCount, 1)
    assert.equal(inspected.tableCount, 2)
    assert.equal(inspected.overwriteAvailable, false)
    assert.match(inspected.reason, /缺少字段：标签/)
    assert.match(inspected.reason, /与表名不一致/)
    assert.match(inspected.reason, /重复的提示词ID/)
    assert.match(inspected.reason, /已删除/)

    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.feishu.cn/base/bas_test?table=tbl_a',
        mode: 'overwrite',
      }),
    }))
    const result = await response.json()
    assert.equal(response.status, 400)
    assert.equal(result.ok, false)
    assert.equal(result.overwriteUnavailable, true)
    assert.match(result.message, /不是标准词库结构/)
    assert.match(result.message, /缺少字段：标签/)
    assert.equal(result.state.remote.linked, false)

    // 本地数据、远程配置、远端内容都不能变，也没有生成覆盖备份。
    assert.equal(await readFile(storePath, 'utf8'), storeBefore)
    assert.equal(await readFile(statePath, 'utf8'), remoteBefore)
    assert.doesNotMatch(await readFile(logPath, 'utf8'), WRITE_COMMAND)
    const backups = await readdir(path.join(dataDir, 'backups')).catch(() => [])
    assert.deepEqual(backups.filter((name) => name.startsWith('overwrite-backup.')), [])

    // 未知方式直接拒绝，同样不产生任何副作用。
    const bogus = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        url: 'https://example.feishu.cn/base/bas_test?table=tbl_a',
        mode: 'bogus',
      }),
    }))
    const bogusResult = await bogus.json()
    assert.equal(bogus.status, 400)
    assert.equal(bogusResult.ok, false)
    assert.match(bogusResult.message, /未知的关联方式/)
    assert.equal(await readFile(storePath, 'utf8'), storeBefore)
    assert.equal(await readFile(statePath, 'utf8'), remoteBefore)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
