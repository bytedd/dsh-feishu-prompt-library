import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'

test('sync log keeps only the newest 100 entries', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-log-cap-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  process.env.FEISHU_PROMPT_LIBRARY_CLI = await writeStatefulCli(dataDir, {
    tables: [{ table_id: 'tbl_uncategorized', name: '未分类' }],
    records: {},
  })
  const existingLog = Array.from({ length: 100 }, (_, index) => ({
    at: 1000 + index,
    reason: 'manual',
    ok: true,
    changed: false,
    created: 0,
    updated: 0,
    pulled: 0,
    removed: 0,
    deleted: 0,
    recreated: false,
    durationMs: 5,
  }))
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [{
      id: 'pv_local',
      title: '标题',
      content: '正文',
      categoryId: '',
      tags: [],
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
      syncTotal: 100,
      syncLog: existingLog,
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'panel-open' }),
    }))
    assert.equal((await response.json()).ok, true)

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(saved.remote.syncLog.length, 100)
    assert.equal(saved.remote.syncLog[0].at, 1001, 'the oldest entry is trimmed first')
    assert.equal(saved.remote.syncLog.at(-1).reason, 'panel-open')
    assert.equal(saved.remote.syncTotal, 101, 'the total keeps counting past the 100-entry window')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
