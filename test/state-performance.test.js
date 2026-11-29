import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile, chmod } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('state API returns local data without waiting for Feishu CLI verification', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-state-'))
  const fakeCli = path.join(home, 'slow-lark-cli')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await writeFile(fakeCli, '#!/bin/sh\nif [ "$1" = "--version" ]; then echo fake; exit 0; fi\nsleep 3\nexit 1\n', 'utf8')
  await chmod(fakeCli, 0o755)

  try {
    const host = await import('../lib/index.js')
    const startedAt = Date.now()
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
    const elapsed = Date.now() - startedAt
    const state = await response.json()

    assert.equal(response.status, 200)
    assert.equal(state.lark.checking, true)
    assert.ok(elapsed < 500, `state took ${elapsed}ms; it must not wait for lark-cli`)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
