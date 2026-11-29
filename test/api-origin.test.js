import assert from 'node:assert/strict'
import test from 'node:test'
import { requestIsSameOrigin } from '../lib/index.js'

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
