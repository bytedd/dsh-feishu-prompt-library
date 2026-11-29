import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

function runJsonProcess(cwd, env, script) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['--input-type=module', '-e', script], {
      cwd,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    let stdout = ''
    let stderr = ''
    child.stdout.on('data', (chunk) => { stdout += chunk })
    child.stderr.on('data', (chunk) => { stderr += chunk })
    child.on('error', reject)
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(stderr || `child exited ${code}`))
        return
      }
      resolve(JSON.parse(stdout))
    })
  })
}

test('store keeps three timestamped backups and restores the newest valid one', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-backups-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const backupDir = path.join(dataDir, 'backups')
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: [{
      id: 'pv_backup',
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
    for (let version = 1; version <= 4; version += 1) {
      const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          prompt: {
            id: 'pv_backup',
            title: `版本 ${version}`,
            content: `正文 ${version}`,
            categoryId: '',
            tags: [],
          },
        }),
      }))
      assert.equal(response.status, 200)
    }

    const backups = (await readdir(backupDir))
      .filter((name) => /^store\..+\.json$/.test(name))
      .sort()
    assert.equal(backups.length, 3)
    assert.ok(backups.every((name) => /store\.\d{4}-\d{2}-\d{2}T/.test(name)))

    await writeFile(path.join(dataDir, 'store.json'), '{broken json', 'utf8')
    const state = await runJsonProcess(root, { ...process.env, DSH_HOME: home }, `
      const host = await import('./lib/index.js')
      const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
      process.stdout.write(JSON.stringify(await response.json()))
    `)
    assert.equal(state.prompts[0].title, '版本 3')

    const backupsAfterRecovery = (await readdir(backupDir))
      .filter((name) => /^store\..+\.json$/.test(name))
    assert.equal(backupsAfterRecovery.length, 3)
    assert.equal(JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8')).prompts[0].title, '版本 3')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
