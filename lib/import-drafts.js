import crypto from 'node:crypto'

export const DRAFT_TTL_MS = 10 * 60 * 1000
const MAX_DRAFTS = 8
const drafts = new Map()

function cleanup(now) {
  for (const [id, draft] of drafts) {
    if (now - draft.createdAt >= DRAFT_TTL_MS) drafts.delete(id)
  }
}

export function createDraft(source, mode, now = Date.now(), kind = 'prompt') {
  cleanup(now)
  const draft = {
    id: 'import-' + crypto.randomUUID(),
    kind: kind === 'note' ? 'note' : 'prompt',
    source,
    mode: mode === 'exact' ? 'exact' : 'organize',
    createdAt: now,
  }
  drafts.set(draft.id, draft)
  while (drafts.size > MAX_DRAFTS) drafts.delete(drafts.keys().next().value)
  return draft
}

export function latestDraft(now = Date.now()) {
  cleanup(now)
  let latest = null
  for (const draft of drafts.values()) latest = draft
  return latest
}

export function getDraft(id, now = Date.now()) {
  cleanup(now)
  return drafts.get(String(id || '')) || null
}

export function claimDraft(id, now = Date.now()) {
  const draft = getDraft(id, now)
  if (!draft) return null
  drafts.delete(draft.id)
  return draft
}

export function clearDrafts() {
  drafts.clear()
}

export function pendingSummary(draft) {
  if (!draft) return null
  return {
    id: draft.id,
    mode: draft.mode,
    kind: draft.source && draft.source.kind ? draft.source.kind : 'text',
    createdAt: draft.createdAt,
  }
}

export function parseExactPrompt(raw) {
  const text = String(raw || '').replace(/^\s+/, '')
  const delimiter = /(?:^|\s)---(?=\s|$)/.exec(text)
  let metadata = ''
  let content = text
  if (delimiter) {
    metadata = text.slice(0, delimiter.index)
    content = text.slice(delimiter.index + delimiter[0].length)
    if (content.startsWith('\r\n')) content = content.slice(2)
    else if (/^[ \t\r\n]/.test(content)) content = content.slice(1)
  }

  const fields = {}
  const pattern = /(?:^|\s)(标题|分组|标签)\s*[:：]\s*(.*?)(?=\s+(?:标题|分组|标签)\s*[:：]|\s*$)/g
  let match
  while ((match = pattern.exec(metadata)) !== null) {
    fields[match[1]] = match[2].trim()
  }

  return {
    title: fields['标题'] || '',
    categoryName: fields['分组'] || '',
    tags: String(fields['标签'] || '').split(/[,，]/).map((tag) => tag.trim()).filter(Boolean),
    content,
  }
}
