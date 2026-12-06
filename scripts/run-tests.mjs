import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { sourceFiles } from './check-syntax.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const tests = (await sourceFiles(root))
  .filter((filename) => filename.startsWith(path.join(root, 'test')) && filename.endsWith('.test.js'))

const sandboxHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-test-home-'))
const env = { ...process.env }
if (!env.DSH_HOME) env.DSH_HOME = sandboxHome

const child = spawn(process.execPath, ['--test', ...tests], {
  cwd: root,
  env,
  stdio: 'inherit',
})
child.on('error', (error) => {
  console.error(error.message)
  process.exitCode = 1
})
child.on('close', (code) => {
  try { fs.rmSync(sandboxHome, { recursive: true, force: true }) } catch (_) {}
  process.exitCode = code || 0
})
