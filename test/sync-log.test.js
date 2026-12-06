import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'

function syncRequest(reason) {
  const body = reason === undefined ? {} : { reason }
  return new Request('http://localhost/feishu-prompt-library/api/sync', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('every sync leaves a local record with its time, trigger and change summary', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-log-'))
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
    prompts: [{
      id: 'pv_local',
      title: '标题',
      content: '正文',
      categoryId: '',
      tags: ['sync'],
      createdAt: 1,
      updatedAt: 2,
      remoteId: '',
      remoteTableId: '',
    }],
    settings: { autoSync: false, copyMode: 'content' },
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
    const readStore = async () => JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))

    const first = await (await host.handle(syncRequest('panel-open'))).json()
    assert.equal(first.ok, true)
    let saved = await readStore()
    assert.equal(saved.remote.syncLog.length, 1)
    const firstEntry = saved.remote.syncLog[0]
    assert.equal(firstEntry.reason, 'panel-open')
    assert.equal(firstEntry.ok, true)
    assert.equal(firstEntry.changed, true)
    assert.equal(firstEntry.created, 1)
    assert.equal(firstEntry.updated, 0)
    assert.ok(firstEntry.at > 0 && firstEntry.at <= Date.now())
    assert.ok(Number.isInteger(firstEntry.durationMs) && firstEntry.durationMs >= 0)
    assert.equal(saved.remote.syncTotal, 1)

    const second = await (await host.handle(syncRequest('manual'))).json()
    assert.equal(second.ok, true)
    saved = await readStore()
    assert.equal(saved.remote.syncLog.length, 2)
    const secondEntry = saved.remote.syncLog[1]
    assert.equal(secondEntry.reason, 'manual')
    assert.equal(secondEntry.changed, false)
    assert.equal(secondEntry.created, 0)
    assert.equal(secondEntry.updated, 0)
    assert.equal(saved.remote.syncTotal, 2)

    const edited = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: { id: 'pv_local', title: '改过的标题', content: '改过的正文', categoryId: '' } }),
    }))
    assert.equal((await edited.json()).ok, true)

    const third = await (await host.handle(syncRequest('prompt-save'))).json()
    assert.equal(third.ok, true)
    saved = await readStore()
    const thirdEntry = saved.remote.syncLog.at(-1)
    assert.equal(saved.remote.syncLog.length, 3)
    assert.equal(thirdEntry.reason, 'prompt-save')
    assert.equal(thirdEntry.changed, true)
    assert.equal(thirdEntry.created, 0)
    assert.equal(thirdEntry.updated, 1)

    const unknown = await (await host.handle(syncRequest('not-a-reason'))).json()
    assert.equal(unknown.ok, true)
    saved = await readStore()
    assert.equal(saved.remote.syncLog.at(-1).reason, 'manual')
    assert.equal(saved.remote.syncTotal, 4)

    const state = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(state.remote.syncLog.length, 4)
    assert.equal(state.remote.syncTotal, 4)
    assert.deepEqual(state.remote.syncLog.map((entry) => entry.reason), ['panel-open', 'manual', 'prompt-save', 'manual'])
    assert.equal(state.remote.lastSyncedAt, saved.remote.lastSyncedAt)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
