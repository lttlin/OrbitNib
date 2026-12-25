import assert from 'node:assert/strict'
import test from 'node:test'
import core from '../core.js'
const { gcd } = core
test('OrbitNib · gcd', () => {
  assert.equal(gcd(6, 9), 3)
  assert.equal(gcd(15, 7), 1)
})
