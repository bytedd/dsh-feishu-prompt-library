import assert from 'node:assert/strict'
import test from 'node:test'
import { isRemoteDeletedMessage } from '../lib/index.js'

test('only deleted or missing remote documents trigger automatic replacement', () => {
  assert.equal(isRemoteDeletedMessage('note has been deleted'), true)
  assert.equal(isRemoteDeletedMessage('The requested Base does not exist'), true)
  assert.equal(isRemoteDeletedMessage('多维表格已被删除'), true)
  assert.equal(isRemoteDeletedMessage('permission denied'), false)
  assert.equal(isRemoteDeletedMessage('网络连接超时'), false)
})
