import { resolveSource } from './import-sources.js'
import { runAuxiliaryLlmCall } from './llm-utils.js'

const MAX_ANALYSIS_TEXT = 40000

function fallbackDraftTitle(text, fallback, kind) {
  const firstLine = String(text || '').split('\n').map((line) => line.trim()).find(Boolean)
  const defaultTitle = kind === 'note' ? '未命名手记' : '未命名提示词'
  return (firstLine || String(fallback || '').trim() || defaultTitle).slice(0, 30)
}

export function parseDraftJson(output, kind) {
  let text = String(output || '').trim()
  text = text.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end <= start) throw new Error('模型没有返回有效 JSON')
  let value
  try {
    value = JSON.parse(text.slice(start, end + 1))
  } catch (_) {
    throw new Error('模型没有返回有效 JSON')
  }
  if (!value || typeof value !== 'object') throw new Error('模型没有返回有效 JSON')
  if (typeof value.content !== 'string' || !value.content.trim()) {
    throw new Error(kind === 'note' ? '模型返回的手记正文为空' : '模型返回的提示词正文为空')
  }
  return {
    title: typeof value.title === 'string' ? value.title.trim() : '',
    categoryId: typeof value.categoryId === 'string' ? value.categoryId.trim() : '',
    tags: Array.isArray(value.tags)
      ? value.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean)
      : [],
    content: value.content,
  }
}

function buildAnalysisPrompt(resolved, categories, instruction, kind) {
  const categoryList = categories.map((category) => ({
    id: category.id,
    name: category.name,
  }))
  const rules = kind === 'note'
    ? [
      '将下面的数据源整理成一条结构清晰、便于复盘复用的中文 AI 使用手记草稿。',
      '返回严格 JSON，字段必须为 title、categoryId、tags、content。',
      'title 应简明扼要（不超过 20 个字），概括核心经验、技巧或避坑点。',
      'content 应提炼核心结论、适用场景、具体做法或避坑要点，语言精炼、重点突出，保留关键步骤或示例。',
      'tags 提取 1 到 4 个简短关键词标签（不含 # 号）。',
      'categoryId 只能从给定目录中选择；没有合适目录时返回空字符串。',
      '不要输出 Markdown 代码围栏，不要输出 JSON 之外的文字。',
    ]
    : [
      '将下面的数据源整理成一条可复用的中文提示词草稿。',
      '返回严格 JSON，字段必须为 title、categoryId、tags、content。',
      'content 必须包含角色、目标、输入占位符、处理步骤、输出格式和必要约束。',
      'categoryId 只能从给定目录中选择；没有合适目录时返回空字符串。',
      '不要输出 Markdown 代码围栏，不要输出 JSON 之外的文字。',
    ]
  const body = rules.concat([
    '数据源类型：' + resolved.kind,
    '数据源标题：' + String(resolved.title || ''),
    '可用目录：' + JSON.stringify(categoryList),
    instruction ? '额外要求：' + String(instruction) : '',
    '数据源正文：\n' + String(resolved.text || '').slice(0, MAX_ANALYSIS_TEXT),
    resolved.warnings && resolved.warnings.length ? '解析警告：' + resolved.warnings.join('；') : '',
  ]).filter(Boolean).join('\n\n')
  return body
}

export async function analyzeImportSource(input) {
  const kind = input && input.kind === 'note' ? 'note' : 'prompt'
  const source = input && input.source ? input.source : {}
  const categories = Array.isArray(input && input.categories) ? input.categories : []
  const llm = input && input.llm
  const auxiliarySlot = input && input.auxiliarySlot
  const resolved = await resolveSource(source, (input && input.sourceOptions) || {})

  if (source.mode === 'exact') {
    const category = categories.find((item) => item.name === source.categoryName)
    return {
      title: String(source.title || '').trim() || fallbackDraftTitle(resolved.text, resolved.title, kind),
      categoryId: category ? category.id : '',
      tags: Array.isArray(source.tags) ? source.tags : [],
      content: resolved.text,
      warnings: [],
      source: {
        kind: 'text',
        title: resolved.title || '',
        excerpt: String(resolved.text || '').slice(0, 240),
      },
    }
  }

  const requiresImage = resolved.kind === 'image'
  const prompt = buildAnalysisPrompt(resolved, categories, input && input.instruction, kind)
  const content = [{ type: 'text', text: prompt }]
  if (requiresImage && resolved.image) {
    content.push({
      type: 'image',
      source: {
        type: 'base64',
        data: resolved.image.data,
        media_type: resolved.image.mediaType,
      },
    })
  }

  let parsed
  let lastError
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const result = await runAuxiliaryLlmCall({
        llm,
        auxiliarySlot,
        requiresImage,
        messages: [{ role: 'user', content }],
        maxTokens: 1600,
      })
      parsed = parseDraftJson(result.output, kind)
      break
    } catch (error) {
      lastError = error
    }
  }
  if (!parsed) throw lastError || new Error(kind === 'note' ? '生成手记草稿失败' : '生成提示词草稿失败')

  const categoryIds = new Set(categories.map((category) => category.id))
  const maxTitleLen = kind === 'note' ? 80 : 30
  return {
    title: (parsed.title || fallbackDraftTitle(resolved.text, resolved.title, kind)).slice(0, maxTitleLen),
    categoryId: categoryIds.has(parsed.categoryId) ? parsed.categoryId : '',
    tags: parsed.tags,
    content: parsed.content,
    warnings: resolved.warnings || [],
    source: {
      kind: resolved.kind,
      title: resolved.title || '',
      url: resolved.url || '',
      excerpt: String(resolved.text || '').slice(0, 240),
    },
  }
}
