export function supportsImages(model) {
  if (!model || typeof model !== 'object') return false
  const values = [
    model.input,
    model.inputs,
    model.modalities,
    model.capabilities && model.capabilities.input,
  ]
  return values.some((list) => Array.isArray(list) && list.includes('image'))
}

export async function selectLlmModel(llm, options = {}) {
  const requiresImage = Boolean(options.requiresImage)
  const fallbackModel = options.fallbackModel || ''
  if (!llm || typeof llm.stream !== 'function') return null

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
