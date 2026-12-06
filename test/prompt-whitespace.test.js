import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClientModule() {
  let client
  const react = {
    createElement() {},
    useEffect() {},
    useMemo() {},
    useRef() {},
    useState() {},
  }
  const context = {
    window: {
      __ModuleLoader__: {
        load(entry) {
          client = entry.factory(() => react)
        },
      },
    },
    console,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return client
}

test('new and edited prompt payloads preserve newlines, blank lines, and tabs', () => {
  const client = loadClientModule()
  const content = '\n\tRole: editor\n\n\tKeep this indentation\n\n'

  const payload = client.buildPromptPayload({
    title: 'Whitespace fixture',
    content,
    categoryId: 'cat-writing',
    tags: ['fixture'],
  })

  assert.equal(payload.content, content)
})

test('prompt payload keeps tag parsing consistent for arrays and delimited text', () => {
  const client = loadClientModule()

  const fromArray = client.buildPromptPayload({ content: 'body', tags: [' a ', 'b', 'a', ''] })
  const fromText = client.buildPromptPayload({ content: 'body', tags: 'a， b, , c, b' })

  assert.deepEqual(Array.from(fromArray.tags), ['a', 'b'])
  assert.deepEqual(Array.from(fromText.tags), ['a', 'b', 'c'])
})
