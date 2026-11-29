import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('linking reports a failed initial sync without pretending success', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-link-sync-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/bin/sh
case "$*" in
  "--version")
    echo "1.0.0"
    ;;
  "auth status --json --verify")
    echo '{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}'
    ;;
  *"+url-resolve"*)
    echo '{"base_token":"bas_test","table_id":"tbl_test"}'
    ;;
  *"+field-list"*)
    echo '{"items":[]}'
    ;;
  *"+field-create"*)
    echo '{}'
    ;;
  *"+table-list"*)
    echo '{"items":[{"table_id":"tbl_test","name":"提示词"}]}'
    ;;
  *"+table-create"*)
    echo '{"table_id":"tbl_target"}'
    ;;
  *"+record-list"*)
    echo '{"ok":false,"error":{"message":"permission denied"}}'
    exit 1
    ;;
  *)
    echo '{}'
    ;;
esac
`, 'utf8')
  await chmod(fakeCli, 0o755)

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/remote/link', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.feishu.cn/base/bas_test?table=tbl_test' }),
    }))
    const result = await response.json()
    assert.equal(response.status, 502)
    assert.equal(result.ok, false)
    assert.match(result.message, /permission denied/)
    assert.equal(result.state.remote.linked, true)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
