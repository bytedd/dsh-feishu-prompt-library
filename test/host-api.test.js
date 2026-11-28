import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

test('host prompt API preserves raw content across create and edit', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-prompt-library-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home

  try {
    const host = await import('../lib/index.js')
    const content = '\n\tUser:\n\n\tAnalyze this\tcarefully.\n\n'

    const createResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: {
          title: 'Whitespace fixture',
          content,
          categoryId: '',
          tags: ['fixture'],
        },
      }),
    }))
    assert.equal(createResponse.status, 200)
    const created = await createResponse.json()
    assert.equal(created.ok, true)
    assert.equal(created.prompt.content, content)

    const storedAfterCreate = JSON.parse(await readFile(path.join(home, 'feishu-prompt-library', 'store.json'), 'utf8'))
    assert.equal(storedAfterCreate.prompts[0].content, content)

    const editedContent = content + '\tKeep trailing tabs\t\n'
    const editResponse = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        prompt: {
          id: created.prompt.id,
          title: created.prompt.title,
          content: editedContent,
          categoryId: '',
          tags: ['fixture'],
        },
      }),
    }))
    assert.equal(editResponse.status, 200)
    const edited = await editResponse.json()
    assert.equal(edited.prompt.content, editedContent)

    const storedAfterEdit = JSON.parse(await readFile(path.join(home, 'feishu-prompt-library', 'store.json'), 'utf8'))
    assert.equal(storedAfterEdit.prompts[0].content, editedContent)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
