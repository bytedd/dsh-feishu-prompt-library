function CategoryRail(props) {
  var categories = props.categories || []
  var prompts = props.prompts || []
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
    var name = draft.trim()
    if (name) props.onCreateCategory(name)
    cancelAddRef.current = false
    setDraft('')
    setAdding(false)
  }

  function submitRename(id) {
    var name = renameText.trim()
    if (name) props.onRenameCategory(id, name)
    cancelRenameRef.current = false
    setRenaming('')
    setRenameText('')
  }

  var remoteUrl = safeExternalUrl((props.remote || {}).url)
  var syncTone = !(props.remote || {}).linked
    ? 'idle'
    : (props.remote.lastError ? 'error' : (props.remote.syncing ? 'warn' : 'ok'))
  var syncText = !(props.remote || {}).linked
    ? (props.localState === 'fresh-empty' ? '本地初始化 · 无远程' : '仅本地 · 未关联远程')
    : (props.remote.lastError ? '同步失败' : (props.remote.syncing ? '正在同步' : '飞书已同步'))
  var syncTime = (props.remote || {}).linked
    ? (props.remote.lastSyncedAt ? relativeTime(props.remote.lastSyncedAt) : '尚未同步')
    : ''

  return h('aside', { className: 'pv-pro-sidebar' },
    h('p', { className: 'pv-pro-eyebrow' }, 'LIBRARY / 工作区'),
    h('button', { type: 'button', className: 'pv-pro-overview' + (props.active === 'all' ? ' active' : ''), onClick: () => props.onSelect('all') },
      h('span', { className: 'pv-pro-overview-icon', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'), h('i')),
      h('span', null,
        h('span', { className: 'pv-pro-overview-title' }, '全部提示词'))),
    h('div', { className: 'pv-pro-sectionlabel' }, '我的目录'),
    h('div', { className: 'pv-pro-catlist' },
      categories.filter((cat) => cat.id !== 'all').map((cat) => h('div', {
        key: cat.id,
        className: 'pv-pro-catrow' + (menu === cat.id ? ' open' : ''),
      },
      renaming === cat.id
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
          className: 'pv-pro-cat' + (props.active === cat.id ? ' active' : ''),
          style: {
            '--pv-cat-font-size': 'var(--pv-font-md)',
            '--pv-cat-columns': '16px minmax(0, 1fr)',
          },
          onClick: () => props.onSelect(cat.id),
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
      h('button', {
        type: 'button',
        className: 'pv-pro-dots',
        'data-category-menu': cat.id,
        title: '目录操作',
        'aria-label': '目录操作',
        onClick: () => setMenu(menu === cat.id ? '' : cat.id),
      }, '⋯'),
      menu === cat.id ? h('div', { className: 'pv-pro-railmenu' },
        h('button', { type: 'button', onClick: () => {
          setMenu('')
          setRenaming(cat.id)
          setRenameText(cat.name)
          cancelRenameRef.current = false
        } }, '重命名目录'),
        h('button', { type: 'button', className: 'danger', onClick: () => {
          setMenu('')
          props.onDeleteCategory(cat)
        } }, '删除目录')) : null))),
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
          h('span', { className: 'pv-pro-synctotal pv-pro-total-number', 'aria-label': '总数 ' + prompts.length + ' 条' }, '总数 ' + prompts.length + ' 条'))),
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
