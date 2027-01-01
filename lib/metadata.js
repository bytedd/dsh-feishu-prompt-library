import { extractJsonObject, runAuxiliaryLlmCall } from './llm-utils.js'

const METADATA_TIMEOUT_MS = 15_000
const MAX_METADATA_CONTENT_CHARS = 2000

export function formatAiError(failure) {
  if (!failure) return 'AI 调用失败'
  if (failure.name === 'AbortError') return 'AI 请求超时'
  const message = String(failure.message || failure).trim()
  return message || 'AI 调用失败'
}

export function cleanGeneratedTitle(raw) {
  return String(raw || '')
    .replace(/[\r\n"“”『』《》]/g, '')
    .replace(/^标题[:：\s]*/, '')
    .replace(/[。！？!?:：；;，,]+$/, '')
    .trim()
    .slice(0, 20)
}

export function parseMetadataJson(output) {
  const value = extractJsonObject(output)
  return {
    title: typeof value.title === 'string' ? cleanGeneratedTitle(value.title) : '',
    categoryId: typeof value.categoryId === 'string' ? value.categoryId.trim() : '',
  }
}

export async function generateMetadata(options = {}) {
  const kind = options.kind === 'note' ? 'note' : 'prompt'
  const text = String(options.content || '').trim().slice(0, MAX_METADATA_CONTENT_CHARS)
  const categories = Array.isArray(options.categories) ? options.categories : []
  const needTitle = Boolean(options.needTitle)
  const needCategory = Boolean(options.needCategory) && categories.length > 0
  if (!needTitle && !needCategory) {
    return { ok: true, title: '', categoryId: '', source: 'skipped', error: '', debug: null }
  }
  if (!text) {
    return { ok: false, title: '', categoryId: '', source: 'failed', error: '正文为空', debug: null }
  }
  const llm = options.llm || null
  const auxiliarySlot = options.auxiliarySlot || null
  const debug = {
    hasLlm: Boolean(llm),
    hasAuxiliarySlot: Boolean(auxiliarySlot),
    stream: Boolean(llm && (typeof llm.prepareCall === 'function' || typeof llm.stream === 'function')),
    providers: null,
    provider: '',
    model: '',
    viaAuxiliary: false,
    error: '',
  }
  if (!llm || (typeof llm.prepareCall !== 'function' && typeof llm.stream !== 'function')) {
    debug.error = '没有可用的 DSH 模型'
    return { ok: false, title: '', categoryId: '', source: 'failed', error: debug.error, debug }
  }

  const categoryList = categories.map((item) => ({ id: item.id, name: item.name }))
  const targetLabel = kind === 'note' ? 'AI 使用手记' : '提示词'
  const rules = [
    '根据下面这段' + targetLabel + '生成元数据，返回严格 JSON，不要输出 Markdown 代码围栏或 JSON 之外的文字。',
    needTitle ? '字段 title：不超过 12 个汉字的简洁中文标题，不要引号、不要句号。' : '字段 title：返回空字符串 ""。',
    needCategory
      ? '字段 categoryId：只能从给定目录列表的 id 中选择最匹配的一项；如果没有合适目录，返回空字符串 ""。'
      : '字段 categoryId：返回空字符串 ""。',
    needCategory ? '可用目录：' + JSON.stringify(categoryList) : '',
    targetLabel + '正文：\n' + text,
  ].filter(Boolean).join('\n\n')

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), METADATA_TIMEOUT_MS)
  const seen = []
  let output = ''
  try {
    const result = await runAuxiliaryLlmCall({
      llm,
      auxiliarySlot,
      messages: [{ role: 'user', content: [{ type: 'text', text: rules }] }],
      maxTokens: 400,
      signal: controller.signal,
      fallbackModel: 'deepseek-flash',
      maxChars: 600,
      seenTypes: seen,
    })
    output = result.output
    debug.providers = result.providers
    debug.models = result.models
    debug.provider = result.provider
    debug.model = result.model
    debug.viaAuxiliary = result.viaAuxiliary
    const parsed = parseMetadataJson(output)
    const validCategoryIds = new Set(categories.map((item) => item.id))
    const title = needTitle ? parsed.title : ''
    const categoryId = needCategory && validCategoryIds.has(parsed.categoryId) ? parsed.categoryId : ''
    if (needTitle && !title) throw new Error('AI 未返回有效标题')
    return { ok: true, title, categoryId, source: 'ai', error: '', debug }
  } catch (failure) {
    debug.error = formatAiError(failure)
    return { ok: false, title: '', categoryId: '', source: 'failed', error: debug.error, debug }
  } finally {
    debug.chunks = seen
    debug.output = output.slice(0, 120)
    clearTimeout(timer)
  }
}
