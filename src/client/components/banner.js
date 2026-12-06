function Banner(props) {
  var lark = props.lark || {}
  var remote = props.remote || {}
  var localState = props.localState || 'local-only'
  var discovered = Array.isArray(props.discoveredBases) ? props.discoveredBases : []
  var showDiscovered = Boolean(!remote.linked && lark.installed && lark.loggedIn && discovered.length > 0 && !props.discoveredDismissed)
  var dismissedError = props.dismissedError || ''
  var showError = Boolean(remote.linked && remote.lastError && shouldShowSyncError(remote.lastError, dismissedError))
  if (remote.linked && remote.lastError && !showError) return null
  var error = Boolean(remote.linked && remote.lastError)
  var install = !lark.installed
  var login = lark.installed && !lark.loggedIn
  var unlinked = lark.installed && lark.loggedIn && !remote.linked
  if (lark.checking && !error) return null
  if (!error && !install && !login && !unlinked) return null

  var message = error
    ? '飞书同步失败：' + remote.lastError
    : install
      ? '未检测到飞书 CLI，当前仅保存在本机（暂无远程数据）。'
      : login
        ? '飞书登录已失效，当前仅本地数据，同步已暂停。'
        : showDiscovered
          ? '检测到飞书云端已有同名多维表格「' + discovered[0].title + '」' + (discovered.length > 1 ? '（共 ' + discovered.length + ' 份）' : '') + '，当前' + (localState === 'fresh-empty' ? '仅本地初始化（暂无远程数据）' : '仅本地数据') + '，是否立即同步？'
          : (localState === 'fresh-empty' ? '当前仅本地初始化（暂无远程数据），尚未关联飞书多维表格。' : '当前仅本地数据（暂无远程同步），尚未关联飞书多维表格。')

  return h('div', { className: 'pv-pro-banner' + (error ? ' error' : '') },
    h(Icon, { name: 'warning', size: 14 }),
    h('span', { className: 'grow' }, message),
    install ? h('code', null, INSTALL_COMMAND) : null,
    install ? h('button', { className: 'pv-pro-btn secondary', onClick: async () => {
      var ok = await copyText(INSTALL_COMMAND)
      props.onToast(ok ? '安装命令已复制' : '复制失败，请手动选择命令')
    } }, '复制命令') : null,
    error ? h('button', { className: 'pv-pro-btn secondary', disabled: remote.syncing, onClick: props.onSync }, remote.syncing ? '同步中…' : '重试') : null,
    login ? h('button', { className: 'pv-pro-btn primary', disabled: props.authorizing, onClick: props.onLogin }, props.authorizing ? '获取授权…' : '去授权') : null,
    (install || login) ? h('button', { className: 'pv-pro-btn secondary', onClick: props.onRefresh }, '重新检测') : null,
    showDiscovered ? h('button', { className: 'pv-pro-btn primary', disabled: props.linkingDiscovered, onClick: () => props.onSyncDiscovered && props.onSyncDiscovered(discovered[0].url) }, props.linkingDiscovered ? '同步中…' : '立即同步到本地') : null,
    (unlinked && !showDiscovered) ? h('button', { className: 'pv-pro-btn primary', onClick: props.onSettings }, '关联多维表格') : null,
    h('button', { className: 'pv-pro-btn text', onClick: props.onSettings }, '设置'),
    showDiscovered ? h('button', {
      type: 'button',
      className: 'pv-pro-banner-close',
      title: '暂不提醒',
      'aria-label': '暂不提醒',
      onClick: props.onDismissDiscovered,
    }, h(Icon, { name: 'close', size: 15 })) : null,
    error ? h('button', {
      type: 'button',
      className: 'pv-pro-banner-close',
      title: '关闭错误提示',
      'aria-label': '关闭错误提示',
      onClick: props.onDismissError,
    }, h(Icon, { name: 'close', size: 15 })) : null)
}
