import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

test('rapid continuous local deletions during active sync do not resurrect prompts or drop syncs', posixCliTest, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-rapid-delete-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const statePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })

  const initialPrompts = Array.from({ length: 6 }, (_, i) => ({
    id: `pv_${i + 1}`,
    title: `Prompt ${i + 1}`,
    content: `Content ${i + 1}`,
    categoryId: '',
    tags: [],
    createdAt: 100 + i,
    updatedAt: 100 + i,
    remoteId: `rec_${i + 1}`,
    remoteTableId: 'tbl_uncategorized',
  }))

  await writeFile(statePath, JSON.stringify(initialPrompts.map((p) => ({
    tableId: 'tbl_uncategorized',
    record_id: p.remoteId,
    fields: {
      '提示词ID': p.id,
      '标题': p.title,
      '正文': p.content,
      '分类': '',
      '标签': '',
      '更新时间': String(p.updatedAt),
      '已删除': false,
    },
  }))), 'utf8')

  // Simulate realistic lark-cli latency (250ms per record-list/record-delete) so deletes overlap with sync.
  await writeFile(fakeCli, `#!${process.execPath}
import fs from 'node:fs'
const args = process.argv.slice(2)
const cmd = args.join(' ')
const argVal = (flag) => {
  const idx = args.indexOf(flag)
  return idx >= 0 ? args[idx + 1] : ''
}
const readState = () => JSON.parse(fs.readFileSync(${JSON.stringify(statePath)}, 'utf8'))
const writeState = (rows) => {
  const tmp = ${JSON.stringify(statePath + '.tmp')}
  fs.writeFileSync(tmp, JSON.stringify(rows))
  fs.renameSync(tmp, ${JSON.stringify(statePath)})
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

if (cmd === '--version') {
  console.log('1.0.0')
} else if (cmd === 'auth status --json --verify') {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (cmd.includes('+table-list')) {
  console.log('{"items":[{"table_id":"tbl_uncategorized","name":"未分类"}]}')
} else if (cmd.includes('+record-list')) {
  await wait(250)
  const tableId = argVal('--table-id')
  const rows = readState().filter((r) => r.tableId === tableId)
  fs.writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((r) => JSON.stringify({ record_id: r.record_id, fields: r.fields })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (cmd.includes('+record-delete')) {
  await wait(250)
  const tableId = argVal('--table-id')
  const deleteIds = new Set()
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--record-id') deleteIds.add(args[i + 1])
  }
  const rows = readState().filter((r) => !(r.tableId === tableId && deleteIds.has(r.record_id)))
  writeState(rows)
  console.log('{}')
} else {
  console.log('{}')
}
`, 'utf8')
  await chmod(fakeCli, 0o755)

  await writeFile(path.join(dataDir, 'store.json'), JSON.stringify({
    version: 1,
    revision: 0,
    categories: [],
    prompts: initialPrompts,
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_test',
      tableId: 'tbl_uncategorized',
      tableIds: { __uncategorized__: 'tbl_uncategorized' },
      url: 'https://example.feishu.cn/base/bas_test?table=tbl_uncategorized',
      lastSyncedAt: 1,
      lastError: '',
    },
  }, null, 2), 'utf8')

  try {
    const host = await import('../lib/index.js')
    host.setClientActivity('rapid-client', true)

    const deletePrompt = (id) => host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id }),
    }))

    // Delete pv_1, then wait 1.3s so auto-sync starts in the background.
    await deletePrompt('pv_1')
    await sleep(1350)

    // While sync is actively running, rapidly delete pv_2..pv_5 over ~2.4 seconds.
    for (const id of ['pv_2', 'pv_3', 'pv_4', 'pv_5']) {
      await deletePrompt(id)
      await sleep(600)
    }

    // Wait for debounce (1.2s) + follow-up sync passes to converge.
    const deadline = Date.now() + 12000
    let converged = false
    while (Date.now() < deadline) {
      const stateRes = await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))
      const state = await stateRes.json()
      const remoteRows = JSON.parse(await readFile(statePath, 'utf8'))
      if (!state.remote.syncing && remoteRows.length === 1 && state.prompts.length === 1) {
        converged = true
        break
      }
      await sleep(150)
    }

    assert.equal(converged, true, 'local and remote state should converge to only pv_6')

    const saved = JSON.parse(await readFile(path.join(dataDir, 'store.json'), 'utf8'))
    assert.deepEqual(saved.prompts.map((p) => p.id), ['pv_6'])
    assert.equal(saved.remote.lastError, '')

    const remoteRows = JSON.parse(await readFile(statePath, 'utf8'))
    assert.deepEqual(remoteRows.map((r) => r.fields['提示词ID']), ['pv_6'])

    // Also verify concurrent manual /sync calls coalesce instead of failing with "正在同步中".
    const [manualA, manualB] = await Promise.all([
      host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', { method: 'POST', body: '{}' })),
      host.handle(new Request('http://localhost/feishu-prompt-library/api/sync', { method: 'POST', body: '{}' })),
    ])
    assert.equal((await manualA.json()).ok, true)
    assert.equal((await manualB.json()).ok, true)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
