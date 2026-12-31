function formatDuration(ms) {
  var value = Number(ms) || 0
  if (value <= 0) return ''
  if (value < 1000) return value + 'ms'
  return (value / 1000).toFixed(1) + 's'
}

function SettingsDialog(props) {
  var state = props.state || {}
  var lark = state.lark || {}
  var remote = state.remote || {}
  var settings = state.settings || {}
  var backup = state.backup || {}
  var remoteUrl = safeExternalUrl(remote.url)
  var syncEntries = Array.isArray(remote.syncLog) ? remote.syncLog.slice().reverse() : []
  var urlHook = useState('')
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
  var backupDirHook = useState(backup.dir || '')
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
  var activeSectionHook = useState('sync')
  var activeSection = activeSectionHook[0]
  var setActiveSection = activeSectionHook[1]
  var logFilterHook = useState('all')
  var logFilter = logFilterHook[0]
  var setLogFilter = logFilterHook[1]
  var dialogRef = useDialogFocus()
  var contentRef = useRef(null)
  var sectionRefs = useRef({})

  var currentBackupDir = String(backup.dir || '')
  var backupDirDirty = backupDir.trim() !== currentBackupDir
  var backupConfigured = backup.configured !== false
  var promptCount = Array.isArray(state.prompts) ? state.prompts.length : 0
  var noteCount = Array.isArray(state.notes) ? state.notes.length : 0

  var changedCount = useMemo(() => {
    var count = 0
    for (var i = 0; i < syncEntries.length; i += 1) {
      if (syncEntries[i] && syncEntries[i].ok !== false && syncEntries[i].changed) count += 1
    }
    return count
  }, [syncEntries])

  var errorCount = useMemo(() => {
    var count = 0
    for (var i = 0; i < syncEntries.length; i += 1) {
      if (syncEntries[i] && syncEntries[i].ok === false) count += 1
    }
    return count
  }, [syncEntries])

  var filteredEntries = useMemo(() => {
    if (logFilter === 'changed') {
      return syncEntries.filter((entry) => entry && entry.ok !== false && entry.changed)
    }
    if (logFilter === 'error') {
      return syncEntries.filter((entry) => entry && entry.ok === false)
    }
    return syncEntries
  }, [syncEntries, logFilter])

  var localSnapCount = useMemo(() => snapshots.filter((s) => s && s.kind !== 'remote').length, [snapshots])
  var remoteSnapCount = useMemo(() => snapshots.filter((s) => s && s.kind === 'remote').length, [snapshots])

  var syncStatus = useMemo(() => {
    if (!lark.installed) {
      return {
        tone: lark.checking ? 'warn' : 'idle',
        label: lark.checking ? '检测飞书 CLI 中…' : '未安装飞书 CLI',
      }
    }
    if (!lark.loggedIn) {
      return { tone: 'warn', label: '等待飞书授权' }
    }
    if (!remote.linked) {
      return { tone: 'idle', label: '仅本地模式' }
    }
    if (remote.lastError) {
      return { tone: 'error', label: '同步异常' }
    }
    if (remote.syncing || busy === 'sync') {
      return { tone: 'warn', label: '正在同步…' }
    }
    return {
      tone: 'ok',
      label: remote.lastSyncedAt ? '已连接 · ' + relativeTime(remote.lastSyncedAt) + '同步' : '已连接飞书',
    }
  }, [lark.installed, lark.checking, lark.loggedIn, remote.linked, remote.lastError, remote.syncing, remote.lastSyncedAt, busy])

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
      if (typeof props.onToast === 'function') {
        props.onToast(error && error.message ? error.message : '设置失败')
      }
    } finally {
      setBusy('')
    }
  }

  useEffect(() => {
    if (backup.dir) setBackupDir(backup.dir)
  }, [backup.dir])

  useEffect(() => {
    loadSnapshots()
  }, [backup.dir])

  useEffect(() => {
    function onKey(event) {
      if (event.key === 'Escape' && !confirmNew && !linkChoice && !restoreTarget) props.onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [confirmNew, linkChoice, restoreTarget])

  // 关联前先只读探查远端：拿到本地/远端条数，以及「用远端覆盖本地」是否可用。
  async function requestLink(overrideUrl) {
    var target = String(overrideUrl !== undefined ? overrideUrl : url).trim()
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
    run('link', async () => {
      await props.onLink(target.url, mode)
      setUrl('')
    })
  }

  function requestCreate() {
    if (remote.linked) {
      setConfirmNew(true)
      return
    }
    run('create', props.onCreate)
  }

  function saveBackupPath() {
    var trimmed = backupDir.trim()
    if (!trimmed || !backupDirDirty || busy === 'backup') return
    run('backup', async () => {
      var result = await props.onSettings({ backupDir: trimmed })
      if (!result || result.ok === false) throw new Error((result && result.message) || '备份目录保存失败')
      if (result.state && result.state.backup && result.state.backup.dir) {
        setBackupDir(result.state.backup.dir)
      }
      props.onToast('备份已迁移到新目录')
    })
  }

  function scrollToSection(sectionId) {
    setActiveSection(sectionId)
    var node = sectionRefs.current && sectionRefs.current[sectionId]
    if (node && typeof node.scrollIntoView === 'function') {
      node.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  function handleContentScroll() {
    var container = contentRef.current
    if (!container) return
    var order = ['sync', 'logs', 'backup', 'prefs']
    var containerTop = container.getBoundingClientRect().top
    var current = order[0]
    for (var i = 0; i < order.length; i += 1) {
      var el = sectionRefs.current[order[i]]
      if (!el) continue
      if (el.getBoundingClientRect().top - containerTop <= 48) {
        current = order[i]
      }
    }
    if (container.scrollTop + container.clientHeight >= container.scrollHeight - 12) {
      current = order[order.length - 1]
    }
    setActiveSection(current)
  }

  var navItems = [
    { id: 'sync', label: '云端同步', icon: 'cloud', dot: syncStatus.tone },
    { id: 'logs', label: '同步记录', icon: 'clock', badge: remote.linked && syncEntries.length > 0 ? String(syncEntries.length) : '' },
    { id: 'backup', label: '备份与灾备', icon: 'shield', badge: snapshots.length > 0 ? String(snapshots.length) : '' },
    { id: 'prefs', label: '通用偏好', icon: 'sliders' },
  ]

  var storeFilePath = '~/.dsh/feishu-prompt-library/store.json'

  return h('div', { className: 'pv-pro-modalwrap', onPointerDown: (event) => { if (event.target === event.currentTarget) props.onClose() } },
    h('section', {
      className: 'pv-pro-modal pv-pro-settings-modal',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'pv-pro-settings-title',
      ref: dialogRef,
    },
    h('header', { className: 'pv-pro-dialoghead' },
      h('div', { style: { flex: 1, minWidth: 0 } },
        h('div', { className: 'pv-pro-dialogtitle', id: 'pv-pro-settings-title' }, '设置'),
        h('div', { className: 'pv-pro-dialognote' }, '飞书同步连接、记录、灾备快照与本地偏好')),
      h('div', { className: 'pv-pro-settings-headmeta' },
        h('span', { className: 'pv-pro-settings-pill ' + syncStatus.tone },
          h('span', { className: 'pv-pro-settings-navdot ' + syncStatus.tone }),
          syncStatus.label),
        h('button', { type: 'button', className: 'pv-pro-iconbtn', title: '关闭', 'aria-label': '关闭设置', onClick: props.onClose }, h(Icon, { name: 'close', size: 17 })))),
    h('div', { className: 'pv-pro-settings-shell' },
      h('nav', { className: 'pv-pro-settings-nav', 'aria-label': '设置分组' },
        navItems.map((item) => h('button', {
          key: item.id,
          type: 'button',
          className: 'pv-pro-settings-navitem' + (activeSection === item.id ? ' active' : ''),
          'aria-current': activeSection === item.id ? 'location' : undefined,
          onClick: () => scrollToSection(item.id),
        },
        h(Icon, { name: item.icon, size: 15 }),
        h('span', { className: 'pv-pro-settings-navlabel' }, item.label),
        item.dot ? h('span', { className: 'pv-pro-settings-navdot ' + item.dot }) : null,
        item.badge ? h('span', { className: 'pv-pro-settings-navbadge' }, item.badge) : null)),
        h('div', { className: 'pv-pro-settings-navfoot' },
          h('span', { className: 'pv-pro-settings-statlabel' }, '本地词库'),
          h('span', { className: 'pv-pro-settings-stats' }, promptCount + ' 条提示词 · ' + noteCount + ' 条手记'))),
      h('div', {
        className: 'pv-pro-settings-content',
        ref: contentRef,
        onScroll: handleContentScroll,
      },
      /* ---- Section 1: 云端同步 ---- */
      h('section', {
        className: 'pv-pro-settings-group',
        id: 'pv-settings-sync',
        ref: (el) => { sectionRefs.current.sync = el },
      },
      h('div', { className: 'pv-pro-settings-grouphead' },
        h('div', { className: 'pv-pro-settings-grouptitle' },
          h(Icon, { name: 'cloud', size: 15 }),
          '云端同步')),
      h('div', { className: 'pv-pro-settings-card' },
        /* Block 1: 飞书 CLI 环境 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-settings-row' },
            h('div', { className: 'pv-pro-settings-rowcopy' },
              h('div', { className: 'pv-pro-settings-rowtitle' },
                h(Icon, { name: 'terminal', size: 14 }),
                '飞书 CLI',
                h('span', {
                  className: 'pv-pro-settings-tag ' + (lark.installed
                    ? (lark.loggedIn ? 'ok' : 'warn')
                    : (lark.checking ? '' : 'warn')),
                }, lark.installed
                  ? (lark.loggedIn ? '已授权' : '未登录')
                  : (lark.checking ? '检测中…' : '未安装')),
                lark.installed && lark.version
                  ? h('span', { className: 'pv-pro-settings-tag mono' }, lark.version)
                  : null,
                lark.installed && lark.userName
                  ? h('span', { className: 'pv-pro-settings-tag' }, lark.userName)
                  : null),
              h('div', { className: 'pv-pro-settings-rowdesc' }, lark.installed
                ? (lark.loggedIn
                  ? 'CLI 登录状态正常，支持双向同步飞书多维表格。'
                  : '请先完成飞书账号授权，授权后点击「我已登录」。')
                : (lark.checking
                  ? '正在后台检测飞书 CLI 环境…'
                  : '未检测到 lark-cli，请先安装后再重新检测。'))),
            h('div', { className: 'pv-pro-inline' },
              lark.installed && !lark.loggedIn
                ? h('button', {
                  type: 'button',
                  className: 'pv-pro-btn primary',
                  disabled: busy === 'login',
                  onClick: () => run('login', props.onLogin),
                }, busy === 'login' ? '获取中…' : '去授权')
                : null,
              lark.installed && !lark.loggedIn
                ? h('button', {
                  type: 'button',
                  className: 'pv-pro-btn secondary',
                  disabled: busy === 'refresh',
                  onClick: () => run('refresh', props.onRefresh),
                }, '我已登录')
                : null,
              (!lark.installed || lark.loggedIn)
                ? h('button', {
                  type: 'button',
                  className: 'pv-pro-settings-mini ghost',
                  disabled: busy === 'refresh' || typeof props.onRefresh !== 'function',
                  onClick: () => run('refresh', props.onRefresh),
                  title: '重新检测飞书 CLI 与登录状态',
                }, h(Icon, { name: 'refresh', size: 13 }), busy === 'refresh' ? '检测中…' : '重新检测')
                : null)),
          !lark.installed
            ? h('div', { className: 'pv-pro-settings-cmdbar' },
              h('code', null, INSTALL_COMMAND),
              h('button', {
                type: 'button',
                className: 'pv-pro-settings-mini',
                onClick: async () => {
                  var ok = await copyText(INSTALL_COMMAND)
                  props.onToast(ok ? '安装命令已复制' : '复制失败')
                },
              }, h(Icon, { name: 'copy', size: 12 }), '复制安装命令'))
            : null),

        /* Block 2: 远程多维表格 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-settings-row' },
            h('div', { className: 'pv-pro-settings-rowcopy' },
              h('div', { className: 'pv-pro-settings-rowtitle' },
                '远程多维表格',
                h('span', {
                  className: 'pv-pro-settings-tag ' + (!remote.linked
                    ? ''
                    : (remote.lastError ? 'error' : (remote.syncing ? 'warn' : 'ok'))),
                }, !remote.linked ? '未关联' : (remote.lastError ? '同步异常' : (remote.syncing ? '同步中…' : '已关联')))),
              h('div', {
                className: 'pv-pro-settings-rowdesc',
                title: remote.lastSyncedAt ? new Date(Number(remote.lastSyncedAt)).toLocaleString() : '',
              }, remote.linked
                ? (remote.lastSyncedAt ? '上次同步 ' + relativeTime(remote.lastSyncedAt) + (settings.autoSync ? '，自动同步已开启。' : '，自动同步已关闭。') : '已关联，尚未完成首次同步。')
                : '尚未关联多维表格，提示词与手记目前仅保存在本机。')),
            remote.linked
              ? h('button', {
                type: 'button',
                className: 'pv-pro-btn primary',
                disabled: busy === 'sync' || Boolean(remote.syncing),
                onClick: () => run('sync', props.onSync),
              },
              h('span', { className: (busy === 'sync' || remote.syncing) ? 'pv-pro-spin' : '' }, h(Icon, { name: 'refresh', size: 14 })),
              (busy === 'sync' || remote.syncing) ? '同步中…' : '立即同步')
              : null),
          remote.linked && remote.lastError
            ? h('div', { className: 'pv-pro-settings-alert', role: 'alert' },
              h(Icon, { name: 'warning', size: 14 }),
              h('span', null, '最近一次同步失败：' + remote.lastError))
            : null,
          remote.linked && remoteUrl
            ? h('div', { className: 'pv-pro-settings-basebar' },
              h(Icon, { name: 'link', size: 14 }),
              h('a', {
                className: 'pv-pro-settings-baseurl',
                href: remoteUrl,
                target: '_blank',
                rel: 'noopener noreferrer',
                title: remoteUrl,
              }, remoteUrl),
              h('div', { className: 'pv-pro-settings-baseactions' },
                h('a', {
                  className: 'pv-pro-settings-mini',
                  href: remoteUrl,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                }, h(Icon, { name: 'external', size: 12 }), '打开'),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-settings-mini',
                  onClick: async () => {
                    var ok = await copyText(remoteUrl)
                    props.onToast(ok ? '已复制多维表格链接' : '复制失败')
                  },
                }, h(Icon, { name: 'copy', size: 12 }), '复制'),
                h('button', {
                  type: 'button',
                  className: 'pv-pro-settings-mini ghost',
                  disabled: busy === 'inspect' || busy === 'link',
                  title: '重新探查当前多维表格，可选择合并或用远端覆盖本地',
                  onClick: () => requestLink(remote.url),
                }, busy === 'inspect' ? '读取中…' : '重新关联')))
            : null),

        /* Block 3: 关联或新建同步表 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-settings-subhead' },
            h('span', { className: 'pv-pro-settings-sublabel' }, remote.linked ? '切换至其他多维表格' : '关联已有飞书多维表格')),
          h('div', { className: 'pv-pro-inline' },
            h('input', {
              className: 'pv-pro-input',
              placeholder: remote.linked ? '粘贴新的多维表格链接（/base/…）' : '粘贴多维表格链接（/base/…）',
              value: url,
              onChange: (event) => setUrl(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter' && url.trim() && busy !== 'link' && busy !== 'inspect') {
                  event.preventDefault()
                  requestLink()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn ' + (url.trim() ? 'primary' : 'secondary'),
              disabled: busy === 'link' || busy === 'inspect' || !url.trim(),
              onClick: () => requestLink(),
            }, busy === 'inspect' ? '读取远端中…' : busy === 'link' ? '关联中…' : '关联')),
          h('div', { className: 'pv-pro-settings-row' },
            h('div', { className: 'pv-pro-settings-rowcopy' },
              h('div', { className: 'pv-pro-settings-rowdesc' }, remote.linked
                ? '在飞书中另建独立词库表，原表不受影响，仅切换同步目标。'
                : '还没有现成的多维表格？可一键在飞书中新建并完成首次同步。')),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn secondary',
              disabled: busy === 'create',
              onClick: requestCreate,
            }, h(Icon, { name: 'plus', size: 13 }), busy === 'create' ? '创建并切换中…' : '新建并切换同步表'))))),

      /* ---- Section 2: 同步记录 ---- */
      h('section', {
        className: 'pv-pro-settings-group',
        id: 'pv-settings-logs',
        ref: (el) => { sectionRefs.current.logs = el },
      },
      h('div', { className: 'pv-pro-settings-grouphead' },
        h('div', { className: 'pv-pro-settings-grouptitle' },
          h(Icon, { name: 'clock', size: 15 }),
          '同步记录'),
        remote.linked && syncEntries.length > 0
          ? h('div', { className: 'pv-pro-settings-seg', role: 'tablist', 'aria-label': '筛选同步记录' },
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': logFilter === 'all' ? 'true' : 'false',
              className: 'pv-pro-settings-segbtn' + (logFilter === 'all' ? ' active' : ''),
              onClick: () => setLogFilter('all'),
            }, '全部 ' + syncEntries.length),
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': logFilter === 'changed' ? 'true' : 'false',
              className: 'pv-pro-settings-segbtn' + (logFilter === 'changed' ? ' active' : ''),
              onClick: () => setLogFilter('changed'),
            }, '有变化' + (changedCount > 0 ? ' ' + changedCount : '')),
            h('button', {
              type: 'button',
              role: 'tab',
              'aria-selected': logFilter === 'error' ? 'true' : 'false',
              className: 'pv-pro-settings-segbtn' + (logFilter === 'error' ? ' active' : ''),
              onClick: () => setLogFilter('error'),
            }, '异常' + (errorCount > 0 ? ' ' + errorCount : '')))
          : null),
      h('div', { className: 'pv-pro-settings-card' },
        !remote.linked
          ? h('div', { className: 'pv-pro-settings-block' },
            h('div', { className: 'pv-pro-settings-empty' },
              h(Icon, { name: 'clock', size: 15 }),
              '关联多维表格后开始记录同步详情。'))
          : syncEntries.length === 0
            ? h('div', { className: 'pv-pro-settings-block' },
              h('div', { className: 'pv-pro-settings-empty' },
                h(Icon, { name: 'clock', size: 15 }),
                '还没有同步记录。'))
            : filteredEntries.length === 0
              ? h('div', { className: 'pv-pro-settings-block' },
                h('div', { className: 'pv-pro-settings-empty' },
                  h(Icon, { name: 'clock', size: 15 }),
                  logFilter === 'error' ? '没有失败记录，同步状态良好。' : '当前筛选条件下暂无记录。'))
              : h('div', { className: 'pv-pro-synclog', role: 'list' }, filteredEntries.map(function (entry, index) {
                var isError = entry.ok === false
                var isChanged = !isError && Boolean(entry.changed)
                var durationText = formatDuration(entry.durationMs)
                return h('div', {
                  key: String(entry.at) + '-' + index,
                  className: 'pv-pro-synclogrow' + (isError ? ' error' : (isChanged ? ' changed' : '')),
                  role: 'listitem',
                  title: new Date(Number(entry.at)).toLocaleString()
                    + (entry.durationMs ? ' · 耗时 ' + Number(entry.durationMs) + ' ms' : ''),
                },
                h('span', { className: 'pv-pro-synclogdot' + (isError ? ' error' : (isChanged ? ' changed' : '')) }),
                h('span', { className: 'pv-pro-synclogtime' }, formatSyncTime(entry.at)),
                h('span', { className: 'pv-pro-synclogreason' }, syncReasonLabel(entry.reason)),
                h('span', { className: 'pv-pro-synclogdetail' }, syncChangeLabel(entry)),
                durationText ? h('span', { className: 'pv-pro-synclogdur' }, durationText) : null)
              })),
        remote.linked
          ? h('div', { className: 'pv-pro-settings-cardfoot' },
            h('span', { className: 'pv-pro-hint' }, '共 ' + (Number(remote.syncTotal) || 0) + ' 次同步 · 本地保留 ' + syncEntries.length + ' 条（上限 100）'))
          : null)),

      /* ---- Section 3: 备份与灾备 ---- */
      h('section', {
        className: 'pv-pro-settings-group',
        id: 'pv-settings-backup',
        ref: (el) => { sectionRefs.current.backup = el },
      },
      h('div', { className: 'pv-pro-settings-grouphead' },
        h('div', { className: 'pv-pro-settings-grouptitle' },
          h(Icon, { name: 'shield', size: 15 }),
          '备份与灾备')),
      h('div', { className: 'pv-pro-settings-card' },
        /* Block 1: 灾备快照 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-sectionhead' },
            h('div', { className: 'pv-pro-settings-rowtitle' },
              '灾备快照',
              h('span', { className: 'pv-pro-settings-tag' },
                snapshots.length > 0
                  ? ('本地 ' + localSnapCount + '/3 · 远端 ' + remoteSnapCount + '/3')
                  : '本地/远端各最多 3 份')),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn text pv-pro-snaprefresh',
              disabled: snapshotsLoading || busy === 'restore',
              onClick: loadSnapshots,
            },
            h('span', { className: snapshotsLoading ? 'pv-pro-spin' : '' }, h(Icon, { name: 'refresh', size: 12 })),
            snapshotsLoading ? '刷新中…' : '刷新')),
          h('div', { className: 'pv-pro-settings-rowdesc' }, '发生覆盖或批量删除前自动保留快照。恢复仅覆盖本地数据，不会自动推送到飞书，确认无误后再手动同步。'),
          snapshots.length === 0
            ? h('div', { className: 'pv-pro-settings-empty' },
              h(Icon, { name: 'shield', size: 15 }),
              snapshotsLoading ? '正在加载快照…' : '暂无灾备快照。')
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

        /* Block 2: 备份目录 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-sectionhead' },
            h('div', { className: 'pv-pro-settings-rowtitle' },
              '备份目录',
              h('span', { className: 'pv-pro-settings-tag' + (backupConfigured ? ' ok' : '') },
                backupConfigured ? '自定义目录' : '默认目录')),
            h('span', { className: 'pv-pro-hint' }, '常规备份与灾备快照各最多保留 3 份')),
          h('div', { className: 'pv-pro-inline' },
            h('input', {
              className: 'pv-pro-input pv-pro-settings-mono',
              value: backupDir,
              placeholder: '绝对路径，或 ~/backups',
              onChange: (event) => setBackupDir(event.target.value),
              onKeyDown: (event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  saveBackupPath()
                }
              },
            }),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn ' + (backupDirDirty ? 'primary' : 'secondary'),
              disabled: busy === 'backup' || !backupDir.trim() || !backupDirDirty,
              onClick: saveBackupPath,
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
            }, h(Icon, { name: 'folder', size: 13 }), busy === 'openBackup' ? '打开中…' : '打开目录'),
            h('button', {
              type: 'button',
              className: 'pv-pro-btn secondary',
              disabled: busy === 'backup' || busy === 'openBackup' || (!backupConfigured && !backupDirDirty),
              onClick: () => run('backup', async () => {
                var result = await props.onSettings({ backupDir: '' })
                if (!result || result.ok === false) throw new Error((result && result.message) || '恢复默认失败')
                if (result.state && result.state.backup && result.state.backup.dir) {
                  setBackupDir(result.state.backup.dir)
                }
                props.onToast('已恢复默认备份目录')
              }),
            }, '恢复默认'))),

        /* Block 3: 本地数据位置 */
        h('div', { className: 'pv-pro-settings-block' },
          h('div', { className: 'pv-pro-settings-subhead' },
            h('span', { className: 'pv-pro-settings-sublabel' }, '本地数据文件')),
          h('div', { className: 'pv-pro-settings-pathrow' },
            h('span', { className: 'pv-pro-settings-path', title: storeFilePath }, storeFilePath),
            h('button', {
              type: 'button',
              className: 'pv-pro-settings-mini',
              onClick: async () => {
                var ok = await copyText(storeFilePath)
                props.onToast(ok ? '已复制数据文件路径' : '复制失败')
              },
            }, h(Icon, { name: 'copy', size: 12 }), '复制路径'))))),

      /* ---- Section 4: 通用偏好 ---- */
      h('section', {
        className: 'pv-pro-settings-group',
        id: 'pv-settings-prefs',
        ref: (el) => { sectionRefs.current.prefs = el },
      },
      h('div', { className: 'pv-pro-settings-grouphead' },
        h('div', { className: 'pv-pro-settings-grouptitle' },
          h(Icon, { name: 'sliders', size: 15 }),
          '通用偏好')),
      h('div', { className: 'pv-pro-settings-card' },
        h('label', { className: 'pv-pro-settings-toggle' },
          h('div', { className: 'pv-pro-settings-rowcopy' },
            h('div', { className: 'pv-pro-settings-rowtitle' }, '本地与远端自动同步'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '统一控制以下双向同步时机，保存后立即生效。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '远端变更：打开或切回词库、窗口重新获得焦点、页面重新可见时检查（面板触发有 15 秒冷却时间）。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '提示词：新建、编辑、快速收藏、导入确认、手记转提示词、删除。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '使用手记：新建、编辑、快速记录、命令记录、导入确认、置顶或取消置顶、删除。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '目录：提示词目录新建、重命名、删除；手记目录重命名或删除且影响已有手记。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '后台：合并连续编辑、自动同步期间发生的后续变更，以及检测到远端表丢失后的自动恢复。'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, '关闭后，本地仍正常保存，待执行的自动同步会取消，进行中的同步会完成。立即同步、合并关联和新建同步表仍可主动同步。')),
          h('span', { className: 'pv-pro-switch' },
            h('input', {
              type: 'checkbox',
              role: 'switch',
              checked: Boolean(settings.autoSync),
              'aria-label': '本地与远端自动同步',
              disabled: Boolean(busy),
              onChange: (event) => {
                var checked = event.target.checked
                return run('autoSync', () => props.onSettings({ autoSync: checked }))
              },
            }),
            h('span', { className: 'pv-pro-switch-track', 'aria-hidden': 'true' }))),
        h('label', { className: 'pv-pro-settings-toggle' },
          h('div', { className: 'pv-pro-settings-rowcopy' },
            h('div', { className: 'pv-pro-settings-rowtitle' }, '复制时包含标题'),
            h('div', { className: 'pv-pro-settings-rowdesc' }, settings.copyMode === 'title+content'
              ? '当前模式：点击卡片「复制」时将标题与正文合并复制。'
              : '当前模式：点击卡片「复制」时仅复制提示词正文。')),
          h('span', { className: 'pv-pro-switch' },
            h('input', {
              type: 'checkbox',
              role: 'switch',
              checked: settings.copyMode === 'title+content',
              onChange: (event) => props.onSettings({ copyMode: event.target.checked ? 'title+content' : 'content' }),
            }),
            h('span', { className: 'pv-pro-switch-track', 'aria-hidden': 'true' }))))))),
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
