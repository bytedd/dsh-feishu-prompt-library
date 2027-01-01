function ensureStyle() {
  if (typeof document === 'undefined') return
  var el = document.getElementById('pv-pro-style')
  if (!el) {
    el = document.createElement('style')
    el.id = 'pv-pro-style'
    document.head.appendChild(el)
  }
  if (el.textContent !== CSS) el.textContent = CSS
}

async function api(path, body) {
  var options = { method: body === undefined ? 'GET' : 'POST', headers: {} }
  options.headers[CLIENT_REQUEST_HEADER] = '1'
  if (body !== undefined) {
    options.headers['content-type'] = 'application/json'
    options.body = JSON.stringify(body)
  }
  var response = await fetch(API + path, options)
  var data = null
  try { data = await response.json() } catch (_) { data = null }
  if (!response.ok && (!data || data.ok !== false)) {
    throw new Error((data && data.message) || ('HTTP ' + response.status))
  }
  return data || { ok: false, message: '服务返回了空响应' }
}

function assertApiOk(data, fallbackMessage, onState) {
  if (data && data.state && typeof onState === 'function') onState(data.state)
  if (!data || data.ok === false) {
    throw new Error((data && data.message) || fallbackMessage || '操作失败')
  }
  return data
}

function hasSelectableCategories(categoryOptions) {
  var list = Array.isArray(categoryOptions) ? categoryOptions : []
  for (var i = 0; i < list.length; i += 1) {
    if (list[i] && String(list[i].value || '').trim()) return true
  }
  return false
}

function formatAiMetadataFailure(kind, error) {
  var noun = kind === 'note' ? '使用手记' : '提示词'
  var detail = String(error || '').trim()
  return {
    title: 'AI 自动生成标题和分类失败',
    description: '这条' + noun + '已按未设置标题和分类保存。'
      + (detail ? '失败原因：' + detail + '。' : '')
      + '请检查网络连接，或确认 DSH 辅助 AI 模型配置与额度后稍后手动补充。',
  }
}

async function enrichMissingMetadata(kind, payload, categoryOptions) {
  var item = payload || {}
  var needTitle = !String(item.title || '').trim()
  var needCategory = !String(item.categoryId || '').trim() && hasSelectableCategories(categoryOptions)
  if (!needTitle && !needCategory) {
    return {
      title: String(item.title || '').trim(),
      categoryId: String(item.categoryId || '').trim(),
      aiFailed: false,
      aiError: '',
    }
  }
  try {
    var generated = await api('/metadata', {
      kind: kind === 'note' ? 'note' : 'prompt',
      content: item.content,
      needTitle: needTitle,
      needCategory: needCategory,
    })
    if (!generated || generated.ok !== true) {
      return {
        title: String(item.title || '').trim(),
        categoryId: String(item.categoryId || '').trim(),
        aiFailed: true,
        aiError: (generated && (generated.error || generated.message)) || '辅助 AI 模型暂不可用',
      }
    }
    var maxTitleLen = kind === 'note' ? 80 : 30
    return {
      title: needTitle ? String(generated.title || '').trim().slice(0, maxTitleLen) : String(item.title || '').trim(),
      categoryId: needCategory ? String(generated.categoryId || '').trim() : String(item.categoryId || '').trim(),
      aiFailed: false,
      aiError: '',
    }
  } catch (error) {
    return {
      title: String(item.title || '').trim(),
      categoryId: String(item.categoryId || '').trim(),
      aiFailed: true,
      aiError: (error && error.message) ? String(error.message) : '网络异常或服务不可用',
    }
  }
}

var UNCATEGORIZED_ID = '__uncategorized__'

function buildCategoryIdSet(categories) {
  var set = Object.create(null)
  var list = Array.isArray(categories) ? categories : []
  for (var i = 0; i < list.length; i += 1) {
    var id = list[i] && list[i].id
    if (id && id !== 'all' && id !== UNCATEGORIZED_ID) set[id] = true
  }
  return set
}

function isItemUncategorized(item, categoryIdSet) {
  var id = item && item.categoryId ? String(item.categoryId) : ''
  return !id || !categoryIdSet[id]
}

function hasUncategorizedItems(items, categories) {
  var list = Array.isArray(items) ? items : []
  if (!list.length) return false
  var ids = buildCategoryIdSet(categories)
  for (var i = 0; i < list.length; i += 1) {
    if (isItemUncategorized(list[i], ids)) return true
  }
  return false
}

