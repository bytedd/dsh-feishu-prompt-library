import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { mkdtemp, rm } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { newNoteId, normalizeStore } from '../lib/store.js'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClientModule() {
  let client
  let hookIndex = 0
  let renderingRoot = false
  let rootState = null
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
      if (renderingRoot && index === 0 && !rootStateProvided && rootState) {
        rootStateProvided = true
        return [rootState, () => {}]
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
  return {
    client,
    renderApp(mockState) {
      rootState = mockState
      rootStateProvided = false
      renderingRoot = true
      const tree = client.App({})
      renderingRoot = false
      return tree
    },
  }
}

function textOf(node) {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join(' ')
  return textOf(node.props && node.props.children)
}

function buttonTexts(node, result = []) {
  if (!node || typeof node !== 'object') return result
  if (node.type === 'button') result.push(textOf(node).trim())
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) buttonTexts(child, result)
  } else if (children) {
    buttonTexts(children, result)
  }
  return result
}

function nodeByClass(node, className) {
  if (!node || typeof node !== 'object') return null
  if (node.props && String(node.props.className || '').split(/\s+/).includes(className)) return node
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = nodeByClass(child, className)
      if (found) return found
    }
  } else if (children) {
    return nodeByClass(children, className)
  }
  return null
}

test('normalizeStore sanitizes usage notes, noteCategories, and syncedNoteIds', () => {
  const id = newNoteId()
  assert.match(id, /^nt[a-f0-9]{12}$/)

  const normalized = normalizeStore({
    noteCategories: [
      { id: 'nc1', name: '  编程协作  ', order: 0 },
      { id: 'nc2', name: '编程协作', order: 1 },
    ],
    notes: [
      null,
      { id: 'nt1', title: '  代码重构经验  ', content: '先列清单再改代码', categoryId: 'nc1', tags: '编程, 编程, Claude', pinned: 1, updatedAt: 100 },
      { id: 'nt2', content: '无标题手记', categoryId: 'nc-missing', pinned: false },
    ],
    remote: {
      syncedNoteIds: ['nt1', '', 'nt1', 'nt2'],
    },
  })

  assert.equal(normalized.noteCategories.length, 1)
  assert.equal(normalized.noteCategories[0].name, '编程协作')
  assert.equal(normalized.notes.length, 2)
  assert.equal(normalized.notes[0].title, '代码重构经验')
  assert.equal(normalized.notes[0].categoryId, 'nc1')
  assert.deepEqual(normalized.notes[0].tags, ['编程', 'Claude'])
  assert.equal(normalized.notes[0].pinned, true)
  assert.equal(normalized.notes[1].title, '')
  assert.equal(normalized.notes[1].categoryId, '')
  assert.equal(normalized.notes[1].pinned, false)
  assert.deepEqual(normalized.remote.syncedNoteIds, ['nt1', 'nt2'])
})

test('usage notes API and /save-note command create, update, pin, and soft-delete notes', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-notes-api-'))
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = home

  try {
    const host = await import('../lib/index.js')

    const emptyResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ note: { content: '   ' } }),
    }))
    assert.equal(emptyResp.status, 400)

    const createResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        note: {
          title: '',
          content: '给模型看错误日志时顺手附上期望行为',
          tags: ['调试', '技巧'],
          pinned: true,
        },
      }),
    }))
    const created = await createResp.json()
    assert.equal(created.ok, true)
    assert.equal(created.note.pinned, true)
    assert.deepEqual(created.note.tags, ['调试', '技巧'])
    assert.equal(created.state.notes.length, 1)
    assert.equal(created.state.localState, 'local-only')

    const definitions = new Map()
    const dispose = host.registerImportCommands({
      register(definition) {
        definitions.set(definition.name, definition)
        return () => definitions.delete(definition.name)
      },
    })
    const cmdResult = await definitions.get('save-note').handler({
      rawInput: '复杂任务先让 AI 拆成 3 步再执行 #工作流 #效率',
    })
    dispose()
    assert.equal(cmdResult.kind, 'success')
    assert.match(cmdResult.text, /使用手记/)

    const stateAfterCmd = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/state'))).json()
    assert.equal(stateAfterCmd.notes.length, 2)
    const cmdNote = stateAfterCmd.notes.find((n) => n.content.includes('拆成 3 步'))
    assert.ok(cmdNote)
    assert.deepEqual(cmdNote.tags, ['工作流', '效率'])

    const delResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note/delete', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: created.note.id }),
    }))
    const deleted = await delResp.json()
    assert.equal(deleted.ok, true)
    assert.equal(deleted.state.notes.length, 1)

    const reservedCreate = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '使用手记' }),
    }))
    assert.equal(reservedCreate.status, 400)

    const badIdResp = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ note: { id: 'bad id with spaces!', content: '测试' } }),
    }))
    assert.equal(badIdResp.status, 400)

    const duplicateCategory = await host.handle(new Request('http://localhost/feishu-prompt-library/api/category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '研发' }),
    }))
    assert.equal(duplicateCategory.status, 400)

    const badPromptId = await host.handle(new Request('http://localhost/feishu-prompt-library/api/prompt', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: { id: cmdNote.id, title: '碰撞测试', content: '正文' } }),
    }))
    assert.equal(badPromptId.status, 400)

    const reservedNoteCat = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '使用手记' }),
    }))
    assert.equal(reservedNoteCat.status, 400)

    const createNoteCat = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '避坑记录' }),
    }))).json()
    assert.equal(createNoteCat.ok, true)
    assert.equal(createNoteCat.state.noteCategories.length, 1)
    const noteCatId = createNoteCat.state.noteCategories[0].id

    const dupNoteCat = await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'create', name: '避坑记录' }),
    }))
    assert.equal(dupNoteCat.status, 400)

    const assignNoteResp = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/note', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ note: { id: cmdNote.id, title: '拆分三步法', content: cmdNote.content, categoryId: noteCatId, tags: cmdNote.tags, pinned: false } }),
    }))).json()
    assert.equal(assignNoteResp.ok, true)
    assert.equal(assignNoteResp.note.categoryId, noteCatId)
    assert.equal(assignNoteResp.note.title, '拆分三步法')

    const renameNoteCat = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'rename', id: noteCatId, name: '协作避坑' }),
    }))).json()
    assert.equal(renameNoteCat.ok, true)
    assert.equal(renameNoteCat.state.noteCategories[0].name, '协作避坑')

    const deleteNoteCat = await (await host.handle(new Request('http://localhost/feishu-prompt-library/api/note-category', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'delete', id: noteCatId }),
    }))).json()
    assert.equal(deleteNoteCat.ok, true)
    assert.equal(deleteNoteCat.state.noteCategories.length, 0)
    assert.equal(deleteNoteCat.state.notes[0].categoryId, '')
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
    await rm(home, { recursive: true, force: true })
  }
})

