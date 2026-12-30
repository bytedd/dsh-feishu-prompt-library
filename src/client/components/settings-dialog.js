function SettingsDialog(props) {
  var state = props.state
  var lark = state.lark || {}
  var remote = state.remote || {}
  var remoteUrl = safeExternalUrl(remote.url)
  var syncEntries = Array.isArray(remote.syncLog) ? remote.syncLog.slice().reverse() : []
  var urlHook = useState(remote.url || '')
  var url = urlHook[0]
  var setUrl = urlHook[1]
  var busyHook = useState('')
  var busy = busyHook[0]
  var setBusy = busyHook[1]
  var confirmNewHook = useState(false)
  var confirmNew = confirmNewHook[0]
  var setConfirmNew = confirmNewHook[1]
  var linkChoiceHook = useState(null)
  var linkChoice = linkChoiceHook[0]
  var setLinkChoice = linkChoiceHook[1]
  var backupDirHook = useState((state.backup && state.backup.dir) || '')
  var backupDir = backupDirHook[0]
  var setBackupDir = backupDirHook[1]
  var snapshotsHook = useState(Array.isArray(props.initialSnapshots) ? props.initialSnapshots : [])
  var snapshots = snapshotsHook[0]
  var setSnapshots = snapshotsHook[1]
  var snapshotsLoadingHook = useState(false)
  var snapshotsLoading = snapshotsLoadingHook[0]
  var setSnapshotsLoading = snapshotsLoadingHook[1]
  var restoreTargetHook = useState(null)
  var restoreTarget = restoreTargetHook[0]
  var setRestoreTarget = restoreTargetHook[1]
  var dialogRef = useDialogFocus()

  async function loadSnapshots() {
    if (typeof props.onListBackups !== 'function') return
    setSnapshotsLoading(true)
    try {
      var result = await props.onListBackups()
      if (result && Array.isArray(result.snapshots)) setSnapshots(result.snapshots)
    } catch (_) {
      /* Snapshot listing is best-effort inside settings. */
    } finally {
      setSnapshotsLoading(false)
    }
  }

  async function run(kind, operation) {
    setBusy(kind)
    try {
      await operation()
    } catch (error) {
      props.onToast(error && error.message ? error.message : '设置失败')
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    setUrl(remote.url || '')
  }, [remote.url])

  useEffect(() => {
    if (state.backup && state.backup.dir) setBackupDir(state.backup.dir)
  }, [state.backup && state.backup.dir])

  useEffect(() => {
    loadSnapshots()
  }, [state.backup && state.backup.dir])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !confirmNew && !linkChoice && !restoreTarget) props.onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmNew, linkChoice, restoreTarget])

  // 关联前先只读探查远端：拿到本地/远端条数，以及「用远端覆盖本地」是否可用。
  async function requestLink() {
    var target = url.trim()
    if (!target) return
    await run('inspect', async () => {
      var info = await props.onInspect(target)
      setLinkChoice({ url: target, info: info || { ok: false, message: '读取远端失败' } })
    })
  }

  function chooseLinkMode(mode) {
    var target = linkChoice
    setLinkChoice(null)
    if (!target) return
    run('link', () => props.onLink(target.url, mode))
  }

  function requestCreate() {
    if (remote.linked) {
      setConfirmNew(true)
      return
    }
    run('create', props.onCreate)
  }

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onClose() } },
    h('section', { className: 'pv-pro-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pv-pro-settings-title', ref: dialogRef },
      h('header', { className: 'pv-pro-dialoghead' },
        h('div', { style: { flex: 1 } }, h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-settings-title' }, '设置')),
        h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭设置', onClick: props.onClose }, h(Icon, { name: 'close', size: 17 }))),
      h('div', { className: 'pv-pro-modalbody' },
        h('section', { className: 'pv-pro-section' },
          h('div', { className: 'pv-pro-sectiontitle' }, '飞书 CLI'),
          h('div', { className: 'pv-pro-hint' }, lark.installed
            ? '已安装 ' + (lark.version || '') + (lark.userName ? '，当前用户：' + lark.userName : '')
            : lark.checking
              ? '正在后台检测飞书 CLI…'
              : '未安装。安装后需要重新检测。'),
          !lark.installed ? h('code', { className: 'pv-pro-code' }, INSTALL_COMMAND) : null,
          !lark.installed ? h('div', { className: 'pv-pro-inline' },
            h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: async () => {
              var ok = await copyText(INSTALL_COMMAND)
              props.onToast(ok ? '安装命令已复制' : '复制失败')
            } }, '复制安装命令'),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: props.onRefresh }, '重新检测')) : null,
          lark.installed && !lark.loggedIn ? h('div', { className: 'pv-pro-inline' },
            h('button', { type: 'button', className: 'pv-pro-btn primary', disabled: busy === 'login', onClick: () => run('login', props.onLogin) }, busy === 'login' ? '获取中…' : '去授权'),
            h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: props.onRefresh }, '我已登录')) : null,
          lark.installed && lark.loggedIn ? h('div', { className: 'pv-pro-hint' }, '登录有效，可以同步。') : null),
        h('section', { className: 'pv-pro-section' },
          h('div', { className: 'pv-pro-sectiontitle' }, '远程多维表格'),
          h('div', { className: 'pv-pro-hint' }, remote.linked
            ? '已关联' + (remote.lastSyncedAt ? '，上次同步 ' + relativeTime(remote.lastSyncedAt) : '') + '。'
            : '未关联。提示词只保存在本机。'),
          remote.linked && remoteUrl ? h('a', { className: 'pv-pro-link', href: remoteUrl, target: '_blank', rel: 'noopener noreferrer' }, remoteUrl) : null,
          h('div', { className: 'pv-pro-inline' },
            h('input', { className: 'pv-pro-input', placeholder: '粘贴多维表格链接（/base/…）', value: url, onChange: (event) => setUrl(event.target.value) }),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn primary',
              disabled: busy === 'link' || busy === 'inspect' || !url.trim(),
              onClick: requestLink,
            }, busy === 'inspect' ? '读取远端中…' : busy === 'link' ? '关联中…' : '关联')),
          h('div', { className: 'pv-pro-inline' },
            h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: busy === 'create', onClick: requestCreate }, busy === 'create' ? '创建并切换中…' : '新建并切换同步表'),
            remote.linked ? h('button', { type: 'button', className: 'pv-pro-btn secondary', disabled: busy === 'sync', onClick: () => run('sync', props.onSync) }, busy === 'sync' ? '同步中…' : '立即同步') : null)),
        h('section', { className: 'pv-pro-section' },
          h('div', { className: 'pv-pro-sectiontitle' }, '同步记录'),
          !remote.linked
            ? h('div', { className: 'pv-pro-hint' }, '关联多维表格后开始记录。')
            : syncEntries.length === 0
              ? h('div', { className: 'pv-pro-hint' }, '还没有同步记录。')
              : h('div', { className: 'pv-pro-synclog', role: 'list' }, syncEntries.map(function (entry, index) {
                return h('div', {
                  key: String(entry.at) + '-' + index,
                  className: 'pv-pro-synclogrow' + (entry.ok === false ? ' error' : ''),
                  role: 'listitem',
                  title: new Date(Number(entry.at)).toLocaleString()
                    + (entry.durationMs ? ' · 耗时 ' + Number(entry.durationMs) + ' ms' : ''),
                },
                  h('span', { className: 'pv-pro-synclogtime' }, formatSyncTime(entry.at)),
                  h('span', { className: 'pv-pro-synclogreason' }, syncReasonLabel(entry.reason)),
                  h('span', { className: 'pv-pro-synclogdetail' }, syncChangeLabel(entry)))
              })),
          remote.linked
            ? h('div', { className: 'pv-pro-hint' }, '共 ' + (Number(remote.syncTotal) || 0) + ' 次同步 · 本地保留 ' + syncEntries.length + ' 条（上限 100）')
            : null),
        h('section', { className: 'pv-pro-section' },
          h('div', { className: 'pv-pro-sectionhead' },
            h('div', { className: 'pv-pro-sectiontitle' }, '灾备快照'),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn text pv-pro-snaprefresh',
              disabled: snapshotsLoading || busy === 'restore',
              onClick: loadSnapshots,
            }, snapshotsLoading ? '刷新中…' : '刷新')),
          h('div', { className: 'pv-pro-hint' }, '发生覆盖或批量删除前自动保留快照，本地与远端各最多滚动保存 3 份。恢复仅覆盖本地，不会自动推送到飞书。'),
          snapshots.length === 0
            ? h('div', { className: 'pv-pro-hint' }, snapshotsLoading ? '正在加载快照…' : '暂无灾备快照。')
            : h('div', { className: 'pv-pro-snaplist', role: 'list' }, snapshots.map(function (snap) {
              var isRemote = snap.kind === 'remote'
              var countText = (Number(snap.promptCount) || 0) + ' 条提示词'
                + (Number(snap.noteCount) > 0 ? ' · ' + Number(snap.noteCount) + ' 条手记' : '')
              return h('div', { key: snap.id, className: 'pv-pro-snaprow', role: 'listitem' },
                h('span', { className: 'pv-pro-snapbadge' + (isRemote ? ' remote' : ' local') }, isRemote ? '远端覆盖前' : '本地覆盖前'),
                h('span', { className: 'pv-pro-snaptime', title: new Date(Number(snap.createdAt)).toLocaleString() }, formatSyncTime(snap.createdAt)),
                h('span', { className: 'pv-pro-snapcount' }, countText),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary pv-pro-snapbtn',
                  disabled: busy === 'restore' || typeof props.onRestoreBackup !== 'function',
                  onClick: () => setRestoreTarget(snap),
                }, '恢复到本地'))
            }))),
        h('section', { className: 'pv-pro-section' },
          h('div', { className: 'pv-pro-sectiontitle' }, '偏好'),
          h('label', { className: 'pv-pro-check' },
            h('input', { type: 'checkbox', checked: Boolean(state.settings.autoSync), onChange: (event) => props.onSettings({ autoSync: event.target.checked }) }),
            '停留在插件页面时自动同步'),
          h('label', { className: 'pv-pro-check' },
            h('input', { type: 'checkbox', checked: state.settings.copyMode === 'title+content', onChange: (event) => props.onSettings({ copyMode: event.target.checked ? 'title+content' : 'content' }) }),
            '复制时包含标题'),
          h('div', { className: 'pv-pro-field' },
            h('span', { className: 'pv-pro-label' }, '备份目录'),
            h('div', { className: 'pv-pro-inline' },
              h('input', {
                className: 'pv-pro-input',
                value: backupDir,
                placeholder: '绝对路径，或 ~/backups',
                onChange: (event) => setBackupDir(event.target.value),
              }),
              h('button', {
                type: 'button',
                className: 'pv-pro-btn primary',
                disabled: busy === 'backup' || !backupDir.trim(),
                onClick: () => run('backup', async () => {
                  const result = await props.onSettings({ backupDir: backupDir.trim() })
                  if (!result || result.ok === false) throw new Error((result && result.message) || '备份目录保存失败')
                  setBackupDir(result.state.backup.dir)
                  props.onToast('备份已迁移到新目录')
                }),
              }, busy === 'backup' ? '迁移中…' : '保存路径')),
            h('div', { className: 'pv-pro-inline' },
              h('button', {
                type: 'button',
                className: 'pv-pro-btn secondary',
                disabled: busy === 'backup' || busy === 'openBackup',
                onClick: () => run('openBackup', async () => {
                  await props.onOpenBackup()
                  props.onToast('已打开备份目录')
                }),
              }, busy === 'openBackup' ? '打开中…' : '打开目录'),
              h('button', {
                type: 'button',
                className: 'pv-pro-btn secondary',
                disabled: busy === 'backup' || busy === 'openBackup',
                onClick: () => run('backup', async () => {
                  const result = await props.onSettings({ backupDir: '' })
                  if (!result || result.ok === false) throw new Error((result && result.message) || '恢复默认失败')
                  setBackupDir(result.state.backup.dir)
                  props.onToast('已恢复默认备份目录')
                }),
              }, '恢复默认'),
              h('span', { className: 'pv-pro-hint' }, '常规备份与灾备快照各最多保留 3 份'))),
          h('div', { className: 'pv-pro-hint' }, '数据位置：~/.dsh/feishu-prompt-library/store.json'))),
    linkChoice ? h(LinkModeDialog, {
      info: linkChoice.info,
      busy: busy === 'link',
      onCancel: () => setLinkChoice(null),
      onChoose: chooseLinkMode,
    }) : null,
    confirmNew ? h(ConfirmDialog, {
      title: '新建并切换同步表？',
      description: '将在飞书中新建一张独立的 Base，把当前本地词库同步过去，并把后续自动同步目标切换到新表。现有远程表不会被删除，但会停止自动同步。',
      confirmLabel: '新建并切换',
      danger: false,
      busy: busy === 'create',
      onCancel: () => setConfirmNew(false),
      onConfirm: () => {
        setConfirmNew(false)
        run('create', props.onCreate)
      },
    }) : null,
    restoreTarget ? h(ConfirmDialog, {
      title: '恢复这份快照到本地？',
      description: '将用这份' + (restoreTarget.kind === 'remote' ? '远端覆盖前' : '本地覆盖前') + '快照（'
        + (Number(restoreTarget.promptCount) || 0) + ' 条提示词'
        + (Number(restoreTarget.noteCount) > 0 ? '、' + Number(restoreTarget.noteCount) + ' 条使用手记' : '')
        + '）替换当前本地词库。恢复前会自动备份当前本地数据，且不会自动推送到飞书，确认无误后再点击「立即同步」。',
      confirmLabel: '确认恢复',
      danger: true,
      busy: busy === 'restore',
      onCancel: () => setRestoreTarget(null),
      onConfirm: () => {
        var target = restoreTarget
        setRestoreTarget(null)
        run('restore', async () => {
          await props.onRestoreBackup(target.id)
          await loadSnapshots()
        })
      },
    }) : null))
}

function LinkModeDialog(props) {
  var info = props.info || {}
  var dialogRef = useDialogFocus()
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') props.onCancel()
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

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onCancel() } },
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
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') props.onCancel()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onCancel() } },
    h('section', { className: 'pv-pro-modal pv-pro-confirm', role: 'alertdialog', 'aria-modal': 'true', ref: dialogRef },
      h('div', {
        className: 'pv-pro-confirm-icon',
        style: props.danger === false ? { color: 'var(--accent)', background: 'var(--accent-pale)' } : undefined,
      }, h(Icon, { name: props.danger === false ? 'plus' : 'trash', size: 18 })),
      h('h2', null, props.title),
      h('p', null, props.description),
      h('div', { className: 'pv-pro-confirm-actions' },
        h('button', { type: 'button', className: 'pv-pro-btn secondary', onClick: props.onCancel }, '取消'),
        h('button', { type: 'button', className: 'pv-pro-btn ' + (props.danger === false ? 'primary' : 'danger'), disabled: props.busy, onClick: props.onConfirm }, props.busy ? '处理中…' : props.confirmLabel))))
}

function NoticeDialog(props) {
  var dialogRef = useDialogFocus()
  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape') props.onClose()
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
