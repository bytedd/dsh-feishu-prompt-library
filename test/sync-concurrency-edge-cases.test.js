import assert from 'node:assert/strict'
import { chmod, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { posixCliTest } from './helpers/platform.js'
import { hasPendingSync, syncNow } from '../lib/sync-engine.js'

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function waitForFileText(filename, pattern, timeout = 8000) {
  const deadline = Date.now() + timeout
  while (Date.now() < deadline) {
    try {
      const content = await readFile(filename, 'utf8')
      if (pattern.test(content)) return content
    } catch (_) {}
    await sleep(25)
  }
  throw new Error('timed out waiting for fake cli log pattern: ' + pattern)
}

test('settings toggle, passive panel-open join, active-sync last-delete upgrade, and exclusive lock 409', { ...posixCliTest, timeout: 30000 }, async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-sync-concurrency-'))
  const dataDir = path.join(home, 'feishu-prompt-library')
  const fakeCli = path.join(home, 'fake-lark-cli')
  const logPath = path.join(dataDir, 'fake-cli.log')
  const statePath = path.join(dataDir, 'remote-state.json')
  const previousHome = process.env.DSH_HOME
  const previousCli = process.env.FEISHU_PROMPT_LIBRARY_CLI

  process.env.DSH_HOME = home
  process.env.FEISHU_PROMPT_LIBRARY_CLI = fakeCli
  await mkdir(dataDir, { recursive: true })

  await writeFile(statePath, JSON.stringify([
    {
      tableId: 'tbl_uncat',
      record_id: 'rec_1',
      fields: {
        '提示词ID': 'pv_1',
        '标题': '唯一提示词',
        '正文': 'body',
        '分类': '',
        '标签': '',
        '更新时间': '100',
        '已删除': false,
      },
    },
  ]), 'utf8')

  await writeFile(fakeCli, `#!${process.execPath}
import fs from 'node:fs'
const args = process.argv.slice(2)
const cmd = args.join(' ')
fs.appendFileSync(${JSON.stringify(logPath)}, cmd + '\\n')
const argVal = (flag) => {
  const idx = args.indexOf(flag)
  return idx >= 0 ? args[idx + 1] : ''
}
const readState = () => JSON.parse(fs.readFileSync(${JSON.stringify(statePath)}, 'utf8'))
const writeState = (rows) => fs.writeFileSync(${JSON.stringify(statePath)}, JSON.stringify(rows))
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

if (cmd === '--version') {
  console.log('1.0.0')
} else if (cmd.startsWith('auth status')) {
  console.log('{"verified":true,"user":{"openId":"ou_test","userName":"Tester"}}')
} else if (cmd.includes('+url-resolve')) {
  await wait(500)
  console.log('{"ok":false,"error":{"message":"invalid url"}}')
  process.exit(1)
} else if (cmd.includes('+table-list')) {
  await wait(300)
  console.log('{"items":[{"table_id":"tbl_uncat","name":"未分类"}]}')
} else if (cmd.includes('+record-list')) {
  await wait(200)
  const tableId = argVal('--table-id')
  const rows = readState().filter((r) => r.tableId === tableId)
  fs.writeFileSync(${JSON.stringify(path.join(dataDir, 'remote.ndjson'))}, rows.map((r) => JSON.stringify({ record_id: r.record_id, fields: r.fields })).join('\\n') + (rows.length ? '\\n' : ''))
  console.log(JSON.stringify({ ok: true, records_count: rows.length, has_more: false }))
} else if (cmd.includes('+record-delete')) {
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
    noteCategories: [],
    prompts: [{
      id: 'pv_1',
      title: '唯一提示词',
      content: 'body',
      categoryId: '',
      tags: [],
      createdAt: 100,
      updatedAt: 100,
      remoteId: 'rec_1',
      remoteTableId: 'tbl_uncat',
    }],
    notes: [],
    settings: { autoSync: true, copyMode: 'content' },
    remote: {
      baseToken: 'bas_conc',
      tableId: 'tbl_uncat',
      tableIds: { __uncategorized__: 'tbl_uncat' },
      url: 'http://localhost/base/bas_conc?table=tbl_uncat',
      lastSyncedAt: 100,
      lastError: '',
      syncVersion: 1,
      syncedIds: ['pv_1'],
      syncedNoteIds: [],
    },
  }, null, 2), 'utf8')

  const post = (host, route, body) => host.handle(new Request(`http://localhost/feishu-prompt-library/api${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }))

  try {
    const host = await import('../lib/index.js')

    // 1. Start a sync; while it is in flight, toggle copyMode AND fire a passive panel-open.
    // Neither should cause a second sync pass or a revisionChanged retry!
    const syncA = post(host, '/sync', { reason: 'manual' })
    await waitForFileText(logPath, /\+table-list/)

    const settingsRes = await (await post(host, '/settings', { copyMode: 'title+content' })).json()
    assert.equal(settingsRes.ok, true)

    const passiveJoin = post(host, '/sync', { reason: 'panel-open' })

    const [resA, resJoin] = await Promise.all([syncA.then((r) => r.json()), passiveJoin.then((r) => r.json())])
    assert.equal(resA.ok, true)
    assert.equal(resJoin.ok, true)
    assert.equal(resA.state.remote.syncTotal, 1, 'settings toggle + passive panel-open must not trigger a 2nd sync')

    // 2. Start a panel-open sync; while it is in flight, delete the last remaining prompt pv_1!
    // The in-flight retry must absorb 'prompt-delete', delete pv_1 remotely without guardrail error,
    // and NOT fire an extra redundant sync afterwards.
    await writeFile(logPath, '', 'utf8')
    const panelSync = post(host, '/sync', { reason: 'panel-open' })
    await waitForFileText(logPath, /\+table-list/)

    const delRes = await (await post(host, '/prompt/delete', { id: 'pv_1' })).json()
    assert.equal(delRes.ok, true)

    const panelResult = await (await panelSync).json()
    assert.equal(panelResult.ok, true, panelResult.message)
    assert.equal(panelResult.removed, 1)
    assert.equal(panelResult.state.remote.lastError, '')

    // Wait past debounce window to ensure NO redundant follow-up sync runs!
    await sleep(700)
    const stateAfterDelete = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(stateAfterDelete.remote.syncing, false)
    assert.equal(stateAfterDelete.remote.syncTotal, 2, 'must converge in one absorbed sync without redundant follow-up')
    assert.equal(JSON.parse(await readFile(statePath, 'utf8')).length, 0)

    // 3. During an exclusive /remote/link operation, local mutations are rejected with 409,
    // and after the link fails, syncing is NOT stuck true!
    await writeFile(logPath, '', 'utf8')
    const failingLink = post(host, '/remote/link', { url: 'https://example.feishu.cn/base/bad' })
    await waitForFileText(logPath, /\+url-resolve/)

    const blockedMutation = await post(host, '/prompt', {
      prompt: { title: '切换期间的写入', content: 'should be 409' },
    })
    assert.equal(blockedMutation.status, 409)

    const linkResp = await failingLink
    assert.equal(linkResp.status, 400)

    const finalState = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(finalState.remote.syncing, false)

    // 4. An automatic follow-up already queued behind a running sync must be cancellable.
    await writeFile(logPath, '', 'utf8')
    const runningSync = post(host, '/sync', { reason: 'panel-open' })
    await waitForFileText(logPath, /\+table-list/)
    const queuedAutoSync = syncNow('note-save')
    assert.equal(hasPendingSync(), true)

    const disabled = await (await post(host, '/settings', { autoSync: false })).json()
    assert.equal(disabled.ok, true)
    assert.equal((await queuedAutoSync).cancelled, true)
    assert.equal(hasPendingSync(), false)
    const completed = await (await runningSync).json()
    assert.equal(completed.ok, true)
    assert.equal(completed.state.remote.syncTotal, finalState.remote.syncTotal + 1)
    assert.equal(completed.state.remote.syncing, false)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    if (previousCli === undefined) delete process.env.FEISHU_PROMPT_LIBRARY_CLI
    else process.env.FEISHU_PROMPT_LIBRARY_CLI = previousCli
    await rm(home, { recursive: true, force: true })
  }
})
