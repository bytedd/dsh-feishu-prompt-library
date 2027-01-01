function LinkModeDialog(props) {
  var info = props.info || {}
  var dialogRef = useDialogFocus()
  var busyRef = useRef(Boolean(props.busy))
  var cancelRef = useRef(props.onCancel)
  busyRef.current = Boolean(props.busy)
  cancelRef.current = props.onCancel

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !busyRef.current && typeof cancelRef.current === 'function') {
        cancelRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  var readable = info.ok !== false && info.readable !== false
  var localKnown = typeof info.localCount === 'number'
  var localCount = Number(info.localCount) || 0
  var localNoteCount = Number(info.localNoteCount) || 0
  var remoteCount = Number(info.remoteCount) || 0
  var remoteNoteCount = Number(info.remoteNoteCount) || 0
  var hasNotes = localNoteCount > 0 || remoteNoteCount > 0
  var canOverwrite = Boolean(readable && info.overwriteAvailable)
  var blockedReason = !readable
    ? (info.message || '远端读取失败')
    : (info.reason || '远端不是标准词库结构')

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget && !props.busy) props.onCancel() } },
    h('section', { className: 'pv-pro-modal pv-pro-confirm pv-pro-linkmode', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-linkmode-title', ref: dialogRef },
      h('div', {
        className: 'pv-pro-confirm-icon',
        style: { color: 'var(--accent)', background: 'var(--accent-pale)' },
      }, h(Icon, { name: 'external', size: 18 })),
      h('h2', { id: 'pv-pro-linkmode-title' }, '关联这张多维表格？'),
      h('div', { className: 'pv-pro-linkmode-counts' },
        h('div', { className: 'pv-pro-linkmode-count' },
          h('b', null, localKnown ? (localCount + ' 条' + (hasNotes ? ' · 手记 ' + localNoteCount + ' 条' : '')) : '未知'),
          h('span', null, '本地词库')),
        h('div', { className: 'pv-pro-linkmode-count' },
          h('b', null, readable ? (remoteCount + ' 条' + (hasNotes ? ' · 手记 ' + remoteNoteCount + ' 条' : '')) : '读取失败'),
          h('span', null, readable ? '远端词库（' + (Number(info.tableCount) || 0) + ' 张数据表）' : '远端词库'))),
      h('div', { className: 'pv-pro-linkmode-option' },
        h('strong', null, '合并'),
        h('span', null, '保留本地内容：远端记录拉回本地，本地记录推送到远端。')),
      h('div', { className: 'pv-pro-linkmode-option' },
        h('strong', null, '用远端覆盖本地'),
        h('span', null, '只改本地：关联后本地词库与远端完全一致。本地独有的内容会先备份再移除，不会向远端写入任何内容，也不改远端结构。')),
      canOverwrite ? null : h('div', { className: 'pv-pro-linkmode-blocked' }, '「用远端覆盖本地」不可用：' + blockedReason + '。本地数据和远端配置都不会改变。'),
      h('div', { className: 'pv-pro-confirm-actions' },
        h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: props.busy, onClick: props.onCancel }, '取消'),
        h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: props.busy, onClick: () => props.onChoose('merge') }, props.busy ? '处理中…' : '合并'),
        h('button', {
          type: 'button',
          className: 'pv-pro-btn danger',
          disabled: props.busy || !canOverwrite,
          title: canOverwrite ? '' : blockedReason,
          onClick: () => props.onChoose('overwrite'),
        }, props.busy ? '处理中…' : '用远端覆盖本地'))))
}

function ConfirmDialog(props) {
  var dialogRef = useDialogFocus()
  var busyRef = useRef(Boolean(props.busy))
  var cancelRef = useRef(props.onCancel)
  busyRef.current = Boolean(props.busy)
  cancelRef.current = props.onCancel

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !busyRef.current && typeof cancelRef.current === 'function') {
        cancelRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget && !props.busy) props.onCancel() } },
    h('section', { className: 'pv-pro-modal pv-pro-confirm', role: 'alertdialog', 'aria-modal': 'true', ref: dialogRef },
      h('div', {
        className: 'pv-pro-confirm-icon',
        style: props.danger === false ? { color: 'var(--accent)', background: 'var(--accent-pale)' } : undefined,
      }, h(Icon, { name: props.danger === false ? 'plus' : 'trash', size: 18 })),
      h('h2', null, props.title),
      h('p', null, props.description),
      h('div', { className: 'pv-pro-confirm-actions' },
        h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: props.busy, onClick: props.onCancel }, '取消'),
        h('button', { type: 'button', className: 'pv-pro-btn ' + (props.danger === false ? 'primary' : 'danger'), disabled: props.busy, onClick: props.onConfirm }, props.busy ? '处理中…' : props.confirmLabel))))
}

function NoticeDialog(props) {
  var dialogRef = useDialogFocus()
  var closeRef = useRef(props.onClose)
  closeRef.current = props.onClose

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && typeof closeRef.current === 'function') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onClose() } },
    h('section', { className: 'pv-pro-modal pv-pro-confirm', role: 'alertdialog', 'aria-modal': 'true', ref: dialogRef },
      h('div', { className: 'pv-pro-confirm-icon' }, h(Icon, { name: 'close', size: 18 })),
      h('h2', null, props.title),
      h('p', null, props.description),
      h('div', { className: 'pv-pro-confirm-actions' },
        h('button', { type: 'button', className: 'pv-pro-btn primary', onClick: props.onClose }, props.confirmLabel || '知道了'))))
}
