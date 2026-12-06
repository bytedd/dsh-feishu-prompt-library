import { promises as fs } from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

export async function sourceFiles(root) {
  const output = []
  async function walk(directory) {
    const entries = await fs.readdir(directory, { withFileTypes: true })
    for (const entry of entries) {
      if (entry.name === 'node_modules' || entry.name === '.git') continue
      const fullPath = path.join(directory, entry.name)
      if (entry.isDirectory()) await walk(fullPath)
      else if (/\.(?:js|mjs)$/.test(entry.name)) output.push(fullPath)
    }
  }
  for (const name of ['lib', 'src', 'test', 'scripts']) {
    const directory = path.join(root, name)
    try {
      await fs.access(directory)
      await walk(directory)
    } catch (_) {}
  }
  return output.sort()
}

export function checkSyntax(root) {
  return sourceFiles(root).then((files) => {
    const failures = []
    for (const filename of files) {
      const result = spawnSync(process.execPath, ['--check', filename], {
        encoding: 'utf8',
      })
      if (result.status !== 0) {
        failures.push({
          filename,
          message: String(result.stderr || result.stdout || 'syntax check failed').trim(),
        })
      }
    }
    return { checked: files.length, failures }
  })
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invokedPath === fileURLToPath(import.meta.url)) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const result = await checkSyntax(root)
  if (result.failures.length) {
    for (const failure of result.failures) {
      console.error(`${failure.filename}\n${failure.message}`)
    }
    process.exitCode = 1
  } else {
    console.log(`Syntax check passed for ${result.checked} files`)
  }
}
