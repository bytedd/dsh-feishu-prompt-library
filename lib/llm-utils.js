export const AUXILIARY_SLOT_ID = 'feishu-prompt-library'

export const AUXILIARY_SLOT_LABEL = {
  en: 'Feishu Prompt Library AI',
  zh: '飞书云词库 AI',
}

export function supportsImages(model) {
  if (!model || typeof model !== 'object') return false
  const values = [
    model.input,
    model.inputs,
    model.modalities,
    model.inputModalities,
    model.capabilities && model.capabilities.input,
  ]
  return values.some((list) => Array.isArray(list) && list.includes('image'))
}

function hasExplicitInputModalities(model) {
  if (!model || typeof model !== 'object') return false
  const values = [
    model.input,
    model.inputs,
    model.modalities,
    model.inputModalities,
    model.capabilities && model.capabilities.input,
  ]
  return values.some((list) => Array.isArray(list) && list.length > 0)
}

export function bindAuxiliarySlot(ctx, auxiliaryModelModule) {
  const spec = {
    id: AUXILIARY_SLOT_ID,
    label: AUXILIARY_SLOT_LABEL,
    defaultModel: 'auxiliary',
    defaultEffort: 'lowest',
  }
  if (auxiliaryModelModule && typeof auxiliaryModelModule.bindSlot === 'function') {
    return auxiliaryModelModule.bindSlot(ctx, spec)
  }
  if (ctx && ctx.auxiliaryModel && typeof ctx.auxiliaryModel.bindSlot === 'function') {
    return ctx.auxiliaryModel.bindSlot(ctx, spec)
  }
  return null
}

export async function selectLlmModel(llm, options = {}) {
  const requiresImage = Boolean(options.requiresImage)
  const fallbackModel = options.fallbackModel || ''
  if (!llm || (typeof llm.stream !== 'function' && typeof llm.prepareCall !== 'function')) return null

  const providers = typeof llm.listProviders === 'function' ? await llm.listProviders() : []
  const providerIds = []
  for (const providerValue of Array.isArray(providers) ? providers : []) {
    const provider = typeof providerValue === 'string'
      ? providerValue
      : providerValue && (providerValue.id || providerValue.provider)
    if (!provider) continue
    providerIds.push(provider)
    let models = []
    try {
      models = typeof llm.listModels === 'function' ? await llm.listModels(provider) : []
    } catch (_) {
      continue
    }
    const list = Array.isArray(models) ? models : []
    for (const modelValue of list) {
      const model = typeof modelValue === 'string'
        ? modelValue
        : modelValue && (modelValue.id || modelValue.model)
      if (!model) continue
      if (!requiresImage || supportsImages(modelValue)) {
        return {
          provider,
          model,
          providerIds,
          sampleModels: list.slice(0, 3).map((m) => (typeof m === 'string' ? m : (m && (m.id || m.model)) || '?')),
        }
      }
    }
  }

  if (!requiresImage && fallbackModel && providerIds.length) {
    const provider = providerIds.includes('deepseek-account') ? 'deepseek-account' : providerIds[0]
    return {
      provider,
      model: fallbackModel,
      providerIds,
      sampleModels: [`(assumed) ${fallbackModel}`],
    }
  }
  return null
}

async function verifyImageSupport(llm, route) {
  if (!llm || typeof llm.listModels !== 'function' || !route || !route.provider || !route.model) return
  let models
  try {
    models = await llm.listModels(route.provider)
  } catch (_) {
    return
  }
  if (!Array.isArray(models)) return
  const matched = models.find((item) => {
    const id = typeof item === 'string' ? item : item && (item.id || item.model)
    return id === route.model
  })
  if (matched && hasExplicitInputModalities(matched) && !supportsImages(matched)) {
    throw new Error('当前辅助 AI 模型不支持图片分析，请在 DSH 插件设置中切换为支持视觉的模型')
  }
}

export async function runAuxiliaryLlmCall(options = {}) {
  const {
    llm,
    auxiliarySlot,
    messages,
    maxTokens = 1200,
    signal,
    requiresImage = false,
    maxChars = 0,
    seenTypes = null,
    fallbackModel = 'deepseek-flash',
  } = options

  if (!llm || (typeof llm.prepareCall !== 'function' && typeof llm.stream !== 'function')) {
    throw new Error('没有可用的 DSH 模型')
  }

  let route = null
  let configure = undefined
  let viaAuxiliary = false
  let fallbackMeta = null

  if (auxiliarySlot && typeof auxiliarySlot.resolve === 'function') {
    const primaryFallback = async () => {
      const picked = await selectLlmModel(llm, { requiresImage, fallbackModel })
      fallbackMeta = picked
      if (!picked) {
        if (requiresImage) throw new Error('当前配置的模型不支持图片分析')
        return undefined
      }
      return { provider: picked.provider, model: picked.model }
    }
    const resolved = await auxiliarySlot.resolve(primaryFallback, signal)
    if (!resolved || !resolved.route || !resolved.route.provider || !resolved.route.model) {
      throw new Error(requiresImage ? '当前配置的模型不支持图片分析' : '没有可用的 DSH 辅助模型')
    }
    route = resolved.route
    configure = resolved.configure
    viaAuxiliary = true
    if (requiresImage) await verifyImageSupport(llm, route)
  } else {
    const selected = await selectLlmModel(llm, { requiresImage, fallbackModel })
    if (!selected) {
      throw new Error(requiresImage ? '当前配置的模型不支持图片分析' : '没有可用的 DSH 模型')
    }
    fallbackMeta = selected
    route = { provider: selected.provider, model: selected.model }
  }

  let stream
  if (typeof llm.prepareCall === 'function') {
    const call = await llm.prepareCall({ ...route, maxTokens }, signal, configure)
    const callConfig = call && call.config && typeof call.config === 'object'
      ? { ...call.config }
      : { ...route, maxTokens }
    stream = call.stream({ ...callConfig, messages, signal })
  } else {
    stream = llm.stream({
      provider: route.provider,
      model: route.model,
      messages,
      maxTokens,
      signal,
    })
  }

  const output = await collectLlmStream(stream, { maxChars, seenTypes })
  return {
    output,
    provider: route.provider,
    model: route.model,
    viaAuxiliary,
    providers: fallbackMeta ? fallbackMeta.providerIds : null,
    models: fallbackMeta ? fallbackMeta.sampleModels : null,
  }
}

export function extractJsonObject(output) {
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
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('模型没有返回有效 JSON')
  }
  return value
}

export async function collectLlmStream(stream, options = {}) {
  const maxChars = Number(options.maxChars) || 0
  const seenTypes = Array.isArray(options.seenTypes) ? options.seenTypes : null
  let output = ''
  for await (const chunk of stream) {
    if (!chunk) continue
    if (seenTypes && seenTypes.length < 8) seenTypes.push(String(chunk.type || '?'))
    const delta = chunk.text || chunk.delta || (chunk.content && chunk.content.text) || ''
    if (delta && (chunk.type === 'text-delta' || chunk.type === 'text' || chunk.type === 'content-delta')) {
      output += delta
      if (maxChars > 0 && output.length > maxChars) break
    }
  }
  return output
}
