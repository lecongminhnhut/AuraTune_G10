import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BRAND_LOOP_MS, sampleBrandMorph } from './brandScene.js'

test('the AT morph travels through its four poses and closes on the sphere', () => {
  const weights = new Float32Array(3)
  const poses = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1]]
  for (let i = 0; i <= poses.length; i++) {
    sampleBrandMorph(i * BRAND_LOOP_MS / poses.length, weights)
    assert.deepEqual([...weights], poses[i % poses.length])
  }

  sampleBrandMorph(BRAND_LOOP_MS * 3 / 8, weights)
  assert.deepEqual([...weights], [.5, .5, 0])
  sampleBrandMorph(BRAND_LOOP_MS * 7 / 8, weights)
  assert.deepEqual([...weights], [0, 0, .5])
})
