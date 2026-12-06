import assert from 'node:assert/strict'
import test from 'node:test'
import { analyzeImportSource, parseDraftJson } from '../lib/import-analysis.js'

function fakeLlm(outputs) {
  let call = 0
  return {
    calls: [],
    async listProviders() {
      return ['vision-provider']
    },
    async listModels() {
      return [{ id: 'vision-model', input: ['text', 'image'] }]
    },
    stream(request) {
      this.calls.push(request)
      const output = outputs[Math.min(call, outputs.length - 1)]
      call += 1
      return (async function* () {
        yield { type: 'text-delta', text: output }
      })()
    },
  }
}

const categories = [
  { id: 'cat-writing', name: '写作' },
  { id: 'cat-dev', name: '研发效率' },
]

test('analysis parses fenced JSON and validates category and fields', async () => {
  const llm = fakeLlm(['```json\n{"title":"网页分析","categoryId":"cat-writing","tags":["研究"],"content":"你是一名研究员。"}\n```'])

  const draft = await analyzeImportSource({
    source: { kind: 'text', value: '请分析网页内容' },
    categories,
    llm,
  })

  assert.equal(draft.title, '网页分析')
  assert.equal(draft.categoryId, 'cat-writing')
  assert.deepEqual(Array.from(draft.tags), ['研究'])
  assert.equal(draft.content, '你是一名研究员。')
  assert.equal(llm.calls.length, 1)
})

test('analysis retries once after invalid JSON and rejects unknown categories', async () => {
  const llm = fakeLlm([
    'not json',
    '{"title":"研发模板","categoryId":"missing","tags":[],"content":"审查代码。"}',
  ])

  const draft = await analyzeImportSource({
    source: { kind: 'text', value: '生成代码审查提示词' },
    categories,
    llm,
  })

  assert.equal(llm.calls.length, 2)
  assert.equal(draft.categoryId, '')
  assert.equal(draft.title, '研发模板')
})

test('image analysis sends a base64 image content block', async () => {
  const llm = fakeLlm(['{"title":"图片提示词","categoryId":"","tags":[],"content":"分析图片。"}'])

  await analyzeImportSource({
    source: {
      kind: 'image',
      value: '',
      image: { data: 'iVBORw0KGgo=', mediaType: 'image/png' },
    },
    categories,
    llm,
  })

  const content = llm.calls[0].messages[0].content
  assert.equal(content[1].type, 'image')
  assert.equal(content[1].source.data, 'iVBORw0KGgo=')
  assert.equal(content[1].source.media_type, 'image/png')
})

test('draft JSON parser fails clearly on repeated invalid output', async () => {
  assert.throws(() => parseDraftJson('not json'), /有效 JSON/)
})

test('image analysis does not crash when resolved text and LLM title are both empty', async () => {
  const llm = fakeLlm(['{"title":"","categoryId":"","tags":[],"content":"请提取图中文字。"}'])

  const draft = await analyzeImportSource({
    source: {
      kind: 'image',
      value: '',
      title: 'screenshot.png',
      image: { data: 'iVBORw0KGgo=', mediaType: 'image/png' },
    },
    categories,
    llm,
  })

  assert.equal(draft.title, 'screenshot.png')
  assert.equal(draft.content, '请提取图中文字。')
})
