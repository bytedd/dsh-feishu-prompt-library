import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClientModule() {
  let client
  const react = {
    createElement() {},
    useEffect() {},
    useMemo() {},
    useRef() {},
    useState() {},
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return client
}

test('empty capture collapses when focus moves elsewhere', () => {
  const client = loadClientModule()

  assert.equal(client.shouldCollapseCapture({ title: '', content: '', tags: '' }), true)
  assert.equal(client.shouldCollapseCapture({ title: '', content: '\n\t ', tags: '' }), true)
  assert.equal(client.shouldCollapseCapture({ title: '', content: '保留我', tags: '' }), false)
})

test('shortcut labels follow the current desktop platform', () => {
  const client = loadClientModule()

  assert.equal(client.shortcutLabel('MacIntel', 'K'), '⌘ K')
  assert.equal(client.shortcutLabel('Win32', 'K'), 'Ctrl K')
  assert.equal(client.shortcutLabel('Linux x86_64', '↵'), 'Ctrl ↵')
})
