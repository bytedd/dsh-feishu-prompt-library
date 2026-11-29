import { resolveSource } from './import-sources.js'

const MAX_ANALYSIS_TEXT = 40000

export function parseDraftJson(output) {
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
  if (typeof value.content !== 'string' || !value.content.trim()) throw new Error('模型返回的提示词正文为空')
  return {
    title: typeof value.title === 'string' ? value.title.trim() : '',
    categoryId: typeof value.categoryId === 'string' ? value.categoryId.trim() : '',
    tags: Array.isArray(value.tags)
      ? value.tags.filter((tag) => typeof tag === 'string').map((tag) => tag.trim()).filter(Boolean)
      : [],
    content: value.content,
  }
}

function supportsImages(model) {
  if (!model || typeof model !== 'object') return false
  const values = [
    model.input,
    model.inputs,
    model.modalities,
    model.capabilities && model.capabilities.input,
  ]
  return values.some((list) => Array.isArray(list) && list.includes('image'))
}

async function chooseModel(llm, requiresImage) {
  if (!llm || typeof llm.stream !== 'function') throw new Error('没有可用的 DSH 模型')
  const providers = typeof llm.listProviders === 'function' ? await llm.listProviders() : []
  for (const providerValue of Array.isArray(providers) ? providers : []) {
    const provider = typeof providerValue === 'string'
      ? providerValue
      : providerValue && (providerValue.id || providerValue.provider)
    if (!provider) continue
    const models = typeof llm.listModels === 'function' ? await llm.listModels(provider) : []
    for (const modelValue of Array.isArray(models) ? models : []) {
      const model = typeof modelValue === 'string' ? modelValue : modelValue && (modelValue.id || modelValue.model)
      if (!model) continue
      if (!requiresImage || supportsImages(modelValue)) return { provider, model }
    }
  }
  if (requiresImage) throw new Error('当前配置的模型不支持图片分析')
  throw new Error('没有可用的 DSH 模型')
}

async function collectStream(stream) {
  let output = ''
  for await (const chunk of stream) {
    if (!chunk) continue
    const delta = chunk.text || chunk.delta || (chunk.content && chunk.content.text) || ''
    if (delta && (chunk.type === 'text-delta' || chunk.type === 'text' || chunk.type === 'content-delta')) {
      output += delta
    }
  }
  return output
}

function buildAnalysisPrompt(resolved, categories, instruction) {
  const categoryList = categories.map((category) => ({
    id: category.id,
    name: category.name,
  }))
  const body = [
    '将下面的数据源整理成一条可复用的中文提示词草稿。',
    '返回严格 JSON，字段必须为 title、categoryId、tags、content。',
    'content 必须包含角色、目标、输入占位符、处理步骤、输出格式和必要约束。',
    'categoryId 只能从给定目录中选择；没有合适目录时返回空字符串。',
    '不要输出 Markdown 代码围栏，不要输出 JSON 之外的文字。',
    '数据源类型：' + resolved.kind,
    '数据源标题：' + String(resolved.title || ''),
    '可用目录：' + JSON.stringify(categoryList),
    instruction ? '额外要求：' + String(instruction) : '',
    '数据源正文：\n' + String(resolved.text || '').slice(0, MAX_ANALYSIS_TEXT),
    resolved.warnings && resolved.warnings.length ? '解析警告：' + resolved.warnings.join('；') : '',
  ].filter(Boolean).join('\n\n')
  return body
}

export async function analyzeImportSource(input) {
  const source = input && input.source ? input.source : {}
  const categories = Array.isArray(input && input.categories) ? input.categories : []
  const llm = input && input.llm
  const resolved = await resolveSource(source, (input && input.sourceOptions) || {})

  if (source.mode === 'exact') {
    const category = categories.find((item) => item.name === source.categoryName)
    return {
      title: String(source.title || '').trim() || String(resolved.text || '').split('\n').find(Boolean).slice(0, 30),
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

  const selection = await chooseModel(llm, resolved.kind === 'image')
  const prompt = buildAnalysisPrompt(resolved, categories, input && input.instruction)
  const content = [{ type: 'text', text: prompt }]
  if (resolved.kind === 'image' && resolved.image) {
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
      const output = await collectStream(llm.stream({
        provider: selection.provider,
        model: selection.model,
        messages: [{ role: 'user', content }],
        maxTokens: 1600,
      }))
      parsed = parseDraftJson(output)
      break
    } catch (error) {
      lastError = error
    }
  }
  if (!parsed) throw lastError || new Error('生成提示词草稿失败')

  const categoryIds = new Set(categories.map((category) => category.id))
  return {
    title: parsed.title || String(resolved.text || '').split('\n').find(Boolean).slice(0, 30),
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
