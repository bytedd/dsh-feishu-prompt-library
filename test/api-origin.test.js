import assert from 'node:assert/strict'
import test from 'node:test'
import { requestIsSameOrigin, requestRejectionFor, serveNode } from '../lib/index.js'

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

test('host API authentication fails closed and preserves the connection receiver', () => {
  const request = {}
  assert.equal(requestRejectionFor({
    expectedReceiver: 'connection',
    requestRejection(current) {
      assert.equal(this.expectedReceiver, 'connection')
      assert.equal(current, request)
      return 401
    },
  }, request), 401)
  assert.equal(requestRejectionFor({
    requestRejection() {
      throw new Error('auth unavailable')
    },
  }, request), 403)
  assert.equal(requestRejectionFor(null, request), 403)
})

test('host API route rejects an unauthenticated request before reading its body', async () => {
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

  await serveNode(request, response, { requestRejection: () => 401 })

  assert.equal(response.status, 401)
  assert.equal(response.body, 'unauthorized')
})
