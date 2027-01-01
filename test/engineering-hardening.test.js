import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import {
  extractReadableText,
  fetchPublicResource,
  isPrivateAddress,
  resolveSource,
} from '../lib/import-sources.js'
import { normalizeStore } from '../lib/store.js'
import { extractJsonObject } from '../lib/llm-utils.js'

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
  const windowListeners = new Map()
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
      addEventListener(name, listener) {
        if (!windowListeners.has(name)) windowListeners.set(name, new Set())
        windowListeners.get(name).add(listener)
      },
      removeEventListener(name, listener) {
        const set = windowListeners.get(name)
        if (set) set.delete(listener)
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

    function sameDeps(previous, next) {
      return Boolean(previous && next && previous.length === next.length
        && previous.every((item, index) => Object.is(item, next[index])))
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
      render(nextProps) {
        if (nextProps) props = nextProps
        cursor = 0
        pendingEffects = []
        activeRuntime = runtime
        const tree = component(props)
        activeRuntime = null
        runtime.flushEffects()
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

  return { client, createRuntime, windowListeners }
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

test('SSRF guards reject string private IPs, IPv6 zone IDs, and site-local addresses', async () => {
  assert.equal(isPrivateAddress('fe80::1%eth0'), true)
  assert.equal(isPrivateAddress('fec0::1'), true)
  assert.equal(isPrivateAddress('::ffff:127.0.0.1'), true)
  assert.equal(isPrivateAddress('93.184.216.34'), false)

  await assert.rejects(
    fetchPublicResource('https://example.com/test', {
      lookupImpl: async () => ['127.0.0.1'],
      fetchImpl: async () => { throw new Error('should not fetch') },
    }),
    /内网|私有/,
  )
  await assert.rejects(
    fetchPublicResource('https://example.com/test', {
      lookupImpl: async () => ['not-an-ip'],
      fetchImpl: async () => { throw new Error('should not fetch') },
    }),
    /内网|私有/,
  )
})

test('video caption failure degrades gracefully to title and description without reading canceled response', async () => {
  let bodyCanceled = false
  const resolved = await resolveSource(
    { kind: 'auto', mode: 'organize', value: 'https://www.youtube.com/watch?v=demo123' },
    {
      lookupImpl: async () => [{ address: '93.184.216.34' }],
      fetchImpl: async (url) => {
        if (String(url).includes('captions')) {
          return new Response('forbidden', { status: 403 })
        }
        const stream = new ReadableStream({
          pull(controller) {
            controller.enqueue(new TextEncoder().encode('<html><body>fallback</body></html>'))
            controller.close()
          },
          cancel() {
            bodyCanceled = true
          },
        })
        return new Response(stream, { status: 200, headers: { 'content-type': 'text/html' } })
      },
      videoInfoImpl: async () => ({
        title: '高效提示词拆解',
        description: '完整视频简介内容',
        subtitles: { zh: [{ url: 'https://example.com/captions.vtt' }] },
      }),
    },
  )

  assert.equal(bodyCanceled, true)
  assert.equal(resolved.kind, 'video')
  assert.equal(resolved.title, '高效提示词拆解')
  assert.equal(resolved.text, '完整视频简介内容')
  assert.equal(resolved.warnings.length, 1)
  assert.match(resolved.warnings[0], /字幕读取失败/)
})

test('HTML entity decoding avoids double-unescaping and supports numeric entities', () => {
  const extracted = extractReadableText(
    '<html><head><title>A &amp;lt; B &#x2F; &#65;</title></head><body><p>Code: &amp;lt;script&amp;gt; &#39;ok&#39;</p></body></html>',
  )
  assert.equal(extracted.title, 'A &lt; B / A')
  assert.equal(extracted.text, "Code: &lt;script&gt; 'ok'")
})

test('extractJsonObject rejects arrays and malformed JSON', () => {
  assert.throws(() => extractJsonObject('[1, 2, 3]'), /有效 JSON/)
  assert.throws(() => extractJsonObject('{"a": [1, 2}'), /有效 JSON/)
  assert.deepEqual(extractJsonObject('```json\n{"title":"OK","content":"Body"}\n```'), {
    title: 'OK',
    content: 'Body',
  })
})

test('normalizeStore sanitizes corrupted prompt/category fields and deduplicates syncedIds', () => {
  const normalized = normalizeStore({
    categories: [{ id: '', name: '  研发  ', order: 'bad' }, null],
    prompts: [{
      id: 'p1',
      title: '   ',
      content: '正文',
      tags: '标签A, 标签B, 标签A',
      createdAt: 'not-a-number',
      updatedAt: 200,
    }],
    remote: {
      syncedIds: ['p1', 'p1', '', null],
    },
  })

  assert.equal(normalized.categories.length, 1)
  assert.ok(normalized.categories[0].id.startsWith('pv'))
  assert.equal(normalized.categories[0].name, '研发')
  assert.equal(normalized.categories[0].order, 0)
  assert.equal(normalized.prompts[0].title, '未命名提示词')
  assert.deepEqual(normalized.prompts[0].tags, ['标签A', '标签B'])
  assert.equal(normalized.prompts[0].createdAt, 0)
  assert.deepEqual(normalized.remote.syncedIds, ['p1'])
})

test('API rejects non-object JSON bodies, invalid prefixes, and malformed Host headers cleanly', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-hardening-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  try {
    const host = await import('../lib/index.js')

    for (const payload of ['null', '[]', '123', '"hello"']) {
      await assert.rejects(
        host.handle(new Request('http://localhost/feishu-prompt-library/api/settings', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: payload,
        })),
        (error) => {
          assert.equal(error.status, 400)
          assert.match(error.message, /JSON 对象/)
          return true
        },
      )
    }

    const wrongPrefix = await host.handle(new Request('http://localhost/feishu-prompt-library/api-evil/state'))
    assert.equal(wrongPrefix.status, 404)

    const livePeer = { principal: { kind: 'owner' }, signal: new AbortController().signal }
    const response = {
      status: 0,
      headers: null,
      body: '',
      writeHead(status, headers) {
        this.status = status
        this.headers = headers
      },
      end(body) {
        this.body = body || ''
      },
    }
    await host.serveNode(
      { method: 'GET', url: '/feishu-prompt-library/api/state', headers: { host: 'bad host name' } },
      response,
      livePeer,
    )
    assert.equal(response.status, 400)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})

test('QuickCapture and NoteQuickCapture preserve drafts when server returns HTTP 409 ok:false', async () => {
  const storage = createStorage()
  const toasts = []
  const { client, createRuntime } = loadClient(storage, async () => ({
    ok: false,
    status: 409,
    json: async () => ({ ok: false, message: '正在切换远程多维表格或恢复快照，请稍后重试' }),
  }))

  const promptRuntime = createRuntime(client.QuickCapture, {
    categoryId: '',
    categoryOptions: [{ value: '', label: '未分类' }],
    shortcutSave: '⌘ ↵',
    onState() {},
    onToast(msg) { toasts.push(msg) },
  })
  let tree = promptRuntime.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = promptRuntime.render()
  nodeByClass(tree, 'pv-pro-capturetitle').props.onChange({ target: { value: '重要提示词' } })
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '不能丢失的正文' } })
  tree = promptRuntime.render()
  await nodeByClass(tree, 'pv-pro-capture').props.onSubmit({ preventDefault() {} })
  tree = promptRuntime.render()

  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '不能丢失的正文')
  assert.equal(client.readCaptureDraft('prompt').content, '不能丢失的正文')
  assert.match(toasts[toasts.length - 1], /保存失败.*正在切换远程多维表格/)
  promptRuntime.unmount()

  const noteRuntime = createRuntime(client.NoteQuickCapture, {
    categoryId: '',
    categoryOptions: [{ value: '', label: '未分类' }],
    shortcutSave: '⌘ ↵',
    onState() {},
    onToast(msg) { toasts.push(msg) },
  })
  tree = noteRuntime.render()
  nodeByClass(tree, 'pv-pro-capturetrigger').props.onClick()
  tree = noteRuntime.render()
  nodeByClass(tree, 'pv-pro-capturetitle').props.onChange({ target: { value: '重要手记' } })
  nodeByClass(tree, 'pv-pro-textarea').props.onChange({ target: { value: '不能丢失的手记内容' } })
  tree = noteRuntime.render()
  await buttonByText(tree, '记录').props.onClick()
  tree = noteRuntime.render()

  assert.equal(nodeByClass(tree, 'pv-pro-textarea').props.value, '不能丢失的手记内容')
  assert.equal(client.readCaptureDraft('note').content, '不能丢失的手记内容')
  assert.match(toasts[toasts.length - 1], /保存失败.*正在切换远程多维表格/)
  noteRuntime.unmount()
})

