import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from './useAudioPlayer.js'

// PA5-23: skipping after a playback error, a seek that fails to load, and the queue after Play Album.
const settle = () => new Promise((resolve) => setImmediate(resolve))
const track = (id, albumId = null) => ({ id, title: `Song ${id}`, duration: '2:00', albumId })

function setup(t, queue, { hidden = new Set() } = {}) {
  const original = { Audio: globalThis.Audio, window: globalThis.window }
  const timers = []
  globalThis.Audio = class extends EventTarget {
    paused = true
    error = null
    seeking = false
    readyState = 4
    currentTime = 0
    duration = 120
    src = ''
    getAttribute() { return this.src }
    play() { this.paused = false; return Promise.resolve() }
    pause() { this.paused = true }
  }
  globalThis.window = { location: { href: 'http://fixture.invalid/' }, setTimeout: (run) => timers.push(run) }
  t.after(() => { for (const [key, value] of Object.entries(original)) if (value === undefined) delete globalThis[key]; else globalThis[key] = value })
  const refs = {
    stateRef: { current: { track: { id: '' }, queue: [], pinnedNextIds: [], currentOccurrenceId: null, elapsed: 0, playKey: 0, generation: 0, queueRevision: 0, isPlaying: false, repeatMode: 'off', shuffle: false } },
    optionsRef: { current: { isPlayable: () => true, findTrack: () => null } }, durationRef: { current: 120 }, listenRef: { current: {} },
    loadedKeyRef: { current: null }, loadedTrackRef: { current: null }, pendingSeekRef: { current: null }, ignorePauseUntilRef: { current: 0 },
  }
  let status = 'idle'
  const notices = []
  const engine = createEngine({ refs, verifyStart: async (item) => !hidden.has(item.id), onUnavailable: (item) => notices.push(item.id), setState: () => {}, setError: () => {}, setListen: () => {}, setMediaDuration: () => {},
    setStatus: (next) => { status = typeof next === 'function' ? next(status) : next } })
  const play = async () => { engine.actions.playTrack(queue[0], { queue }); await settle() }
  const fail = () => { engine.audio.error = { code: 2 }; engine.handlers.error() }
  return { ...engine, notices, play, fail, timers, state: () => refs.stateRef.current, status: () => status }
}
const ids = ({ queue }) => queue.map((item) => item.id)

test('skipping after a stream error plays the next song; next on a paused player stays paused', async (t) => {
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)))
  await app.play()
  app.fail()
  assert.equal(app.state().isPlaying, false)
  app.audio.error = null
  app.actions.skipTrack()
  await settle()
  assert.deepEqual([app.state().track.id, app.state().isPlaying, app.audio.paused], ['2', true, false])
  app.actions.togglePlayback()
  app.actions.nextTrack()
  assert.deepEqual([app.state().track.id, app.state().isPlaying], ['3', false])
})

test('a seek that cannot load goes back to the position before it and keeps the error', async (t) => {
  const app = setup(t, [track('1')])
  await app.play()
  app.audio.currentTime = 10
  app.handlers.timeupdate()
  for (const target of [50, 60]) { app.actions.seek(target); app.audio.seeking = true; app.handlers.seeking() }
  assert.equal(app.state().elapsed, 60)
  app.fail()
  assert.deepEqual([app.state().elapsed, app.state().isPlaying, app.status()], [10, false, 'error'])
  app.timers.forEach((run) => run()) // the "still seeking" check that was already scheduled
  assert.equal(app.status(), 'error')
})

test('a finished seek is the new position when a later error happens', async (t) => {
  const app = setup(t, [track('1')])
  await app.play()
  app.actions.seek(60)
  app.handlers.seeked()
  app.fail()
  assert.equal(app.state().elapsed, 60)
})

test('Play Album keeps the album together, after songs chosen with Play Next and before the rest (PA4-D03)', async (t) => {
  const [a, b, c, d, e] = [track('1'), track('2'), track('3', 'q'), track('4', 'q'), track('5')]
  const app = setup(t, [a, b, c, e])
  await app.play()
  app.actions.playAlbum([c, d], [c, d])
  assert.deepEqual(ids(app.state()), ['3', '4', '2', '5'])
  app.actions.playNext(e)
  app.actions.playAlbum([c, d], [c, d])
  assert.deepEqual(ids(app.state()), ['3', '5', '4', '2'])
})

test('choosing a withdrawn song in the queue is refused and the current song plays on', async (t) => {
  const hidden = new Set(['2'])
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)), { hidden })
  await app.play()
  const before = app.state()
  assert.equal(await app.actions.playFromQueue('2'), false)
  assert.equal(app.state(), before)
  assert.deepEqual([app.audio.paused, app.notices], [false, ['2']])
  assert.equal(await app.actions.playFromQueue('3'), true)
  await settle()
  assert.deepEqual([app.state().track.id, app.audio.paused], ['3', false])
})

test('of two quick choices in the queue only the last one plays', async (t) => {
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)))
  await app.play()
  assert.deepEqual(await Promise.all([app.actions.playFromQueue('2'), app.actions.playFromQueue('3')]), [false, true])
  assert.equal(app.state().track.id, '3')
})

test('withdrawn songs are skipped with one message', async (t) => {
  const app = setup(t, ['1', '2', '3', '4'].map((id) => track(id)), { hidden: new Set(['2', '3']) })
  await app.play()
  app.handlers.ended()
  for (let i = 0; i < 4; i += 1) await settle()
  assert.deepEqual([app.state().track.id, app.notices], ['4', ['2']])
})
