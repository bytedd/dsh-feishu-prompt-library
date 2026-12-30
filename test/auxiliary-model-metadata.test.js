import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { AUXILIARY_SLOT_ID, bindAuxiliarySlot, runAuxiliaryLlmCall } from '../lib/llm-utils.js'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))
const stylesPath = fileURLToPath(new URL('../src/client/styles.css', import.meta.url))

function createMockContext(llm, auxiliarySlot) {
  const cleanups = []
  const ctx = {
    auxiliaryModel: auxiliarySlot
      ? {
        bindSlot(_ctx, spec) {
          ctx.boundSpec = spec
          return auxiliarySlot
        },
      }
      : null,
    effect(factory) {
      const dispose = factory()
      if (typeof dispose === 'function') cleanups.push(dispose)
    },
    inject(deps, callback) {
      if (deps.includes('llm')) {
        callback({
          llm,
          effect(factory) {
            const dispose = factory()
            if (typeof dispose === 'function') cleanups.push(dispose)
          },
        })
      }
    },
    dispose() {
      while (cleanups.length) cleanups.pop()()
    },
  }
  return ctx
}

test('runAuxiliaryLlmCall prefers DSH auxiliary slot and calls prepareCall without fallback', async () => {
  const prepared = []
  let listProvidersCalled = false
  const configureFn = (controls) => controls
  const llm = {
    async listProviders() {
      listProvidersCalled = true
      return ['fallback-provider']
    },
    async prepareCall(config, _signal, configure) {
      const resolvedConfig = { ...config, reasoningEffort: 'low' }
      prepared.push({ config, resolvedConfig, configure })
      return {
        config: resolvedConfig,
        stream(req) {
          if (req.provider !== resolvedConfig.provider
            || req.model !== resolvedConfig.model
            || req.maxTokens !== resolvedConfig.maxTokens
            || req.reasoningEffort !== resolvedConfig.reasoningEffort) {
            throw new Error('prepared LLM call config changed before adapter dispatch')
          }
          prepared[prepared.length - 1].streamReq = req
          return (async function* () {
            yield { type: 'text-delta', text: '{"title":"辅助标题","categoryId":"cat-1"}' }
          })()
        },
      }
    },
  }
  const slot = {
    async resolve() {
      return {
        route: { provider: 'deepseek-account', model: 'deepseek-flash' },
        configure: configureFn,
      }
    },
  }

  const result = await runAuxiliaryLlmCall({
    llm,
    auxiliarySlot: slot,
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hello' }] }],
    maxTokens: 400,
  })

  assert.equal(listProvidersCalled, false)
  assert.equal(result.viaAuxiliary, true)
  assert.equal(result.provider, 'deepseek-account')
  assert.equal(result.model, 'deepseek-flash')
  assert.equal(prepared.length, 1)
  assert.equal(prepared[0].configure, configureFn)
  assert.equal(prepared[0].config.maxTokens, 400)
})

test('runAuxiliaryLlmCall falls back to selectLlmModel only when auxiliary model is unset', async () => {
  const calls = []
  const llm = {
    async listProviders() { return ['default-provider'] },
    async listModels() { return [{ id: 'default-model', input: ['text'] }] },
    stream(req) {
      calls.push(req)
      return (async function* () {
        yield { type: 'text-delta', text: 'ok' }
      })()
    },
  }
  const slotFallingBack = {
    async resolve(primaryReader) {
      const primary = await primaryReader()
      return { route: primary, configure: undefined }
    },
  }

  const result = await runAuxiliaryLlmCall({
    llm,
    auxiliarySlot: slotFallingBack,
    messages: [{ role: 'user', content: [{ type: 'text', text: 'hi' }] }],
  })

  assert.equal(result.provider, 'default-provider')
  assert.equal(result.model, 'default-model')
  assert.equal(calls.length, 1)
})

test('host /metadata generates title and category for prompts and notes via shared auxiliary slot', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-aux-meta-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const host = await import('../lib/index.js')

  const llm = {
    async prepareCall(config) {
      return {
        stream(req) {
          const text = req.messages[0].content[0].text
          const isNote = text.includes('AI 使用手记')
          const payload = isNote
            ? '{"title":"分步拆解技巧","categoryId":"nc-work"}'
            : '{"title":"代码审查助手","categoryId":"cat-dev"}'
          return (async function* () {
            yield { type: 'text-delta', text: payload }
          })()
        },
      }
    },
  }
  const slot = {
    async resolve() {
      return { route: { provider: 'deepseek-official', model: 'deepseek-flash' } }
    },
  }
  const ctx = createMockContext(llm, slot)

  try {
    host.apply(ctx)
    assert.equal(ctx.boundSpec.id, AUXILIARY_SLOT_ID)
    assert.equal(ctx.boundSpec.defaultModel, 'auxiliary')
    assert.equal(ctx.boundSpec.defaultEffort, 'lowest')

    // Create a note category first
    const catResp = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '工作流' }),
    }))).json()
    const noteCatId = catResp.category.id

    // Prompt metadata
    const promptMeta = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/metadata?debug=1', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'prompt', content: '请帮我审查这段代码的安全漏洞', needTitle: true, needCategory: true }),
    }))).json()
    assert.equal(promptMeta.ok, true)
    assert.equal(promptMeta.title, '代码审查助手')
    assert.equal(promptMeta.categoryId, 'cat-dev')
    assert.equal(promptMeta.debug.viaAuxiliary, true)
    assert.equal(promptMeta.debug.model, 'deepseek-flash')

    // Note metadata (unmatched categoryId gets sanitized to empty)
    const noteMeta = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/metadata', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'note', content: '复杂任务先拆分步骤', needTitle: true, needCategory: true }),
    }))).json()
    assert.equal(noteMeta.ok, true)
    assert.equal(noteMeta.title, '分步拆解技巧')
    assert.equal(noteMeta.categoryId, '')
    assert.ok(noteCatId)
  } finally {
    ctx.dispose()
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})

