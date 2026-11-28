import assert from 'node:assert/strict'
import test from 'node:test'
import { buildCliCandidateList } from '../lib/index.js'

test('Windows CLI discovery prefers native executables and splits PATH with semicolons', () => {
  const candidates = buildCliCandidateList({
    platform: 'win32',
    home: 'C:\\Users\\Ada',
    env: {
      APPDATA: 'C:\\Users\\Ada\\AppData\\Roaming',
      LOCALAPPDATA: 'C:\\Users\\Ada\\AppData\\Local',
      PATH: 'C:\\Tools;C:\\Program Files\\Lark',
    },
  })

  assert.ok(candidates.includes('C:\\Users\\Ada\\AppData\\Roaming\\npm\\node_modules\\@larksuite\\cli\\bin\\lark-cli.exe'))
  assert.ok(candidates.includes('C:\\Tools\\lark-cli.exe'))
  assert.ok(candidates.includes('C:\\Program Files\\Lark\\lark-cli.exe'))
  assert.ok(!candidates.some((candidate) => /\.cmd$/i.test(candidate)))
  assert.ok(!candidates.includes('C:\\Tools;C:\\Program Files\\Lark\\lark-cli.exe'))
})

test('macOS and Linux CLI discovery uses POSIX paths and colon-separated PATH', () => {
  const candidates = buildCliCandidateList({
    platform: 'darwin',
    home: '/Users/ada',
    env: { PATH: '/opt/homebrew/bin:/usr/local/bin' },
  })

  assert.ok(candidates.includes('/opt/homebrew/bin/lark-cli'))
  assert.ok(candidates.includes('/usr/local/bin/lark-cli'))
  assert.ok(candidates.includes('/Users/ada/.local/bin/lark-cli'))
})
