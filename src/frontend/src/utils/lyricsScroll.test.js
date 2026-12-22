import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { AUTO_SCROLL_PAUSE_MS, centeredScrollTop, createAutoScrollGate } from './lyricsScroll.js'

describe('centeredScrollTop', () => {
  const box = { containerHeight: 300, scrollHeight: 2000 }

  test('puts the middle of the line in the middle of the container', () => {
    assert.equal(centeredScrollTop({ ...box, lineTop: 800, lineHeight: 40 }), 670)
  })

  test('stays inside the scrollable range at the top and the bottom', () => {
    assert.equal(centeredScrollTop({ ...box, lineTop: 20, lineHeight: 40 }), 0)
    assert.equal(centeredScrollTop({ ...box, lineTop: 1990, lineHeight: 40 }), 1700)
    assert.equal(centeredScrollTop({ containerHeight: 300, scrollHeight: 200, lineTop: 100, lineHeight: 30 }), 0)
  })
})

describe('createAutoScrollGate', () => {
  test('pauses auto-scroll for ~3.5 s after the listener scrolls, then allows it again', () => {
    let now = 1000
    const gate = createAutoScrollGate({ now: () => now })
    assert.equal(gate.isPaused(), false)
    gate.pause()
    assert.equal(gate.isPaused(), true)
    now += AUTO_SCROLL_PAUSE_MS - 1
    assert.equal(gate.isPaused(), true)
    now += 1
    assert.equal(gate.isPaused(), false)
    assert.ok(AUTO_SCROLL_PAUSE_MS >= 3000 && AUTO_SCROLL_PAUSE_MS <= 4000)
  })

  test('each new interaction restarts the pause, and resume() ends it at once', () => {
    let now = 0
    const gate = createAutoScrollGate({ pauseMs: 100, now: () => now })
    gate.pause()
    now = 80
    gate.pause()
    now = 150
    assert.equal(gate.isPaused(), true)
    gate.resume()
    assert.equal(gate.isPaused(), false)
  })
})