test('CategoryRail does not double-submit when Enter is followed by blur', () => {
  const storage = createStorage()
  const { client, createRuntime } = loadClient(storage)
  const created = []
  const runtime = createRuntime(client.CategoryRail, {
    mode: 'prompts',
    categories: [{ id: 'cat-dev', name: '研发', order: 0 }],
    noteCategories: [],
    prompts: [],
    notes: [],
    active: 'all',
    remote: {},
    onCreateCategory(name) { created.push(name) },
    onRenameCategory() {},
    onDeleteCategory() {},
    onSelect() {},
    onSettings() {},
  })

  let tree = runtime.render()
  nodeByClass(tree, 'pv-pro-addcat').props.onClick()
  tree = runtime.render()
  const input = nodeByClass(tree, 'pv-pro-catinline')
  input.props.onChange({ target: { value: '测试目录' } })
  tree = runtime.render()
  const updatedInput = nodeByClass(tree, 'pv-pro-catinline')
  updatedInput.props.onKeyDown({ key: 'Enter' })
  updatedInput.props.onBlur()

  assert.deepEqual(created, ['测试目录'])
  runtime.unmount()
})

test('normalizeStore handles 2000 prompts and 50 categories quickly without performance regression', () => {
  const categories = Array.from({ length: 50 }, (_, i) => ({ id: `cat-${i}`, name: `分类${i}`, order: i }))
  const prompts = Array.from({ length: 2000 }, (_, i) => ({
    id: `pv_${i}`,
    title: `提示词 ${i}`,
    content: `内容正文 ${i}`,
    categoryId: `cat-${i % 50}`,
    tags: ['tag1', 'tag2', `t${i % 10}`],
    createdAt: 1000 + i,
    updatedAt: 2000 + i,
    remoteId: `rec_${i}`,
    remoteTableId: `tbl_${i % 50}`,
  }))
  const startedAt = Date.now()
  const normalized = normalizeStore({ categories, prompts, remote: { syncedIds: prompts.map((p) => p.id) } })
  const elapsed = Date.now() - startedAt

  assert.equal(normalized.categories.length, 50)
  assert.equal(normalized.prompts.length, 2000)
  assert.equal(normalized.remote.syncedIds.length, 2000)
  assert.ok(elapsed < 500, `normalizeStore took ${elapsed}ms for 2000 prompts`)
})
