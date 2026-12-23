import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from './useAudioPlayer.js'
import { savePlayerSnapshot, saveReloadIntent, takeReloadIntent } from '../utils/playerStorage.js'

// Bug "F5 xong không phát nhạc nữa": after a reload the last song must come back, and when the
// browser blocks autoplay the next press on Play must resume it from the saved position.
const settle = () => new Promise((resolve) => setImmediate(resolve))

function reloadFixture(t, { autoplayAllowed }) {
  const originalAudio = globalThis.Audio
  const originalWindow = globalThis.window
  const calls = []
  let gesture = false
  globalThis.Audio = class extends EventTarget {
    paused = true
    error = null
    readyState = 1 // preload="metadata": no media data until playback starts
    currentTime = 0
    duration = 120
    src = ''
    get currentSrc() { return this.src }
    play() {
      calls.push({ gesture })
      if (!autoplayAllowed && !gesture) {
        const error = new Error('play() needs a user gesture')
        error.name = 'NotAllowedError'
        return Promise.reject(error)
      }
      this.paused = false
      this.readyState = 4
      return Promise.resolve()
    }
    pause() { this.paused = true }
  }
  const data = new Map()
  const storage = { getItem: (key) => data.get(key) ?? null, setItem: (key, value) => data.set(key, value), removeItem: (key) => data.delete(key) }
  globalThis.window = {
    location: { href: 'http://fixture.invalid/' },
    localStorage: storage,
    sessionStorage: storage,
    performance: { getEntriesByType: () => [{ type: 'reload' }] },
  }
  t.after(() => {
    if (originalAudio === undefined) delete globalThis.Audio; else globalThis.Audio = originalAudio
    if (originalWindow === undefined) delete globalThis.window; else globalThis.window = originalWindow
  })

  const tracks = [{ id: '7', title: 'Before reload', duration: '2:00' }, { id: '8', title: 'Next', duration: '2:00' }]
  const options = { isPlayable: () => true, findTrack: (id) => tracks.find((track) => track.id === id) ?? null }
  const refs = {
    stateRef: { current: { track: { id: '' }, queue: [], pinnedNextIds: [], currentOccurrenceId: null, elapsed: 0, playKey: 0, generation: 0, queueRevision: 0, isPlaying: false, repeatMode: 'off', shuffle: false } },
    optionsRef: { current: options }, durationRef: { current: 120 }, listenRef: { current: {} },
    loadedKeyRef: { current: null }, loadedTrackRef: { current: null }, pendingSeekRef: { current: null }, ignorePauseUntilRef: { current: 0 },
  }
  const engine = createEngine({ refs, verifyStart: async () => true, setState: () => {}, setStatus: () => {}, setError: () => {}, setListen: () => {}, setMediaDuration: () => {} })

  // What the previous page left behind on `pagehide` while the song was playing at 0:42.
  const playing = { ...refs.stateRef.current, track: tracks[0], queue: tracks, elapsed: 42.5, isPlaying: true }
  savePlayerSnapshot(storage, playing)
  saveReloadIntent(playing, { volume: 0.5, muted: false })

  return { engine, refs, calls, tracks, userGesture: () => { gesture = true } }
}

test('after F5 the last song resumes on its own when the browser allows autoplay', async (t) => {
  const { engine, refs, calls, tracks } = reloadFixture(t, { autoplayAllowed: true })
  engine.actions.setCatalog(tracks, takeReloadIntent())
  await settle()
  engine.handlers.loadedmetadata()
  assert.equal(refs.stateRef.current.track.id, '7')
  assert.equal(refs.stateRef.current.isPlaying, true)
  assert.equal(engine.audio.paused, false)
  assert.equal(engine.audio.currentTime, 42.5)
  assert.equal(calls.length, 1)
})

test('after F5 with autoplay blocked, pressing Play resumes the restored song from where it was', async (t) => {
  const { engine, refs, calls, tracks, userGesture } = reloadFixture(t, { autoplayAllowed: false })
  engine.actions.setCatalog(tracks, takeReloadIntent())
  await settle()
  assert.equal(calls.length, 1)
  assert.equal(refs.stateRef.current.track.id, '7')
  assert.equal(refs.stateRef.current.isPlaying, false)
  assert.equal(refs.stateRef.current.resumeBlocked, true)
  assert.equal(engine.audio.paused, true)

  userGesture()
  engine.actions.togglePlayback()
  await settle()
  engine.handlers.loadedmetadata()
  assert.equal(calls.length, 2)
  assert.equal(refs.stateRef.current.track.id, '7')
  assert.equal(refs.stateRef.current.isPlaying, true)
  assert.equal(refs.stateRef.current.resumeBlocked, false)
  assert.equal(engine.audio.paused, false)
  assert.equal(engine.audio.currentTime, 42.5)
})

test('after F5 of a paused player, the song is restored paused and Play starts it at the saved position', async (t) => {
  const { engine, refs, calls, tracks, userGesture } = reloadFixture(t, { autoplayAllowed: false })
  window.sessionStorage.removeItem('auratune:resume-on-reload')
  engine.actions.setCatalog(tracks, takeReloadIntent())
  await settle()
  assert.equal(calls.length, 0)
  assert.equal(refs.stateRef.current.track.id, '7')
  assert.equal(refs.stateRef.current.isPlaying, false)

  userGesture()
  engine.actions.togglePlayback()
  await settle()
  engine.handlers.loadedmetadata()
  assert.equal(refs.stateRef.current.isPlaying, true)
  assert.equal(engine.audio.paused, false)
  assert.equal(engine.audio.currentTime, 42)
})
