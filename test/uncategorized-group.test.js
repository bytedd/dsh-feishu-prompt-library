import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadStatefulClient() {
  let client
  const stateValues = []
  const setters = []
  const effects = []
  let hookIndex = 0
  let renderingRoot = false

  function createElement(type, props) {
    const children = Array.from(arguments).slice(2)
    const nextProps = { ...(props || {}) }
    if (children.length) nextProps.children = children.length === 1 ? children[0] : children
    if (typeof type !== 'function') return { type, props: nextProps }
    const savedIndex = hookIndex
    const savedRoot = renderingRoot
    if (type !== client.App) {
      renderingRoot = false
      hookIndex = 0
    }
    const result = type(nextProps)
    hookIndex = savedIndex
    renderingRoot = savedRoot
    return result
  }

  const react = {
    createElement,
    useState(initial) {
      const index = hookIndex++
      if (renderingRoot) {
        if (!(index in stateValues)) {
          stateValues[index] = typeof initial === 'function' ? initial() : initial
          setters[index] = (next) => {
            stateValues[index] = typeof next === 'function' ? next(stateValues[index]) : next
          }
        }
        return [stateValues[index], setters[index]]
      }
      return [typeof initial === 'function' ? initial() : initial, () => {}]
    },
    useEffect(fn) {
      if (renderingRoot) effects.push(fn)
    },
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
      addEventListener() {},
      removeEventListener() {},
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
    document: {
      addEventListener() {},
      removeEventListener() {},
      querySelector() { return null },
    },
    console,
    URL,
    setTimeout() { return 0 },
    clearTimeout() {},
    setInterval() { return 0 },
    clearInterval() {},
  }

  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return {
    client,
    setAppState(nextState) {
      stateValues[0] = nextState
    },
    renderApp() {
      hookIndex = 0
      effects.length = 0
      renderingRoot = true
      const tree = client.App({})
      renderingRoot = false
      return tree
    },
    flushEffects() {
      for (const fn of effects.splice(0)) {
        const cleanup = fn()
        if (typeof cleanup === 'function') cleanup()
      }
    },
  }
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props && node.props.children)
}

function collectNodes(node, predicate, result = []) {
  if (!node || typeof node !== 'object') return result
  if (predicate(node)) result.push(node)
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) collectNodes(child, predicate, result)
  } else if (children) {
    collectNodes(children, predicate, result)
  }
  return result
}

function hasClass(node, className) {
  return Boolean(node && node.props && String(node.props.className || '').split(/\s+/).includes(className))
}

test('CategoryRail shows virtual uncategorized group at the end only when uncategorized items exist', () => {
  const { client } = loadStatefulClient()
  const categories = [
    { id: 'cat-trade', name: '交易' },
    { id: 'cat-dev', name: '研发' },
  ]

  const hiddenPromptRail = client.CategoryRail({
    mode: 'prompts',
    categories,
    noteCategories: [],
    prompts: [{ id: 'p1', title: '已分类', content: 'x', categoryId: 'cat-dev' }],
    notes: [],
    active: 'all',
    remote: {},
  })
  const hiddenRows = collectNodes(hiddenPromptRail, (n) => hasClass(n, 'pv-pro-catrow'))
  assert.deepEqual(
    hiddenRows.map((row) => textOf(collectNodes(row, (n) => hasClass(n, 'pv-pro-cat-name'))[0])),
    ['交易', '研发'],
  )

  const selected = []
  const shownPromptRail = client.CategoryRail({
    mode: 'prompts',
    categories,
    noteCategories: [],
    prompts: [
      { id: 'p1', title: '已分类', content: 'x', categoryId: 'cat-dev' },
      { id: 'p2', title: '未分类提示词', content: 'y', categoryId: '' },
    ],
    notes: [],
    active: client.UNCATEGORIZED_ID,
    remote: {},
    onSelect: (id) => selected.push(id),
  })
  const shownRows = collectNodes(shownPromptRail, (n) => hasClass(n, 'pv-pro-catrow'))
  assert.deepEqual(
    shownRows.map((row) => textOf(collectNodes(row, (n) => hasClass(n, 'pv-pro-cat-name'))[0])),
    ['交易', '研发', '未分类'],
  )
  const uncategorizedRow = shownRows[2]
  assert.ok(hasClass(uncategorizedRow, 'virtual'))
  assert.equal(collectNodes(uncategorizedRow, (n) => hasClass(n, 'pv-pro-dots')).length, 0, 'virtual group has no action menu')
  const uncategorizedButton = collectNodes(uncategorizedRow, (n) => hasClass(n, 'pv-pro-cat'))[0]
  assert.ok(hasClass(uncategorizedButton, 'active'))
  uncategorizedButton.props.onClick()
  assert.deepEqual(selected, [client.UNCATEGORIZED_ID])

  const noteSelected = []
  const shownNoteRail = client.CategoryRail({
    mode: 'notes',
    categories,
    noteCategories: [{ id: 'nc1', name: '编程协作' }],
    prompts: [],
    notes: [{ id: 'n1', content: '未分类手记', categoryId: '', tags: ['调试'] }],
    noteCategoryId: 'all',
    noteTag: '',
    remote: {},
    onSelectNoteCategory: (id) => noteSelected.push(id),
  })
  const noteRows = collectNodes(shownNoteRail, (n) => hasClass(n, 'pv-pro-catrow'))
  assert.deepEqual(
    noteRows.map((row) => textOf(collectNodes(row, (n) => hasClass(n, 'pv-pro-cat-name'))[0])),
    ['编程协作', '未分类'],
  )
  assert.equal(collectNodes(noteRows[1], (n) => hasClass(n, 'pv-pro-dots')).length, 0)
  collectNodes(noteRows[1], (n) => hasClass(n, 'pv-pro-cat'))[0].props.onClick()
  assert.deepEqual(noteSelected, [client.UNCATEGORIZED_ID])

  const hiddenNoteRail = client.CategoryRail({
    mode: 'notes',
    categories,
    noteCategories: [{ id: 'nc1', name: '编程协作' }],
    prompts: [{ id: 'p2', title: '未分类提示词', content: 'y', categoryId: '' }],
    notes: [{ id: 'n1', content: '已分类手记', categoryId: 'nc1', tags: [] }],
    noteCategoryId: 'all',
    noteTag: '',
    remote: {},
  })
  const hiddenNoteRows = collectNodes(hiddenNoteRail, (n) => hasClass(n, 'pv-pro-catrow'))
  assert.deepEqual(
    hiddenNoteRows.map((row) => textOf(collectNodes(row, (n) => hasClass(n, 'pv-pro-cat-name'))[0])),
    ['编程协作'],
  )
})

