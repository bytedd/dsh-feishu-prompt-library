import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { mergeSyncReasons } from '../lib/sync-engine.js'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClient() {
  let client
  const react = {
    createElement() {},
    useEffect() {},
    useMemo() {},
    useRef() {},
    useState(value) {
      return [value, () => {}]
    },
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
    CustomEvent: class {},
    URL,
    clearInterval,
    clearTimeout,
    console,
    setInterval,
    setTimeout,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return client
}

test('mergeSyncReasons preserves higher-priority destructive and explicit sync reasons', () => {
  assert.equal(mergeSyncReasons('prompt-delete', 'panel-open'), 'prompt-delete')
  assert.equal(mergeSyncReasons('panel-open', 'prompt-delete'), 'prompt-delete')
  assert.equal(mergeSyncReasons('prompt-delete', 'category-rename'), 'prompt-delete')
  assert.equal(mergeSyncReasons('note-delete', 'note-save'), 'note-delete')
  assert.equal(mergeSyncReasons('prompt-delete', 'manual'), 'manual')
  assert.equal(mergeSyncReasons('manual', 'prompt-delete'), 'manual')
  assert.equal(mergeSyncReasons('manual', 'link'), 'link')
  assert.equal(mergeSyncReasons('prompt-save', 'note-save'), 'note-save')
  assert.equal(mergeSyncReasons('', 'panel-open'), 'panel-open')
})

test('createActivityPublisher preserves pending runSync across heartbeats and clears it on leave', async () => {
  const client = loadClient()
  const calls = []
  let releaseFirst
  let firstStarted
  const started = new Promise((resolve) => { firstStarted = resolve })

  const publisher = client.createActivityPublisher(async (active, runSync) => {
    calls.push({ active, runSync })
    if (calls.length === 1) {
      firstStarted()
      await new Promise((resolve) => { releaseFirst = resolve })
    }
  })

  // First call is in flight (e.g. leaving); then entering (runSync: true) arrives,
  // followed immediately by a heartbeat (runSync: false) before drain resumes.
  const first = publisher.send(false, false)
  await started
  const entering = publisher.send(true, true)
  const heartbeat = publisher.send(true, false)
  releaseFirst()
  await Promise.all([first, entering, heartbeat])

  assert.deepEqual(calls, [
    { active: false, runSync: false },
    { active: true, runSync: true },
  ])

  // Leaving (active: false) cancels any queued runSync: true.
  const calls2 = []
  let releaseFirst2
  let firstStarted2
  const started2 = new Promise((resolve) => { firstStarted2 = resolve })
  const publisher2 = client.createActivityPublisher(async (active, runSync) => {
    calls2.push({ active, runSync })
    if (calls2.length === 1) {
      firstStarted2()
      await new Promise((resolve) => { releaseFirst2 = resolve })
    }
  })

  const p1 = publisher2.send(true, false)
  await started2
  const p2 = publisher2.send(true, true)
  const p3 = publisher2.send(false, false)
  releaseFirst2()
  await Promise.all([p1, p2, p3])

  assert.deepEqual(calls2, [
    { active: true, runSync: false },
    { active: false, runSync: false },
  ])
})

test('shouldRunActivitySync enforces linked, syncing, pause-after-restore, and cooldown guards', () => {
  const client = loadClient()
  const now = 100_000

  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: true, lastSyncedAt: 0 }, now), true)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: false, lastSyncedAt: 0 }, now), false)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: true, syncing: true, lastSyncedAt: 0 }, now), false)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: true, panelSyncPaused: true, lastSyncedAt: 0 }, now), false)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: true, lastSyncedAt: now - 5_000 }, now), false)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true, linked: true, lastSyncedAt: now - 15_000 }, now), true)
})
