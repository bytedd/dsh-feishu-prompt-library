import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeInspectableCli } from './helpers/inspectable-lark-cli.mjs'

const STANDARD_FIELDS = ['标题', '正文', '分类', '标签', '提示词ID', '更新时间', '已删除']
const WRITE_COMMAND = /\+(?:field-create|table-create|table-update|table-delete|record-batch-create|record-batch-update|record-delete)/

test('overwrite is refused when the remote cannot be read and nothing changes locally or remotely', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-overwrite-unreadable-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const storePath = path.join(dataDir, 'store.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })

  const { cli, statePath, logPath } = await writeInspectableCli(home, {
    baseToken: 'bas_test',
    tableId: 'tbl_a',
    failRecordList: true,
    state: {
      tables: [{ table_id: 'tbl_a', name: '写作' }],
      fields: { tbl_a: STANDARD_FIELDS },
      records: { tbl_a: [] },
    },
  })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = cli
  await writeFile(storePath, JSON.stringify({
    version: 1,
    revision: 2,
    categories: [{ id: 'cat_local', name: '本地分类', order: 0 }],
    prompts: [{
      id: 'pv_local_only',
      title: '本地独有',
      content: 'only on this machine',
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

    const inspectResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/inspect', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.feishu.cn/base/bas_test?table=tbl_a' }),
    }))
    const inspected = await inspectResponse.json()
    assert.equal(inspectResponse.status, 200)
    assert.equal(inspected.ok, true)
    assert.equal(inspected.readable, false)
    assert.equal(inspected.overwriteAvailable, false)
    assert.equal(inspected.localCount, 1)
    assert.equal(inspected.remoteCount, null)
    assert.match(inspected.message, /permission denied/)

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
    assert.match(result.message, /远端读取失败/)
    assert.match(result.message, /permission denied/)
    assert.equal(result.state.remote.linked, false)

    assert.equal(await readFile(storePath, 'utf8'), storeBefore)
    assert.equal(await readFile(statePath, 'utf8'), remoteBefore)
    assert.doesNotMatch(await readFile(logPath, 'utf8'), WRITE_COMMAND)
    const backups = await readdir(path.join(dataDir, 'backups')).catch(() => [])
    assert.deepEqual(backups.filter((name) => name.startsWith('overwrite-backup.')), [])
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
