import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

test('stored sync log is sanitized and trimmed when the store is loaded', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-log-normalize-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const previousHome = process.env.DSH_HOME

  process.env.DSH_HOME = home
  await mkdir(dataDir, { recursive: true })
  const valid = Array.from({ length: 120 }, (_, index) => ({
    at: 2000 + index,
    reason: 'manual',
    ok: true,
    changed: false,
  }))
  const malformed = [
    { reason: 'manual', ok: true },
    { at: '1500', reason: 'not-a-reason', ok: false, error: 'x' },
    { at: 1600, reason: 'prompt-save', changed: true, created: '3' },
  ]
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 2,
    categories: [],
    prompts: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      url: '',
      lastSyncedAt: 0,
      lastError: '',
      syncLog: [...valid, ...malformed],
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const state = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    const log = state.remote.syncLog

    assert.equal(log.length, 100)
    assert.equal(state.remote.syncTotal, 100, 'the total falls back to the retained window when it was never stored')
    for (const entry of log) {
      assert.equal(typeof entry.at, 'number')
      assert.ok(entry.at > 0)
      assert.equal(typeof entry.reason, 'string')
      assert.equal(typeof entry.ok, 'boolean')
      assert.equal(typeof entry.changed, 'boolean')
    }
    const failed = log.at(-2)
    assert.equal(failed.at, 1500)
    assert.equal(failed.reason, 'manual', 'unknown reasons fall back to manual')
    assert.equal(failed.ok, false)
    assert.equal(failed.error, 'x')
    const coerced = log.at(-1)
    assert.equal(coerced.reason, 'prompt-save')
    assert.equal(coerced.created, 3)
    assert.equal(coerced.changed, true)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
