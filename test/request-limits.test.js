import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

function importRequest(body) {
  return new Request('http://localhost/feishu-prompt-library/api/import/analyze', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
}

test('smart import accepts large image JSON but rejects oversized requests with 413', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-request-limit-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const host = await import('../lib/index.js')
    const accepted = await host.handle(importRequest({
      source: { kind: 'text', mode: 'organize', value: 'x'.repeat(5 * 1024 * 1024) },
    }))
    assert.equal(accepted.status, 400)
    assert.match((await accepted.json()).message, /模型/)

    await assert.rejects(host.handle(importRequest({
      source: { kind: 'text', mode: 'organize', value: 'x'.repeat(21 * 1024 * 1024) },
    })), (error) => {
      assert.equal(error.status, 413)
      assert.match(error.message, /过大|限制/)
      return true
    })
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
