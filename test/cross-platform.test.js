import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdtemp, rm, stat } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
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

test('backup directory uses each platform default file manager without a shell', async () => {
  const host = await import('../lib/index.js')

  assert.equal(typeof host.buildOpenDirectoryCommand, 'function')
  assert.deepEqual(host.buildOpenDirectoryCommand('C:\\Users\\Ada\\Prompt Backups', {
    platform: 'win32',
  }), {
    command: 'explorer.exe',
    args: ['C:\\Users\\Ada\\Prompt Backups'],
  })
  assert.deepEqual(host.buildOpenDirectoryCommand('/Users/ada/Prompt Backups', {
    platform: 'darwin',
  }), {
    command: 'open',
    args: ['/Users/ada/Prompt Backups'],
  })
  assert.deepEqual(host.buildOpenDirectoryCommand('/home/ada/Prompt Backups', {
    platform: 'linux',
  }), {
    command: 'xdg-open',
    args: ['/home/ada/Prompt Backups'],
  })
})

test('opening a missing backup directory works through every supported platform path', async () => {
  const home = await mkdtemp(path.join(os.tmpdir(), 'feishu-library-open-backup-'))
  const platforms = [
    { platform: 'win32', command: 'explorer.exe' },
    { platform: 'darwin', command: 'open' },
    { platform: 'linux', command: 'xdg-open' },
  ]

  try {
    const host = await import('../lib/index.js')
    assert.equal(typeof host.openDirectory, 'function')

    for (const expected of platforms) {
      const target = path.join(home, expected.platform, 'new backups')
      const calls = []
      function fakeSpawn(command, args, options) {
        calls.push({ command, args, options })
        const child = new EventEmitter()
        child.unref = () => {}
        queueMicrotask(() => child.emit('spawn'))
        return child
      }

      const result = await host.openDirectory(target, {
        platform: expected.platform,
        spawn: fakeSpawn,
      })

      assert.equal((await stat(target)).isDirectory(), true)
      assert.equal(result.dir, target)
      assert.equal(calls.length, 1)
      assert.equal(calls[0].command, expected.command)
      assert.deepEqual(calls[0].args, [target])
      assert.equal(calls[0].options.shell, undefined)
    }
  } finally {
    await rm(home, { recursive: true, force: true })
  }
})
