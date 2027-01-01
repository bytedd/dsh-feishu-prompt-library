function App() {
  var stateHook = useState(null)
  var state = stateHook[0]
  var setState = stateHook[1]
  var loadErrorHook = useState('')
  var loadError = loadErrorHook[0]
  var setLoadError = loadErrorHook[1]
  var filterHook = useState({ categoryId: 'all', query: '', sort: 'updated' })
  var filter = filterHook[0]
  var setFilter = filterHook[1]
  var editorHook = useState(null)
  var editor = editorHook[0]
  var setEditor = editorHook[1]
  var settingsHook = useState(false)
  var settingsOpen = settingsHook[0]
  var setSettingsOpen = settingsHook[1]
  var importRequestHook = useState(null)
  var importRequest = importRequestHook[0]
  var setImportRequest = importRequestHook[1]
  var dismissedErrorHook = useState('')
  var dismissedError = dismissedErrorHook[0]
  var setDismissedError = dismissedErrorHook[1]
  var confirmHook = useState(null)
  var confirmDialog = confirmHook[0]
  var setConfirmDialog = confirmHook[1]
  var confirmBusyHook = useState(false)
  var confirmBusy = confirmBusyHook[0]
  var setConfirmBusy = confirmBusyHook[1]
  var aiAlertHook = useState(null)
  var aiAlertDialog = aiAlertHook[0]
  var setAiAlertDialog = aiAlertHook[1]
  var noticeHook = useState('')
  var notice = noticeHook[0]
  var setNotice = noticeHook[1]
  var authorizingHook = useState(false)
  var authorizing = authorizingHook[0]
  var setAuthorizing = authorizingHook[1]
  var discoveredHook = useState([])
  var discoveredBases = discoveredHook[0]
  var setDiscoveredBases = discoveredHook[1]
  var discoveredDismissedHook = useState(false)
  var discoveredDismissed = discoveredDismissedHook[0]
  var setDiscoveredDismissed = discoveredDismissedHook[1]
  var linkingDiscoveredHook = useState(false)
  var linkingDiscovered = linkingDiscoveredHook[0]
  var setLinkingDiscovered = linkingDiscoveredHook[1]
  var modeHook = useState('prompts')
  var mode = modeHook[0]
  var setMode = modeHook[1]
  var noteFilterHook = useState({ view: 'all', categoryId: 'all', tag: '', query: '' })
  var noteFilter = noteFilterHook[0]
  var setNoteFilter = noteFilterHook[1]
  var noteEditorHook = useState(null)
  var noteEditor = noteEditorHook[0]
  var setNoteEditor = noteEditorHook[1]
  var pinningHook = useState({})
  var pinningNotes = pinningHook[0]
  var setPinningNotes = pinningHook[1]
  var pinningRef = useRef(Object.create(null))
  var confirmBusyRef = useRef(false)
  var authorizingRef = useRef(false)
  var syncingActionRef = useRef(false)
  var linkingDiscoveredRef = useRef(false)
  var toastTimer = useRef(null)
  var latestRevisionRef = useRef(-1)
  var latestStateSeqRef = useRef(-1)
  var loadingRef = useRef(false)
  var discoverRequestedRef = useRef(false)

  var platform = currentPlatform()
  var shortcutSave = shortcutLabel(platform, '↵')
  var shortcutEditor = shortcutLabel(platform, 'S')

  function applyState(nextState) {
    if (!nextState || !Array.isArray(nextState.prompts)) return
    var rev = Number(nextState.revision) || 0
    var seq = Number(nextState.stateSeq)
    var hasSeq = Number.isFinite(seq) && seq > 0
    if (rev < latestRevisionRef.current) return
    if (rev === latestRevisionRef.current && hasSeq) {
      if (seq <= latestStateSeqRef.current) return
    }
    latestRevisionRef.current = rev
    if (hasSeq) latestStateSeqRef.current = seq
    setState(nextState)
  }

  function toast(text) {
    setNotice(text)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setNotice(''), 2000)
  }

  async function load() {
    if (loadingRef.current) return
    loadingRef.current = true
    try {
      var data = await api('/state')
      if (data && Array.isArray(data.prompts)) {
        applyState(data)
        setLoadError('')
      }
    } catch (error) {
      setLoadError(error.message)
    } finally {
      loadingRef.current = false
    }
  }

  async function refreshLark(force) {
    try {
      var result = await api('/lark/status' + (force ? '?force=1' : ''), {})
      if (!result || !result.state) return
      applyState(result.state)
    } catch (_) {
      /* The local library remains usable when CLI status detection fails. */
    }
  }

  async function refreshAll() {
    await load()
    await refreshLark(true)
  }

  useEffect(() => {
    load()
    refreshLark(true)
    function pollIfVisible() {
      if (typeof document !== 'undefined' && document.hidden === true) return
      load()
    }
    function onVisibility() {
      if (typeof document !== 'undefined' && document.hidden !== true) load()
    }
    var timer = setInterval(pollIfVisible, 5000)
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', onVisibility)
    }
    return () => {
      clearInterval(timer)
      if (typeof document !== 'undefined' && document.removeEventListener) {
        document.removeEventListener('visibilitychange', onVisibility)
      }
      if (toastTimer.current) clearTimeout(toastTimer.current)
    }
  }, [])

  useEffect(() => {
    if (!state || !state.remote || !state.remote.syncing) return undefined
    var timer = setInterval(load, 800)
    return () => clearInterval(timer)
  }, [Boolean(state && state.remote && state.remote.syncing)])

  useEffect(() => {
    if (!state || state.remote.linked || !state.lark || !state.lark.installed || !state.lark.loggedIn) {
      if (state && state.remote && state.remote.linked && discoveredBases.length) setDiscoveredBases([])
      return undefined
    }
    if (discoverRequestedRef.current) return undefined
    discoverRequestedRef.current = true
    var alive = true
    api('/remote/discover').then((data) => {
      if (alive && data && Array.isArray(data.matches) && data.matches.length) {
        setDiscoveredBases(data.matches)
      }
    }).catch(() => {})
    return () => { alive = false }
  }, [Boolean(state && state.remote && state.remote.linked), Boolean(state && state.lark && state.lark.installed && state.lark.loggedIn)])

  useEffect(() => {
    function onSync(event) {
      var synced = event && event.detail
      if (!synced) return
      if (synced.state) applyState(synced.state)
      if (synced.ok && (synced.recreated || synced.created > 0 || synced.deleted > 0)) {
        setNotice(syncSuccessMessage(synced))
        if (toastTimer.current) clearTimeout(toastTimer.current)
        toastTimer.current = setTimeout(() => setNotice(''), 2400)
      }
    }
    window.addEventListener('feishu-library-sync-complete', onSync)
    return () => window.removeEventListener('feishu-library-sync-complete', onSync)
  }, [])

  useEffect(() => {
    if (!state || importRequest) return undefined
    var alive = true
    var checking = false
    async function claimPending() {
      if (checking) return
      if (typeof document !== 'undefined' && document.hidden === true) return
      checking = true
      try {
        var pending = await api('/import/pending')
        if (!pending || !pending.pending || !pending.pending.id) return
        var claimed = await api('/import/pending/' + encodeURIComponent(pending.pending.id) + '/claim', {})
        if (alive && claimed && claimed.draft) {
          if (claimed.draft.kind === 'note') setMode('notes')
          else if (claimed.draft.kind === 'prompt') setMode('prompts')
          setImportRequest(claimed.draft)
        }
      } catch (_) {
        /* A second client or expiry can consume the draft first. */
      } finally {
        checking = false
      }
    }
    claimPending()
    var timer = setInterval(claimPending, 900)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [Boolean(state), Boolean(importRequest)])

  useEffect(() => {
    function onKey(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        var search = document.querySelector('.pv-pro-search input')
        if (search) search.focus()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  var categories = (state && state.categories) || []
  var noteCategories = (state && state.noteCategories) || []
  var prompts = (state && state.prompts) || []
  var notes = (state && state.notes) || []
  var categoryOptions = useMemo(
    () => [{ value: '', label: '未分类' }].concat(categories.map((cat) => ({ value: cat.id, label: cat.name }))),
    [categories],
  )
  var noteCategoryOptions = useMemo(
    () => [{ value: '', label: '未分类' }].concat(noteCategories.map((cat) => ({ value: cat.id, label: cat.name }))),
    [noteCategories],
  )
  var categoryNameMap = useMemo(() => {
    var map = Object.create(null)
    for (var i = 0; i < categories.length; i += 1) {
      if (categories[i] && categories[i].id) map[categories[i].id] = categories[i].name || ''
    }
    return map
  }, [categories])
  var noteCategoryNameMap = useMemo(() => {
    var map = Object.create(null)
    for (var i = 0; i < noteCategories.length; i += 1) {
      if (noteCategories[i] && noteCategories[i].id) map[noteCategories[i].id] = noteCategories[i].name || ''
    }
    return map
  }, [noteCategories])

  function categoryName(id) {
    return (id && categoryNameMap[id]) || ''
  }

  function noteCategoryName(id) {
    return (id && noteCategoryNameMap[id]) || ''
  }

  var hasUncategorizedPrompts = useMemo(() => hasUncategorizedItems(prompts, categories), [prompts, categories])
  var hasUncategorizedNotes = useMemo(() => hasUncategorizedItems(notes, noteCategories), [notes, noteCategories])

  useEffect(() => {
    if (filter.categoryId === 'all') return
    if (filter.categoryId === UNCATEGORIZED_ID) {
      if (!hasUncategorizedPrompts) setFilter((prev) => ({ ...prev, categoryId: 'all' }))
      return
    }
    var exists = categories.some((cat) => cat.id === filter.categoryId)
    if (!exists) setFilter((prev) => ({ ...prev, categoryId: 'all' }))
  }, [categories, filter.categoryId, hasUncategorizedPrompts])

  var visible = useMemo(() => {
    var query = filter.query.trim().toLowerCase()
    var categoryIdSet = buildCategoryIdSet(categories)
    return prompts.filter((prompt) => {
      if (filter.categoryId === UNCATEGORIZED_ID) {
        if (!isItemUncategorized(prompt, categoryIdSet)) return false
      } else if (filter.categoryId !== 'all' && prompt.categoryId !== filter.categoryId) {
        return false
      }
      if (!query) return true
      return (String(prompt.title || '') + ' ' + String(prompt.content || '') + ' ' + (prompt.tags || []).join(' ')).toLowerCase().indexOf(query) >= 0
    }).sort((a, b) => filter.sort === 'title'
      ? String(a.title || '').localeCompare(String(b.title || ''), 'zh-CN')
      : (b.updatedAt || 0) - (a.updatedAt || 0))
  }, [prompts, categories, filter.categoryId, filter.query, filter.sort])

  useEffect(() => {
    if (!noteFilter.tag) return
    var exists = notes.some((note) => Array.isArray(note.tags) && note.tags.indexOf(noteFilter.tag) >= 0)
    if (!exists) setNoteFilter((prev) => ({ ...prev, tag: '' }))
  }, [notes, noteFilter.tag])

  useEffect(() => {
    if (noteFilter.categoryId === 'all') return
    if (noteFilter.categoryId === UNCATEGORIZED_ID) {
      if (!hasUncategorizedNotes) setNoteFilter((prev) => ({ ...prev, categoryId: 'all' }))
      return
    }
    var exists = noteCategories.some((cat) => cat.id === noteFilter.categoryId)
    if (!exists) setNoteFilter((prev) => ({ ...prev, categoryId: 'all' }))
  }, [noteCategories, noteFilter.categoryId, hasUncategorizedNotes])

  var visibleNotes = useMemo(() => {
    var query = noteFilter.query.trim().toLowerCase()
    var noteCategoryIdSet = buildCategoryIdSet(noteCategories)
    return notes.filter((note) => {
      if (noteFilter.tag) {
        if (!Array.isArray(note.tags) || note.tags.indexOf(noteFilter.tag) < 0) return false
      } else if (noteFilter.categoryId === UNCATEGORIZED_ID) {
        if (!isItemUncategorized(note, noteCategoryIdSet)) return false
      } else if (noteFilter.categoryId !== 'all') {
        if ((note.categoryId || '') !== noteFilter.categoryId) return false
      } else if (noteFilter.view === 'pinned' && !note.pinned) {
        return false
      }
      if (!query) return true
      var catName = noteCategoryName(note.categoryId)
      return (String(note.title || '') + ' ' + String(note.content || '') + ' ' + catName + ' ' + (note.tags || []).join(' ')).toLowerCase().indexOf(query) >= 0
    }).sort((a, b) => {
      var pinDiff = (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)
      if (pinDiff !== 0) return pinDiff
      return (b.updatedAt || 0) - (a.updatedAt || 0)
    })
  }, [notes, noteCategories, noteFilter.view, noteFilter.categoryId, noteFilter.tag, noteFilter.query])

  async function copyPrompt(prompt) {
    var modeSetting = (state && state.settings && state.settings.copyMode) || 'content'
    var text = modeSetting === 'title+content'
      ? String(prompt.title || '') + '\n\n' + String(prompt.content || '')
      : String(prompt.content || '')
    var ok = await copyText(text)
    toast(ok ? '已复制到剪贴板' : '复制失败，请打开提示词手动复制')
  }

  async function copyNote(note) {
    var text = note.title
      ? String(note.title) + '\n\n' + String(note.content || '')
      : String(note.content || '')
    var ok = await copyText(text)
    toast(ok ? '已复制到剪贴板' : '复制失败，请打开手记手动复制')
  }

  async function savePrompt(input) {
    try {
      if (!String(input.content || '').trim()) {
        toast('正文不能为空')
        return
      }
      var payload = buildPromptPayload(input)
      var aiFailure = null
      if (!payload.title || (!payload.categoryId && hasSelectableCategories(categoryOptions))) {
        var enriched = await enrichMissingMetadata('prompt', payload, categoryOptions)
        payload.title = enriched.title
        payload.categoryId = enriched.categoryId
        if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('prompt', enriched.aiError)
      }
      var promoted = Boolean(editor && editor.promotedFromNote)
      payload.title = String(payload.title || '').slice(0, 30)
      var data = await api('/prompt', { prompt: payload })
      assertApiOk(data, '保存失败', applyState)
      setEditor(null)
      if (aiFailure) {
        toast('已按未设置标题和分类保存')
        setAiAlertDialog(aiFailure)
      } else if (promoted) {
        setMode('prompts')
        toast('已转为提示词并保存到词库')
      } else {
        toast(input.id ? '修改已保存并同步' : '提示词已收藏')
      }
    } catch (error) {
      toast('保存失败：' + error.message)
    }
  }

  async function saveNote(input) {
    try {
      if (!String(input.content || '').trim()) {
        toast('手记内容不能为空')
        return
      }
      var payload = buildNotePayload(input)
      var aiFailure = null
      if (!payload.title || (!payload.categoryId && hasSelectableCategories(noteCategoryOptions))) {
        var enriched = await enrichMissingMetadata('note', payload, noteCategoryOptions)
        payload.title = enriched.title
        payload.categoryId = enriched.categoryId
        if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('note', enriched.aiError)
      }
      var data = await api('/note', { note: payload })
      assertApiOk(data, '保存失败', applyState)
      setNoteEditor(null)
      if (aiFailure) {
        toast('已按未设置标题和分类保存')
        setAiAlertDialog(aiFailure)
      } else {
        toast(input.id ? '手记已更新' : '已记入使用手记')
      }
    } catch (error) {
      toast('保存失败：' + error.message)
    }
  }

  async function togglePinNote(note) {
    if (!note || !note.id || pinningRef.current[note.id]) return
    pinningRef.current[note.id] = true
    setPinningNotes((prev) => ({ ...prev, [note.id]: true }))
    try {
      var nextPinned = !note.pinned
      var payload = buildNotePayload({ ...note, pinned: nextPinned })
      var data = await api('/note', { note: payload })
      assertApiOk(data, '操作失败', applyState)
      toast(nextPinned ? '已置顶' : '已取消置顶')
    } catch (error) {
      toast('操作失败：' + error.message)
    } finally {
      delete pinningRef.current[note.id]
      setPinningNotes((prev) => {
        var next = { ...prev }
        delete next[note.id]
        return next
      })
    }
  }

  function promoteNoteToPrompt(note) {
    setEditor({
      promotedFromNote: true,
      prompt: {
        id: '',
        title: note.title || '',
        content: note.content || '',
        categoryId: '',
        tags: Array.isArray(note.tags) ? note.tags : [],
      },
    })
  }

  async function deleteConfirmed() {
    if (!confirmDialog || confirmBusyRef.current) return
    var target = confirmDialog
    confirmBusyRef.current = true
    setConfirmBusy(true)
    try {
      var data
      if (target.kind === 'prompt') {
        data = await api('/prompt/delete', { id: target.item.id })
      } else if (target.kind === 'note') {
        data = await api('/note/delete', { id: target.item.id })
      } else if (target.kind === 'note-category') {
        data = await api('/note-category', { action: 'delete', id: target.item.id })
      } else {
        data = await api('/category', { action: 'delete', id: target.item.id })
      }
      assertApiOk(data, '删除失败', applyState)
      if (target.kind === 'note-category') {
        setNoteFilter((prev) => (prev.categoryId === target.item.id ? { ...prev, categoryId: 'all' } : prev))
      } else if (target.kind === 'category') {
        setFilter((prev) => (prev.categoryId === target.item.id ? { ...prev, categoryId: 'all' } : prev))
      }
      toast(target.kind === 'prompt'
        ? '提示词已删除'
        : (target.kind === 'note'
          ? '使用手记已删除'
          : (target.kind === 'note-category' ? '目录已删除，手记已移到未分类' : '目录已删除，提示词已移到未分类')))
      setConfirmDialog(null)
    } catch (error) {
      toast('删除失败：' + error.message)
    } finally {
      confirmBusyRef.current = false
      setConfirmBusy(false)
    }
  }

  async function createCategory(name) {
    try {
      var data = await api('/category', { action: 'create', name: name })
      assertApiOk(data, '创建目录失败', applyState)
      toast('目录已创建')
    } catch (error) {
      toast('创建目录失败：' + error.message)
    }
  }

  async function renameCategory(id, name) {
    try {
      var data = await api('/category', { action: 'rename', id: id, name: name })
      assertApiOk(data, '重命名失败', applyState)
      toast('目录名称已更新')
    } catch (error) {
      toast('重命名失败：' + error.message)
    }
  }

  async function createNoteCategory(name) {
    try {
      var data = await api('/note-category', { action: 'create', name: name })
      assertApiOk(data, '创建目录失败', applyState)
      toast('目录已创建')
    } catch (error) {
      toast('创建目录失败：' + error.message)
    }
  }

  async function renameNoteCategory(id, name) {
    try {
      var data = await api('/note-category', { action: 'rename', id: id, name: name })
      assertApiOk(data, '重命名失败', applyState)
      toast('目录名称已更新')
    } catch (error) {
      toast('重命名失败：' + error.message)
    }
  }

  async function updateSettings(patch) {
    try {
      var data = await api('/settings', patch)
      if (data.state) applyState(data.state)
      if (!data.ok) throw new Error(data.message || '保存设置失败')
      return data
    } catch (error) {
      toast('设置失败：' + error.message)
      return { ok: false, message: error.message }
    }
  }

  async function openBackupDirectory() {
    var data = await api('/backup/open', {})
    if (!data || data.ok === false) throw new Error((data && data.message) || '打开备份目录失败')
    return data
  }

  async function listBackupSnapshots() {
    var data = await api('/backup/snapshots')
    if (!data || data.ok === false) throw new Error((data && data.message) || '读取灾备快照失败')
    return data
  }

  async function restoreBackupSnapshot(id) {
    var data = await api('/backup/restore', { id: id })
    if (!data || data.ok === false) throw new Error((data && data.message) || '恢复快照失败')
    if (data.state) applyState(data.state)
    var parts = [(Number(data.restoredPrompts) || 0) + ' 条提示词']
    if (Number(data.restoredNotes) > 0) parts.push(Number(data.restoredNotes) + ' 条手记')
    toast('已从快照恢复到本地（' + parts.join('、') + '），确认无误后可点击「立即同步」')
    return data
  }

  // 只读探查远端：任何失败都转成 { ok: false, message }，交给关联弹窗提示并禁用覆盖。
  async function inspectRemote(url) {
    try {
      var data = await api('/remote/inspect', { url: url })
      return data || { ok: false, message: '读取远端失败' }
    } catch (error) {
      return { ok: false, message: error && error.message ? error.message : '读取远端失败' }
    }
  }

  async function linkRemote(url, modeChoice) {
    var chosen = modeChoice === 'overwrite' ? 'overwrite' : 'merge'
    try {
      var data = await api('/remote/link', { url: url, mode: chosen })
      if (data.state) applyState(data.state)
      if (!data.ok) {
        toast(data.message || '关联失败')
      } else if (chosen === 'overwrite') {
        var removed = Number(data.removedLocal) || 0
        var removedNotes = Number(data.removedLocalNotes) || 0
        var removedParts = []
        if (removed) removedParts.push(removed + ' 条提示词')
        if (removedNotes) removedParts.push(removedNotes + ' 条使用手记')
        toast('已用远端覆盖本地词库'
          + (removedParts.length ? '，本地独有的 ' + removedParts.join('、') + '已备份并移除' : '')
          + (data.backupPath ? '（备份：' + data.backupPath + '）' : ''))
      } else {
        toast('已关联并同步')
      }
    } catch (error) {
      toast('关联失败：' + error.message)
    }
  }

  async function createRemote() {
    try {
      var data = await api('/remote/create', {})
      if (data.state) applyState(data.state)
      toast(data.ok ? '已新建并关联多维表格' : (data.message || '创建失败'))
    } catch (error) {
      toast('创建失败：' + error.message)
    }
  }

  async function syncNow() {
    if (syncingActionRef.current) return
    syncingActionRef.current = true
    toast('正在同步…')
    try {
      var data = await api('/sync', { reason: 'manual' })
      if (data.state) applyState(data.state)
      toast(data.ok ? syncSuccessMessage({ ...data, reason: mode === 'notes' ? 'note-save' : 'manual' }) : ('同步失败：' + (data.message || '')))
    } catch (error) {
      toast('同步失败：' + error.message)
    } finally {
      syncingActionRef.current = false
    }
  }

  async function startLogin() {
    if (authorizingRef.current) return
    authorizingRef.current = true
    setAuthorizing(true)
    try {
      var data = await api('/lark/login', {})
      if (data.ok && data.url) {
        var safeLoginUrl = safeExternalUrl(data.url)
        if (!safeLoginUrl) {
          toast('授权链接格式无效')
          return
        }
        window.open(safeLoginUrl, '_blank', 'noopener,noreferrer')
        toast('已打开飞书授权页面')
      } else {
        toast(data.message || '获取授权链接失败')
      }
    } catch (error) {
      toast('获取授权链接失败：' + error.message)
    } finally {
      authorizingRef.current = false
      setAuthorizing(false)
    }
  }

  if (!state) {
    return h('div', { className: 'pv-pro' },
      h('div', { className: 'pv-pro-loading' }, loadError ? '加载失败：' + loadError : '正在加载飞书云词库…'))
  }

  var activePromptCategoryName = filter.categoryId === UNCATEGORIZED_ID
    ? '未分类'
    : (filter.categoryId !== 'all' ? categoryName(filter.categoryId) : '')
  var promptsEyebrow = (filter.categoryId === 'all'
    ? 'ALL PROMPTS'
    : (filter.categoryId === UNCATEGORIZED_ID ? 'UNCATEGORIZED' : activePromptCategoryName.toUpperCase()))
    + ' / ' + (filter.sort === 'title' ? '标题排序' : '最近更新')
  var promptsTitle = filter.categoryId === 'all' ? '把好用的表达，留在这里。' : activePromptCategoryName
  var defaultPromptCategoryId = (filter.categoryId === 'all' || filter.categoryId === UNCATEGORIZED_ID) ? '' : filter.categoryId
  var defaultNoteCategoryId = (noteFilter.categoryId === 'all' || noteFilter.categoryId === UNCATEGORIZED_ID) ? '' : noteFilter.categoryId
  var autoSyncEnabled = Boolean(state.settings && state.settings.autoSync)

  var activeNoteCategoryName = noteFilter.categoryId === UNCATEGORIZED_ID
    ? '未分类'
    : (noteFilter.categoryId !== 'all' ? noteCategoryName(noteFilter.categoryId) : '')
  var notesEyebrow = noteFilter.tag
    ? '#' + noteFilter.tag + ' / 使用手记'
    : (noteFilter.categoryId === UNCATEGORIZED_ID
      ? 'UNCATEGORIZED / 使用手记'
      : (activeNoteCategoryName
        ? activeNoteCategoryName.toUpperCase() + ' / 使用手记'
        : (noteFilter.view === 'pinned' ? 'PINNED / 已置顶' : 'USAGE NOTES / 使用手记')))
  var notesTitle = noteFilter.tag
    ? '#' + noteFilter.tag
    : (activeNoteCategoryName
      ? activeNoteCategoryName
      : (noteFilter.view === 'pinned' ? '已置顶的使用手记' : '把 AI 用顺手的经验，随手记下来。'))

  return h('div', { className: 'pv-pro' },
    h('header', { className: 'pv-pro-topbar' },
      h('div', { className: 'pv-pro-brand' },
        h('span', { className: 'pv-pro-logo' }, h(PromptIcon, { size: 18 })),
        h('div', { style: { minWidth: 0 } },
          h('div', { className: 'pv-pro-brand-name' }, '飞书云词库'),
          h('div', { className: 'pv-pro-brand-meta' }, 'Private collection'))),
      h('div', { className: 'pv-pro-topmain' },
        h('label', { className: 'pv-pro-search' },
          h(Icon, { name: 'search', size: 15 }),
          h('span', { className: 'sr-only' }, mode === 'notes' ? '搜索使用手记' : '搜索提示词'),
          h('input', {
            type: 'search',
            placeholder: mode === 'notes' ? '搜索手记内容、标题或标签' : '搜索标题、正文或标签',
            value: mode === 'notes' ? noteFilter.query : filter.query,
            onChange: (event) => mode === 'notes'
              ? setNoteFilter({ ...noteFilter, query: event.target.value })
              : setFilter({ ...filter, query: event.target.value }),
            onKeyDown: (event) => {
              if (event.key !== 'Escape') return
              var current = mode === 'notes' ? noteFilter.query : filter.query
              if (current) {
                event.preventDefault()
                if (mode === 'notes') setNoteFilter({ ...noteFilter, query: '' })
                else setFilter({ ...filter, query: '' })
              } else if (event.currentTarget && typeof event.currentTarget.blur === 'function') {
                event.currentTarget.blur()
              }
            },
          }))),
      h('div', { className: 'pv-pro-topactions' },
        h('button', {
          type: 'button',
          className: 'pv-pro-btn secondary sync-now',
          'aria-label': '立即同步',
          disabled: Boolean(state.remote.syncing),
          onClick: syncNow,
        }, h(Icon, { name: 'refresh', size: 18 }), h('span', { className: 'sync-label' }, state.remote.syncing ? '同步中…' : '立即同步')),
        h('button', {
          type: 'button',
          className: 'pv-pro-btn secondary import-action',
          'aria-label': '智能整理',
          onClick: () => {
            setImportRequest({
              kind: mode === 'notes' ? 'note' : 'prompt',
              mode: 'organize',
              source: { kind: 'auto', mode: 'organize', value: '' },
            })
          },
        }, h(Icon, { name: 'edit', size: 13 }), h('span', { className: 'import-label' }, '智能整理')),
        mode === 'prompts'
          ? h('button', {
            type: 'button',
            className: 'pv-pro-btn primary',
            'aria-label': '新建提示词',
            onClick: () => setEditor({ prompt: null }),
          }, h(Icon, { name: 'plus', size: 14 }), h('span', { className: 'new-label' }, '新建提示词'))
          : h('button', {
            type: 'button',
            className: 'pv-pro-btn primary',
            'aria-label': '记一条手记',
            onClick: () => setNoteEditor({ note: null }),
          }, h(Icon, { name: 'plus', size: 14 }), h('span', { className: 'new-label' }, '记一条手记')))),
    h(Banner, {
      lark: state.lark,
      remote: state.remote,
      localState: state.localState,
      discoveredBases: discoveredBases,
      discoveredDismissed: discoveredDismissed,
      linkingDiscovered: linkingDiscovered,
      dismissedError: dismissedError,
      authorizing: authorizing,
      onRefresh: refreshAll,
      onLogin: startLogin,
      onSettings: () => setSettingsOpen(true),
      onSync: syncNow,
      onSyncDiscovered: async (url) => {
        if (linkingDiscoveredRef.current) return
        linkingDiscoveredRef.current = true
        setLinkingDiscovered(true)
        try {
          await linkRemote(url, 'merge')
        } finally {
          linkingDiscoveredRef.current = false
          setLinkingDiscovered(false)
        }
      },
      onDismissDiscovered: () => setDiscoveredDismissed(true),
      onDismissError: () => setDismissedError(state.remote.lastError),
      onToast: toast,
    }),
    h('div', { className: 'pv-pro-workspace' },
      h(CategoryRail, {
        mode: mode,
        categories: categories,
        noteCategories: noteCategories,
        prompts: prompts,
        notes: notes,
        active: filter.categoryId,
        noteView: noteFilter.view,
        noteCategoryId: noteFilter.categoryId,
        noteTag: noteFilter.tag,
        remote: state.remote,
        autoSync: autoSyncEnabled,
        localState: state.localState,
        onModeChange: (nextMode) => setMode(nextMode),
        onSelect: (categoryId) => setFilter({ ...filter, categoryId: categoryId }),
        onSelectNoteAll: () => setNoteFilter({ ...noteFilter, view: 'all', categoryId: 'all', tag: '' }),
        onSelectNotePinned: () => setNoteFilter({ ...noteFilter, view: 'pinned', categoryId: 'all', tag: '' }),
        onSelectNoteCategory: (categoryId) => setNoteFilter({ ...noteFilter, view: 'all', categoryId: categoryId, tag: '' }),
        onSelectNoteTag: (tag) => setNoteFilter({ ...noteFilter, tag: tag }),
        onCreateCategory: createCategory,
        onRenameCategory: renameCategory,
        onDeleteCategory: (cat) => setConfirmDialog({ kind: 'category', item: cat }),
        onCreateNoteCategory: createNoteCategory,
        onRenameNoteCategory: renameNoteCategory,
        onDeleteNoteCategory: (cat) => setConfirmDialog({ kind: 'note-category', item: cat }),
        onSettings: () => setSettingsOpen(true),
      }),
      mode === 'prompts'
        ? h('main', { className: 'pv-pro-main' },
          h('div', { className: 'pv-pro-scroll' },
            h('div', { className: 'pv-pro-contenthead' },
              h('div', { className: 'pv-pro-titlewrap' },
                h('p', { className: 'pv-pro-eyebrow' }, promptsEyebrow),
                h('h1', { className: 'pv-pro-title' }, promptsTitle),
                h('p', { className: 'pv-pro-subtitle' }, !state.remote.linked
                  ? visible.length + ' 条提示词 · ' + (state.localState === 'fresh-empty' ? '当前仅本地初始化（暂无远程数据）' : '仅本地数据，尚未关联飞书远程文档')
                  : visible.length + ' 条提示词 · 本地自动保存，' + (autoSyncEnabled ? '自动同步至飞书' : '自动同步已关闭'))),
              h(ChoiceSelect, { value: filter.sort, options: SORT_OPTIONS, onChange: (value) => setFilter({ ...filter, sort: value }), small: true, label: '排序' })),
            visible.length
              ? h('section', { className: 'pv-pro-grid' },
                visible.map((prompt, index) => h(PromptCard, {
                  key: prompt.id,
                  prompt: prompt,
                  index: index,
                  categoryName: categoryName(prompt.categoryId),
                  onEdit: (item) => setEditor({ prompt: item }),
                  onCopy: copyPrompt,
                  onDelete: (item) => setConfirmDialog({ kind: 'prompt', item: item }),
                })))
              : h('section', { className: 'pv-pro-empty' },
                h('div', null,
                  h('strong', null, prompts.length ? '没有匹配的提示词' : '还没有提示词'),
                  prompts.length ? '换个关键词，或者从底部收藏一条新的。' : '从底部快速收藏第一条提示词。'))),
          h(QuickCapture, {
            categoryId: defaultPromptCategoryId,
            categoryOptions: categoryOptions,
            shortcutSave: shortcutSave,
            onState: (next) => applyState(next),
            onToast: toast,
            onAiFailure: setAiAlertDialog,
          }))
        : h('main', { className: 'pv-pro-main' },
          h('div', { className: 'pv-pro-scroll' },
            h('div', { className: 'pv-pro-contenthead' },
              h('div', { className: 'pv-pro-titlewrap' },
                h('p', { className: 'pv-pro-eyebrow' }, notesEyebrow),
                h('h1', { className: 'pv-pro-title' }, notesTitle),
                h('p', { className: 'pv-pro-subtitle' }, !state.remote.linked
                  ? visibleNotes.length + ' 条使用手记 · 仅本地保存，尚未关联飞书'
                  : visibleNotes.length + ' 条使用手记 · 本地自动保存，' + (autoSyncEnabled ? '自动同步至飞书「使用手记」数据表' : '自动同步已关闭'))),
              noteFilter.tag
                ? h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary',
                  onClick: () => setNoteFilter({ ...noteFilter, tag: '' }),
                }, '清除标签筛选')
                : null),
            visibleNotes.length
              ? h('section', { className: 'pv-pro-grid' },
                visibleNotes.map((note, index) => h(NoteCard, {
                  key: note.id,
                  note: note,
                  index: index,
                  categoryName: noteCategoryName(note.categoryId),
                  activeTag: noteFilter.tag,
                  pinning: Boolean(pinningNotes[note.id]),
                  onEdit: (item) => setNoteEditor({ note: item }),
                  onCopy: copyNote,
                  onTogglePin: togglePinNote,
                  onPromote: promoteNoteToPrompt,
                  onDelete: (item) => setConfirmDialog({ kind: 'note', item: item }),
                  onSelectTag: (tag) => setNoteFilter({ ...noteFilter, tag: noteFilter.tag === tag ? '' : tag }),
                })))
              : h('section', { className: 'pv-pro-empty' },
                h('div', null,
                  h('strong', null, notes.length ? '没有匹配的使用手记' : '还没有使用手记'),
                  notes.length
                    ? '换个关键词或切换筛选，或者在底部随手记一条新的。'
                    : '平时和 AI 协作踩过的坑、总结的顺手技巧，随时在底部写一句，也支持在对话里用 /save-note 记录。'))),
          h(NoteQuickCapture, {
            categoryId: defaultNoteCategoryId,
            categoryOptions: noteCategoryOptions,
            shortcutSave: shortcutSave,
            onState: (next) => applyState(next),
            onToast: toast,
            onAiFailure: setAiAlertDialog,
          }))),
    editor ? h(EditorDrawer, {
      prompt: editor.prompt,
      categoryOptions: categoryOptions,
      defaultCategory: defaultPromptCategoryId,
      shortcutSave: shortcutEditor,
      onClose: () => setEditor(null),
      onSave: savePrompt,
      onToast: toast,
    }) : null,
    noteEditor ? h(NoteEditorDrawer, {
      note: noteEditor.note,
      autoSync: autoSyncEnabled && state.remote.linked,
      categoryOptions: noteCategoryOptions,
      defaultCategory: defaultNoteCategoryId,
      shortcutSave: shortcutEditor,
      onClose: () => setNoteEditor(null),
      onSave: saveNote,
      onToast: toast,
    }) : null,
    importRequest ? h(ImportPanel, {
      request: importRequest,
      categoryOptions: importRequest.kind === 'note' ? noteCategoryOptions : categoryOptions,
      defaultCategory: importRequest.kind === 'note' ? defaultNoteCategoryId : defaultPromptCategoryId,
      onClose: () => setImportRequest(null),
      onState: (next) => applyState(next),
      onToast: toast,
    }) : null,
    settingsOpen ? h(SettingsDialog, {
      state: state,
      onClose: () => setSettingsOpen(false),
      onRefresh: refreshAll,
      onLogin: startLogin,
      onInspect: inspectRemote,
      onLink: linkRemote,
      onCreate: createRemote,
      onSync: syncNow,
      onSettings: updateSettings,
      onOpenBackup: openBackupDirectory,
      onListBackups: listBackupSnapshots,
      onRestoreBackup: restoreBackupSnapshot,
      onToast: toast,
    }) : null,
    confirmDialog ? h(ConfirmDialog, {
      title: confirmDialog.kind === 'prompt'
        ? '删除这条提示词？'
        : (confirmDialog.kind === 'note' ? '删除这条使用手记？' : '删除这个目录？'),
      description: confirmDialog.kind === 'prompt'
        ? '「' + (confirmDialog.item.title || '未命名提示词') + '」会从本机删除。' + (state.remote.linked ? (autoSyncEnabled ? '远端删除将自动同步。' : '远端删除将在下次同步时处理。') : '') + '此操作无法撤销。'
        : (confirmDialog.kind === 'note'
          ? '这条使用手记会从本机删除。' + (state.remote.linked ? (autoSyncEnabled ? '远端删除将自动同步。' : '远端删除将在下次同步时处理。') : '') + '此操作无法撤销。'
          : (confirmDialog.kind === 'note-category'
            ? '「' + confirmDialog.item.name + '」目录下的使用手记会保留，并移到未分类。'
            : '「' + confirmDialog.item.name + '」目录下的提示词会保留，并移到未分类。')),
      confirmLabel: '确认删除',
      busy: confirmBusy,
      onCancel: () => setConfirmDialog(null),
      onConfirm: deleteConfirmed,
    }) : null,
    aiAlertDialog ? h(NoticeDialog, {
      title: aiAlertDialog.title,
      description: aiAlertDialog.description,
      onClose: () => setAiAlertDialog(null),
    }) : null,
    notice ? h('div', { className: 'pv-pro-toast', role: 'status' }, notice) : null)
}

function startPendingImportWatcher(ctx) {
  if (!ctx.layout || typeof ctx.layout.selectPanel !== 'function') return () => {}
  var disposed = false
  var checking = false
  var openedId = ''
  async function check() {
    if (checking || disposed) return
    if (typeof document !== 'undefined' && document.hidden === true) return
    checking = true
    try {
      var result = await api('/import/pending')
      var pending = result && result.pending
      if (pending && pending.id && pending.id !== openedId) {
        openedId = pending.id
        try { ctx.layout.selectPanel(PANEL_ID) } catch (_) {}
      }
      if (!pending) openedId = ''
    } catch (_) {
      /* The panel remains usable if a pending lookup fails. */
    } finally {
      checking = false
    }
  }
  check()
  var timer = setInterval(check, 850)
  return () => {
    disposed = true
    clearInterval(timer)
  }
}

function createActivityPublisher(publish) {
  var disposed = false
  var running = false
  var pending = null

  async function drain() {
    if (running) return
    running = true
    try {
      while (!disposed && pending) {
        var next = pending
        pending = null
        await publish(next.active, next.runSync)
      }
    } finally {
      running = false
    }
  }

  return {
    send(active, runSync) {
      if (disposed) return Promise.resolve()
      var nextActive = Boolean(active)
      var keepRunSync = Boolean(pending && pending.active && pending.runSync && nextActive)
      pending = { active: nextActive, runSync: Boolean(runSync) || keepRunSync }
      return drain()
    },
    dispose() {
      disposed = true
      pending = null
    },
  }
}

function startPanelActivityWatcher(ctx) {
  if (!ctx.layout || !ctx.layout.panelInfo) return () => {}
  var disposed = false
  var lastActive = false
  var panelSyncInFlight = false
  var lastPanelSyncAttemptAt = 0
  var clientId = 'panel-' + (
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  )

  function triggerPanelOpenSync() {
    if (disposed || panelSyncInFlight) return
    var now = Date.now()
    if (lastPanelSyncAttemptAt > 0 && now - lastPanelSyncAttemptAt < PANEL_OPEN_SYNC_COOLDOWN_MS) return
    panelSyncInFlight = true
    lastPanelSyncAttemptAt = now
    api('/sync', { reason: 'panel-open' }).then((synced) => {
      if (disposed) return
      if (typeof window !== 'undefined' && typeof CustomEvent === 'function') {
        window.dispatchEvent(new CustomEvent('feishu-library-sync-complete', { detail: synced }))
      }
    }).catch(() => {
      /* Sync failures are rendered by the panel's normal status polling. */
    }).finally(() => {
      panelSyncInFlight = false
    })
  }

  var publisher = createActivityPublisher(async function publish(active, runSync) {
    try {
      var activity = await api('/activity', { active: active, clientId: clientId })
      if (!disposed && shouldRunActivitySync(active && runSync, activity)) {
        triggerPanelOpenSync()
      }
    } catch (_) {
      /* Sync failures are rendered by the panel's normal status polling. */
    }
  })

  function update() {
    var active = false
    try {
      active = isPluginSurfaceActive(ctx.layout.panelInfo.getSnapshot(), document)
    } catch (_) {}
    if (active !== lastActive) {
      var entering = active && !lastActive
      lastActive = active
      publisher.send(active, entering)
    } else if (active) {
      publisher.send(true, false)
    }
  }

  var unsubscribe = typeof ctx.layout.panelInfo.subscribe === 'function'
    ? ctx.layout.panelInfo.subscribe(update)
    : () => {}
  window.addEventListener('focus', update)
  window.addEventListener('blur', update)
  document.addEventListener('visibilitychange', update)
  update()
  var heartbeat = setInterval(update, 10000)
  return () => {
    disposed = true
    publisher.dispose()
    clearInterval(heartbeat)
    unsubscribe()
    window.removeEventListener('focus', update)
    window.removeEventListener('blur', update)
    document.removeEventListener('visibilitychange', update)
    api('/activity', { active: false, clientId: clientId }).catch(() => {})
  }
}

function apply(ctx) {
  ensureStyle()
  if (ctx.slots && ctx.slots.inject) {
    ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS }, App))
    ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
      name: 'sidebar.panellist',
      id: PANEL_ID,
      order: 20,
      label: () => '飞书云词库',
      locale: NS,
    }, PromptIcon))
  }
  if (ctx.effect) ctx.effect(() => startPendingImportWatcher(ctx), 'feishu-prompt-library: pending imports')
  if (ctx.effect) ctx.effect(() => startPanelActivityWatcher(ctx), 'feishu-prompt-library: panel activity')
}

