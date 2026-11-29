import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

test('malformed JSON API requests fail as client errors', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-request-json-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const host = await import('../lib/index.js')
    await assert.rejects(host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"autoSync":',
    })), (error) => {
      assert.equal(error.status, 400)
      assert.match(error.message, /JSON|请求/)
      return true
    })
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
