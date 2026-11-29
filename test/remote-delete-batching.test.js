import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('remote record deletion is split into API-sized batches', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-delete-batching-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.ndjson')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/usr/bin/env node
import { appendFileSync, writeFileSync } from 'node:fs'
const args = process.argv.slice(2)
appendFileSync(${JSON.stringify(logPath)}, JSON.stringify(args) + '\\n')
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args.includes('+table-list')) {
  console.log('{"items":[{"table_id":"tbl_remote","name":"未分类"}]}')
} else if (args.includes('+record-list')) {
  writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, '')
  console.log('{"ok":true,"records_count":0,"has_more":false}')
} else if (args.includes('+record-delete')) {
  const count = args.filter((arg) => arg === '--record-id').length
  if (count > 200) process.exit(2)
  console.log('{}')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)
  const prompts = Array.from({ length: 201 }, (_, index) => ({
    id: `pv_${String(index).padStart(3, '0')}`,
    title: `已删除 ${index}`,
    content: '',
    categoryId: '',
    tags: [],
    createdAt: index + 1,
    updatedAt: index + 1,
    deletedAt: index + 1000,
    remoteId: `rec_${String(index).padStart(3, '0')}`,
    remoteTableId: 'tbl_remote',
  }))
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts,
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_remote',
      tableIds: { __uncategorized__: 'tbl_remote' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_remote',
      lastSyncedAt: 0,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const result = await response.json()
    assert.equal(result.ok, true)

    const commands = (await readFile(logPath, 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    const deletions = commands.filter((args) => args.includes('+record-delete'))
    assert.deepEqual(deletions.map((args) => args.filter((arg) => arg === '--record-id').length), [200, 1])
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
