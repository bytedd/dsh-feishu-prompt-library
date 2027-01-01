function PromptCardMenu(props) {
  var prompt = props.prompt

  return h('div', { className: 'pv-pro-cardmenu', role: 'menu' },
    h('button', { type: 'button', role: 'menuitem', onClick: () => { props.onClose(); props.onEdit(prompt) } }, h(Icon, { name: 'edit', size: 12 }), '编辑提示词'),
    h('div', { className: 'pv-pro-menudivider', role: 'separator' }),
    h('button', { type: 'button', role: 'menuitem', className: 'danger', onClick: () => { props.onClose(); props.onDelete(prompt) } }, h(Icon, { name: 'trash', size: 12 }), '删除提示词'))
}

function PromptCard(props) {
  var prompt = props.prompt
  var menuHook = useState(false)
  var menu = menuHook[0]
  var setMenu = menuHook[1]
  var ref = useRef(null)

  useEffect(() => {
    if (!menu) return undefined
    function onPointerDown(event) {
      if (ref.current && !ref.current.contains(event.target)) setMenu(false)
    }
    function onKey(event) {
      if (event.key === 'Escape') setMenu(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [menu])

  return h('article', {
    className: 'pv-pro-card' + (menu ? ' open' : ''),
    ref: ref,
    onDoubleClick: (event) => {
      if (event && event.target && event.target.closest && event.target.closest('button')) return
      props.onEdit(prompt)
    },
    title: '双击编辑',
  },
  h('div', { className: 'pv-pro-cardtop' },
    h('span', { className: 'pv-pro-cardcat' }, props.categoryName || '未分类'),
    h('span', { className: 'pv-pro-cardindex' }, formatCount(props.index + 1))),
  h('h2', { className: 'pv-pro-cardtitle' }, prompt.title || '未命名提示词'),
  h('p', { className: 'pv-pro-cardbody' }, prompt.content || '（空）'),
  h('div', { className: 'pv-pro-tagrow' },
    (prompt.tags || []).slice(0, 3).map((tag, idx) => h('span', { className: 'pv-pro-tag', key: tag + '-' + idx }, tag)),
    h('span', { className: 'pv-pro-cardmeta' }, h(Icon, { name: 'clock', size: 10 }), relativeTime(prompt.updatedAt))),
  h('div', { className: 'pv-pro-cardactions' },
    h('button', { type: 'button', className: 'pv-pro-cardaction copy', onClick: () => props.onCopy(prompt) }, h(Icon, { name: 'copy', size: 12 }), h('span', null, '复制')),
    h('button', { type: 'button', className: 'pv-pro-cardaction more', title: '更多操作', 'aria-label': '更多操作', 'aria-haspopup': 'menu', 'aria-expanded': menu ? 'true' : 'false', onClick: () => setMenu(!menu) }, '⋯'),
    menu ? h(PromptCardMenu, {
      prompt: prompt,
      onEdit: props.onEdit,
      onDelete: props.onDelete,
      onClose: () => setMenu(false),
    }) : null))
}

function QuickCapture(props) {
  var restoredDraft = useRestoredCaptureDraft('prompt')
  var expandedHook = useState(Boolean(restoredDraft))
  var expanded = expandedHook[0]
  var setExpanded = expandedHook[1]
  var titleHook = useState(restoredDraft ? restoredDraft.title : '')
  var title = titleHook[0]
  var setTitle = titleHook[1]
  var contentHook = useState(restoredDraft ? restoredDraft.content : '')
  var content = contentHook[0]
  var setContent = contentHook[1]
  var tagsHook = useState(restoredDraft ? restoredDraft.tags : '')
  var tags = tagsHook[0]
  var setTags = tagsHook[1]
  var categoryHook = useState(restoreCaptureCategory(restoredDraft, props.categoryOptions, props.categoryId))
  var categoryId = categoryHook[0]
  var setCategoryId = categoryHook[1]
  var busyHook = useState(false)
  var busy = busyHook[0]
  var setBusy = busyHook[1]
  var generatingHook = useState(false)
  var generating = generatingHook[0]
  var setGenerating = generatingHook[1]
  var busyRef = useRef(false)
  var ref = useRef(null)
  var contentRef = useRef(null)
  var focusTimerRef = useRef(null)
  var draftPersistence = useCaptureDraftPersistence('prompt', {
    title: title,
    content: content,
    tags: tags,
    categoryId: categoryId,
    expanded: expanded,
  })

  useEffect(() => () => {
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
  }, [])

  useEffect(() => {
    if (!String(content || '').trim() && !String(title || '').trim() && !String(tags || '').trim()) {
      setCategoryId(props.categoryId || '')
    }
  }, [props.categoryId])

  useEffect(() => {
    if (!expanded) return undefined
    function onPointerDown(event) {
      if (ref.current && !ref.current.contains(event.target) && shouldCollapseCapture({ title: title, content: content, tags: tags })) {
        setExpanded(false)
      }
    }
    function onKey(event) {
      if (event.key === 'Escape' && shouldCollapseCapture({ title: title, content: content, tags: tags })) setExpanded(false)
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKey)
    }
  }, [expanded, title, content, tags])

  function openCapture() {
    setExpanded(true)
    if (focusTimerRef.current) clearTimeout(focusTimerRef.current)
    focusTimerRef.current = setTimeout(() => { if (contentRef.current) contentRef.current.focus() }, 0)
  }

  async function submit(event) {
    if (event) event.preventDefault()
    if (busyRef.current) return
    if (!String(content || '').trim()) {
      openCapture()
      props.onToast('先输入提示词正文')
      return
    }
    var submittedDraft = { title: title, content: content, categoryId: categoryId, tags: tags }
    var payload = buildPromptPayload(submittedDraft)
    busyRef.current = true
    setBusy(true)
    try {
      var aiFailure = null
      if (!payload.title || (!payload.categoryId && hasSelectableCategories(props.categoryOptions))) {
        setGenerating(true)
        try {
          var enriched = await enrichMissingMetadata('prompt', payload, props.categoryOptions)
          payload.title = enriched.title
          payload.categoryId = enriched.categoryId
          if (enriched.aiFailed) aiFailure = formatAiMetadataFailure('prompt', enriched.aiError)
        } finally {
          setGenerating(false)
        }
      }
      payload.title = String(payload.title || '').slice(0, 30)
      var data = await api('/prompt', { prompt: payload })
      assertApiOk(data, '保存失败', props.onState)
      if (draftPersistence.clearIfCurrent(submittedDraft)) {
        setTitle('')
        setContent('')
        setTags('')
        setExpanded(false)
        props.onToast(aiFailure ? '已按未设置标题和分类保存' : '已收藏并同步')
      } else {
        props.onToast('提示词已收藏，后续编辑已保留为草稿')
      }
      if (aiFailure && typeof props.onAiFailure === 'function') {
        props.onAiFailure(aiFailure)
      }
    } catch (error) {
      props.onToast('保存失败：' + error.message)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  return h('form', { className: 'pv-pro-capture' + (expanded ? ' expanded' : ''), ref: ref, onSubmit: submit },
    h('div', { className: 'pv-pro-capturebar' },
      h('span', { className: 'pv-pro-captureicon' }, h(Icon, { name: 'plus', size: 15 })),
      h('button', {
        type: 'button',
        className: 'pv-pro-capturetrigger',
        onClick: openCapture,
        'aria-expanded': expanded ? 'true' : 'false',
      },
      h('span', null, expanded ? '补充标题、标签和正文' : '快速收藏一段提示词'),
      h('span', { className: 'pv-pro-shortcut' }, props.shortcutSave)),
      h('button', { className: 'pv-pro-btn primary', type: 'submit', disabled: busy }, busy ? (generating ? 'AI 生成中…' : '保存中…') : '保存')),
    h('div', { className: 'pv-pro-capturefields' },
      h('input', { className: 'pv-pro-input pv-pro-capturetitle', placeholder: '标题（可留空，保存时由 AI 自动生成标题和分类）', value: title, onChange: (event) => setTitle(event.target.value) }),
      h('input', { className: 'pv-pro-input pv-pro-capturetags', placeholder: '标签，用逗号分隔', value: tags, onChange: (event) => setTags(event.target.value) }),
      h(ChoiceSelect, { value: categoryId, options: props.categoryOptions, onChange: setCategoryId, up: true, small: true, label: '收藏到目录' }),
      h('textarea', {
        className: 'pv-pro-textarea',
        placeholder: '把提示词正文粘贴到这里，换行和 Tab 会原样保留。',
        value: content,
        ref: contentRef,
        onChange: (event) => setContent(event.target.value),
        onKeyDown: (event) => {
          if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') submit(event)
        },
      })))
}
