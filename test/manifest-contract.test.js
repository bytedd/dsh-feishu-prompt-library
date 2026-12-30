import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))

test('published package satisfies the DSH bundle and client contract', async () => {
  const manifest = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))
  const patch = await readFile(path.join(root, 'cordis.patch.yml'), 'utf8')

  assert.equal(manifest.name, 'dsh-feishu-prompt-library')
  assert.equal(manifest.type, 'module')
  assert.equal(manifest.dsh.manifestVersion, 1)
  assert.equal(manifest.dsh.bundle.patch, './cordis.patch.yml')
  assert.deepEqual(manifest.dsh.bundle.platforms, ['darwin', 'linux', 'win32'])
  assert.equal(manifest.dsh.client.platform, 'web')
  assert.equal(manifest.engines.dsh, '>=0.4.0')
  assert.ok(manifest.exports['./client'])
  assert.ok(manifest.exports['./cordis.patch.yml'])
  assert.match(patch, /id: feishu-prompt-library/)
  assert.match(patch, new RegExp(`name: ${manifest.name}`))
  assert.match(patch, /id: auxiliary-model-feishu-prompt-library/)
  assert.match(patch, /name: '@deepseek-ai\/dsh-auxiliary-model\/slot'/)

  for (const localeName of ['zh', 'en']) {
    const locale = JSON.parse(await readFile(path.join(root, 'locale', `${localeName}.json`), 'utf8'))
    assert.ok(locale.meta.title)
    assert.ok(locale.meta.description)
    assert.ok(locale.meta.detail)
    await stat(path.join(root, locale.meta.detail))
  }

  const icon = await stat(path.join(root, manifest.icon))
  assert.ok(icon.size > 0 && icon.size <= 256 * 1024)
})
