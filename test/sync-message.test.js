import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const clientPath = fileURLToPath(new URL('../lib/client.js', import.meta.url))

function loadClient() {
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
    URL,
    clearInterval,
    clearTimeout,
    console,
    setInterval,
    setTimeout,
  }
  vm.runInNewContext(readFileSync(clientPath, 'utf8'), context, { filename: clientPath })
  return client
}

test('sync messages identify an automatically recreated remote document', () => {
  const client = loadClient()
  assert.equal(typeof client.syncSuccessMessage, 'function')
  assert.equal(
    client.syncSuccessMessage({ ok: true, recreated: true, created: 7 }),
    '远程飞书文档已删除，已新建并恢复 7 条提示词',
  )
  assert.equal(
    client.syncSuccessMessage({ ok: true, deleted: 2 }),
    '同步完成，已移除 2 条远端已删除提示词',
  )
  assert.equal(client.syncSuccessMessage({ ok: true, created: 0 }), '同步完成')
})
