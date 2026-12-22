import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { localLyricsOf, normalizeLyrics } from './useTrackLyrics.js'

describe('normalizeLyrics (Feature 044)', () => {
  test('keeps time-stamped lines from the API as they are', () => {
    const synced = [{ time: 1, text: 'Dòng một' }]
    assert.deepEqual(normalizeLyrics({ synced, plain: null }), { synced, plain: null })
  })

  test('reads LRC text that arrives as plain lyrics into synced lines', () => {
    assert.deepEqual(normalizeLyrics({ synced: [], plain: '[ti:Bài]\n[00:05.00]Dòng hai\n[00:01.00]Dòng một' }), {
      synced: [{ time: 1, text: 'Dòng một' }, { time: 5, text: 'Dòng hai' }],
      plain: null,
    })
  })

  test('keeps lyrics without time stamps as plain text, and nothing as nothing', () => {
    assert.deepEqual(normalizeLyrics({ synced: [], plain: 'Lời thường' }), { synced: [], plain: 'Lời thường' })
    assert.deepEqual(normalizeLyrics({ synced: [], plain: '   ' }), { synced: [], plain: null })
    assert.deepEqual(normalizeLyrics({}), { synced: [], plain: null })
  })
})

describe('localLyricsOf', () => {
  test('accepts a track whose lyrics are an LRC string', () => {
    assert.deepEqual(localLyricsOf({ lyrics: '[00:02.00]Nắng không tắt' }), { synced: [{ time: 2, text: 'Nắng không tắt' }], plain: null })
  })

  test('returns null when the track carries no lyrics', () => {
    assert.equal(localLyricsOf({ lyrics: [] }), null)
    assert.equal(localLyricsOf(null), null)
  })
})
