import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function createStorage() {
  const values = new Map()
  return {
    getItem(key) { return values.has(key) ? values.get(key) : null },
    setItem(key, value) { values.set(key, String(value)) },
    removeItem(key) { values.delete(key) },
  }
}

function loadClient(storage, fetchImpl) {
  let client
  let activeRuntime = null
  const listeners = new Map()
  const react = {
    createElement(type, props) {
      const children = Array.from(arguments).slice(2)
      const nextProps = { ...(props || {}) }
      if (children.length) nextProps.children = children.length === 1 ? children[0] : children
      return { type, props: nextProps }
    },
    useState(initial) { return activeRuntime.useState(initial) },
    useRef(initial) { return activeRuntime.useRef(initial) },
    useEffect(effect, deps) { return activeRuntime.useEffect(effect, deps) },
    useMemo(factory, deps) { return activeRuntime.useMemo(factory, deps) },
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
      localStorage: storage,
      addEventListener(name, listener) { listeners.set(name, listener) },
      removeEventListener(name, listener) {
        if (listeners.get(name) === listener) listeners.delete(name)
      },
    },
    document: {
      addEventListener() {},
      removeEventListener() {},
    },
    fetch: fetchImpl || (async () => { throw new Error('unexpected fetch') }),
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })

  function createRuntime(component, props) {
    const slots = []
    let cursor = 0
    let pendingEffects = []
    let tree = null

    function sameDeps(previous, next) {
      return Boolean(previous && next && previous.length === next.length && previous.every((item, index) => Object.is(item, next[index])))
    }

    const runtime = {
      useState(initial) {
        const index = cursor++
        if (!slots[index]) slots[index] = { kind: 'state', value: typeof initial === 'function' ? initial() : initial }
        const slot = slots[index]
        return [slot.value, (next) => { slot.value = typeof next === 'function' ? next(slot.value) : next }]
      },
      useRef(initial) {
        const index = cursor++
        if (!slots[index]) slots[index] = { kind: 'ref', value: { current: initial } }
        return slots[index].value
      },
      useMemo(factory, deps) {
        const index = cursor++
        const previous = slots[index]
        if (!previous || !sameDeps(previous.deps, deps)) {
          slots[index] = { kind: 'memo', value: factory(), deps }
        }
        return slots[index].value
      },
      useEffect(effect, deps) {
        const index = cursor++
        const previous = slots[index]
        if (!previous || !sameDeps(previous.deps, deps)) {
          slots[index] = { kind: 'effect', deps, cleanup: previous && previous.cleanup }
          pendingEffects.push({ index, effect })
        }
      },
      render(flushEffects = true) {
        cursor = 0
        pendingEffects = []
        activeRuntime = runtime
        tree = component(props)
        activeRuntime = null
        if (flushEffects) runtime.flushEffects()
        return tree
      },
      flushEffects() {
        const pending = pendingEffects
        pendingEffects = []
        for (const item of pending) {
          const slot = slots[item.index]
          if (typeof slot.cleanup === 'function') slot.cleanup()
          slot.cleanup = item.effect()
        }
      },
      unmount() {
        for (const slot of slots) {
          if (slot && slot.kind === 'effect' && typeof slot.cleanup === 'function') slot.cleanup()
        }
      },
    }
    return runtime
  }

  return { client, createRuntime, listeners }
}

function nodeByClass(node, className) {
  if (!node || typeof node !== 'object') return null
  if (node.props && String(node.props.className || '').split(/\s+/).includes(className)) return node
  const children = node.props && node.props.children
  const list = Array.isArray(children) ? children : [children]
  for (const child of list) {
    const found = nodeByClass(child, className)
    if (found) return found
  }
  return null
}

function nodeByType(node, type) {
  if (!node || typeof node !== 'object') return null
  if (node.type === type) return node
  const children = node.props && node.props.children
  const list = Array.isArray(children) ? children : [children]
  for (const child of list) {
    const found = nodeByType(child, type)
    if (found) return found
  }
  return null
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props && node.props.children)
}

function buttonByText(node, label) {
  if (!node || typeof node !== 'object') return null
  if (node.type === 'button' && textOf(node).includes(label)) return node
  const children = node.props && node.props.children
  const list = Array.isArray(children) ? children : [children]
  for (const child of list) {
    const found = buttonByText(child, label)
    if (found) return found
  }
  return null
}

