import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

const state = {
  revision: 1,
  categories: [
    { id: 'cat-writing', name: '写作', order: 0 },
    { id: 'cat-dev', name: '研发', order: 1 },
  ],
  prompts: [
    {
      id: 'pv1',
      title: '财报速读',
      content: '\n\t按收入结构分析\n\n并标注数据来源。\n',
      categoryId: 'cat-writing',
      tags: ['财报', '分析'],
      updatedAt: Date.now(),
    },
  ],
  settings: { autoSync: true, copyMode: 'content' },
  remote: {
    linked: true,
    url: 'https://example.feishu.cn/base/example',
    syncing: false,
    lastError: '',
    lastSyncedAt: Date.now(),
  },
  lark: {
    installed: true,
    loggedIn: true,
    userName: 'Ada',
    version: 'test',
  },
}

function loadWithRenderer() {
  let client
  let hookIndex = 0
  let renderingRoot = false
  let rootStateProvided = false

  function createElement(type, props) {
    const children = Array.from(arguments).slice(2)
    const nextProps = { ...(props || {}) }
    if (children.length) nextProps.children = children.length === 1 ? children[0] : children
    if (typeof type !== 'function') return { type, props: nextProps }

    const previousIndex = hookIndex
    hookIndex = 0
    const result = type(nextProps)
    hookIndex = previousIndex
    return result
  }

  const react = {
    createElement,
    useState(initial) {
      const index = hookIndex++
      if (renderingRoot && index === 0 && !rootStateProvided) {
        rootStateProvided = true
        return [state, () => {}]
      }
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect() {},
    useRef(initial) {
      hookIndex += 1
      return { current: initial }
    },
    useMemo(factory) {
      hookIndex += 1
      return factory()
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
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }

  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  renderingRoot = true
  const tree = client.App({})
  renderingRoot = false
  return tree
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props && node.props.children)
}

function buttonByLabel(node, label) {
  if (!node || typeof node !== 'object') return null
  if (node.type === 'button' && node.props && node.props['aria-label'] === label) return node
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = buttonByLabel(child, label)
      if (found) return found
    }
  } else if (children) {
    return buttonByLabel(children, label)
  }
  return null
}

test('App renders the production library view with prompts and controls', () => {
  const rendered = textOf(loadWithRenderer())

  assert.match(rendered, /全部提示词/)
  assert.match(rendered, /飞书云词库/)
  assert.match(rendered, /财报速读/)
  assert.match(rendered, /总提示词/)
  assert.match(rendered, /快速收藏一段提示词/)
  assert.match(rendered, /智能整理/)
})

test('topbar exposes one clear sync action without a duplicate refresh icon', () => {
  const tree = loadWithRenderer()
  const rendered = textOf(tree)

  assert.equal(buttonByLabel(tree, '刷新'), null)
  assert.match(rendered, /立即同步/)
})