function buildPromptPayload(input) {
  var source = input || {}
  var rawContent = source.content === null || source.content === undefined ? '' : String(source.content)
  return {
    id: source.id || '',
    title: String(source.title || '').trim(),
    content: rawContent,
    categoryId: String(source.categoryId || ''),
    tags: buildTags(source.tags),
  }
}

var INLINE_TAG_IGNORE = {
  include: true, define: true, ifdef: true, ifndef: true, endif: true,
  pragma: true, undef: true, if: true, else: true, elif: true,
}

function extractInlineTags(text) {
  var raw = String(text || '')
  var found = []
  var cleaned = raw
    .split('\n')
    .map(function (line) {
      return line.replace(/(^|[ \t])#([a-zA-Z\u4e00-\u9fff][a-zA-Z0-9\u4e00-\u9fff_-]{0,23})(?=$|[ \t,，、;；])/g, function (match, lead, tag) {
        var lower = tag.toLowerCase()
        if (INLINE_TAG_IGNORE[lower]) return match
        if (/^(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/.test(lower)) return match
        found.push(tag)
        return lead
      }).replace(/[ \t]{2,}/g, ' ').trimEnd()
    })
    .join('\n')
    .trim()
  return {
    content: cleaned || raw.trim(),
    tags: buildTags(found),
  }
}

function buildNotePayload(input) {
  var source = input || {}
  var rawContent = source.content === null || source.content === undefined ? '' : String(source.content)
  return {
    id: source.id || '',
    title: String(source.title || '').trim().slice(0, 80),
    content: rawContent,
    categoryId: String(source.categoryId || ''),
    tags: buildTags(source.tags),
    pinned: Boolean(source.pinned),
  }
}

function buildTags(value) {
  var raw = Array.isArray(value)
    ? value.filter((item) => item !== null && item !== undefined).map((item) => String(item).trim())
    : String(value || '').split(/[,，]/).map((tag) => tag.trim())
  var seen = Object.create(null)
  var unique = []
  for (var i = 0; i < raw.length; i += 1) {
    if (!raw[i] || seen[raw[i]]) continue
    seen[raw[i]] = true
    unique.push(raw[i])
  }
  return unique
}

function shouldCollapseCapture(values) {
  var input = values || {}
  return !String(input.title || '').trim()
    && !String(input.content || '').trim()
    && !String(input.tags || '').trim()
}

function focusableElements(container) {
  if (!container || typeof container.querySelectorAll !== 'function') return []
  return Array.prototype.slice.call(container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
  )).filter((element) => !element.hidden
    && (typeof element.getAttribute !== 'function' || element.getAttribute('aria-hidden') !== 'true'))
}

function trapDialogKey(event, container, activeElement) {
  if (!event || event.key !== 'Tab') return
  var elements = focusableElements(container)
  if (!elements.length) return
  var first = elements[0]
  var last = elements[elements.length - 1]
  if (event.shiftKey && activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && activeElement === last) {
    event.preventDefault()
    first.focus()
  }
}

function useDialogFocus() {
  var ref = useRef(null)
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    var previous = document.activeElement
    var container = ref.current
    if (!container) return undefined
    var timer = setTimeout(() => {
      if (container.contains && container.contains(document.activeElement)) return
      var elements = focusableElements(container)
      if (elements.length) elements[0].focus()
    }, 0)
    function onKey(event) {
      trapDialogKey(event, container, document.activeElement)
    }
    container.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      container.removeEventListener('keydown', onKey)
      if (previous && typeof previous.focus === 'function'
        && (!document.contains || document.contains(previous))) {
        previous.focus()
      }
    }
  }, [])
  return ref
}

function shortcutLabel(platform, key) {
  return (/^Mac|iPhone|iPad|iPod/i.test(String(platform || '')) ? '⌘ ' : 'Ctrl ') + key
}

function currentPlatform() {
  if (typeof navigator === 'undefined') return ''
  var uaData = navigator.userAgentData
  return (uaData && uaData.platform) || navigator.platform || navigator.userAgent || ''
}

function safeExternalUrl(value) {
  try {
    var url = new URL(String(value || ''))
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : ''
  } catch (_) {
    return ''
  }
}

