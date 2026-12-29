var CAPTURE_DRAFT_VERSION = 1
var CAPTURE_DRAFT_KEYS = {
  prompt: 'feishu-prompt-library:draft:v1:prompt:new',
  note: 'feishu-prompt-library:draft:v1:note:new',
}

function captureDraftStorage() {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null
  } catch (_) {
    return null
  }
}

function normalizeCaptureDraft(kind, value) {
  var source = value || {}
  return {
    title: String(source.title || ''),
    content: String(source.content || ''),
    tags: String(source.tags || ''),
    categoryId: String(source.categoryId || ''),
    pinned: kind === 'note' && Boolean(source.pinned),
    expanded: Boolean(source.expanded),
  }
}

function hasCaptureDraftContent(value) {
  var source = value || {}
  return Boolean(
    String(source.title || '').trim()
    || String(source.content || '').trim()
    || String(source.tags || '').trim()
    || source.pinned,
  )
}

function sameCaptureDraft(kind, left, right) {
  var a = normalizeCaptureDraft(kind, left)
  var b = normalizeCaptureDraft(kind, right)
  return a.title === b.title
    && a.content === b.content
    && a.tags === b.tags
    && a.categoryId === b.categoryId
    && a.pinned === b.pinned
}

function readCaptureDraft(kind) {
  var storage = captureDraftStorage()
  var key = CAPTURE_DRAFT_KEYS[kind]
  if (!storage || !key) return null
  try {
    var raw = storage.getItem(key)
    if (!raw) return null
    var parsed = JSON.parse(raw)
    if (!parsed || parsed.version !== CAPTURE_DRAFT_VERSION || parsed.kind !== kind || !parsed.value || typeof parsed.value !== 'object') return null
    return normalizeCaptureDraft(kind, parsed.value)
  } catch (_) {
    return null
  }
}

function saveCaptureDraft(kind, value) {
  var storage = captureDraftStorage()
  var key = CAPTURE_DRAFT_KEYS[kind]
  if (!storage || !key) return false
  try {
    if (!hasCaptureDraftContent(value)) {
      storage.removeItem(key)
      return true
    }
    storage.setItem(key, JSON.stringify({
      version: CAPTURE_DRAFT_VERSION,
      kind: kind,
      updatedAt: Date.now(),
      value: normalizeCaptureDraft(kind, value),
    }))
    return true
  } catch (_) {
    return false
  }
}

function clearCaptureDraft(kind) {
  var storage = captureDraftStorage()
  var key = CAPTURE_DRAFT_KEYS[kind]
  if (!storage || !key) return false
  try {
    storage.removeItem(key)
    return true
  } catch (_) {
    return false
  }
}

function restoreCaptureCategory(draft, options, fallback) {
  if (!draft) return fallback || ''
  if (!draft.categoryId) return ''
  var found = (options || []).some((option) => option && option.value === draft.categoryId)
  return found ? draft.categoryId : ''
}

function useRestoredCaptureDraft(kind) {
  return useState(() => readCaptureDraft(kind))[0]
}

function useCaptureDraftPersistence(kind, value) {
  var latestRef = useRef(value)
  latestRef.current = value

  useEffect(() => {
    saveCaptureDraft(kind, latestRef.current)
  }, [kind, value.title, value.content, value.tags, value.categoryId, value.pinned, value.expanded])

  useEffect(() => {
    function flush() {
      saveCaptureDraft(kind, latestRef.current)
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [kind])

  return {
    clearIfCurrent(submitted) {
      if (!sameCaptureDraft(kind, latestRef.current, submitted)) return false
      latestRef.current = normalizeCaptureDraft(kind, null)
      clearCaptureDraft(kind)
      return true
    },
  }
}
