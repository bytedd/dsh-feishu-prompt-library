import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { checkSyntax } from '../scripts/check-syntax.mjs'

test('syntax check reports invalid JavaScript files', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-syntax-'))
  try {
    await mkdir(path.join(root, 'lib'), { recursive: true })
    await writeFile(path.join(root, 'lib', 'valid.js'), 'export const value = 1\n', 'utf8')
    await writeFile(path.join(root, 'lib', 'invalid.js'), 'export const = 1\n', 'utf8')

    const result = await checkSyntax(root)
    assert.equal(result.checked, 2)
    assert.equal(result.failures.length, 1)
    assert.match(result.failures[0].filename, /invalid\.js$/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
