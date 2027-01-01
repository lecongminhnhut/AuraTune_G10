import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { cardTrackOf, isCardTrackCurrent, playCardTrackInBar, stopCardClick } from './cardPlayback.js'

const fakePlayer = (current = null) => {
  const calls = []
  return {
    calls,
    track: current ? { id: current } : { id: '' },
    playTrack: (...args) => calls.push(['playTrack', ...args]),
    togglePlayback: () => calls.push(['togglePlayback']),
  }
}

describe('song card play button', () => {
  test('row play preserves the page queue callback and toggles without rebuilding it', () => {
    const player = fakePlayer('7')
    const track = { id: '26' }
    const calls = []
    const onPlay = (...args) => calls.push(args)
    playCardTrackInBar(player, track, onPlay)
    assert.deepEqual(calls, [[track, { openPlayer: false }]])
    player.track = track
    playCardTrackInBar(player, track, onPlay)
    assert.equal(calls.length, 1)
    assert.deepEqual(player.calls, [['togglePlayback']])
  })

  test('stops the click from reaching a parent link or card', () => {
    const called = []
    stopCardClick({ preventDefault: () => called.push('preventDefault'), stopPropagation: () => called.push('stopPropagation') })
    assert.deepEqual(called, ['preventDefault', 'stopPropagation'])
    assert.doesNotThrow(() => stopCardClick(undefined))
  })

  test('plays a new song in the bottom player without opening the full-screen player', () => {
    const player = fakePlayer('7')
    const track = { id: '26', title: 'Midnight Signal' }
    assert.equal(playCardTrackInBar(player, track), 'play')
    assert.deepEqual(player.calls, [['playTrack', track, null, null, { openPlayer: false }]])
  })

  test('pauses or resumes the song that is already loaded instead of restarting it', () => {
    const player = fakePlayer(26)
    assert.equal(playCardTrackInBar(player, { id: '26' }), 'toggle')
    assert.deepEqual(player.calls, [['togglePlayback']])
  })

  test('a catalog song that was only preloaded starts with the queue of its list', () => {
    const track = { id: '1' }
    const calls = []
    const onPlay = (...args) => calls.push(args)
    const untouched = { ...fakePlayer('1'), playKey: 0, isPlaying: false, elapsed: 0 }
    assert.equal(playCardTrackInBar(untouched, track, onPlay), 'play')
    assert.deepEqual(calls, [[track, { openPlayer: false }]])
    // Restored after F5 at 0:42, playing, or already started once: the button resumes or pauses it.
    for (const used of [{ elapsed: 42 }, { isPlaying: true }, { playKey: 1 }]) {
      assert.equal(playCardTrackInBar({ ...untouched, ...used }, track, onPlay), 'toggle')
    }
    assert.equal(calls.length, 1)
  })

  test('treats the idle player and missing ids as no current song', () => {
    assert.equal(isCardTrackCurrent(fakePlayer(), ''), false)
    assert.equal(isCardTrackCurrent(null, '26'), false)
    assert.equal(isCardTrackCurrent(fakePlayer('26'), undefined), false)
    assert.equal(playCardTrackInBar(null, { id: '26' }), null)
  })

  test('builds a playable track from a recommendation item unless the catalog has it', () => {
    const item = { id: 'rec-1', target_id: '26', title: 'Midnight Signal', subtitle: 'Nguyễn Thanh Huy', image_url: 'night', extra: { album_id: 9, duration: 240 } }
    assert.deepEqual(cardTrackOf(item), {
      id: '26', title: 'Midnight Signal', artist: 'Nguyễn Thanh Huy', artistId: undefined, albumId: 9,
      duration: 240, audioUrl: '/api/v1/songs/26/stream', cover: 'night',
    })
    const catalogTrack = { id: '26', title: 'Midnight Signal' }
    assert.equal(cardTrackOf(item, (id) => (id === '26' ? catalogTrack : null)), catalogTrack)
  })
})