exports.apply = apply
exports.App = App
exports.Banner = Banner
exports.CategoryRail = CategoryRail
exports.UNCATEGORIZED_ID = UNCATEGORIZED_ID
exports.hasUncategorizedItems = hasUncategorizedItems
exports.createActivityPublisher = createActivityPublisher
exports.inject = ['slots', 'layout']
exports.name = 'feishu-prompt-library'
exports.buildPromptPayload = buildPromptPayload
exports.buildNotePayload = buildNotePayload
exports.extractInlineTags = extractInlineTags
exports.isPluginSurfaceActive = isPluginSurfaceActive
exports.shouldRunActivitySync = shouldRunActivitySync
exports.shouldShowSyncError = shouldShowSyncError
exports.syncSuccessMessage = syncSuccessMessage
exports.syncReasonLabel = syncReasonLabel
exports.syncChangeLabel = syncChangeLabel
exports.formatSyncTime = formatSyncTime
exports.PromptIcon = PromptIcon
exports.PromptCardMenu = PromptCardMenu
exports.NoteCard = NoteCard
exports.NoteCardMenu = NoteCardMenu
exports.NoteQuickCapture = NoteQuickCapture
exports.QuickCapture = QuickCapture
exports.NoteEditorDrawer = NoteEditorDrawer
exports.ImportPanel = ImportPanel
exports.readCaptureDraft = readCaptureDraft
exports.saveCaptureDraft = saveCaptureDraft
exports.clearCaptureDraft = clearCaptureDraft
exports.restoreCaptureCategory = restoreCaptureCategory
exports.SettingsDialog = SettingsDialog
exports.LinkModeDialog = LinkModeDialog
exports.NoticeDialog = NoticeDialog
exports.enrichMissingMetadata = enrichMissingMetadata
exports.shouldCollapseCapture = shouldCollapseCapture
exports.trapDialogKey = trapDialogKey
exports.shortcutLabel = shortcutLabel
