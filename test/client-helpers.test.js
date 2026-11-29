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

test('activity sync requires the visible and focused plugin panel', () => {
  const client = loadClientModule()
  const snapshot = { activePanelId: 'feishu-prompt-library' }

  assert.equal(client.isPluginSurfaceActive(snapshot, {
    visibilityState: 'visible',
    hidden: false,
    hasFocus: () => true,
  }), true)
  assert.equal(client.isPluginSurfaceActive(snapshot, {
    visibilityState: 'hidden',
    hidden: true,
    hasFocus: () => false,
  }), false)
  assert.equal(client.isPluginSurfaceActive(snapshot, {
    visibilityState: 'visible',
    hidden: false,
    hasFocus: () => false,
  }), false)
})

test('sync on entry respects the auto-sync preference', () => {
  const client = loadClientModule()
  assert.equal(client.shouldRunActivitySync(true, { autoSync: true }), true)
  assert.equal(client.shouldRunActivitySync(true, { autoSync: false }), false)
  assert.equal(client.shouldRunActivitySync(false, { autoSync: true }), false)
})

test('dialog focus trap wraps Tab and Shift+Tab inside the dialog', () => {
  const client = loadClientModule()
  const first = { focus() { this.focused = true } }
  const last = { focus() { this.focused = true } }
  const container = {
    querySelectorAll() {
      return [first, last]
    },
  }
  let prevented = 0

  client.trapDialogKey({
    key: 'Tab',
    shiftKey: false,
    preventDefault() { prevented += 1 },
  }, container, last)
  assert.equal(prevented, 1)
  assert.equal(first.focused, true)

  first.focused = false
  last.focused = false
  client.trapDialogKey({
    key: 'Tab',
    shiftKey: true,
    preventDefault() { prevented += 1 },
  }, container, first)
  assert.equal(prevented, 2)
  assert.equal(last.focused, true)
})