const categoryOptions = [
  { value: '', label: '未分类' },
  { value: 'cat-dev', label: '研发' },
]

function captureProps() {
  return {
    categoryId: '',
    categoryOptions,
    shortcutSave: '⌘ ↵',
    onState() {},
    onToast() {},
  }
}

test('capture drafts preserve raw fields and remain isolated by kind', () => {
  const storage = createStorage()
  const { client } = loadClient(storage)
  const noteValue = {
    title: '  手记标题  ',
    content: '\n\t第一行\n\n第二行 #编程 ',
    tags: 'AI, 调试',
    categoryId: 'cat-dev',
    pinned: true,
    expanded: true,
  }

  assert.equal(client.saveCaptureDraft('note', noteValue), true)
  assert.equal(client.saveCaptureDraft('prompt', { title: '提示词', content: '提示词正文', expanded: true }), true)
  assert.deepEqual(JSON.parse(JSON.stringify(client.readCaptureDraft('note'))), noteValue)
  assert.equal(client.readCaptureDraft('prompt').content, '提示词正文')

  client.clearCaptureDraft('note')
  assert.equal(client.readCaptureDraft('note'), null)
  assert.equal(client.readCaptureDraft('prompt').title, '提示词')
})

test('capture drafts ignore malformed data and storage failures', () => {
  const storage = createStorage()
  const { client } = loadClient(storage)
  const key = 'feishu-prompt-library:draft:v1:note:new'
  storage.setItem(key, '{broken')
  assert.equal(client.readCaptureDraft('note'), null)
  storage.setItem(key, JSON.stringify({ version: 2, kind: 'note', value: { content: '旧版本' } }))
  assert.equal(client.readCaptureDraft('note'), null)
  storage.setItem(key, JSON.stringify({ version: 1, kind: 'prompt', value: { content: '串类型' } }))
  assert.equal(client.readCaptureDraft('note'), null)

  const unavailable = {
    getItem() { throw new Error('denied') },
    setItem() { throw new Error('quota') },
    removeItem() { throw new Error('denied') },
  }
  const fallback = loadClient(unavailable).client
  assert.equal(fallback.readCaptureDraft('note'), null)
  assert.equal(fallback.saveCaptureDraft('note', { content: '仍可直接输入' }), false)
  assert.equal(fallback.clearCaptureDraft('note'), false)
})

test('empty drafts are removed and restored categories must still exist', () => {
  const storage = createStorage()
  const { client } = loadClient(storage)
  client.saveCaptureDraft('prompt', { content: '待整理', categoryId: 'cat-dev' })
  assert.equal(client.restoreCaptureCategory(client.readCaptureDraft('prompt'), categoryOptions, ''), 'cat-dev')
  assert.equal(client.restoreCaptureCategory(client.readCaptureDraft('prompt'), [{ value: '', label: '未分类' }], ''), '')

  client.saveCaptureDraft('prompt', { title: ' ', content: '\n\t', tags: '', expanded: true })
  assert.equal(client.readCaptureDraft('prompt'), null)
})

test('quick capture flushes the latest render on unmount and restores it', () => {
  const storage = createStorage()
  const { client, createRuntime } = loadClient(storage)
  const first = createRuntime(client.QuickCapture, captureProps())
  let tree = first.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = first.render()
  nodeByClass(tree, 'pv-pro-capturetitle').props.onChange({ target: { value: '未完成的提示词' } })
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '第一行\n\t第二行' } })
  first.render(false)
  first.unmount()

  const second = createRuntime(client.QuickCapture, captureProps())
  tree = second.render()
  assert.match(nodeByClass(tree, 'pv-pro-capture').props.className, /expanded/)
  assert.equal(nodeByClass(tree, 'pv-pro-capturetitle').props.value, '未完成的提示词')
  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '第一行\n\t第二行')
  second.unmount()
})

