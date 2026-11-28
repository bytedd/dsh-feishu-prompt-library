import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

test('state API preserves an intentionally empty category list', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-store-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME

  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 1,
    categories: [],
    prompts: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: { baseToken: '', tableId: '', url: '', lastSyncedAt: 0, lastError: '' },
  }), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
    const state = await response.json()

    assert.equal(response.status, 200)
    assert.deepEqual(state.categories, [])
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