function relativeTime(ts) {
  if (!ts) return ''
  var diff = Date.now() - Number(ts)
  if (!Number.isFinite(diff) || diff < 60000) return '刚刚'
  if (diff < 3600000) return Math.floor(diff / 60000) + ' 分钟前'
  if (diff < 86400000) return Math.floor(diff / 3600000) + ' 小时前'
  if (diff < 2592000000) return Math.floor(diff / 86400000) + ' 天前'
  var date = new Date(ts)
  return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0')
}

function formatCount(value) {
  return String(Number(value) || 0).padStart(2, '0')
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(String(text || ''))
    return true
  } catch (_) {
    try {
      var area = document.createElement('textarea')
      area.value = String(text || '')
      area.setAttribute('readonly', '')
      area.style.position = 'fixed'
      area.style.opacity = '0'
      document.body.appendChild(area)
      area.select()
      var copied = document.execCommand('copy')
      area.remove()
      return copied
    } catch (_fallback) {
      return false
    }
  }
}

function shouldShowSyncError(error, dismissedError) {
  return Boolean(error && error !== dismissedError)
}

function isPluginSurfaceActive(snapshot, doc) {
  var info = snapshot || {}
  var view = doc || {}
  var visible = view.hidden !== true && view.visibilityState !== 'hidden'
  var focused = typeof view.hasFocus !== 'function' || view.hasFocus()
  return info.activePanelId === PANEL_ID && visible && focused
}

var PANEL_OPEN_SYNC_COOLDOWN_MS = 15000

function shouldRunActivitySync(active, activity, now) {
  if (!active || !activity || activity.autoSync === false) return false
  if (activity.linked === false) return false
  if (activity.syncing === true) return false
  if (activity.panelSyncPaused === true) return false
  var current = typeof now === 'number' ? now : Date.now()
  var lastSyncedAt = Number(activity.lastSyncedAt) || 0
  if (lastSyncedAt > 0 && current - lastSyncedAt < PANEL_OPEN_SYNC_COOLDOWN_MS) return false
  return true
}

var SYNC_REASON_LABELS = {
  'manual': '手动同步',
  'panel-open': '打开面板',
  'prompt-save': '保存提示词',
  'prompt-delete': '删除提示词',
  'note-save': '保存使用手记',
  'note-delete': '删除使用手记',
  'note-category-create': '新建手记目录',
  'note-category-rename': '重命名手记目录',
  'note-category-delete': '删除手记目录',
  'category-create': '新建分组',
  'category-rename': '重命名分组',
  'category-delete': '删除分组',
  'link': '关联多维表格',
  'create': '新建多维表格',
  'edit': '本地编辑',
}

function syncReasonLabel(reason) {
  return SYNC_REASON_LABELS[reason] || '同步'
}

function formatSyncTime(ts) {
  if (!ts) return ''
  var date = new Date(Number(ts))
  if (Number.isNaN(date.getTime())) return ''
  var clock = String(date.getHours()).padStart(2, '0') + ':' + String(date.getMinutes()).padStart(2, '0')
  if (date.toDateString() === new Date().toDateString()) return clock
  return String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0') + ' ' + clock
}

function syncChangeLabel(entry) {
  var item = entry || {}
  if (item.ok === false) return item.error || '同步失败'
  if (!item.changed) return '无变化'
  var parts = []
  if (item.recreated) parts.push('重建多维表格')
  if (Number(item.created) > 0) parts.push('远端新建 ' + Number(item.created))
  if (Number(item.updated) > 0) parts.push('远端更新 ' + Number(item.updated))
  if (Number(item.removed) > 0) parts.push('远端删除 ' + Number(item.removed))
  if (Number(item.pulled) > 0) parts.push('本地拉取 ' + Number(item.pulled))
  if (Number(item.deleted) > 0) parts.push('本地移除 ' + Number(item.deleted))
  return parts.length ? '有变化：' + parts.join(' · ') : '有变化'
}

function syncSuccessMessage(result) {
  var created = Number(result && result.created) || 0
  var deleted = Number(result && result.deleted) || 0
  var isNote = Boolean(result && String(result.reason || '').indexOf('note-') === 0)
  var noun = isNote ? '使用手记' : '提示词'
  if (result && result.recreated) {
    return '远程飞书文档已删除，已新建并恢复 ' + created + ' 条' + noun
  }
  if (deleted > 0) return '同步完成，已移除 ' + deleted + ' 条远端已删除' + noun
  if (created > 0) return '远程为空，已从本地恢复 ' + created + ' 条' + noun
  return '同步完成'
}
