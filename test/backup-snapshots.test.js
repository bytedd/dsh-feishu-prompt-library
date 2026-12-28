import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import {
  BACKUP_LIMIT,
  backupDir,
  backupRemoteBeforeWrite,
  backupStoreForOverwrite,
  listOverwriteBackups,
  loadStore,
  restoreFromBackupSnapshot,
} from '../lib/store.js'
import { handle } from '../lib/index.js'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClientModule() {
  let client
  function createElement(type, props) {
    const children = Array.from(arguments).slice(2)
    const nextProps = { ...(props || {}) }
    if (children.length) nextProps.children = children.length === 1 ? children[0] : children
    if (typeof type !== 'function') return { type, props: nextProps }
    return type(nextProps)
  }
  const react = {
    createElement,
    useState(initial) {
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useRef(initial) { return { current: initial } },
    useMemo(factory) { return factory() },
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return client
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props && node.props.children)
}

test('rolling 3-copy overwrite/remote backup pools, snapshot API, restore, and SettingsDialog UI', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-backup-snapshots-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home

  await mkdir(dataDir, { recursive: true })
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 5,
    categories: [{ id: 'cat-dev', name: '研发', order: 0 }],
    prompts: [{
      id: 'pv_local_1',
      title: '本地原始提示词',
      content: '本地正文',
      categoryId: 'cat-dev',
      tags: ['本地'],
      createdAt: 100,
      updatedAt: 200,
      remoteId: 'rec_1',
      remoteTableId: 'tbl_1',
    }],
    notes: [{
      id: 'nt_local_1',
      title: '本地手记',
      content: '本地经验',
      tags: ['技巧'],
      pinned: true,
      createdAt: 110,
      updatedAt: 210,
      remoteId: 'rec_n1',
      remoteTableId: 'tbl_notes',
    }],
    settings: { autoSync: true, copyMode: 'content', backupDir: '' },
    remote: {
      baseToken: 'bas_keep_me',
      tableId: 'tbl_1',
      tableIds: { 'cat-dev': 'tbl_1', __notes__: 'tbl_notes' },
      url: 'http://localhost/base/bas_keep_me?table=tbl_1',
      lastSyncedAt: 500,
      lastError: '',
      syncVersion: 3,
      syncedIds: ['pv_local_1'],
      syncedNoteIds: ['nt_local_1'],
      syncTotal: 3,
      syncLog: [],
    },
  }, null, 2), 'utf8')

  try {
    await loadStore()

    // 1. Local overwrite backups roll at BACKUP_LIMIT (3).
    for (let i = 0; i < 5; i += 1) {
      await backupStoreForOverwrite()
    }
    const localFiles = (await readdir(backupDir())).filter((name) => name.startsWith('overwrite-backup.'))
    assert.equal(localFiles.length, BACKUP_LIMIT)

    // 2. Remote-before-overwrite backups roll independently at BACKUP_LIMIT (3).
    for (let i = 1; i <= 5; i += 1) {
      await backupRemoteBeforeWrite({
        reason: 'manual',
        baseToken: 'bas_keep_me',
        url: 'http://localhost/base/bas_keep_me',
        tables: [{ tableId: 'tbl_1', name: '研发' }, { tableId: 'tbl_notes', name: '使用手记' }],
        records: [{
          id: `pv_remote_${i}`,
          recordId: `rec_r${i}`,
          tableId: 'tbl_1',
          title: `远端提示词 #${i}`,
          content: `远端正文 #${i}`,
          category: '研发',
          tags: ['远端'],
          updatedAt: 1000 + i,
          deleted: false,
        }],
        noteRecords: [{
          id: `nt_remote_${i}`,
          recordId: `rec_rn${i}`,
          tableId: 'tbl_notes',
          title: `远端手记 #${i}`,
          content: `远端手记内容 #${i}`,
          tags: ['云端'],
          pinned: false,
          updatedAt: 2000 + i,
          deleted: false,
        }],
      })
    }
    const allFiles = await readdir(backupDir())
    const remoteFiles = allFiles.filter((name) => name.startsWith('remote-backup.'))
    assert.equal(remoteFiles.length, BACKUP_LIMIT)
    assert.equal(allFiles.filter((name) => name.startsWith('overwrite-backup.')).length, BACKUP_LIMIT)

    // 3. GET /backup/snapshots lists both pools (3 + 3 = 6).
    const listResp = await (await handle(new Request('http://localhost/feishu-prompt-library/api/backup/snapshots'))).json()
    assert.equal(listResp.ok, true)
    assert.equal(listResp.limit, BACKUP_LIMIT)
    assert.equal(listResp.snapshots.length, BACKUP_LIMIT * 2)
    const remoteSnap = listResp.snapshots.find((s) => s.kind === 'remote')
    assert.ok(remoteSnap)
    assert.equal(remoteSnap.promptCount, 1)
    assert.equal(remoteSnap.noteCount, 1)

    // 4. POST /backup/restore rejects path traversal and non-snapshot files.
    for (const badId of ['../store.json', 'store.2026-01-01.json', 'remote-backup.missing.json', '']) {
      const badResp = await handle(new Request('http://localhost/feishu-prompt-library/api/backup/restore', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ id: badId }),
      }))
      assert.equal(badResp.status, 400)
    }

    // 5. POST /backup/restore restores remote snapshot to local, auto-backs up current local store,
    // preserves remote connection metadata, and clears syncedIds/remoteId so next manual sync pushes safely.
    const restoreResp = await (await handle(new Request('http://localhost/feishu-prompt-library/api/backup/restore', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: remoteSnap.id }),
    }))).json()
    assert.equal(restoreResp.ok, true)
    assert.equal(restoreResp.kind, 'remote')
    assert.equal(restoreResp.restoredPrompts, 1)
    assert.equal(restoreResp.restoredNotes, 1)
    assert.ok(restoreResp.backupPath)
    assert.equal(restoreResp.state.prompts[0].id, 'pv_remote_5')
    assert.equal(restoreResp.state.notes[0].id, 'nt_remote_5')
    assert.equal(restoreResp.state.remote.baseToken, 'bas_keep_me')

    const persisted = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.equal(persisted.prompts[0].remoteId, '')
    assert.equal(persisted.notes[0].remoteId, '')
    assert.deepEqual(persisted.remote.syncedIds, [])
    assert.deepEqual(persisted.remote.syncedNoteIds, [])
    assert.equal(persisted.remote.syncVersion, 0)

    // Auto-backup during restore still respects BACKUP_LIMIT (3) for overwrite-backup.*.
    const listedAfter = await listOverwriteBackups()
    assert.equal(listedAfter.filter((s) => s.kind === 'local').length, BACKUP_LIMIT)
    assert.equal(listedAfter.filter((s) => s.kind === 'remote').length, BACKUP_LIMIT)

    // 6. SettingsDialog renders snapshot badges & restore buttons cleanly.
    const client = loadClientModule()
    const tree = client.SettingsDialog({
      state: restoreResp.state,
      initialSnapshots: listedAfter,
      onClose: () => {},
      onRefresh: () => {},
      onLogin: () => {},
      onInspect: async () => ({ ok: true }),
      onLink: async () => {},
      onCreate: async () => {},
      onSync: async () => {},
      onSettings: async () => ({ ok: true, state: restoreResp.state }),
      onOpenBackup: async () => {},
      onListBackups: async () => ({ ok: true, snapshots: listedAfter }),
      onRestoreBackup: async () => restoreResp,
      onToast: () => {},
    })
    const text = textOf(tree)
    assert.match(text, /灾备快照/)
    assert.match(text, /本地覆盖前/)
    assert.match(text, /远端覆盖前/)
    assert.match(text, /恢复到本地/)

    // Also verify direct restoreFromBackupSnapshot rejects invalid filenames.
    await assert.rejects(() => restoreFromBackupSnapshot('../evil.json'), /无效的快照文件名/)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
