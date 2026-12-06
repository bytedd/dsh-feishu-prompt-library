import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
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
      '标签': '',
      '提示词ID': id,
      '更新时间': String(values.updatedAt),
      '已删除': false,
    },
  }
}

test('inspect reports local and remote counts plus overwrite availability without touching either side', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-inspect-'))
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
      tables: [{ table_id: 'tbl_a', name: '写作' }],
      fields: { tbl_a: STANDARD_FIELDS },
      records: {
        tbl_a: [
          remoteRecord('pv_remote_1', { title: '一', content: '1', category: '写作', updatedAt: 1700000000000 }),
          remoteRecord('pv_remote_2', { title: '二', content: '2', category: '写作', updatedAt: 1700000001000 }),
        ],
      },
    },
  })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = cli
  await writeFile(storePath, JSON.stringify({
    version: 1,
    revision: 1,
    categories: [{ id: 'cat_local', name: '本地分类', order: 0 }],
    prompts: [{
      id: 'pv_local_1',
      title: '本地一',
      content: 'local',
      categoryId: 'cat_local',
      tags: [],
      createdAt: 1,
      updatedAt: 2,
      remoteId: '',
      remoteTableId: '',
    }],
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
    const storeBefore = await readFile(storePath, 'utf8')
    const remoteBefore = await readFile(statePath, 'utf8')

    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/inspect', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.feishu.cn/base/bas_test?table=tbl_a' }),
    }))
    const result = await response.json()

    assert.equal(response.status, 200)
    assert.equal(result.ok, true)
    assert.equal(result.readable, true)
    assert.equal(result.localCount, 1)
    assert.equal(result.remoteCount, 2)
    assert.equal(result.tableCount, 1)
    assert.equal(result.overwriteAvailable, true)
    assert.equal(result.reason, '')

    assert.equal(await readFile(storePath, 'utf8'), storeBefore)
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
