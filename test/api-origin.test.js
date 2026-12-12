import assert from 'node:assert/strict'
import test from 'node:test'
import {
  apply,
  requestIsSameOrigin,
  requestPeerRejectionFor,
  serveNode,
} from '../lib/index.js'

test('mutating API requests require an explicit same-origin Origin header', () => {
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'POST',
  })), false)
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'POST',
    headers: { origin: 'https://attacker.example' },
  })), false)
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'POST',
    headers: { origin: 'http://127.0.0.1:3100' },
  })), true)
  assert.equal(requestIsSameOrigin(new Request('https://127.0.0.1:3100/api', {
    method: 'POST',
    headers: { origin: 'http://127.0.0.1:3100' },
  })), false)
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'POST',
    headers: { origin: 'dsh-app://app' },
  })), true)
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'POST',
    headers: { 'x-feishu-prompt-library-client': '1' },
  })), true)
  assert.equal(requestIsSameOrigin(new Request('http://127.0.0.1:3100/api', {
    method: 'GET',
  })), true)
})

test('host API requires a live owner Peer supplied by WebServer admission', () => {
  const live = new AbortController()
  assert.equal(requestPeerRejectionFor(undefined), 503)
  assert.equal(requestPeerRejectionFor({
    principal: { kind: 'owner' },
    signal: live.signal,
  }), undefined)
  assert.equal(requestPeerRejectionFor({
    principal: { kind: 'remote' },
    signal: live.signal,
  }), 403)
  live.abort()
  assert.equal(requestPeerRejectionFor({
    principal: { kind: 'owner' },
    signal: live.signal,
  }), 401)
})

test('host API route rejects a request without an admitted Peer before reading its body', async () => {
  const request = {
    method: 'POST',
    url: '/feishu-prompt-library/api/prompt',
    headers: { host: '127.0.0.1:3100' },
    async *[Symbol.asyncIterator]() {
      throw new Error('body should not be read')
    },
  }
  const response = {
    status: 0,
    body: '',
    writeHead(status) {
      this.status = status
    },
    end(body) {
      this.body = body || ''
    },
  }

  await serveNode(request, response)

  assert.equal(response.status, 503)
  assert.equal(response.body, 'authentication unavailable')
})

test('host API route relies on WebServer required admission and forwards its Peer', () => {
  const injections = []
  apply({
    inject(names, callback) {
      injections.push({ names, callback })
    },
  }, {})

  const webServerInjection = injections.find(({ names }) => names.join(',') === 'webServer')
  assert.ok(webServerInjection)

  let route
  webServerInjection.callback({
    webServer: {
      register(registered) {
        route = registered
        return () => {}
      },
    },
    effect(register) {
      const dispose = register()
      assert.equal(typeof dispose, 'function')
      return () => {}
    },
  })

  assert.equal(route.kind, 'prefix')
  assert.equal(route.path, '/feishu-prompt-library/api')
  assert.equal(route.auth, 'required')
})
