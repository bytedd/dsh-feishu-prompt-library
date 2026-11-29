import assert from 'node:assert/strict'
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('lark-cli output is bounded before reaching API responses', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-cli-limit-'))
  const fakeCli = path.join(home, 'fake-lark-cli')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await writeFile(fakeCli, `#!/bin/sh
case "$*" in
  "--version")
    head -c 3000000 /dev/zero | tr '\\0' x
    ;;
  "auth status --json --verify")
    echo '{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}'
    ;;
  *)
    echo '{}'
    ;;
esac
`, 'utf8')
  await chmod(fakeCli, 0o755)

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request(
      'http://localhost/feishu-prompt-library/api/lark/status?force=1',
    ))
    const body = await response.text()
    assert.equal(response.status, 200)
    assert.ok(body.length < 1024 * 1024, `response remained ${body.length} bytes`)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