test('note capture clears its draft only after a successful save', async () => {
  const storage = createStorage()
  let shouldFail = true
  const requests = []
  const { client, createRuntime } = loadClient(storage, async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body) })
    if (String(url).endsWith('/metadata')) {
      return { ok: true, json: async () => ({ ok: true, title: 'AI手记标题', categoryId: 'cat-dev', source: 'ai' }) }
    }
    if (shouldFail) throw new Error('offline')
    return { ok: true, json: async () => ({ ok: true, state: { prompts: [], revision: 1 } }) }
  })
  const runtime = createRuntime(client.NoteQuickCapture, captureProps())
  let tree = runtime.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = runtime.render()
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '保留这条未完成手记 #编程' } })
  tree = runtime.render()
  await buttonByText(tree, '记录').props.onClick()
  assert.equal(client.readCaptureDraft('note').content, '保留这条未完成手记 #编程')

  shouldFail = false
  await buttonByText(tree, '记录').props.onClick()
  const noteSaves = requests.filter((req) => String(req.url).endsWith('/note'))
  assert.equal(noteSaves.length, 2)
  assert.equal(noteSaves[1].body.note.content, '保留这条未完成手记')
  assert.equal(noteSaves[1].body.note.title, 'AI手记标题')
  assert.equal(noteSaves[1].body.note.categoryId, 'cat-dev')
  assert.deepEqual(noteSaves[1].body.note.tags, ['编程'])
  assert.equal(client.readCaptureDraft('note'), null)
  tree = runtime.render()
  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '')
  runtime.unmount()
  assert.equal(client.readCaptureDraft('note'), null)
})

test('prompt capture keeps edits made while a save is in flight', async () => {
  const storage = createStorage()
  let finishRequest
  let markStarted
  const requestStarted = new Promise((resolve) => { markStarted = resolve })
  const { client, createRuntime } = loadClient(storage, (url) => {
    if (String(url).endsWith('/metadata')) {
      return Promise.resolve({ ok: true, json: async () => ({ ok: true, title: '', categoryId: 'cat-dev', source: 'ai' }) })
    }
    return new Promise((resolve) => {
      finishRequest = () => resolve({ ok: true, json: async () => ({ ok: true, state: { prompts: [], revision: 1 } }) })
      markStarted()
    })
  })
  const runtime = createRuntime(client.QuickCapture, captureProps())
  let tree = runtime.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = runtime.render()
  nodeByClass(tree, 'pv-pro-capturetitle').props.onChange({ target: { value: '已有标题' } })
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '提交时的正文' } })
  tree = runtime.render()
  const saving = nodeByClass(tree, 'pv-pro-capture').props.onSubmit({ preventDefault() {} })
  await requestStarted

  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '保存期间继续输入的正文' } })
  tree = runtime.render()
  finishRequest()
  await saving
  tree = runtime.render()

  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '保存期间继续输入的正文')
  assert.equal(client.readCaptureDraft('prompt').content, '保存期间继续输入的正文')
  assert.match(nodeByClass(tree, 'pv-pro-capture').props.className, /expanded/)
  runtime.unmount()
})

test('note capture keeps edits made while a save is in flight', async () => {
  const storage = createStorage()
  let finishRequest
  let markStarted
  const requestStarted = new Promise((resolve) => { markStarted = resolve })
  const { client, createRuntime } = loadClient(storage, (url) => {
    if (String(url).endsWith('/metadata')) {
      return Promise.resolve({ ok: true, json: async () => ({ ok: true, title: 'AI标题', categoryId: 'cat-dev', source: 'ai' }) })
    }
    return new Promise((resolve) => {
      finishRequest = () => resolve({ ok: true, json: async () => ({ ok: true, state: { prompts: [], revision: 1 } }) })
      markStarted()
    })
  })
  const runtime = createRuntime(client.NoteQuickCapture, captureProps())
  let tree = runtime.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = runtime.render()
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '提交时的手记' } })
  tree = runtime.render()
  const saving = buttonByText(tree, '记录').props.onClick()
  await requestStarted

  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '保存期间新增的手记 #保留' } })
  tree = runtime.render()
  finishRequest()
  await saving
  tree = runtime.render()

  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '保存期间新增的手记 #保留')
  assert.equal(client.readCaptureDraft('note').content, '保存期间新增的手记 #保留')
  assert.match(nodeByClass(tree, 'pv-pro-capture').props.className, /expanded/)
  runtime.unmount()
})
