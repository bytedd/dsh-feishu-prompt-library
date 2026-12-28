function EditorDrawer(props) {
  var prompt = props.prompt
  var titleHook = useState(prompt ? prompt.title : '')
  var title = titleHook[0]
  var setTitle = titleHook[1]
  var contentHook = useState(prompt ? prompt.content : '')
  var content = contentHook[0]
  var setContent = contentHook[1]
  var categoryHook = useState(prompt ? prompt.categoryId || '' : props.defaultCategory || '')
  var categoryId = categoryHook[0]
  var setCategoryId = categoryHook[1]
  var tagsHook = useState(prompt ? (prompt.tags || []).join(', ') : '')
  var tags = tagsHook[0]
  var setTags = tagsHook[1]
  var savingHook = useState(false)
  var saving = savingHook[0]
  var setSaving = savingHook[1]
  var savingRef = useRef(false)
  var submitRef = useRef(null)
  var dialogRef = useDialogFocus()

  useEffect(() => {
    setTitle(prompt ? prompt.title : '')
    setContent(prompt ? prompt.content : '')
    setCategoryId(prompt ? prompt.categoryId || '' : props.defaultCategory || '')
    setTags(prompt ? (prompt.tags || []).join(', ') : '')
  }, [prompt && prompt.id])

  async function save() {
    if (savingRef.current) return
    if (!String(content || '').trim()) {
      if (typeof props.onToast === 'function') props.onToast('正文不能为空')
      return
    }
    savingRef.current = true
    setSaving(true)
    try {
      await props.onSave(buildPromptPayload({ id: prompt ? prompt.id : '', title: title, content: content, categoryId: categoryId, tags: tags }))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  submitRef.current = save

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
    h('section', { className: 'pv-pro-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-editor-title', ref: dialogRef },
      h('header', { className: 'pv-pro-dialoghead' },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-editor-title' }, prompt ? '编辑提示词' : '新建提示词'),
          h('div', { className: 'pv-pro-dialognote' }, '正文中的换行、空行和 Tab 会原样保留')),
        h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭编辑', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
      h('div', { className: 'pv-pro-drawerbody' },
        h('label', { className: 'pv-pro-field' },
          h('span', { className: 'pv-pro-label' }, '标题'),
          h('input', { className: 'pv-pro-input', autoFocus: true, value: title, placeholder: '给这条提示词起一个清楚的名字', onChange: (event) => setTitle(event.target.value) })),
        h('div', { className: 'pv-pro-fieldrow' },
          h('div', { className: 'pv-pro-field' },
            h('span', { className: 'pv-pro-label' }, '目录'),
            h(ChoiceSelect, { value: categoryId, options: props.categoryOptions, onChange: setCategoryId, label: '目录' })),
          h('label', { className: 'pv-pro-field' },
            h('span', { className: 'pv-pro-label' }, '标签'),
            h('input', { className: 'pv-pro-input', value: tags, placeholder: '用逗号分隔，例如：文案, 润色', onChange: (event) => setTags(event.target.value) }))),
        h('label', { className: 'pv-pro-field grow' },
          h('span', { className: 'pv-pro-label' }, '正文'),
          h('textarea', { className: 'pv-pro-textarea', value: content, placeholder: '写下提示词正文…', onChange: (event) => setContent(event.target.value) }))),
      h('footer', { className: 'pv-pro-dialogfoot' },
        h('span', { className: 'grow' }, props.shortcutSave + ' 保存'),
        h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
        h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: save }, saving ? '保存中…' : '保存修改'))))
}
