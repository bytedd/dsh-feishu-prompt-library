import assert from 'node:assert/strict'
import test from 'node:test'
import { clientIsActive, setClientActivity } from '../lib/index.js'

test('automatic sync activity requires a live plugin lease', () => {
  setClientActivity(false, 1000)
  assert.equal(clientIsActive(1000), false)

  setClientActivity(true, 1000)
  assert.equal(clientIsActive(1001), true)
  assert.equal(clientIsActive(1000 + 25_000), false)
})
