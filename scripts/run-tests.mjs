import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { sourceFiles } from './check-syntax.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const tests = (await sourceFiles(root))
  .filter((filename) => filename.startsWith(path.join(root, 'test')) && filename.endsWith('.test.js'))

const child = spawn(process.execPath, ['--test', ...tests], {
  cwd: root,
  stdio: 'inherit',
})
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('close', (code) => {
  process.exitCode = code || 0
})
