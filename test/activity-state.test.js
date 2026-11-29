import assert from 'node:assert/strict'
import test from 'node:test'
import { clientIsActive, setClientActivity } from '../lib/index.js'

test('automatic sync activity requires a live plugin lease', () => {
  setClientActivity('client-a', false, 1000)
  assert.equal(clientIsActive(1000), false)

  setClientActivity('client-a', true, 1000)
  assert.equal(clientIsActive(1001), true)
  assert.equal(clientIsActive(1000 + 25_000), false)
})

test('one client leaving does not revoke another live plugin lease', () => {
  setClientActivity('client-a', false, 5000)
  setClientActivity('client-b', false, 5000)
  setClientActivity('client-a', true, 5000)
  setClientActivity('client-b', true, 5000)
  setClientActivity('client-a', false, 5001)

  assert.equal(clientIsActive(5002), true)
  setClientActivity('client-b', false, 5003)
  assert.equal(clientIsActive(5004), false)
})
