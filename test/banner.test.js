import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClient() {
  let client
  function createElement(type, props) {
    const children = Array.from(arguments).slice(2)
    return {
      type,
      props: {
        ...(props || {}),
        children: children.length > 1 ? children : children[0],
      },
    }
  }
  const react = {
    createElement,
    useEffect() {},
    useMemo(factory) {
      return factory()
    },
    useRef(value) {
      return { current: value }
    },
    useState(initial) {
      return [initial, () => {}]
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

function findButton(node, label) {
  if (!node || typeof node !== 'object') return null
  if (node.type === 'button' && node.props && node.props['aria-label'] === label) return node
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = findButton(child, label)
      if (found) return found
    }
  } else {
    return findButton(children, label)
  }
  return null
}

test('sync error banner can be dismissed until a different error occurs', () => {
  const client = loadClient()
  assert.equal(typeof client.Banner, 'function')
  assert.equal(typeof client.shouldShowSyncError, 'function')

  const error = '写入新提示词失败：note has been deleted'
  let dismissals = 0
  const props = {
    lark: { installed: true, loggedIn: true },
    remote: { linked: true, lastError: error, syncing: false },
    dismissedError: '',
    onDismissError() {
      dismissals += 1
    },
    onRefresh() {},
    onSync() {},
    onSettings() {},
    onToast() {},
  }
  const tree = client.Banner({
    ...props,
  })
  const close = findButton(tree, '关闭错误提示')
  assert.ok(close)
  close.props.onClick()
  assert.equal(dismissals, 1)
  assert.equal(client.Banner({ ...props, dismissedError: error }), null)

  assert.equal(client.shouldShowSyncError(error, error), false)
  assert.equal(client.shouldShowSyncError('另一种错误', error), true)
})
