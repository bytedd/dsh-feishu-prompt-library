import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadIcon() {
  let client
  const react = {
    createElement(type, props) {
      const children = Array.from(arguments).slice(2)
      return { type, props: { ...(props || {}), children } }
    },
    useEffect() {},
    useMemo(factory) {
      return factory()
    },
    useRef(value) {
      return { current: value }
    },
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

test('sidebar icon communicates a saved library book rather than generic text lines', () => {
  const client = loadIcon()
  assert.equal(typeof client.PromptIcon, 'function')
  const icon = client.PromptIcon({ size: 18 })
  assert.equal(icon.props['data-icon'], 'library-book')
  assert.ok(icon.props.children.some((child) => child.props && child.props.key === 'bookmark'))
  assert.ok(icon.props.children.some((child) => child.props && child.props.key === 'text'))
})
