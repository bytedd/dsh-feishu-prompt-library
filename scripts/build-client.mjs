import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const srcDir = path.join(root, 'src', 'client')
const outputFile = path.join(root, 'lib', 'client.js')

export const CLIENT_MODULES = [
  'api.js',
  'drafts.js',
  'components/icons.js',
  'components/banner.js',
  'components/category-rail.js',
  'components/prompt-card.js',
  'components/note-card.js',
  'components/editor-drawer.js',
  'components/import-panel.js',
  'components/dialogs.js',
  'components/settings-dialog.js',
  'app.js',
]

function indentBlock(text, spaces = 4) {
  const prefix = ' '.repeat(spaces)
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .trimEnd()
    .split('\n')
    .map((line) => (line.length ? prefix + line : ''))
    .join('\n')
}

function escapeTemplateLiteral(text) {
  return String(text || '')
    .replace(/\\/g, '\\\\')
    .replace(/`/g, '\\`')
    .replace(/\$\{/g, '\\${')
}

export async function assembleClient(rootDir = root) {
  const clientSrcDir = path.join(rootDir, 'src', 'client')
  const css = await fs.readFile(path.join(clientSrcDir, 'styles.css'), 'utf8')
  const parts = []
  for (const relativePath of CLIENT_MODULES) {
    const content = await fs.readFile(path.join(clientSrcDir, relativePath), 'utf8')
    parts.push(`    /* --- ${relativePath} --- */\n${indentBlock(content, 4)}`)
  }

  return [
    '/**',
    ' * Feishu Prompt Library — production browser plugin.',
    ' *',
    ' * Generated from src/client/* via `npm run build:client`.',
    ' * Edit files under src/client/ instead of modifying this bundle directly.',
    ' */',
    'window.__ModuleLoader__.load({',
    "  id: 'dsh-feishu-prompt-library',",
    '  factory: (require) => {',
    '    var module = { exports: {} }',
    '    var exports = module.exports',
    "    var React = require('react')",
    '    var h = React.createElement',
    '    var useEffect = React.useEffect',
    '    var useMemo = React.useMemo',
    '    var useRef = React.useRef',
    '    var useState = React.useState',
    '',
    "    var NS = 'promptVaultPro'",
    "    var PANEL_ID = 'feishu-prompt-library'",
    "    var API = '/feishu-prompt-library/api'",
    "    var CLIENT_REQUEST_HEADER = 'x-feishu-prompt-library-client'",
    "    var INSTALL_COMMAND = 'npm install -g @larksuite/cli'",
    '    var SORT_OPTIONS = [',
    "      { value: 'updated', label: '最近更新' },",
    "      { value: 'title', label: '标题排序' },",
    '    ]',
    '',
    '    var CSS = `',
    indentBlock(escapeTemplateLiteral(css), 6),
    '    `',
    '',
    parts.join('\n\n'),
    '    return module.exports',
    '  },',
    '})',
    '',
  ].join('\n')
}

export async function buildClient(options = {}) {
  const rootDir = options.root || root
  const checkOnly = Boolean(options.check)
  const target = path.join(rootDir, 'lib', 'client.js')
  const assembled = await assembleClient(rootDir)
  if (checkOnly) {
    let existing = ''
    try {
      existing = await fs.readFile(target, 'utf8')
    } catch (_) {
      return { ok: false, changed: true, target }
    }
    return { ok: existing === assembled, changed: existing !== assembled, target }
  }
  await fs.writeFile(target, assembled, 'utf8')
  return { ok: true, changed: true, target }
}

const invokedPath = process.argv[1] ? path.resolve(process.argv[1]) : ''
if (invokedPath === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check')
  const result = await buildClient({ check })
  if (check && !result.ok) {
    console.error('lib/client.js is out of sync with src/client/. Run `npm run build:client`.')
    process.exitCode = 1
  } else if (check) {
    console.log('lib/client.js is up to date with src/client/')
  } else {
    console.log(`Built ${path.relative(root, result.target)} from ${CLIENT_MODULES.length + 1} source files`)
  }
}
