import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

test('remote sync paginates before inferring deletions', { ...posixCliTest, timeout: 30000 }, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-pagination-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI
  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })
  await writeFile(fakeCli, `#!/usr/bin/env node
import { writeFileSync } from 'node:fs'
import path from 'node:path'
const args = process.argv.slice(2)
if (args[0] === '--version') {
  console.log('1.0.0')
} else if (args[0] === 'auth') {
  console.log('{"verified":true,"user":{"openId":"ou_test"}}')
} else if (args.includes('+table-list')) {
  console.log('{"items":[{"table_id":"tbl_uncategorized","name":"未分类"}]}')
} else if (args.includes('+record-list')) {
  const offsetIndex = args.indexOf('--offset')
  const offset = offsetIndex >= 0 ? Number(args[offsetIndex + 1]) : 0
  const outputIndex = args.indexOf('--output')
  const output = path.resolve(${JSON.stringify(dataDir)}, args[outputIndex + 1])
  const end = Math.min(offset + 2000, 2001)
  const lines = []
  for (let index = offset; index < end; index += 1) {
    const id = 'pv_' + String(index).padStart(4, '0')
    lines.push(JSON.stringify({
      record_id: 'rec_' + String(index).padStart(4, '0'),
      fields: {
        '提示词ID': id,
        '标题': '提示词 ' + index,
        '正文': '正文 ' + index,
        '分类': '',
        '标签': '',
        '更新时间': '2',
        '已删除': false
      }
    }))
  }
  writeFileSync(output, lines.join('\\n') + (lines.length ? '\\n' : ''))
  writeFileSync(output + '.manifest.json', JSON.stringify({
    records_count: lines.length,
    has_more: end < 2001,
    next_offset: end,
    rev: 7
  }))
  console.log(JSON.stringify({
    ok: true,
    records_count: lines.length,
    has_more: end < 2001,
    next_offset: end,
    rev: 7
  }))
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)
  const prompts = Array.from({ length: 2001 }, (_, index) => ({
    id: 'pv_' + String(index).padStart(4, '0'),
    title: '提示词 ' + index,
    content: '正文 ' + index,
    categoryId: '',
    tags: [],
    createdAt: 1,
    updatedAt: 1,
    remoteId: 'rec_' + String(index).padStart(4, '0'),
    remoteTableId: 'tbl_uncategorized',
  }))
  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts,
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_uncategorized',
      lastSyncedAt: 0,
      lastError: '',
    },
  }), 'utf8')

  try {
    const host = await import('../lib/index.js')
    const response = await host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', {
      method: 'POST',
    }))
    const result = await response.json()
    assert.equal(result.ok, true)
    assert.equal(result.deleted, 0)
    assert.equal(result.state.prompts.length, 2001)
    assert.equal(result.state.prompts[2000].id, 'pv_2000')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
