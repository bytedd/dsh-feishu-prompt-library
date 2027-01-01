function NoteCardMenu(props) {
  var note = props.note
  return h('div', { className: 'pv-pro-cardmenu', role: 'menu' },
    h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onEdit(note) } },
      h(Icon, { name: 'edit', size: 12 }), '编辑手记'),
    h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onTogglePin(note) } },
      h(Icon, { name: 'pin', size: 12 }), note.pinned ? '取消置顶' : '置顶手记'),
    h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onPromote(note) } },
      h(Icon, { name: 'promote', size: 12 }), '转为提示词'),
    h('div', { className: 'pv-pro-menudivider', role: 'separator' }),
    h('button', { type: 'button', role: 'menuitem', className: 'danger', onClick: () => { props.onClose(); props.onDelete(note) } },
      h(Icon, { name: 'trash', size: 12 }), '删除手记'))
}

function NoteCard(props) {
  var note = props.note
  var menuHook = useState(false)
  var menuOpen = menuHook[0]
  var setMenuOpen = menuHook[1]
  var cardRef = useRef(null)

  useEffect(() => {
    if (!menuOpen) return undefined
    function onPointerDown(event) {
      if (cardRef.current && !cardRef.current.contains(event.target)) setMenuOpen(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  var tags = Array.isArray(note.tags) ? note.tags : []

  return h('article', {
    className: 'pv-pro-card pv-pro-notecard' + (note.pinned ? ' pinned' : '') + (menuOpen ? ' open' : ''),
    ref: cardRef,
    onDoubleClick: (event) => {
      if (event && event.target && event.target.closest && event.target.closest('button')) return
      props.onEdit(note)
    },
    title: '双击编辑',
  },
  h('div', { className: 'pv-pro-cardtop' },
    h('div', { className: 'pv-pro-notemeta' },
      h('span', { className: 'pv-pro-cardcat' }, props.categoryName || '未分类'),
      note.pinned ? h('span', { className: 'pv-pro-notepinbadge' }, h(Icon, { name: 'pin', size: 10 }), '已置顶') : null),
    h('span', { className: 'pv-pro-cardindex' }, formatCount((Number(props.index) || 0) + 1))),
  h('h2', { className: 'pv-pro-cardtitle pv-pro-notetitle' }, note.title || '未命名手记'),
  h('p', { className: 'pv-pro-cardbody' }, note.content || '（空）'),
  h('div', { className: 'pv-pro-tagrow' },
    tags.slice(0, 3).map((tag, idx) => h('button', {
      key: tag + '-' + idx,
      type: 'button',
      className: 'pv-pro-tag pv-pro-notetag' + (props.activeTag === tag ? ' active' : ''),
      onClick: () => props.onSelectTag && props.onSelectTag(tag),
    }, '#' + tag)),
    h('span', { className: 'pv-pro-cardmeta' }, h(Icon, { name: 'clock', size: 10 }), relativeTime(note.updatedAt || note.createdAt))),
  h('div', { className: 'pv-pro-cardactions' },
    h('button', {
      type: 'button',
      className: 'pv-pro-cardaction copy',
      onClick: () => props.onCopy(note),
    }, h(Icon, { name: 'copy', size: 12 }), h('span', null, '复制')),
    h('button', {
      type: 'button',
      className: 'pv-pro-cardaction note-pin' + (note.pinned ? ' active' : ''),
      disabled: Boolean(props.pinning),
      title: note.pinned ? '取消置顶' : '置顶手记',
      'aria-label': note.pinned ? '取消置顶' : '置顶手记',
      onClick: () => props.onTogglePin(note),
    }, h(Icon, { name: 'pin', size: 12 })),
    h('button', {
      type: 'button',
      className: 'pv-pro-cardaction more',
      title: '更多操作',
      'aria-label': '更多操作',
      'aria-haspopup': 'menu',
      'aria-expanded': menuOpen ? 'true' : 'false',
      onClick: () => setMenuOpen(!menuOpen),
    }, '⋯'),
    menuOpen ? h(NoteCardMenu, {
      note: note,
      onClose: () => setMenuOpen(false),
      onEdit: props.onEdit,
      onTogglePin: props.onTogglePin,
      onPromote: props.onPromote,
      onDelete: props.onDelete,
    }) : null))
}

function NoteQuickCapture(props) {
  var restoredDraft = useRestoredCaptureDraft('note')
  var expandedHook = useState(Boolean(restoredDraft))
  var expanded = expandedHook[0]
  var setExpanded = expandedHook[1]
  var titleHook = useState(restoredDraft ? restoredDraft.title : '')
  var title = titleHook[0]
  var setTitle = titleHook[1]
  var contentHook = useState(restoredDraft ? restoredDraft.content : '')
  var content = contentHook[0]
  var setContent = contentHook[1]
  var categoryHook = useState(restoreCaptureCategory(restoredDraft, props.categoryOptions, props.categoryId))
  var categoryId = categoryHook[0]
  var setCategoryId = categoryHook[1]
  var tagsHook = useState(restoredDraft ? restoredDraft.tags : '')
  var tags = tagsHook[0]
  var setTags = tagsHook[1]
  var pinnedHook = useState(Boolean(restoredDraft && restoredDraft.pinned))
  var pinned = pinnedHook[0]
  var setPinned = pinnedHook[1]
  var savingHook = useState(false)
  var saving = savingHook[0]
  var setSaving = savingHook[1]
  var generatingHook = useState(false)
  var generating = generatingHook[0]
  var setGenerating = generatingHook[1]
  var savingRef = useRef(false)
  var boxRef = useRef(null)
  var bodyRef = useRef(null)
  var focusTimerRef = useRef(null)
  var draftPersistence = useCaptureDraftPersistence('note', {
    title: title,
    content: content,
    tags: tags,
    categoryId: categoryId,
    pinned: pinned,
    expanded: expanded,
  })

  useEffect(() => () => {
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
  }, [])

  useEffect(() => {
    if (shouldCollapseCapture({ title: title, content: content, tags: tags })) {
      setCategoryId(props.categoryId || '')
    }
  }, [props.categoryId])

  useEffect(() => {
    if (!expanded) return undefined
    function onPointerDown(event) {
      if (boxRef.current && !boxRef.current.contains(event.target) && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
        setExpanded(false)
      }
    }
    function onKey(event) {
      if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
        setExpanded(false)
      }
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [expanded, title, content, tags])

  function open() {
    setExpanded(true)
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
    focusTimerRef.current = setTimeout(() => { if (bodyRef.current) bodyRef.current.focus() }, 20)
  }

  async function save() {
    if (savingRef.current) return
    var trimmed = content.trim()
    if (!trimmed) {
      open()
      props.onToast('先写下一点使用心得再保存')
      return
    }
    var submittedDraft = { title: title, content: content, categoryId: categoryId, tags: tags, pinned: pinned }
    savingRef.current = true
    setSaving(true)
    try {
      var extracted = extractInlineTags(trimmed)
      var mergedTags = buildTags(extracted.tags.concat(buildTags(tags)))
      var payload = buildNotePayload({
        title: title,
        content: extracted.content,
        categoryId: categoryId,
        tags: mergedTags,
        pinned: pinned,
      })
      var aiFailure = null
      if (!payload.title || (!payload.categoryId && hasSelectableCategories(props.categoryOptions))) {
        setGenerating(true)
        try {
          var enriched = await enrichMissingMetadata('note', payload, props.categoryOptions)
          payload.title = enriched.title
          payload.categoryId = enriched.categoryId
          if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('note', enriched.aiError)
        } finally {
          setGenerating(false)
        }
      }
      var data = await api('/note', { note: payload })
      assertApiOk(data, '保存失败', props.onState)
      if (draftPersistence.clearIfCurrent(submittedDraft)) {
        setTitle('')
        setContent('')
        setTags('')
        setPinned(false)
        setExpanded(false)
        props.onToast(aiFailure ? '已按未设置标题和分类保存' : '已记入使用手记')
      } else {
        props.onToast('手记已记录，后续编辑已保留为草稿')
      }
      if (aiFailure && typeof props.onAiFailure === 'function') {
        props.onAiFailure(aiFailure)
      }
    } catch (error) {
      props.onToast('保存失败：' + error.message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return h('div', { className: 'pv-pro-capture pv-pro-notecapture' + (expanded ? ' expanded' : ''), ref: boxRef },
    h('div', { className: 'pv-pro-capturebar' },
      h('span', { className: 'pv-pro-captureicon' }, h(Icon, { name: 'note', size: 15 })),
      h('button', { type: 'button', className: 'pv-pro-capturetrigger', onClick: open },
        h('span', null, expanded ? '补充标题、目录、标签和正文（正文支持 #标签）' : '随手记一条 AI 使用心得…'),
        h('span', { className: 'pv-pro-shortcut' }, props.shortcutSave)),
      h('button', {
        type: 'button',
        className: 'pv-pro-btn primary',
        disabled: saving,
        onClick: () => expanded ? save() : open(),
      }, saving ? (generating ? 'AI 生成中…' : '保存中…') : '记录')),
    h('div', { className: 'pv-pro-capturefields pv-pro-notecapturefields' },
      h('input', {
        className: 'pv-pro-input pv-pro-capturetitle',
        placeholder: '标题（可留空，保存时由 AI 自动生成标题和分类）',
        value: title,
        onChange: (event) => setTitle(event.target.value),
      }),
      h('input', {
        className: 'pv-pro-input pv-pro-capturetags',
        placeholder: '标签（可选，逗号分隔）',
        value: tags,
        onChange: (event) => setTags(event.target.value),
      }),
      h(ChoiceSelect, {
        value: categoryId,
        options: props.categoryOptions || [{ value: '', label: '未分类' }],
        onChange: setCategoryId,
        up: true,
        small: true,
        label: '记录到目录',
      }),
      h('textarea', {
        ref: bodyRef,
        className: 'pv-pro-textarea',
        placeholder: '例如：让 Claude 重构代码前，先让它列出改动清单再动手 #编程 #Claude',
        value: content,
        onChange: (event) => setContent(event.target.value),
        onKeyDown: (event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
            event.preventDefault()
            save()
          } else if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
            setExpanded(false)
          }
        },
      }),
      h('label', { className: 'pv-pro-check pv-pro-notecapturepin' },
        h('input', {
          type: 'checkbox',
          checked: pinned,
          onChange: (event) => setPinned(event.target.checked),
        }),
        '置顶这条手记')))
}

function NoteEditorDrawer(props) {
  var note = props.note || null
  var titleHook = useState(note ? (note.title || '') : '')
  var title = titleHook[0]
  var setTitle = titleHook[1]
  var contentHook = useState(note ? (note.content || '') : '')
  var content = contentHook[0]
  var setContent = contentHook[1]
  var categoryHook = useState(note ? (note.categoryId || '') : (props.defaultCategory || ''))
  var categoryId = categoryHook[0]
  var setCategoryId = categoryHook[1]
  var tagsHook = useState(note ? (note.tags || []).join(', ') : '')
  var tags = tagsHook[0]
  var setTags = tagsHook[1]
  var pinnedHook = useState(Boolean(note && note.pinned))
  var pinned = pinnedHook[0]
  var setPinned = pinnedHook[1]
  var savingHook = useState(false)
  var saving = savingHook[0]
  var setSaving = savingHook[1]
  var savingRef = useRef(false)
  var submitRef = useRef(null)
  var drawerRef = useDialogFocus()
  var titleRef = useRef(null)

  useEffect(() => {
    setTitle(note ? (note.title || '') : '')
    setContent(note ? (note.content || '') : '')
    setCategoryId(note ? (note.categoryId || '') : (props.defaultCategory || ''))
    setTags(note ? (note.tags || []).join(', ') : '')
    setPinned(Boolean(note && note.pinned))
  }, [note && note.id])

  async function submit() {
    if (savingRef.current) return
    if (!content.trim()) {
      props.onToast('手记内容不能为空')
      return
    }
    savingRef.current = true
    setSaving(true)
    try {
      await props.onSave(buildNotePayload({
        id: note ? note.id : '',
        title: title,
        content: content,
        categoryId: categoryId,
        tags: tags,
        pinned: pinned,
      }))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  submitRef.current = submit

  useEffect(() => {
    var timer = setTimeout(() => { if (titleRef.current) titleRef.current.focus() }, 20)
    return () => clearTimeout(timer)
  }, [])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !savingRef.current) props.onClose()
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (submitRef.current) submitRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [props.onClose])

  return h('div', { className: 'pv-pro-overlay', onPointerDown: (event) => { if (event.target === event.currentTarget && !saving) props.onClose() } },
    h('section', { className: 'pv-pro-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-label': note ? '编辑使用手记' : '记一条使用手记', ref: drawerRef },
      h('header', { className: 'pv-pro-dialoghead' },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { className: 'pv-pro-dialogtitle' }, note ? '编辑使用手记' : '记一条使用手记'),
          h('div', { className: 'pv-pro-dialognote' }, (props.autoSync ? '保存后自动同步到飞书「使用手记」数据表' : '保存到本地') + ' · ' + props.shortcutSave + ' 快速保存')),
        h('button', { type: 'button', className: 'pv-pro-iconbtn', 'aria-label': '关闭', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
      h('div', { className: 'pv-pro-drawerbody' },
        h('label', { className: 'pv-pro-field' },
          h('span', { className: 'pv-pro-label' }, '标题'),
          h('input', {
            ref: titleRef,
            className: 'pv-pro-input',
            placeholder: '给这条使用手记起一个标题（可选）',
            value: title,
            onChange: (event) => setTitle(event.target.value),
          })),
        h('div', { className: 'pv-pro-fieldrow' },
          h('div', { className: 'pv-pro-field' },
            h('span', { className: 'pv-pro-label' }, '目录'),
            h(ChoiceSelect, {
              value: categoryId,
              options: props.categoryOptions || [{ value: '', label: '未分类' }],
              onChange: setCategoryId,
              label: '目录',
            })),
          h('label', { className: 'pv-pro-field' },
            h('span', { className: 'pv-pro-label' }, '标签'),
            h('input', {
              className: 'pv-pro-input',
              placeholder: '用逗号分隔，例如：Claude, 编程, 避坑',
              value: tags,
              onChange: (event) => setTags(event.target.value),
            }))),
        h('label', { className: 'pv-pro-field grow' },
          h('span', { className: 'pv-pro-label' }, '正文'),
          h('textarea', {
            className: 'pv-pro-textarea',
            placeholder: '写下你的 AI 使用心得、避坑经验或技巧…',
            value: content,
            onChange: (event) => setContent(event.target.value),
          })),
        h('label', { className: 'pv-pro-check' },
          h('input', {
            type: 'checkbox',
            checked: pinned,
            onChange: (event) => setPinned(event.target.checked),
          }),
          '置顶这条使用手记')),
      h('footer', { className: 'pv-pro-dialogfoot' },
        h('span', { className: 'grow' }, note && note.updatedAt ? '最近更新 · ' + relativeTime(note.updatedAt) : props.shortcutSave + ' 保存'),
        h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
        h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: submit }, saving ? '保存中…' : '保存'))))
}
