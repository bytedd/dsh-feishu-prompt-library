import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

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

test('activity publisher delivers a pending inactive state after an in-flight heartbeat', async () => {
  const client = loadClient()
  assert.equal(typeof client.createActivityPublisher, 'function')

  const calls = []
  let releaseHeartbeat
  let heartbeatStarted
  const started = new Promise((resolve) => {
    heartbeatStarted = resolve
  })
  const publisher = client.createActivityPublisher(async (active, runSync) => {
    calls.push({ active, runSync })
    if (calls.length === 1) {
      heartbeatStarted()
      await new Promise((resolve) => {
        releaseHeartbeat = resolve
      })
    }
  })

  const heartbeat = publisher.send(true, false)
  await started
  const leaving = publisher.send(false, false)
  releaseHeartbeat()
  await Promise.all([heartbeat, leaving])

  assert.deepEqual(calls, [
    { active: true, runSync: false },
    { active: false, runSync: false },
  ])
})