test('client renders integrated overview workspace switcher and usage notes helpers', () => {
  const { client, renderApp } = loadClientModule()
  const tree = renderApp({
    revision: 1,
    categories: [{ id: 'cat-dev', name: '研发', order: 0 }],
    noteCategories: [{ id: 'nc1', name: '编程协作', order: 0 }],
    prompts: [{ id: 'pv1', title: '测试', content: '内容', categoryId: 'cat-dev', tags: [], updatedAt: Date.now() }],
    notes: [{ id: 'nt1', title: '经验标题', content: '经验一条', categoryId: 'nc1', tags: ['Claude'], pinned: true, updatedAt: Date.now() }],
    settings: { autoSync: true, copyMode: 'content' },
    remote: { linked: false, syncing: false, lastError: '' },
    lark: { installed: true, loggedIn: true },
  })

  const overviewSplit = nodeByClass(tree, 'pv-pro-overview-split')
  assert.ok(overviewSplit)
  assert.equal(overviewSplit.props['data-mode'], 'prompts')
  assert.equal(nodeByClass(tree, 'pv-pro-workspace-switch'), null)
  assert.equal(nodeByClass(tree, 'pv-pro-overview-wrap'), null)
  assert.deepEqual(buttonTexts(overviewSplit), ['全部提示词', '手记'])
  const tabs = overviewSplit.props.children
  assert.deepEqual(tabs.map((tab) => tab.props['data-workspace-mode']), ['prompts', 'notes'])
  assert.deepEqual(tabs.map((tab) => tab.props['aria-pressed']), ['true', 'false'])
  assert.equal(nodeByClass(tree, 'pv-pro-notequicknav'), null)

  const notesRail = client.CategoryRail({
    mode: 'notes',
    categories: [],
    noteCategories: [{ id: 'nc1', name: '编程协作' }],
    prompts: [],
    notes: [{ id: 'nt1', pinned: true, tags: [] }],
    noteView: 'all',
    noteCategoryId: 'all',
    remote: {},
  })
  assert.deepEqual(buttonTexts(nodeByClass(notesRail, 'pv-pro-overview-split')), ['提示词', '全部手记'])
  assert.equal(nodeByClass(notesRail, 'pv-pro-notequicknav'), null)
  assert.equal(nodeByClass(notesRail, 'pv-pro-pinned-filter'), null)
  assert.deepEqual(nodeByClass(notesRail, 'pv-pro-overview-split').props.children.map((tab) => tab.props['data-workspace-mode']), ['prompts', 'notes'])

  for (const rail of [tree, notesRail]) {
    for (const tab of nodeByClass(rail, 'pv-pro-overview-split').props.children) {
      const iconWrap = nodeByClass(tab, 'pv-pro-overview-icon')
      assert.equal(iconWrap.props.className, 'pv-pro-overview-icon')
      assert.equal(iconWrap.props.children.type, 'svg')
      assert.equal(iconWrap.props.children.props.width, 16)
      assert.equal(iconWrap.props.children.props.height, 16)
    }
  }

  const extracted = client.extractInlineTags('第一行用 #ff0000 和 #include 以及 #1\n第二行总结 #编程 #Claude #编程')
  assert.equal(extracted.content, '第一行用 #ff0000 和 #include 以及 #1\n第二行总结')
  assert.deepEqual(Array.from(extracted.tags), ['编程', 'Claude'])

  const payload = JSON.parse(JSON.stringify(client.buildNotePayload({ title: '  标题  ', content: '正文', categoryId: 'nc1', tags: 'A, B, A', pinned: true })))
  assert.deepEqual(payload, { id: '', title: '标题', content: '正文', categoryId: 'nc1', tags: ['A', 'B'], pinned: true })

  assert.equal(client.syncReasonLabel('note-save'), '保存使用手记')
  assert.equal(client.syncReasonLabel('note-delete'), '删除使用手记')
  assert.equal(client.syncReasonLabel('note-category-create'), '新建手记目录')
  assert.equal(client.syncSuccessMessage({ ok: true, created: 2, reason: 'note-save' }), '远程为空，已从本地恢复 2 条使用手记')

  const linkDialog = client.LinkModeDialog({
    info: { ok: true, readable: true, localCount: 1, localNoteCount: 3, remoteCount: 2, remoteNoteCount: 1, tableCount: 2, overwriteAvailable: true },
    onChoose: () => {},
    onCancel: () => {},
  })
  assert.match(textOf(linkDialog), /手记 3 条/)
  assert.match(textOf(linkDialog), /手记 1 条/)

  const menu = client.NoteCardMenu({
    note: { id: 'nt1', pinned: true },
    onClose: () => {},
    onEdit: () => {},
    onTogglePin: () => {},
    onPromote: () => {},
    onDelete: () => {},
  })
  assert.deepEqual(buttonTexts(menu), ['编辑手记', '取消置顶', '转为提示词', '删除手记'])
})

