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

function loadClientWithRenderer() {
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
  return { client, tree }
}

function loadWithRenderer() {
  return loadClientWithRenderer().tree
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

function buttonByText(node, label) {
  if (!node || typeof node !== 'object') return null
  if (node.type === 'button' && textOf(node).includes(label)) return node
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = buttonByText(child, label)
      if (found) return found
    }
  } else if (children) {
    return buttonByText(children, label)
  }
  return null
}

function linkByText(node, label) {
  if (!node || typeof node !== 'object') return null
  if (node.type === 'a' && textOf(node).includes(label)) return node
  const children = node.props && node.props.children
  if (Array.isArray(children)) {
    for (const child of children) {
      const found = linkByText(child, label)
      if (found) return found
    }
  } else if (children) {
    return linkByText(children, label)
  }
  return null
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

test('App renders the production library view with prompts and controls', () => {
  const rendered = textOf(loadWithRenderer())

  assert.match(rendered, /全部提示词/)
  assert.match(rendered, /飞书云词库/)
  assert.match(rendered, /财报速读/)
  assert.match(rendered, /快速收藏一段提示词/)
  assert.match(rendered, /智能整理/)
})

test('all prompts overview does not render an English subtitle', () => {
  const overview = nodeByClass(loadWithRenderer(), 'pv-pro-overview')
  const rendered = textOf(overview)

  assert.match(rendered, /全部提示词/)
  assert.doesNotMatch(rendered, /All saved prompts/i)
})

test('topbar exposes one clear sync action without a duplicate refresh icon', () => {
  const tree = loadWithRenderer()
  const rendered = textOf(tree)

  assert.equal(buttonByLabel(tree, '刷新'), null)
  assert.match(rendered, /立即同步/)
})

test('compact topbar actions keep accessible names when their labels collapse', () => {
  const tree = loadWithRenderer()

  assert.ok(buttonByLabel(tree, '立即同步'))
  assert.ok(buttonByLabel(tree, '智能整理'))
  assert.ok(buttonByLabel(tree, '新建提示词'))
})

test('sync button uses a larger icon', () => {
  const button = buttonByLabel(loadWithRenderer(), '立即同步')
  const icon = button.props.children.find((child) => child && child.type === 'svg')

  assert.ok(icon)
  assert.equal(icon.props.width, 18)
  assert.equal(icon.props.height, 18)
})

test('settings and GitHub feedback live in the sidebar footer', () => {
  const tree = loadWithRenderer()
  const topbar = nodeByClass(tree, 'pv-pro-topactions')
  const footer = nodeByClass(tree, 'pv-pro-syncactions')
  const feedback = linkByText(footer, '反馈')

  assert.equal(buttonByLabel(topbar, '设置'), null)
  assert.ok(buttonByText(footer, '设置'))
  assert.ok(feedback)
  assert.equal(feedback.props.href, 'https://github.com/bytedd/dsh-feishu-prompt-library/issues/new')
  assert.equal(feedback.props.target, '_blank')
  assert.match(feedback.props.rel, /noopener/)
})

test('sidebar total count is explicitly labeled', () => {
  const total = nodeByClass(loadWithRenderer(), 'pv-pro-total-number')

  assert.ok(total)
  assert.equal(textOf(total), '总数 1 条')
})

test('sidebar total count sits beside sync status instead of a header block', () => {
  const tree = loadWithRenderer()
  const summary = nodeByClass(tree, 'pv-pro-syncsummary')
  const total = nodeByClass(summary, 'pv-pro-synctotal')

  assert.equal(nodeByClass(tree, 'pv-pro-total'), null)
  assert.ok(summary)
  assert.equal(textOf(total), '总数 1 条')
})

test('sidebar total count aligns with the Feishu open link', () => {
  const meta = nodeByClass(loadWithRenderer(), 'pv-pro-syncmeta')
  const total = nodeByClass(meta, 'pv-pro-synctotal')

  assert.ok(meta)
  assert.match(textOf(meta), /在飞书中打开/)
  assert.equal(textOf(total), '总数 1 条')
})

test('sync status row includes the last sync time', () => {
  const header = nodeByClass(loadWithRenderer(), 'pv-pro-syncheader')

  assert.ok(header)
  assert.match(textOf(header), /飞书已同步/)
  assert.match(textOf(header), /刚刚/)
  assert.doesNotMatch(textOf(header), /最近同步/)
})

test('sync time and total share aligned grid columns', () => {
  const tree = loadWithRenderer()
  const header = nodeByClass(tree, 'pv-pro-syncheader')
  const meta = nodeByClass(tree, 'pv-pro-syncmeta')

  assert.equal(header.props.style.display, 'contents')
  assert.equal(meta.props.style.display, 'contents')
})

test('sync summary omits the redundant association line', () => {
  const rendered = textOf(loadWithRenderer())

  assert.doesNotMatch(rendered, /已关联飞书多维表格/)
})

test('search field does not render a keyboard shortcut badge', () => {
  const search = nodeByClass(loadWithRenderer(), 'pv-pro-search')

  assert.ok(search)
  assert.equal(nodeByClass(search, 'pv-pro-shortcut'), null)
})

test('prompt cards keep editing in the more menu instead of a duplicate action', () => {
  const card = nodeByClass(loadWithRenderer(), 'pv-pro-card')

  assert.ok(card)
  assert.ok(buttonByText(card, '复制'))
  assert.ok(buttonByLabel(card, '更多操作'))
  assert.equal(buttonByText(card, '编辑'), null)
})

test('prompt card more menu only offers edit and delete', () => {
  const { client } = loadClientWithRenderer()
  const menu = client.PromptCardMenu({
    prompt: state.prompts[0],
    onCopy: () => {},
    onEdit: () => {},
    onDelete: () => {},
    onClose: () => {},
  })

  assert.deepEqual(buttonTexts(menu), ['编辑提示词', '删除提示词'])
})

test('category markers use compact muted styling', () => {
  const dot = nodeByClass(loadWithRenderer(), 'pv-pro-cat-dot')

  assert.ok(dot)
  assert.deepEqual({ ...dot.props.style }, {
    width: '5px',
    height: '5px',
    marginLeft: '6px',
    borderWidth: '1px',
    '--pv-cat-dot-opacity': 0.45,
  })
})

test('category labels are slightly larger and sit closer to the marker', () => {
  const row = nodeByClass(loadWithRenderer(), 'pv-pro-cat')

  assert.ok(row)
  assert.deepEqual({ ...row.props.style }, {
    '--pv-cat-font-size': 'var(--pv-font-md)',
    '--pv-cat-columns': '16px minmax(0, 1fr)',
  })
})

test('category rows omit per-category count columns', () => {
  const tree = loadWithRenderer()
  const categoryButton = buttonByText(tree, '写作')

  assert.ok(categoryButton)
  assert.equal(nodeByClass(categoryButton, 'pv-pro-cat-count'), null)
})

test('new prompt action uses the primary action treatment', () => {
  const button = buttonByText(loadWithRenderer(), '新建提示词')

  assert.ok(button)
  assert.match(button.props.className, /primary/)
  assert.doesNotMatch(button.props.className, /new-action/)
})

test('settings renders the sync log with trigger reason and change summary', () => {
  const { client } = loadClientWithRenderer()
  const now = Date.now()
  const tree = client.SettingsDialog({
    state: {
      settings: { autoSync: true, copyMode: 'content' },
      backup: { configured: false, dir: '/Users/ada/.dsh/feishu-prompt-library/backups' },
      lark: { installed: true, loggedIn: true },
      remote: {
        linked: true,
        url: 'https://example.feishu.cn/base/example',
        syncTotal: 12,
        syncLog: [
          { at: now, reason: 'prompt-save', ok: true, changed: true, created: 2, updated: 0 },
          { at: now - 60000, reason: 'panel-open', ok: true, changed: false },
          { at: now - 120000, reason: 'manual', ok: false, changed: false, error: 'boom' },
        ],
      },
    },
    onOpenBackup: async () => {},
    onSync: async () => {},
    onToast: () => {},
    onClose: () => {},
  })
  const logText = textOf(nodeByClass(tree, 'pv-pro-synclog'))

  assert.match(logText, /保存提示词/)
  assert.match(logText, /有变化：远端新建 2/)
  assert.match(logText, /打开面板/)
  assert.match(logText, /无变化/)
  assert.match(logText, /boom/)
  assert.match(textOf(tree), /共 12 次同步/)
  assert.equal(client.syncReasonLabel('category-rename'), '重命名分组')
  assert.equal(client.syncChangeLabel({ ok: true, changed: true, removed: 1 }), '有变化：远端删除 1')
  assert.equal(client.syncChangeLabel({ ok: true, changed: false }), '无变化')
})

test('settings can open the effective backup directory', async () => {
  const { client } = loadClientWithRenderer()
  const opened = []
  const notices = []

  assert.equal(typeof client.SettingsDialog, 'function')
  const tree = client.SettingsDialog({
    state: {
      settings: { autoSync: true, copyMode: 'content' },
      backup: { configured: false, dir: '/Users/ada/.dsh/feishu-prompt-library/backups' },
      lark: { installed: true, loggedIn: true },
      remote: {},
    },
    onOpenBackup: async () => { opened.push(true) },
    onToast: (message) => { notices.push(message) },
  })
  const button = buttonByText(tree, '打开目录')

  assert.ok(button)
  await button.props.onClick()
  assert.equal(opened.length, 1)
  assert.deepEqual(notices, ['已打开备份目录'])
})

test('settings exposes the shared automatic sync switch and all trigger groups', async () => {
  const { client } = loadClientWithRenderer()
  const patches = []
  const props = {
    state: { settings: { autoSync: false, copyMode: 'content' }, remote: { linked: true } },
    onSettings: async (patch) => { patches.push(patch); return { ok: true } },
  }
  const tree = client.SettingsDialog(props)
  const toggle = nodeByClass(tree, 'pv-pro-settings-toggle')
  const input = nodeByClass(toggle, 'pv-pro-switch').props.children[0]
  assert.equal(input.props.role, 'switch')
  assert.equal(input.props.checked, false)
  assert.equal(input.props['aria-label'], '本地与远端自动同步')
  for (const label of ['远端变更', '提示词', '使用手记', '目录', '后台', '立即同步']) {
    assert.ok(textOf(toggle).includes(label), label)
  }
  await input.props.onChange({ target: { checked: true } })
  assert.deepEqual(JSON.parse(JSON.stringify(patches)), [{ autoSync: true }])
  const enabledTree = client.SettingsDialog({ ...props, state: { ...props.state, settings: { autoSync: true } } })
  const enabledInput = nodeByClass(nodeByClass(enabledTree, 'pv-pro-settings-toggle'), 'pv-pro-switch').props.children[0]
  assert.equal(enabledInput.props.checked, true)
  await enabledInput.props.onChange({ target: { checked: false } })
  assert.deepEqual(JSON.parse(JSON.stringify(patches)), [{ autoSync: true }, { autoSync: false }])
})

test('settings renders grouped navigation, status pill, log filters, base actions, and preference switches', () => {
  const { client } = loadClientWithRenderer()
  const now = Date.now()
  const inspected = []
  const refreshed = []
  const tree = client.SettingsDialog({
    state: {
      prompts: [{ id: 'p1' }, { id: 'p2' }],
      notes: [{ id: 'n1' }],
      settings: { autoSync: true, copyMode: 'title+content' },
      backup: { configured: false, dir: '/Users/ada/.dsh/feishu-prompt-library/backups' },
      lark: { installed: true, loggedIn: true, version: 'v0.9.4', userName: 'Ada' },
      remote: {
        linked: true,
        url: 'https://example.feishu.cn/base/example',
        lastSyncedAt: now - 120000,
        syncTotal: 8,
        syncLog: [
          { at: now, reason: 'manual', ok: true, changed: true, updated: 1, durationMs: 320 },
          { at: now - 60000, reason: 'panel-open', ok: true, changed: false, durationMs: 180 },
          { at: now - 120000, reason: 'manual', ok: false, changed: false, error: 'timeout', durationMs: 5000 },
        ],
      },
    },
    onInspect: async (url) => {
      inspected.push(url)
      return { ok: true }
    },
    onRefresh: async () => { refreshed.push(true) },
    onOpenBackup: async () => {},
    onSync: async () => {},
    onSettings: async () => ({ ok: true }),
    onToast: () => {},
    onClose: () => {},
  })

  const rendered = textOf(tree)
  assert.match(rendered, /云端同步/)
  assert.match(rendered, /同步记录/)
  assert.match(rendered, /备份与灾备/)
  assert.match(rendered, /通用偏好/)
  assert.match(rendered, /2 条提示词 · 1 条手记/)
  assert.match(rendered, /全部 3/)
  assert.match(rendered, /有变化 1/)
  assert.match(rendered, /异常 1/)
  assert.match(rendered, /320ms/)
  assert.match(rendered, /~\/\.dsh\/feishu-prompt-library\/store\.json/)

  const savePathBtn = buttonByText(tree, '保存路径')
  assert.ok(savePathBtn)
  assert.equal(savePathBtn.props.disabled, true)

  const relinkBtn = buttonByText(tree, '重新关联')
  assert.ok(relinkBtn)
  relinkBtn.props.onClick()
  assert.deepEqual(inspected, ['https://example.feishu.cn/base/example'])

  const recheckBtn = buttonByText(tree, '重新检测')
  assert.ok(recheckBtn)
  recheckBtn.props.onClick()
  assert.equal(refreshed.length, 1)
})

test('link dialog shows both counts and lets the user merge, overwrite or cancel', () => {
  const { client } = loadClientWithRenderer()
  const chosen = []
  const cancelled = []
  const tree = client.LinkModeDialog({
    info: { ok: true, readable: true, localCount: 4, remoteCount: 9, tableCount: 2, overwriteAvailable: true, reason: '' },
    onChoose: (mode) => { chosen.push(mode) },
    onCancel: () => { cancelled.push(true) },
  })
  const rendered = textOf(tree)

  assert.match(rendered, /4 条/)
  assert.match(rendered, /9 条/)
  assert.match(rendered, /2 张数据表/)
  assert.match(rendered, /合并/)
  assert.match(rendered, /用远端覆盖本地/)
  assert.match(rendered, /先备份再移除/)

  const overwrite = buttonByText(tree, '用远端覆盖本地')
  assert.ok(overwrite)
  assert.equal(overwrite.props.disabled, false)
  overwrite.props.onClick()
  buttonByText(tree, '合并').props.onClick()
  buttonByText(tree, '取消').props.onClick()
  assert.deepEqual(chosen, ['overwrite', 'merge'])
  assert.equal(cancelled.length, 1)
})

test('link dialog disables overwrite and explains why when the remote is unusable', () => {
  const { client } = loadClientWithRenderer()
  const unreadable = client.LinkModeDialog({
    info: { ok: true, readable: false, message: '远端读取失败：permission denied', localCount: 2, remoteCount: null, overwriteAvailable: false },
    onChoose: () => {},
    onCancel: () => {},
  })

  assert.equal(buttonByText(unreadable, '用远端覆盖本地').props.disabled, true)
  assert.match(textOf(unreadable), /读取失败/)
  assert.match(textOf(unreadable), /permission denied/)
  assert.ok(!buttonByText(unreadable, '合并').props.disabled)

  const nonStandard = client.LinkModeDialog({
    info: { ok: true, readable: true, localCount: 2, remoteCount: 5, tableCount: 1, overwriteAvailable: false, reason: '「写作」表缺少字段：标签' },
    onChoose: () => {},
    onCancel: () => {},
  })

  assert.equal(buttonByText(nonStandard, '用远端覆盖本地').props.disabled, true)
  assert.match(textOf(nonStandard), /缺少字段：标签/)
  assert.match(textOf(nonStandard), /本地数据和远端配置都不会改变/)
})