test('App filters uncategorized prompts and notes and falls back to all when none remain', () => {
  const harness = loadStatefulClient()
  const baseState = {
    revision: 1,
    categories: [{ id: 'cat-dev', name: '研发', order: 0 }],
    noteCategories: [{ id: 'nc1', name: '编程协作', order: 0 }],
    prompts: [
      { id: 'p1', title: '已分类提示词', content: 'c1', categoryId: 'cat-dev', tags: [], updatedAt: 2 },
      { id: 'p2', title: '未分类提示词', content: 'c2', categoryId: '', tags: [], updatedAt: 1 },
    ],
    notes: [
      { id: 'n1', title: '已分类手记', content: 'nc1', categoryId: 'nc1', tags: [], pinned: false, updatedAt: 2 },
      { id: 'n2', title: '未分类手记', content: 'nc2', categoryId: '', tags: [], pinned: false, updatedAt: 1 },
    ],
    settings: { autoSync: true, copyMode: 'content' },
    remote: { linked: false, syncing: false, lastError: '' },
    lark: { installed: true, loggedIn: true },
  }

  harness.setAppState(baseState)
  let tree = harness.renderApp()
  const promptUncatBtn = collectNodes(tree, (n) => n.props && n.props['data-category-id'] === harness.client.UNCATEGORIZED_ID)[0]
  assert.ok(promptUncatBtn)
  promptUncatBtn.props.onClick()

  tree = harness.renderApp()
  assert.equal(textOf(collectNodes(tree, (n) => hasClass(n, 'pv-pro-title'))[0]), '未分类')
  const promptCards = collectNodes(tree, (n) => hasClass(n, 'pv-pro-cardtitle')).map(textOf)
  assert.deepEqual(promptCards, ['未分类提示词'])

  harness.setAppState({
    ...baseState,
    prompts: [{ id: 'p1', title: '已分类提示词', content: 'c1', categoryId: 'cat-dev', tags: [], updatedAt: 2 }],
  })
  harness.renderApp()
  harness.flushEffects()
  tree = harness.renderApp()
  assert.equal(textOf(collectNodes(tree, (n) => hasClass(n, 'pv-pro-title'))[0]), '把好用的表达，留在这里。')
  assert.equal(
    collectNodes(tree, (n) => n.props && n.props['data-category-id'] === harness.client.UNCATEGORIZED_ID).length,
    0,
  )

  const notesTab = collectNodes(tree, (n) => n.props && n.props['data-workspace-mode'] === 'notes')[0]
  notesTab.props.onClick()
  tree = harness.renderApp()
  const noteUncatBtn = collectNodes(tree, (n) => n.props && n.props['data-category-id'] === harness.client.UNCATEGORIZED_ID)[0]
  assert.ok(noteUncatBtn)
  noteUncatBtn.props.onClick()

  tree = harness.renderApp()
  assert.equal(textOf(collectNodes(tree, (n) => hasClass(n, 'pv-pro-title'))[0]), '未分类')
  const noteCards = collectNodes(tree, (n) => hasClass(n, 'pv-pro-notetitle')).map(textOf)
  assert.deepEqual(noteCards, ['未分类手记'])

  harness.setAppState({
    ...baseState,
    prompts: [{ id: 'p1', title: '已分类提示词', content: 'c1', categoryId: 'cat-dev', tags: [], updatedAt: 2 }],
    notes: [{ id: 'n1', title: '已分类手记', content: 'nc1', categoryId: 'nc1', tags: [], pinned: false, updatedAt: 2 }],
  })
  harness.renderApp()
  harness.flushEffects()
  tree = harness.renderApp()
  assert.equal(textOf(collectNodes(tree, (n) => hasClass(n, 'pv-pro-title'))[0]), '把 AI 用顺手的经验，随手记下来。')
})

test('API rejects creating or renaming a prompt category to 未分类', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-uncat-api-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home

  try {
    const host = await import('../lib/index.js')
    const createResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '未分类' }),
    }))
    assert.equal(createResp.status, 400)

    const state = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    const firstCat = state.categories[0]
    assert.ok(firstCat)
    const renameResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'rename', id: firstCat.id, name: '未分类' }),
    }))
    assert.equal(renameResp.status, 400)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})
