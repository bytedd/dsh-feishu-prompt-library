import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

test('settings can change the backup directory while keeping three backups', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-backup-setting-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const customBackupDir = path.join(home, 'custom-backups')
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [{
      id: 'pv_backup_setting',
      title: '版本 0',
      content: '正文 0',
      categoryId: '',
      tags: [],
      createdAt: 1,
      updatedAt: 1,
      remoteId: '',
    }],
    settings: { autoSync: false, copyMode: 'content' },
    remote: { baseToken: '', tableId: '', url: '', lastSyncedAt: 0, lastError: '' },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const settingsResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ backupDir: customBackupDir }),
    }))
    const settings = await settingsResponse.json()
    assert.equal(settingsResponse.status, 200)
    assert.equal(settings.state.backup.dir, customBackupDir)
    assert.equal(settings.state.backup.configured, true)

    for (let version = 1; version <= 4; version += 1) {
      const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt: {
            id: 'pv_backup_setting',
            title: `版本 ${version}`,
            content: `正文 ${version}`,
          },
        }),
      }))
      assert.equal(response.status, 200)
    }

    const backups = (await readdir(customBackupDir))
      .filter((name) => /^store\..+\.json$/.test(name))
    assert.equal(backups.length, 3)

    const invalid = await host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ backupDir: 'relative-backups' }),
    }))
    assert.equal(invalid.status, 400)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
