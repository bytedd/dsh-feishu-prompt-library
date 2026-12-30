import assert from 'node:assert/strict'
import test from 'node:test'
import {
  clearDrafts,
  claimDraft,
  createDraft,
  latestDraft,
  parseExactPrompt,
} from '../lib/import-drafts.js'
import { registerImportCommands } from '../lib/index.js'

test('pending import drafts are one-time and expire', () => {
  clearDrafts()
  const draft = createDraft({ kind: 'text', value: 'source' }, 'organize', 1000)

  assert.equal(latestDraft(1001).id, draft.id)
  assert.equal(claimDraft(draft.id, 1002).id, draft.id)
  assert.equal(claimDraft(draft.id, 1003), null)

  const expired = createDraft({ kind: 'text', value: 'old' }, 'organize', 2000)
  assert.equal(latestDraft(2000 + 10 * 60 * 1000 + 1), null)
  assert.equal(claimDraft(expired.id, 2000 + 10 * 60 * 1000 + 1), null)
})

test('exact prompt parsing preserves body whitespace and metadata', () => {
  const parsed = parseExactPrompt([
    '标题：代码审查',
    '分组：研发效率',
    '标签：代码评审, 风险',
    '---',
    '\t请审查下面的 diff。',
    '',
    '只输出真实问题。',
    '',
  ].join('\n'))

  assert.equal(parsed.title, '代码审查')
  assert.equal(parsed.categoryName, '研发效率')
  assert.deepEqual(Array.from(parsed.tags), ['代码评审', '风险'])
  assert.equal(parsed.content, '\t请审查下面的 diff。\n\n只输出真实问题。\n')
})

test('exact prompt metadata also parses when the editor supplies one line', () => {
  const parsed = parseExactPrompt(' 标题：精确模板 分组：研发效率 标签：代码, 风险 --- \t原样正文')

  assert.equal(parsed.title, '精确模板')
  assert.equal(parsed.categoryName, '研发效率')
  assert.deepEqual(Array.from(parsed.tags), ['代码', '风险'])
  assert.equal(parsed.content, '\t原样正文')
})

test('registered commands stage exact and fuzzy imports', () => {
  clearDrafts()
  const definitions = new Map()
  const dispose = registerImportCommands({
    register(definition) {
      definitions.set(definition.name, definition)
      return () => definitions.delete(definition.name)
    },
  })

  assert.deepEqual(Array.from(definitions.keys()), ['save-prompt', 'organize-prompt', 'save-note', 'organize-note'])
  const exactResult = definitions.get('save-prompt').handler({
    rawInput: '标题：精确模板\n分组：研发效率\n---\n原样正文',
  })
  assert.equal(exactResult.kind, 'success')
  assert.equal(latestDraft().mode, 'exact')
  assert.equal(latestDraft().kind, 'prompt')
  assert.equal(latestDraft().source.value, '原样正文')

  clearDrafts()
  const organizeResult = definitions.get('organize-prompt').handler({ rawInput: 'https://example.com' })
  assert.equal(organizeResult.kind, 'success')
  assert.equal(latestDraft().mode, 'organize')
  assert.equal(latestDraft().kind, 'prompt')

  clearDrafts()
  const organizeNoteResult = definitions.get('organize-note').handler({ rawInput: '整理这段 AI 使用经验' })
  assert.equal(organizeNoteResult.kind, 'success')
  assert.equal(latestDraft().mode, 'organize')
  assert.equal(latestDraft().kind, 'note')
  assert.equal(latestDraft().source.value, '整理这段 AI 使用经验')

  dispose()
  assert.equal(definitions.size, 0)
})
