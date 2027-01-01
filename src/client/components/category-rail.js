function CategoryRail(props) {
  var mode = props.mode === 'notes' ? 'notes' : 'prompts'
  var categories = props.categories || []
  var noteCategories = props.noteCategories || []
  var prompts = props.prompts || []
  var notes = props.notes || []
  var addHook = useState(false)
  var adding = addHook[0]
  var setAdding = addHook[1]
  var draftHook = useState('')
  var draft = draftHook[0]
  var setDraft = draftHook[1]
  var renameHook = useState('')
  var renaming = renameHook[0]
  var setRenaming = renameHook[1]
  var renameTextHook = useState('')
  var renameText = renameTextHook[0]
  var setRenameText = renameTextHook[1]
  var menuHook = useState('')
  var menu = menuHook[0]
  var setMenu = menuHook[1]
  var cancelAddRef = useRef(false)
  var cancelRenameRef = useRef(false)

  useEffect(() => {
    setAdding(false)
    setDraft('')
    setRenaming('')
    setRenameText('')
    setMenu('')
  }, [mode])

  useEffect(() => {
    if (!menu) return undefined
    function onPointerDown(event) {
      var target = event.target
      var trigger = target && target.closest ? target.closest('[data-category-menu]') : null
      var insideTrigger = trigger && trigger.getAttribute('data-category-menu') === menu
      if (!(target && target.closest && target.closest('.pv-pro-railmenu')) && !insideTrigger) setMenu('')
    }
    function onKey(event) {
      if (event.key === 'Escape') setMenu('')
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  function submitAdd() {
    if (cancelAddRef.current) return
    cancelAddRef.current = true
    var name = draft.trim()
    if (name) {
      if (mode === 'notes') props.onCreateNoteCategory && props.onCreateNoteCategory(name)
      else props.onCreateCategory(name)
    }
    setDraft('')
    setAdding(false)
  }

  function submitRename(id) {
    if (cancelRenameRef.current) return
    cancelRenameRef.current = true
    var name = renameText.trim()
    if (name) {
      if (mode === 'notes') props.onRenameNoteCategory && props.onRenameNoteCategory(id, name)
      else props.onRenameCategory(id, name)
    }
    setRenaming('')
    setRenameText('')
  }

  var noteTagStats = useMemo(() => {
    var counts = Object.create(null)
    for (var i = 0; i < notes.length; i += 1) {
      var list = Array.isArray(notes[i].tags) ? notes[i].tags : []
      for (var j = 0; j < list.length; j += 1) {
        var tag = list[j]
        if (!tag) continue
        counts[tag] = (counts[tag] || 0) + 1
      }
    }
    return Object.keys(counts)
      .map((tag) => ({ tag: tag, count: counts[tag] }))
      .sort((a, b) => (b.count - a.count) || a.tag.localeCompare(b.tag, 'zh-CN'))
  }, [notes])

  var activeCategories = mode === 'notes' ? noteCategories : categories.filter((cat) => cat.id !== 'all')
  var showUncategorized = mode === 'notes'
    ? hasUncategorizedItems(notes, noteCategories)
    : hasUncategorizedItems(prompts, activeCategories)
  var displayCategories = showUncategorized
    ? activeCategories.concat([{ id: UNCATEGORIZED_ID, name: '未分类', virtual: true }])
    : activeCategories

  function selectWorkspace(nextMode) {
    if (nextMode === mode) {
      if (nextMode === 'notes') props.onSelectNoteAll && props.onSelectNoteAll()
      else props.onSelect('all')
      return
    }
    if (props.onModeChange) props.onModeChange(nextMode)
  }

  function onWorkspaceKeyDown(event) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    var nextMode = event.key === 'ArrowLeft' ? 'prompts' : 'notes'
    if (nextMode !== mode) selectWorkspace(nextMode)
    var tabs = event.currentTarget.querySelectorAll('[data-workspace-mode]')
    for (var i = 0; i < tabs.length; i += 1) {
      if (tabs[i].getAttribute('data-workspace-mode') === nextMode) {
        tabs[i].focus()
        break
      }
    }
  }

  function workspaceTab(nextMode, iconName, label, count) {
    var selected = mode === nextMode
    return h('button', {
      key: nextMode,
      type: 'button',
      className: 'pv-pro-overview pv-pro-overview-main' + (selected ? ' active' : ''),
      'data-workspace-mode': nextMode,
      'aria-pressed': selected ? 'true' : 'false',
      'aria-label': selected
        ? (nextMode === 'notes' ? '全部手记' : '全部提示词')
        : (nextMode === 'notes' ? '切换到使用手记' : '切换到提示词'),
      title: (nextMode === 'notes' ? '使用手记' : '提示词') + '（' + count + ' 条）',
      onClick: () => selectWorkspace(nextMode),
    },
    h('span', { className: 'pv-pro-overview-icon', 'aria-hidden': 'true' },
      h(Icon, { name: iconName, size: 16 })),
    h('span', { className: 'pv-pro-overview-title' }, selected
      ? (nextMode === 'notes' ? '全部手记' : '全部提示词')
      : label))
  }

  var remoteUrl = safeExternalUrl((props.remote || {}).url)
  var syncTone = !(props.remote || {}).linked
    ? 'idle'
    : (props.remote.lastError ? 'error' : (props.remote.syncing ? 'warn' : 'ok'))
  var syncText = !(props.remote || {}).linked
    ? (props.localState === 'fresh-empty' ? '本地初始化 · 无远程' : '仅本地 · 未关联远程')
    : (props.remote.lastError ? '同步失败' : (props.remote.syncing ? '正在同步' : (props.autoSync === false ? '自动同步已关闭' : '飞书已同步')))
  var syncTime = (props.remote || {}).linked
    ? (props.remote.lastSyncedAt ? relativeTime(props.remote.lastSyncedAt) : '尚未同步')
    : ''
  var totalCount = mode === 'notes' ? notes.length : prompts.length

  return h('aside', { className: 'pv-pro-sidebar' },
    h('p', { className: 'pv-pro-eyebrow' }, mode === 'notes' ? 'NOTES / 使用手记' : 'LIBRARY / 工作区'),
    h('div', {
      className: 'pv-pro-overview-split',
      'data-mode': mode,
      role: 'group',
      'aria-label': '内容类型，左右方向键切换',
      onKeyDown: onWorkspaceKeyDown,
    },
    workspaceTab('prompts', 'grid', '提示词', prompts.length),
    workspaceTab('notes', 'note', '手记', notes.length)),
    h('div', { className: 'pv-pro-sectionlabel' }, '我的目录'),
    h('div', { className: 'pv-pro-catlist' },
      displayCategories.map((cat) => {
        var isVirtual = Boolean(cat.virtual)
        var isSelected = mode === 'notes'
          ? (props.noteCategoryId === cat.id && !props.noteTag)
          : props.active === cat.id
        return h('div', {
          key: cat.id,
          className: 'pv-pro-catrow' + (isVirtual ? ' virtual' : '') + (!isVirtual && menu === cat.id ? ' open' : ''),
        },
        !isVirtual && renaming === cat.id
          ? h('input', {
            className: 'pv-pro-catinline',
            autoFocus: true,
            value: renameText,
            onChange: (event) => setRenameText(event.target.value),
            onBlur: () => { if (!cancelRenameRef.current) submitRename(cat.id) },
            onKeyDown: (event) => {
              if (event.key === 'Enter') submitRename(cat.id)
              if (event.key === 'Escape') {
                cancelRenameRef.current = true
                setRenaming('')
                setRenameText('')
              }
            },
          })
          : h('button', {
            type: 'button',
            className: 'pv-pro-cat' + (isVirtual ? ' is-uncategorized' : '') + (isSelected ? ' active' : ''),
            'data-category-id': cat.id,
            style: {
              '--pv-cat-font-size': 'var(--pv-font-md)',
              '--pv-cat-columns': '16px minmax(0, 1fr)',
            },
            onClick: () => mode === 'notes'
              ? (props.onSelectNoteCategory && props.onSelectNoteCategory(cat.id))
              : props.onSelect(cat.id),
          },
          h('span', {
            className: 'pv-pro-cat-dot',
            style: {
              width: '5px',
              height: '5px',
              marginLeft: '6px',
              borderWidth: '1px',
              '--pv-cat-dot-opacity': 0.45,
            },
          }),
          h('span', { className: 'pv-pro-cat-name' }, cat.name)),
        !isVirtual ? h('button', {
          type: 'button',
          className: 'pv-pro-dots',
          'data-category-menu': cat.id,
          title: '目录操作',
          'aria-label': '目录操作',
          onClick: () => setMenu(menu === cat.id ? '' : cat.id),
        }, '⋯') : null,
        !isVirtual && menu === cat.id ? h('div', { className: 'pv-pro-railmenu' },
          h('button', { type: 'button', onClick: () => {
            setMenu('')
            setRenaming(cat.id)
            setRenameText(cat.name)
            cancelRenameRef.current = false
          } }, '重命名目录'),
          h('button', { type: 'button', className: 'danger', onClick: () => {
            setMenu('')
            if (mode === 'notes') props.onDeleteNoteCategory && props.onDeleteNoteCategory(cat)
            else props.onDeleteCategory(cat)
          } }, '删除目录')) : null)
      }).concat(
        mode === 'notes' && !activeCategories.length
          ? [h('p', { key: '__note-cat-empty', className: 'pv-pro-notenavempty' }, '可按主题建目录，例如「编程协作」「避坑记录」')]
          : [],
        mode === 'notes' && noteTagStats.length
          ? [h('div', { key: '__note-tag-section', className: 'pv-pro-notetagsection' },
            h('div', { className: 'pv-pro-sectionlabel pv-pro-notetaglabel' }, '标签'),
            h('div', { className: 'pv-pro-noterailtags' },
              noteTagStats.map((item) => h('button', {
                key: item.tag,
                type: 'button',
                className: 'pv-pro-tag pv-pro-notetag' + (props.noteTag === item.tag ? ' active' : ''),
                onClick: () => props.onSelectNoteTag && props.onSelectNoteTag(props.noteTag === item.tag ? '' : item.tag),
              }, '#' + item.tag, ' ', h('span', { className: 'pv-pro-notenavcount' }, String(item.count))))))]
          : [],
      )),
    adding
      ? h('input', {
        className: 'pv-pro-catinline',
        autoFocus: true,
        placeholder: '目录名称',
        value: draft,
        onChange: (event) => setDraft(event.target.value),
        onBlur: () => { if (!cancelAddRef.current) submitAdd() },
        onKeyDown: (event) => {
          if (event.key === 'Enter') submitAdd()
          if (event.key === 'Escape') {
            cancelAddRef.current = true
            setAdding(false)
            setDraft('')
          }
        },
      })
      : h('button', { type: 'button', className: 'pv-pro-addcat', onClick: () => {
        cancelAddRef.current = false
        setAdding(true)
      } },
      h(Icon, { name: 'plus', size: 12 }),
      '新建目录'),
    h('div', { className: 'pv-pro-sidebar-gap' }),
    h('div', { className: 'pv-pro-synccard' },
      h('div', { className: 'pv-pro-syncsummary' },
        h('div', { className: 'pv-pro-syncheader', style: { display: 'contents' } },
          h('div', { className: 'pv-pro-syncrow' },
            h('span', { className: 'pv-pro-syncdot ' + syncTone }),
            h('span', { className: 'pv-pro-synctext' }, syncText)),
          h('span', { className: 'pv-pro-synctime' }, syncTime)),
        h('div', { className: 'pv-pro-syncmeta', style: { display: 'contents' } },
          remoteUrl
            ? h('a', { className: 'pv-pro-synclink', href: remoteUrl, target: '_blank', rel: 'noopener noreferrer' }, '在飞书中打开', h(Icon, { name: 'external', size: 10 }))
            : h('span', { className: 'pv-pro-synclink', 'aria-hidden': 'true' }),
          h('span', { className: 'pv-pro-synctotal pv-pro-total-number', 'aria-label': '总数 ' + totalCount + ' 条' }, '总数 ' + totalCount + ' 条'))),
      h('div', { className: 'pv-pro-syncactions' },
        h('button', { type: 'button', className: 'pv-pro-syncaction settings', onClick: () => props.onSettings(true) }, h(Icon, { name: 'settings', size: 13 }), '设置'),
        h('a', {
          className: 'pv-pro-syncaction feedback',
          href: 'https://github.com/bytedd/dsh-feishu-prompt-library/issues/new',
          target: '_blank',
          rel: 'noopener noreferrer',
          title: '在 GitHub 提交反馈',
        }, h(Icon, { name: 'external', size: 13 }), '反馈'))))
}
