import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { writeStatefulCli } from './helpers/stateful-lark-cli.mjs'
import { SYNC_REASONS } from '../lib/store.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForSyncIdle(host, timeout = 10000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    const res = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
    const state = await res.json()
    if (!state.remote.syncing) return state
    await sleep(40)
  }
  throw new Error('timed out waiting for sync to settle')
}

test('sync timing lifecycle handles cancel-on-disable, restore pause, reason merging, and exclusive lock recovery', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-lifecycle-'))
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
    noteCategories: [],
    prompts: [{
      id: 'pv_only',
      title: '唯一提示词',
      content: '初始内容',
      categoryId: '',
      tags: [],
      createdAt: 100,
      updatedAt: 100,
      remoteId: '',
      remoteTableId: '',
    }],
    notes: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_lifecycle',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'http://localhost/base/bas_lifecycle?table=tbl_uncategorized',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  const post = (host, route, body) => host.handle(new Request(`http://localhost/feishu-prompt-library/api${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  try {
    const host = await import('../lib/index.js')

    // Initial sync pushes pv_only to remote.
    const initial = await (await post(host, '/sync', { reason: 'manual' })).json()
    assert.equal(initial.ok, true)
    assert.equal(initial.created, 1)
    const seqAfterInitial = initial.state.stateSeq
    assert.ok(seqAfterInitial > 0)

    // 1. Disabling autoSync before debounce fires cancels the pending sync immediately.
    const saved = await (await post(host, '/prompt', {
      prompt: { id: 'pv_only', title: '未同步的修改', content: '应该被取消同步', categoryId: '' },
    })).json()
    assert.equal(saved.ok, true)
    assert.equal(saved.state.remote.syncing, true)

    const disabled = await (await post(host, '/settings', { autoSync: false })).json()
    assert.equal(disabled.ok, true)
    assert.equal(disabled.state.remote.syncing, false)
    assert.ok(disabled.state.stateSeq > saved.state.stateSeq)

    // A stale client or another automatic caller cannot bypass the master switch.
    for (const reason of SYNC_REASONS) {
      if (['manual', 'link', 'create'].includes(reason)) continue
      const skipped = await (await post(host, '/sync', { reason })).json()
      assert.equal(skipped.ok, false, reason)
      assert.equal(skipped.skipped, true, reason)
      assert.equal(skipped.state.remote.syncTotal, initial.state.remote.syncTotal, reason)
      assert.equal(skipped.state.remote.syncing, false, reason)
    }
    const localAfterDisable = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(localAfterDisable.settings.autoSync, false)
    assert.equal(localAfterDisable.prompts[0].title, '未同步的修改')

    await sleep(650)
    const remoteAfterDisable = JSON.parse(await readFile(path.join(dataDir, 'remote-state.json'), 'utf8'))
    assert.equal(remoteAfterDisable.records.tbl_uncategorized[0].fields['标题'], '唯一提示词')

    // Manual sync remains available while autoSync is disabled.
    const syncedUpdate = await (await post(host, '/sync', { reason: 'manual' })).json()
    assert.equal(syncedUpdate.ok, true)
    assert.equal(syncedUpdate.state.settings.autoSync, false)
    // Re-enable automatic sync for subsequent operations.
    await post(host, '/settings', { autoSync: true })

    // 2. Deleting the last item arms 'prompt-delete'; an immediate 'panel-open' must merge
    // and preserve 'prompt-delete' instead of tripping the empty-local guardrail!
    const deletedRes = await (await post(host, '/prompt/delete', { id: 'pv_only' })).json()
    assert.equal(deletedRes.ok, true)
    assert.equal(deletedRes.state.remote.syncing, true)

    const panelOpenDuringDelete = await (await post(host, '/sync', { reason: 'panel-open' })).json()
    assert.equal(panelOpenDuringDelete.ok, true, 'panel-open must inherit pending prompt-delete reason')
    assert.equal(panelOpenDuringDelete.removed, 1)
    assert.equal(panelOpenDuringDelete.state.remote.lastError, '')
    await waitForSyncIdle(host)

    // A remote backup snapshot was created before deleting pv_only!
    const snapList = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/backup/snapshots'))).json()
    assert.equal(snapList.ok, true)
    assert.ok(snapList.snapshots.length >= 1)
    const remoteSnap = snapList.snapshots.find((s) => s.kind === 'remote')
    assert.ok(remoteSnap)

    // 3. Create a prompt (arming auto-sync debounce) then immediately restore snapshot:
    // restore must cancel the pending auto-sync and pause panel-open sync until manual sync!
    const transient = await (await post(host, '/prompt', {
      prompt: { title: '临时提示词', content: '将被恢复覆盖' },
    })).json()
    assert.equal(transient.state.remote.syncing, true)

    const restored = await (await post(host, '/backup/restore', { id: remoteSnap.id })).json()
    assert.equal(restored.ok, true)
    assert.equal(restored.state.remote.syncing, false)
    assert.equal(restored.state.prompts.length, 1)

    // Wait past debounce window: remote MUST still be empty (restore never auto-pushes).
    await sleep(650)
    const remoteAfterRestore = JSON.parse(await readFile(path.join(dataDir, 'remote-state.json'), 'utf8'))
    assert.equal(remoteAfterRestore.records.tbl_uncategorized.length, 0)

    // Activity endpoint reports panelSyncPaused: true after restore.
    const actPaused = await (await post(host, '/activity', { clientId: 'c1', active: true })).json()
    assert.equal(actPaused.ok, true)
    assert.equal(actPaused.linked, true)
    assert.equal(actPaused.panelSyncPaused, true)
    const stalePanelOpen = await (await post(host, '/sync', { reason: 'panel-open' })).json()
    assert.equal(stalePanelOpen.skipped, true)
    assert.equal(stalePanelOpen.state.remote.syncing, false)

    // Explicit manual sync clears panelSyncPaused and pushes the restored data.
    const afterManual = await (await post(host, '/sync', { reason: 'manual' })).json()
    assert.equal(afterManual.ok, true)
    assert.equal(afterManual.created, 1)

    const actResumed = await (await post(host, '/activity', { clientId: 'c1', active: true })).json()
    assert.equal(actResumed.panelSyncPaused, false)

    // 4. Failed /remote/link must never leave syncing stuck true.
    const badLink = await post(host, '/remote/link', { url: '' })
    assert.equal(badLink.status, 400)
    const stateAfterBadLink = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(stateAfterBadLink.remote.syncing, false)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
