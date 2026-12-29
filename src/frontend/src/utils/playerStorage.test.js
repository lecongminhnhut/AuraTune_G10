import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_VOLUME, loadVolume, saveVolume, loadPlayerSnapshot, PLAYER_STORAGE_KEY, savePlayerSnapshot } from './playerStorage.js'

const catalog = ['a', 'b', 'c'].map((id) => ({ id, duration: '3:00' }))
const findTrack = (id) => catalog.find((track) => track.id === id) ?? null

function memoryStorage(initial = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (key) => (key in data ? data[key] : null),
    setItem: (key, value) => { data[key] = String(value) },
  }
}

const playerState = {
  track: catalog[1], queue: catalog, playlistId: 'p1', elapsed: 42.7,
  shuffle: true, repeatMode: 'all', pinnedNextIds: ['c'], isPlaying: true, playKey: 3,
}

describe('player snapshot (045-FR-012)', () => {
  test('stores ids only and restores the same track, queue and position', () => {
    const storage = memoryStorage()
    savePlayerSnapshot(storage, playerState)
    const saved = JSON.parse(storage.data[PLAYER_STORAGE_KEY])
    assert.deepEqual(saved.queueIds, ['a', 'b', 'c'])
    assert.equal(saved.elapsed, 42)
    assert.equal('isPlaying' in saved, false)

    const restored = loadPlayerSnapshot(storage, { findTrack })
    assert.equal(restored.track.id, 'b')
    assert.deepEqual(restored.queue.map((track) => track.id), ['a', 'b', 'c'])
    assert.equal(restored.elapsed, 42)
    assert.deepEqual(restored.pinnedNextIds, ['c'])
  })

  test('shuffle and repeat are neither stored nor read from an older snapshot (043)', () => {
    const storage = memoryStorage()
    savePlayerSnapshot(storage, playerState)
    const saved = JSON.parse(storage.data[PLAYER_STORAGE_KEY])
    storage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({ ...saved, shuffle: true, repeatMode: 'all' }))
    for (const snapshot of [saved, loadPlayerSnapshot(storage, { findTrack })]) assert.ok(!('shuffle' in snapshot) && !('repeatMode' in snapshot))
  })

  test('drops tracks that no longer exist or are unavailable', () => {
    const storage = memoryStorage({ [PLAYER_STORAGE_KEY]: JSON.stringify({ v: 1, trackId: 'a', queueIds: ['a', 'gone', 'b', 'c'], elapsed: 10 }) })
    const restored = loadPlayerSnapshot(storage, { findTrack, isPlayable: (id) => id !== 'c' })
    assert.deepEqual(restored.queue.map((track) => track.id), ['a', 'b'])
  })

  test('ignores corrupt, outdated or unplayable snapshots', () => {
    assert.equal(loadPlayerSnapshot(memoryStorage({ [PLAYER_STORAGE_KEY]: '{oops' }), { findTrack }), null)
    assert.equal(loadPlayerSnapshot(memoryStorage({ [PLAYER_STORAGE_KEY]: JSON.stringify({ v: 0, trackId: 'a' }) }), { findTrack }), null)
    assert.equal(loadPlayerSnapshot(memoryStorage({ [PLAYER_STORAGE_KEY]: JSON.stringify({ v: 1, trackId: 'a' }) }), { findTrack, isPlayable: () => false }), null)
    assert.equal(loadPlayerSnapshot(null, { findTrack }), null)
  })

  test('remembers whether the queue is still the untouched default catalog', () => {
    const storage = memoryStorage()
    for (const defaultQueue of [true, false]) {
      savePlayerSnapshot(storage, { ...playerState, defaultQueue })
      assert.equal(loadPlayerSnapshot(storage, { findTrack }).defaultQueue, defaultQueue)
    }
  })

  test('each song keeps the playlist it was started from; an older snapshot marks the whole queue', () => {
    const storage = memoryStorage()
    const lists = () => loadPlayerSnapshot(storage, { findTrack }).queue.map((entry) => entry.listId)
    savePlayerSnapshot(storage, { ...playerState, playlistId: null, queue: catalog.map((track, index) => ({ ...track, listId: index ? 'liked' : null })) })
    assert.deepEqual(lists(), [null, 'liked', 'liked'])
    const { queueLists, ...older } = JSON.parse(storage.data[PLAYER_STORAGE_KEY])
    storage.setItem(PLAYER_STORAGE_KEY, JSON.stringify({ ...older, playlistId: 'p1' }))
    assert.deepEqual(lists(), ['p1', 'p1', 'p1'])
  })

  test('clamps a stored position to the track length', () => {
    const storage = memoryStorage({ [PLAYER_STORAGE_KEY]: JSON.stringify({ v: 1, trackId: 'a', queueIds: ['a'], elapsed: 9999 }) })
    assert.equal(loadPlayerSnapshot(storage, { findTrack }).elapsed, 179)
  })

  test('migrates legacy repetitions and restores exact v2 cursor, pins and order', () => {
    const legacy = memoryStorage({ [PLAYER_STORAGE_KEY]: JSON.stringify({
      v: 1, trackId: 'b', queueIds: ['b', 'a', 'b', 'c'], pinnedNextIds: ['a'],
    }) })
    const restored = loadPlayerSnapshot(legacy, { findTrack })
    assert.deepEqual(restored.queue.map(item => item.id), ['b', 'a', 'b', 'c'])
    assert.equal(new Set(restored.queue.map(item => item.occurrenceId)).size, 4)
    const nextOccurrence = restored.queue[2]
    savePlayerSnapshot(legacy, { ...restored, track: nextOccurrence, currentOccurrenceId: nextOccurrence.occurrenceId })
    const reloaded = loadPlayerSnapshot(legacy, { findTrack })
    assert.equal(reloaded.currentOccurrenceId, nextOccurrence.occurrenceId)
    assert.deepEqual(reloaded.pinnedNextIds, ['a'])
  })
})

test('volume and mute are kept for the tab; missing, broken or blocked storage gives the default', (t) => {
  const original = globalThis.window
  t.after(() => { if (original === undefined) delete globalThis.window; else globalThis.window = original })
  const data = new Map()
  globalThis.window = { sessionStorage: { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value) } }
  const fallback = { volume: DEFAULT_VOLUME, muted: false }
  assert.deepEqual(loadVolume(), fallback)
  for (const sound of [{ volume: 40, muted: false }, { volume: 40, muted: true }, { volume: 0, muted: false }]) {
    saveVolume(sound.volume, sound.muted)
    assert.deepEqual(loadVolume(), sound)
  }
  for (const broken of ['{', 'null', '{"volume":"40"}', '{"volume":101}', '{"volume":-1}']) {
    data.set('auratune:volume', broken)
    assert.deepEqual(loadVolume(), fallback, broken)
  }
  globalThis.window = { get sessionStorage() { throw new Error('blocked') } }
  saveVolume(40, false)
  assert.deepEqual(loadVolume(), fallback)
})
