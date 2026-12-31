import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { BACKUP_LIMIT, backupDir } from '../lib/store.js'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'

test('sync backs up remote before deletions with 3-copy rotation and blocks empty-local auto-wipe', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-remote-backup-sync-'))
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
    prompts: [
      { id: 'pv_1', title: '提示词 1', content: '正文 1', categoryId: '', tags: [], createdAt: 10, updatedAt: 20, remoteId: '', remoteTableId: '' },
      { id: 'pv_2', title: '提示词 2', content: '正文 2', categoryId: '', tags: [], createdAt: 11, updatedAt: 21, remoteId: '', remoteTableId: '' },
      { id: 'pv_3', title: '提示词 3', content: '正文 3', categoryId: '', tags: [], createdAt: 12, updatedAt: 22, remoteId: '', remoteTableId: '' },
      { id: 'pv_4', title: '提示词 4', content: '正文 4', categoryId: '', tags: [], createdAt: 13, updatedAt: 23, remoteId: '', remoteTableId: '' },
      { id: 'pv_5', title: '提示词 5', content: '正文 5', categoryId: '', tags: [], createdAt: 14, updatedAt: 24, remoteId: '', remoteTableId: '' },
    ],
    notes: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_backup_sync',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'http://localhost/base/bas_backup_sync?table=tbl_uncategorized',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')

    // Initial sync pushes all 5 prompts to remote (no remote deletions yet -> no remote-backup).
    const initial = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'manual' }),
    }))).json()
    assert.equal(initial.ok, true)
    assert.equal(initial.created, 5)

    // Delete 4 prompts one by one and sync each time -> remote-backup.*.json should rotate to BACKUP_LIMIT (3).
    for (const id of ['pv_1', 'pv_2', 'pv_3', 'pv_4']) {
      await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt/delete', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id }),
      }))
      const res = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: 'prompt-delete' }),
      }))).json()
      assert.equal(res.ok, true)
      assert.equal(res.removed, 1)
    }

    const backups = (await readdir(backupDir())).filter((name) => name.startsWith('remote-backup.')).sort().reverse()
    assert.equal(backups.length, BACKUP_LIMIT)
    const newestBackup = JSON.parse(await readFile(path.join(backupDir(), backups[0]), 'utf8'))
    assert.equal(newestBackup.kind, 'remote-before-overwrite')
    assert.equal(newestBackup.prompts.length, 2) // Before deleting pv_4, remote still had pv_4 and pv_5.

    // Now delete the last remaining prompt locally (leaving 0 active local items),
    // then trigger an automated 'panel-open' sync -> guardrail MUST block wiping remote!
    const disabled = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ autoSync: false }),
    }))).json()
    assert.equal(disabled.ok, true)
    await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'pv_5' }),
    }))
    const settings = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ autoSync: true }),
    }))).json()
    assert.equal(settings.ok, true)
    const blocked = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'panel-open' }),
    }))).json()
    assert.equal(blocked.ok, false)
    assert.match(blocked.message, /已拦截本次自动同步/)

    // Verify remote still holds pv_5 untouched.
    const remoteStateAfterBlock = JSON.parse(await readFile(path.join(dataDir, 'remote-state.json'), 'utf8'))
    assert.equal(remoteStateAfterBlock.records.tbl_uncategorized.length, 1)

    // Manual sync is allowed to confirm the empty wipe, and backs up remote before deleting.
    const manualWipe = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'manual' }),
    }))).json()
    assert.equal(manualWipe.ok, true)
    assert.equal(manualWipe.removed, 1)

    const remoteStateAfterManual = JSON.parse(await readFile(path.join(dataDir, 'remote-state.json'), 'utf8'))
    assert.equal(remoteStateAfterManual.records.tbl_uncategorized.length, 0)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