test('original overview row keeps button order and maps arrow keys to spatial direction', () => {
  const { client } = loadClientModule()
  function renderRail(mode, modeChanges, filterResets) {
    return client.CategoryRail({
      mode,
      categories: [],
      noteCategories: [],
      prompts: [],
      notes: [],
      active: 'cat-current',
      noteView: 'pinned',
      noteCategoryId: 'all',
      remote: {},
      onModeChange: (nextMode) => modeChanges.push(nextMode),
      onSelect: () => filterResets.push('prompts'),
      onSelectNoteAll: () => filterResets.push('notes'),
    })
  }

  const clickChanges = []
  const clickResets = []
  const clickTabs = nodeByClass(renderRail('prompts', clickChanges, clickResets), 'pv-pro-overview-split').props.children
  clickTabs[0].props.onClick()
  assert.deepEqual(clickChanges, [])
  assert.deepEqual(clickResets, ['prompts'], 'the current overview button still selects all')
  clickTabs[1].props.onClick()
  assert.deepEqual(clickChanges, ['notes'])
  assert.deepEqual(clickResets, ['prompts'], 'changing workspace should not reset either filter')

  for (const testCase of [
    { mode: 'prompts', key: 'ArrowLeft', target: 'prompts', changes: [] },
    { mode: 'prompts', key: 'ArrowRight', target: 'notes', changes: ['notes'] },
    { mode: 'notes', key: 'ArrowLeft', target: 'prompts', changes: ['prompts'] },
    { mode: 'notes', key: 'ArrowRight', target: 'notes', changes: [] },
  ]) {
    const modeChanges = []
    const filterResets = []
    const switcher = nodeByClass(renderRail(testCase.mode, modeChanges, filterResets), 'pv-pro-overview-split')
    const focused = []
    const domTabs = ['prompts', 'notes'].map((tabMode) => ({
      getAttribute: () => tabMode,
      focus: () => focused.push(tabMode),
    }))
    let prevented = 0
    switcher.props.onKeyDown({
      key: testCase.key,
      preventDefault: () => { prevented += 1 },
      currentTarget: { querySelectorAll: () => domTabs },
    })
    assert.deepEqual(modeChanges, testCase.changes, `${testCase.mode} + ${testCase.key}`)
    assert.deepEqual(focused, [testCase.target])
    assert.deepEqual(filterResets, [])
    assert.equal(prevented, 1)
  }
})

test('ImportPanel supports note smart organization UI and labels', () => {
  const { client } = loadClientModule()
  const panel = client.ImportPanel({
    request: {
      kind: 'note',
      mode: 'organize',
      source: { kind: 'auto', mode: 'organize', value: '' },
    },
    categoryOptions: [{ value: '', label: '未分类' }, { value: 'nc1', label: '编程协作' }],
    defaultCategory: '',
    onClose: () => {},
    onState: () => {},
    onToast: () => {},
  })
  const rendered = textOf(panel)

  assert.match(rendered, /智能整理手记/)
  assert.match(rendered, /分析内容并提炼可编辑手记草稿/)
  assert.match(rendered, /开始整理/)
})
