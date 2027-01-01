async function imageFileSource(file) {
  if (!file || !/^image\/(png|jpeg|webp|gif)$/i.test(file.type || '')) {
    throw new Error('只支持 PNG、JPEG、WebP 或 GIF 图片')
  }
  if (file.size > 10 * 1024 * 1024) throw new Error('图片不能超过 10 MB')
  var dataUrl = await new Promise((resolve, reject) => {
    var reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('读取图片失败'))
    reader.readAsDataURL(file)
  })
  var comma = dataUrl.indexOf(',')
  if (comma < 0) throw new Error('读取图片失败')
  return {
    kind: 'image',
    value: '',
    title: file.name || '图片',
    image: {
      data: dataUrl.slice(comma + 1),
      mediaType: file.type,
    },
  }
}

function ImportPanel(props) {
  var request = props.request || {}
  var isNote = request.kind === 'note'
  var initialSource = request.source || { kind: 'auto', mode: 'organize', value: '' }
  var phaseHook = useState(initialSource.value || initialSource.image ? 'analyzing' : 'input')
  var phase = phaseHook[0]
  var setPhase = phaseHook[1]
  var textHook = useState(String(initialSource.value || ''))
  var sourceText = textHook[0]
  var setSourceText = textHook[1]
  var imageHook = useState(initialSource.image || null)
  var image = imageHook[0]
  var setImage = imageHook[1]
  var fileNameHook = useState(initialSource.title || '')
  var fileName = fileNameHook[0]
  var setFileName = fileNameHook[1]
  var draftHook = useState(null)
  var draft = draftHook[0]
  var setDraft = draftHook[1]
  var tagsTextHook = useState('')
  var tagsText = tagsTextHook[0]
  var setTagsText = tagsTextHook[1]
  var errorHook = useState('')
  var error = errorHook[0]
  var setError = errorHook[1]
  var savingHook = useState(false)
  var saving = savingHook[0]
  var setSaving = savingHook[1]
  var savingRef = useRef(false)
  var saveRef = useRef(null)
  var fileRef = useRef(null)
  var startedRef = useRef(false)
  var mountedRef = useRef(true)
  var analyzeSeqRef = useRef(0)
  var dialogRef = useDialogFocus()

  useEffect(() => {
    mountedRef.current = true
    return () => { mountedRef.current = false }
  }, [])

  async function analyze(sourceOverride) {
    var source = sourceOverride || (image
      ? { ...initialSource, kind: 'image', value: '', image: image, mode: initialSource.mode, title: fileName }
      : {
        ...initialSource,
        kind: initialSource.mode === 'exact' ? 'text' : 'auto',
        value: sourceText,
      })
    if (!source.image && !String(source.value || '').trim()) {
      setPhase('input')
      setError('请先粘贴内容、链接或选择图片')
      return
    }
    var reqId = analyzeSeqRef.current + 1
    analyzeSeqRef.current = reqId
    setPhase('analyzing')
    setError('')
    try {
      var data = await api('/import/analyze', {
        kind: isNote ? 'note' : 'prompt',
        source: source,
        instruction: request.instruction || '',
      })
      if (!mountedRef.current || reqId !== analyzeSeqRef.current) return
      if (!data.ok || !data.draft) throw new Error(data.message || (isNote ? '生成手记失败' : '生成提示词失败'))
      var nextDraft = {
        ...data.draft,
        categoryId: data.draft.categoryId || props.defaultCategory || '',
      }
      if (isNote) nextDraft.pinned = Boolean(data.draft.pinned)
      setDraft(nextDraft)
      setTagsText(Array.isArray(data.draft.tags) ? data.draft.tags.join(', ') : '')
      setPhase('review')
    } catch (failure) {
      if (!mountedRef.current || reqId !== analyzeSeqRef.current) return
      setError(failure.message)
      setPhase('error')
    }
  }

  useEffect(() => {
    if (startedRef.current) return
    startedRef.current = true
    if (initialSource.value || initialSource.image) analyze(initialSource)
  }, [])

  async function chooseImage(file) {
    try {
      var next = await imageFileSource(file)
      setImage(next.image)
      setFileName(next.title)
      setError('')
    } catch (failure) {
      setError(failure.message)
    }
  }

  async function saveDraft() {
    if (!draft || savingRef.current) return
    if (!String(draft.content || '').trim()) {
      setError(isNote ? '手记内容不能为空' : '提示词正文不能为空')
      return
    }
    savingRef.current = true
    setSaving(true)
    setError('')
    try {
      var data = isNote
        ? await api('/note', {
          note: buildNotePayload({
            title: String(draft.title || '').trim(),
            categoryId: draft.categoryId || '',
            tags: buildTags(tagsText),
            content: draft.content,
            pinned: Boolean(draft.pinned),
          }),
        })
        : await api('/prompt', {
          prompt: {
            title: String(draft.title || '').trim(),
            categoryId: draft.categoryId || '',
            tags: buildTags(tagsText),
            content: draft.content,
          },
        })
      assertApiOk(data, '保存失败', props.onState)
      props.onToast(isNote ? '已记入使用手记' : '已加入飞书云词库')
      props.onClose()
    } catch (failure) {
      setError('保存失败：' + failure.message)
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }
  saveRef.current = saveDraft

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !savingRef.current) props.onClose()
      if (phase === 'review' && (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (saveRef.current) saveRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, props.onClose])

  var source = draft && draft.source ? draft.source : null

  return h('div', { className: 'pv-pro-overlay', onPointerDown: (event) => { if (event.target === event.currentTarget && !saving) props.onClose() } },
    h('section', { className: 'pv-pro-drawer pv-pro-import-drawer', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-import-title', ref: dialogRef },
      h('header', { className: 'pv-pro-dialoghead' },
        h('div', { style: { flex: 1, minWidth: 0 } },
          h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-import-title' }, isNote
            ? '智能整理手记'
            : (initialSource.mode === 'exact' ? '确认保存提示词' : '智能整理提示词')),
          h('div', { className: 'pv-pro-dialognote' }, isNote
            ? '分析内容并提炼可编辑手记草稿'
            : (initialSource.mode === 'exact' ? '正文将原样保存' : '分析内容并生成可编辑草稿'))),
        h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭智能整理', disabled: saving, onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
      h('div', { className: 'pv-pro-drawerbody pv-pro-import-body' },
        (phase === 'input' || phase === 'error') ? h('label', { className: 'pv-pro-field' },
          h('span', { className: 'pv-pro-label' }, '内容或链接'),
          h('textarea', {
            className: 'pv-pro-import-source',
            autoFocus: true,
            placeholder: '粘贴一段文字、网页链接、图片链接或视频链接，也可以拖入图片…',
            value: sourceText,
            onChange: (event) => setSourceText(event.target.value),
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => {
              event.preventDefault()
              var file = event.dataTransfer.files && event.dataTransfer.files[0]
              if (file) chooseImage(file)
            },
          }),
          h('div', { className: 'pv-pro-import-tools' },
            h('input', {
              className: 'pv-pro-import-file',
              ref: fileRef,
              type: 'file',
              accept: 'image/png,image/jpeg,image/webp,image/gif',
              onChange: (event) => {
                var file = event.target.files && event.target.files[0]
                event.target.value = ''
                if (file) chooseImage(file)
              },
            }),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: () => fileRef.current && fileRef.current.click() }, '选择图片'),
            fileName ? h('span', { className: 'pv-pro-hint' }, '已选择：' + fileName) : null,
            image ? h('button', {
              type: 'button',
              className: 'pv-pro-btn text',
              onClick: () => {
                setImage(null)
                setFileName('')
              },
            }, '清除图片') : null,
            h('span', { style: { flex: 1 } }),
            h('button', { type: 'button', className: 'pv-pro-btn primary', onClick: () => analyze() }, '开始整理'))) :
        phase === 'analyzing' ? h('div', { className: 'pv-pro-import-status' },
          h('span', { className: 'pv-pro-import-spinner' }),
          h('span', null, isNote
            ? '正在识别数据源并提炼手记草稿…'
            : (initialSource.mode === 'exact' ? '正在解析完整提示词…' : '正在识别数据源并生成提示词草稿…'))) :
          h('div', { className: 'pv-pro-import-review' },
            h('div', { className: 'pv-pro-label' }, '整理结果'),
            h('div', { className: 'pv-pro-import-source-meta' },
              h('span', null, source ? (source.kind || '数据源') : '数据源'),
              source && source.title ? h('span', null, source.title) : null,
              source && source.url ? h('span', null, source.url) : null),
            source && source.excerpt ? h('div', { className: 'pv-pro-hint' }, source.excerpt + (source.excerpt.length >= 240 ? '…' : '')) : null,
            (draft && draft.warnings || []).map((warning, idx) => h('div', { className: 'pv-pro-import-warning', key: warning + '-' + idx }, warning)),
            h('label', { className: 'pv-pro-field' },
              h('span', { className: 'pv-pro-label' }, '标题'),
              h('input', { className: 'pv-pro-input', value: draft ? draft.title : '', onChange: (event) => setDraft({ ...draft, title: event.target.value }) })),
            h('div', { className: 'pv-pro-fieldrow' },
              h('div', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, isNote ? '目录' : '分组'),
                h(ChoiceSelect, {
                  value: draft ? draft.categoryId || '' : '',
                  options: props.categoryOptions,
                  onChange: (value) => setDraft({ ...draft, categoryId: value }),
                })),
              h('label', { className: 'pv-pro-field' },
                h('span', { className: 'pv-pro-label' }, '标签'),
                h('input', {
                  className: 'pv-pro-input',
                  value: tagsText,
                  placeholder: isNote ? '用逗号分隔，例如：Claude, 编程, 避坑' : '用逗号分隔，例如：文案, 润色',
                  onChange: (event) => setTagsText(event.target.value),
                }))),
            h('label', { className: 'pv-pro-field grow' },
              h('span', { className: 'pv-pro-label' }, isNote ? '手记正文' : '提示词正文'),
              h('textarea', {
                className: 'pv-pro-textarea',
                value: draft ? draft.content : '',
                onChange: (event) => setDraft({ ...draft, content: event.target.value }),
              })),
            isNote ? h('label', { className: 'pv-pro-check' },
              h('input', {
                type: 'checkbox',
                checked: Boolean(draft && draft.pinned),
                onChange: (event) => setDraft({ ...draft, pinned: event.target.checked }),
              }),
              '置顶这条使用手记') : null),
        error ? h('div', { className: 'pv-pro-import-warning' }, error) : null),
      h('footer', { className: 'pv-pro-dialogfoot' },
        h('span', { className: 'grow' }, initialSource.mode === 'exact' ? '正文不会经过 AI 改写' : '确认前不会保存或同步'),
        h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: saving, onClick: props.onClose }, '取消'),
        (phase === 'review' || phase === 'analyzing') ? h('button', {
          type: 'button',
          className: 'pv-pro-btn secondary',
          disabled: phase === 'analyzing',
          onClick: () => analyze(),
        }, phase === 'analyzing' ? '整理中…' : '重新整理') : null,
        phase === 'review' ? h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: saving, onClick: saveDraft }, saving ? '保存中…' : (isNote ? '添加到手记' : '添加到词库')) : null)))
}
