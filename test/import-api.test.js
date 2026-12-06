import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { clearDrafts, createDraft } from '../lib/import-drafts.js'

test('pending draft API supports claim and exact analysis without LLM', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-import-api-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  clearDrafts()

  try {
    const host = await import('../lib/index.js')
    const draft = createDraft({
      kind: 'text',
      mode: 'exact',
      value: '\t原样正文\n',
      title: '精确模板',
      categoryName: '研发',
      tags: ['代码'],
    }, 'exact')

    const pendingResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/import/pending'))
    const pendingBody = await pendingResponse.json()
    assert.equal(pendingBody.pending.id, draft.id)
    assert.equal(pendingBody.pending.mode, 'exact')

    const claimResponse = await host.handle(new Request(
      `http://localhost/feishu-prompt-library/api/import/pending/${draft.id}/claim`,
      { method: 'POST' },
    ))
    const claimed = await claimResponse.json()
    assert.equal(claimed.draft.source.value, '\t原样正文\n')

    const analyzeResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/import/analyze', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ source: claimed.draft.source }),
    }))
    const analyzed = await analyzeResponse.json()
    assert.equal(analyzed.ok, true)
    assert.equal(analyzed.draft.content, '\t原样正文\n')
    assert.equal(analyzed.draft.title, '精确模板')
    assert.equal(analyzed.draft.categoryId, 'cat-dev')

    const secondClaim = await host.handle(new Request(
      `http://localhost/feishu-prompt-library/api/import/pending/${draft.id}/claim`,
      { method: 'POST' },
    ))
    assert.equal(secondClaim.status, 404)

    const badEncodingClaim = await host.handle(new Request(
      'http://localhost/feishu-prompt-library/api/import/pending/%E0%A4%A/claim',
      { method: 'POST' },
    ))
    assert.equal(badEncodingClaim.status, 400)
  } finally {
    clearDrafts()
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
