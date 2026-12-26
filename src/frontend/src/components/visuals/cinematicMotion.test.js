import assert from 'node:assert/strict'
import test from 'node:test'
import { frameCamera, routeShot, scrollProgress } from './cinematicMotion.js'
import { brandPalette, paletteFromPixels } from './coverPalette.js'

test('cinematic shots use native scroll progress and bound the mobile dolly', () => {
  assert.equal(routeShot('/artist/10'), 'artist')
  assert.equal(routeShot('/playlist/liked'), 'playlist')
  assert.equal(routeShot('/login'), 'quiet')
  assert.deepEqual(scrollProgress(-12, 800, 340), { progress: 0, opening: 0 })
  assert.deepEqual(scrollProgress(400, 800, 350), { progress: .5, opening: 1 })
  assert.deepEqual(scrollProgress(0, 0, 0), { progress: 0, opening: 0 })

  const start = frameCamera('home', 0, 0, 1, 0, {})
  const end = frameCamera('home', 1, 1, 1, 0, {})
  const mobile = frameCamera('home', 1, 1, .47, 0, {})
  assert.ok(end.x > start.x && end.z < start.z)
  assert.ok(mobile.z < start.z && mobile.z > end.z)
  assert.deepEqual(frameCamera('home', 3, 4, 1, 0, {}), end)
  assert.ok(frameCamera('player', 0, 0, 1, 0, {}).z < frameCamera('search', 0, 0, 1, 0, {}).z)
})

test('cover lighting follows the position and color of bright areas in the actual pixels', () => {
  const size = 6
  const pixels = new Uint8ClampedArray(size * size * 4)
  const point = (x, y, color) => pixels.set([...color, 255], (y * size + x) * 4)
  point(0, 0, [31, 197, 242])
  point(1, 0, [31, 197, 242])
  point(5, 5, [250, 88, 31])
  const palette = paletteFromPixels(pixels, size)
  assert.equal(palette.primary, '#1fc5f2')
  assert.equal(palette.secondary, '#fa581f')
  assert.ok(palette.key.every(value => value < .32))
  assert.ok(palette.fill.every(value => value > .78))
  assert.equal(paletteFromPixels(new Uint8ClampedArray(pixels.length), size), brandPalette)
})