test('AI failure returns ok:false without silent fallback and /save-note saves unset title/category with notice', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-aux-fail-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home
  const host = await import('../lib/index.js')

  const failingLlm = {
    async prepareCall() {
      throw new Error('429 insufficient quota')
    },
  }
  const slot = {
    async resolve() {
      return { route: { provider: 'deepseek-official', model: 'deepseek-flash' } }
    },
  }
  const ctx = createMockContext(failingLlm, slot)

  try {
    host.apply(ctx)
    const meta = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/metadata', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ kind: 'prompt', content: '断网或无额度测试', needTitle: true, needCategory: true }),
    }))).json()
    assert.equal(meta.ok, false)
    assert.equal(meta.source, 'failed')
    assert.equal(meta.title, '')
    assert.equal(meta.categoryId, '')
    assert.match(meta.error, /429 insufficient quota/)

    const definitions = new Map()
    const dispose = host.registerImportCommands({
      register(definition) {
        definitions.set(definition.name, definition)
        return () => definitions.delete(definition.name)
      },
    })
    const cmdResult = await definitions.get('save-note').handler({
      rawInput: '遇到限流时直接保存原文 #避坑',
    })
    dispose()
    assert.equal(cmdResult.kind, 'success')
    assert.match(cmdResult.text, /AI 自动生成标题和分类失败/)
    assert.match(cmdResult.text, /未设置标题和分类保存/)

    const state = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(state.notes.length, 1)
    assert.equal(state.notes[0].title, '')
    assert.equal(state.notes[0].categoryId, '')
  } finally {
    ctx.dispose()
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})

test('client enrichMissingMetadata reports AI failure and saves unset title/category; bottom capture textarea is enlarged', async () => {
  let client
  const react = {
    createElement(type, props, ...children) {
      return { type, props: { ...(props || {}), children: children.length <= 1 ? children[0] : children } }
    },
    useState(initial) { return [typeof initial === 'function' ? initial() : initial, () => {}] },
    useRef(initial) { return { current: initial } },
    useEffect() {},
    useMemo(fn) { return fn() },
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) { client = entry.factory(() => react) },
      },
    },
    fetch: async () => ({
      ok: true,
      json: async () => ({ ok: false, title: '', categoryId: '', source: 'failed', error: '网络已断开' }),
    }),
    console,
    URL,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })

  const failed = await client.enrichMissingMetadata(
    'note',
    { title: '', categoryId: '', content: '测试断网兜底' },
    [{ value: '', label: '未分类' }, { value: 'nc1', label: '避坑' }],
  )
  assert.equal(failed.aiFailed, true)
  assert.equal(failed.title, '')
  assert.equal(failed.categoryId, '')
  assert.equal(failed.aiError, '网络已断开')

  const dialog = client.NoticeDialog({
    title: 'AI 自动生成标题和分类失败',
    description: '已按未设置标题和分类保存。',
    onClose() {},
  })
  assert.equal(dialog.props.children.props.role, 'alertdialog')

  const css = readFileSync(stylesPath, 'utf8')
  assert.match(css, /\.pv-pro-capture textarea\s*\{[^}]*min-height:\s*148px/)
  assert.doesNotMatch(css, /\.pv-pro-notelist\s*\{/)

  const noteCard = client.NoteCard({
    note: { id: 'n1', title: '统一卡片测试', content: '正文内容', tags: ['效率'], pinned: true, updatedAt: Date.now() },
    index: 0,
    categoryName: '研发',
    onEdit() {},
    onCopy() {},
    onTogglePin() {},
    onPromote() {},
    onDelete() {},
    onSelectTag() {},
  })
  assert.match(noteCard.props.className, /\bpv-pro-card\b/)
  assert.match(noteCard.props.className, /\bpv-pro-notecard\b/)
  assert.match(noteCard.props.className, /\bpinned\b/)
})

test('bindAuxiliarySlot supports both module-level and ctx.auxiliaryModel bindSlot', () => {
  const seen = []
  const mod = {
    bindSlot(ctx, spec) {
      seen.push({ source: 'module', ctx, spec })
      return { resolve: async () => null }
    },
  }
  const slot = bindAuxiliarySlot({}, mod)
  assert.ok(slot)
  assert.equal(seen[0].spec.id, AUXILIARY_SLOT_ID)
})
