import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createEngine } from './useAudioPlayer.js'
import { createAgentQueueAdapter } from '../components/chat/agentQueueAdapter.js'

// PA5-23: skipping after a playback error, a seek that fails to load, and the queue after Play Album.
const settle = () => new Promise((resolve) => setImmediate(resolve))
const track = (id, albumId = null) => ({ id, title: `Song ${id}`, duration: '2:00', albumId })

function setup(t, queue, { hidden = new Set(), verifyStart = async (item) => !hidden.has(item.id), checkNext = async () => 'available' } = {}) {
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
  const engine = createEngine({ refs, verifyStart, checkNext, onUnavailable: (item) => notices.push(item.id), setState: () => {}, setError: () => {}, setListen: () => {}, setMediaDuration: () => {},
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

test('Play Album replaces the untouched default catalog even after catalog refresh', async (t) => {
  const app = setup(t, [])
  const catalog = [track('1'), track('2'), track('3')]
  app.actions.setCatalog(catalog)
  app.actions.setCatalog(catalog.slice(0, 2))
  const album = [track('4', 'q'), track('5', 'q')]
  app.actions.playAlbum(album, album)
  await settle()
  assert.deepEqual(ids(app.state()), ['4', '5'])
})

test('a new album retains unrelated upcoming tracks even without overlap (PA4-D03)', async (t) => {
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)))
  await app.play()
  const album = [track('4', 'q'), track('5', 'q')]
  assert.deepEqual(app.actions.playAlbum(album, album), { added: 2, dropped: 0 })
  await settle()
  assert.deepEqual(ids(app.state()), ['4', '5', '2', '3'])
  assert.equal(app.state().track.id, '4')
})

test('an album keeps its places when the queue is full; the songs at the end leave (082-FR-015)', async (t) => {
  const numbered = (from, to, albumId) => Array.from({ length: to - from + 1 }, (_, index) => track(String(from + index), albumId))
  const app = setup(t, numbered(1, 50))
  await app.play()
  app.actions.playNext(track('30'))
  const album = numbered(101, 103, 'q')
  assert.deepEqual(app.actions.playAlbum(album, album), { added: 3, dropped: 2 })
  await settle()
  const expected = ['101', '30', '102', '103', ...ids({ queue: numbered(2, 48) }).filter((id) => id !== '30')]
  assert.deepEqual(ids(app.state()), expected)
  const long = numbered(201, 255, 'long')
  assert.deepEqual(app.actions.playAlbum(long, long), { added: 49, dropped: 48 })
  assert.deepEqual(ids(app.state()), ['201', '30', ...ids({ queue: numbered(202, 249) })])
})

test('a pending Play Now choice survives the end of the current song and yields to a later pause', async (t) => {
  const checks = []
  const app = setup(t, ['1', '2', '3', '4'].map((id) => track(id)), {
    verifyStart: (item) => item.id === '4' ? new Promise((resolve) => checks.push(resolve)) : Promise.resolve(true),
  })
  await app.play()
  const kept = app.actions.playFromQueue('4')
  app.handlers.ended()
  await settle()
  assert.equal(app.state().track.id, '2')
  checks.shift()(true)
  assert.equal(await kept, true)
  await settle()
  assert.equal(app.state().track.id, '4')

  app.actions.previousTrack()
  await settle()
  const dropped = app.actions.playFromQueue('4')
  app.actions.togglePlayback()
  checks.shift()(true)
  assert.equal(await dropped, false)
  assert.deepEqual([app.state().track.id, app.state().isPlaying], ['3', false])
})

test('a clicked album row is not a Play Next choice: another album stays together and the waiting songs follow', async (t) => {
  const app = setup(t, ['1', '2'].map((id) => track(id)))
  await app.play()
  const [a1, a2, a3] = ['11', '12', '13'].map((id) => track(id, 'a'))
  assert.deepEqual(app.actions.playAlbumFrom(a2, [a3]), { added: 2, dropped: 0 })
  assert.deepEqual([ids(app.state()), app.state().pinnedNextIds], [['1', '12', '13', '2'], []])
  const other = [track('21', 'b'), track('22', 'b')]
  app.actions.playAlbum(other, other)
  assert.deepEqual(ids(app.state()), ['21', '22', '13', '2'])
  // A row of an album that is already queued: the songs before it count as played, the waiting ones stay.
  const all = [a1, a2, a3]
  app.actions.playAlbum(all, all)
  app.actions.playNext(track('30'))
  app.actions.playAlbumFrom(a3, [], all)
  assert.deepEqual([app.state().track.id, ids(app.state()), app.state().pinnedNextIds], ['13', ['11', '12', '13', '30', '22', '2'], ['30']])
})

test('a row of an album that is queued behind waiting songs keeps those songs waiting (082-FR-006)', async (t) => {
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)))
  await app.play()
  const album = ['11', '12', '13'].map((id) => track(id, 'a'))
  app.actions.addManyToQueue(album)
  assert.deepEqual(app.actions.playAlbumFrom(album[1], [album[2]], album), { added: 2, dropped: 0 })
  assert.deepEqual([app.state().track.id, ids(app.state())], ['12', ['1', '11', '12', '13', '2', '3']])
  app.actions.previousTrack()
  assert.equal(app.state().track.id, '11')
})

test('a clicked album row passes over no Play Next choice and no song added behind it', async (t) => {
  const album = ['11', '12', '13', '14'].map((id) => track(id, 'a'))
  const chosen = setup(t, ['1', '2'].map((id) => track(id)))
  await chosen.play()
  chosen.actions.playNext(album[0])
  chosen.actions.playAlbumFrom(album[2], [album[3]], album)
  assert.deepEqual([ids(chosen.state()), chosen.state().pinnedNextIds], [['1', '13', '14', '11', '2'], ['11']])
  const added = setup(t, ['1', '2'].map((id) => track(id)))
  await added.play()
  added.actions.addManyToQueue(album.slice(0, 2))
  added.actions.playAlbumFrom(album[3], [], album)
  assert.deepEqual(ids(added.state()), ['1', '14', '2', '11', '12'])
})

test('sign-out removes the songs of a private list and keeps the public ones (UC-040-006 EF-02)', async (t) => {
  const app = setup(t, [])
  const lists = () => app.state().queue.map((entry) => entry.listId)
  const album = [track('4', 'q'), track('5', 'q')]
  const starts = [() => app.actions.playAlbum(album, album), () => app.actions.playAlbumFrom(album[0], [album[1]], album)]
  for (const start of starts) {
    app.actions.playCollection(['1', '2', '3'].map((id) => track(id)), { playlistId: 'liked' })
    app.actions.addToQueue(track('8'))
    start()
    await settle()
    assert.deepEqual([app.state().playlistId, ids(app.state()).slice(-5), lists().slice(-5)], [null, ['4', '5', '2', '3', '8'], [null, null, 'liked', 'liked', null]])
    app.actions.leaveCollection(['liked'])
    assert.deepEqual([app.state().track.id, ids(app.state()), lists()], ['4', ['4', '5', '8'], [null, null, null]])
  }
  app.actions.playCollection([track('7'), track('9')], { playlistId: 'liked' })
  app.actions.leaveCollection(['liked'])
  assert.deepEqual([app.state().playlistId, ids(app.state()), lists()], [null, ['7'], [null]])
})

test('withdrawn album songs are followed by the album, never by an unrelated waiting song (082-FR-014)', async (t) => {
  const hidden = new Set(['4', '6'])
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)), { hidden })
  await app.play()
  app.actions.playNext(track('3'))
  const album = [track('4', 'q'), track('5', 'q')]
  app.actions.playAlbum(album, album)
  for (let i = 0; i < 4; i += 1) await settle()
  assert.deepEqual([app.state().track.id, app.audio.paused], ['5', false])
  assert.deepEqual([ids(app.state()), app.state().pinnedNextIds], [['4', '5', '3', '2'], ['3']], 'the Play Next song still comes next')
  const single = [track('6', 'r')]
  for (const start of [() => app.actions.playAlbum(single, single), () => app.actions.playAlbumFrom(single[0])]) {
    start()
    for (let i = 0; i < 4; i += 1) await settle()
    assert.deepEqual([app.state().track.id, app.state().isPlaying, app.status()], ['6', false, 'error'])
    assert.ok(ids(app.state()).includes('2'), 'the waiting songs stay for the listener to choose')
  }
})

test('with shuffle on, a withdrawn album row is followed by the next songs in album order (082-FR-014)', async (t) => {
  t.mock.method(Math, 'random', () => 0.99)
  const album = ['11', '12', '13', '14'].map((id) => track(id, 'a'))
  const waits = async () => { for (let i = 0; i < 6; i += 1) await settle() }
  for (const [hidden, expected] of [[['11'], '12'], [['11', '12'], '13']]) {
    const app = setup(t, ['1', '2'].map((id) => track(id)), { hidden: new Set(hidden) })
    await app.play()
    app.actions.toggleShuffle()
    app.actions.playAlbumFrom(album[0], album.slice(1), album)
    await waits()
    assert.deepEqual([app.state().track.id, app.audio.paused, app.state().shuffle], [expected, false, true])
    assert.deepEqual(ids(app.state()), ['1', '11', '12', '13', '14', '2'])
    assert.deepEqual(app.notices, ['11'])
  }
})

test('a seek or a pause while the album song is checked keeps the album as its replacement (082-FR-014)', async (t) => {
  t.mock.method(Math, 'random', () => 0.99)
  const album = [track('11', 'a'), track('12', 'a')]
  const pause = (app) => { app.actions.togglePlayback(); app.actions.togglePlayback() }
  for (const interrupt of [(app) => app.actions.seek(30), pause, (app) => app.actions.toggleShuffle()]) {
    const app = setup(t, ['1', '2', '3'].map((id) => track(id)), { hidden: new Set(['11']) })
    await app.play()
    app.actions.toggleShuffle()
    app.actions.playAlbumFrom(album[0], [album[1]], album)
    interrupt(app)
    for (let i = 0; i < 6; i += 1) await settle()
    assert.deepEqual([app.state().track.id, app.audio.paused], ['12', false])
    app.actions.playTrack(track('20'), { queue: [track('20'), track('21')] })
    await settle()
    assert.equal(app.state().track.id, '20', 'a later start is not tied to that album')
  }
})

test('retrying an album that cannot play stays inside that album until the listener chooses something else (082-FR-014)', async (t) => {
  const waits = async () => { for (let i = 0; i < 6; i += 1) await settle() }
  const album = [track('11', 'a'), track('12', 'a')]
  const starts = [(app) => app.actions.playAlbumFrom(album[0], [album[1]], album), (app) => app.actions.playAlbum(album, album)]
  const again = [(app) => app.actions.retry(), (app) => app.actions.togglePlayback(), (app) => app.actions.playFrom(20)]
  for (const start of starts) {
    for (const restart of again) {
      const hidden = new Set(['11', '12'])
      const app = setup(t, ['1', '2'].map((id) => track(id)), { hidden })
      await app.play()
      start(app)
      await waits()
      assert.deepEqual([app.state().track.id, app.state().isPlaying, app.status()], ['12', false, 'error'])
      for (let round = 0; round < 2; round += 1) {
        restart(app)
        await waits()
        assert.deepEqual([app.state().track.id, app.state().isPlaying, app.status(), app.audio.paused], ['12', false, 'error', true])
      }
      hidden.clear()
      app.actions.retry()
      await waits()
      assert.deepEqual([app.state().track.id, app.audio.paused], ['12', false], 'the album song plays once it is back')
      app.handlers.ended()
      await waits()
      assert.deepEqual([app.state().track.id, app.audio.paused], ['2', false], 'the waiting song follows the album as usual')
    }
  }
})

test('another choice after an album that cannot play is free of the album (082-FR-014)', async (t) => {
  const waits = async () => { for (let i = 0; i < 6; i += 1) await settle() }
  const album = [track('11', 'a'), track('12', 'a')]
  const choices = [[(app) => app.actions.skipTrack(), '2'], [(app) => app.actions.playFromQueue('2'), '2'], [(app) => app.actions.playTrack(track('30'), { queue: [track('30'), track('2')] }), '2']]
  for (const [choose, expected] of choices) {
    const app = setup(t, ['1', '2'].map((id) => track(id)), { hidden: new Set(['11', '12', '30']) })
    await app.play()
    app.actions.playAlbumFrom(album[0], [album[1]], album)
    await waits()
    choose(app)
    await waits()
    assert.deepEqual([app.state().track.id, app.audio.paused, app.state().albumScope], [expected, false, null])
  }
})

test('an album song that failed to load and was withdrawn meanwhile is not replaced by another song (082-FR-014)', async (t) => {
  const hidden = new Set()
  const app = setup(t, ['1', '2'].map((id) => track(id)), { hidden })
  await app.play()
  app.actions.playAlbumFrom(track('11', 'a'))
  await settle()
  assert.deepEqual([app.state().track.id, app.audio.paused], ['11', false])
  app.fail()
  app.audio.pause()
  hidden.add('11')
  app.actions.retry()
  await settle()
  assert.deepEqual([app.state().track.id, app.state().isPlaying, app.status()], ['11', false, 'error'])
})

test('once an album song has played, a Play Next choice and the waiting songs may follow it (054-FR-009, 041-FR-008)', async (t) => {
  const waits = async () => { for (let i = 0; i < 6; i += 1) await settle() }
  const album = [track('11', 'a'), track('12', 'a')]
  const hidden = new Set()
  const app = setup(t, ['1', '2'].map((id) => track(id)), { hidden })
  await app.play()
  app.handlers.playing() // a late event of the song before does not end the limit of the album
  app.actions.playAlbumFrom(album[0], [album[1]], album)
  app.handlers.playing()
  assert.deepEqual([...app.state().albumScope], ['11', '12'])
  await settle()
  app.handlers.playing()
  assert.equal(app.state().albumScope, null)
  app.actions.playNext(track('30'))
  app.actions.togglePlayback()
  hidden.add('11')
  app.actions.togglePlayback()
  await waits()
  assert.deepEqual([app.state().track.id, app.audio.paused], ['30', false], 'the chosen song plays next')

  // Repeat one on the last album song: when it is withdrawn, the queue goes on.
  app.actions.playAlbumFrom(album[1], [], album)
  await settle()
  app.handlers.playing()
  app.actions.cycleRepeat()
  app.actions.cycleRepeat()
  hidden.add('12')
  app.handlers.ended()
  await waits()
  assert.deepEqual([app.state().repeatMode, app.state().track.id, app.audio.paused], ['one', '2', false])
})

test('a late Play Next answer does not bring back what the listener has cleared, removed, replaced or left', async (t) => {
  const songs = ['1', '2', '3'].map((id) => track(id))
  const later = [
    ['clear', (app) => app.actions.clearUpcoming(), ['1']],
    ['remove in the panel', (app) => app.actions.removeUpcomingOccurrence(app.state().queue[2].occurrenceId), ['1', '2']],
    ['remove by id', (app) => app.actions.removeFromQueue('3'), ['1', '2']],
    ['another playlist', (app) => app.actions.playCollection([track('7'), track('8')]), ['7', '8']],
    ['another list from a song row', (app) => app.actions.playTrack(track('7'), { queue: [track('7'), track('8')] }), ['7', '8']],
    ['sign-out', (app) => app.actions.leaveCollection(['liked']), ['1']],
  ]
  for (const [name, act, expected] of later) {
    const check = Promise.withResolvers()
    const app = setup(t, songs, { checkNext: () => check.promise })
    app.actions.playCollection(songs, { playlistId: 'liked' })
    await settle()
    const pending = app.actions.playNextVerified(track('3'))
    act(app)
    check.resolve('available')
    assert.equal(await pending, 'dropped', name)
    assert.deepEqual([ids(app.state()), app.state().pinnedNextIds], [expected, []], name)
  }
  // Another edit, or removing another song, keeps the choice.
  const check = Promise.withResolvers()
  const app = setup(t, songs, { checkNext: () => check.promise })
  await app.play()
  const pending = app.actions.playNextVerified(track('4'))
  app.actions.removeUpcomingOccurrence(app.state().queue[1].occurrenceId)
  app.actions.nextTrack()
  check.resolve('available')
  assert.equal(await pending, 'queued')
  assert.deepEqual([app.state().track.id, ids(app.state())], ['3', ['1', '3', '4']])
})

test('taking out the last waiting song keeps a Play Next choice for another song, clearing the queue does not', async (t) => {
  const songs = [track('1'), track('2')]
  const session = { assertSession() {}, startContext: {} }
  const assistant = (app, name, args) => createAgentQueueAdapter({ getPlayer: () => app.actions })[name]({ ...session, args }).apply()
  const occurrence = (app) => app.state().queue[1].occurrenceId
  const edits = [
    ['removed in the panel', (app) => app.actions.removeUpcomingOccurrence(occurrence(app)), 'queued', ['1', '4']],
    ['removed by id', (app) => app.actions.removeFromQueue('2'), 'queued', ['1', '4']],
    ['removed by the assistant', (app) => assistant(app, 'queue.remove', { occurrenceIds: [occurrence(app)] }), 'queued', ['1', '4']],
    ['cleared in the panel', (app) => app.actions.clearUpcoming(), 'dropped', ['1']],
    ['cleared by the assistant', (app) => assistant(app, 'queue.clear'), 'dropped', ['1']],
  ]
  for (const [name, act, answer, expected] of edits) {
    const check = Promise.withResolvers()
    const app = setup(t, songs, { checkNext: () => check.promise })
    await app.play()
    const pending = app.actions.playNextVerified(track('4'))
    act(app)
    assert.deepEqual(ids(app.state()), ['1'], name)
    check.resolve('available')
    assert.equal(await pending, answer, name)
    assert.deepEqual([ids(app.state()), app.state().pinnedNextIds], [expected, expected.slice(1)], name)
  }
})

test('Play Next changes the queue only after the server confirms the song (054-FR-008)', async (t) => {
  const answers = new Map()
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)), { checkNext: (item) => new Promise((resolve) => answers.set(item.id, resolve)) })
  await app.play()
  const before = app.state()
  for (const answer of ['unavailable', 'unconfirmed']) {
    const pending = app.actions.playNextVerified(track('4'))
    await settle()
    assert.equal(app.state(), before, 'nothing changes while the server is asked')
    answers.get('4')(answer)
    assert.equal(await pending, answer)
    assert.equal(app.state(), before)
  }
  assert.equal(await app.actions.playNextVerified(track('1')), 'playing')
  assert.equal(answers.has('1'), false, 'the current song needs no check')
  // The later choice comes first, also when its answer arrives first (054-FR-005).
  const first = app.actions.playNextVerified(track('4'))
  const second = app.actions.playNextVerified(track('3'))
  answers.get('3')('available')
  await settle()
  assert.equal(app.state(), before)
  answers.get('4')('available')
  assert.deepEqual(await Promise.all([first, second]), ['queued', 'queued'])
  assert.deepEqual([ids(app.state()), app.state().pinnedNextIds, app.audio.paused], [['1', '3', '4', '2'], ['3', '4'], false])
})

test('a pending Play Now choice survives an empty album and wins or yields to an assistant command by age', async (t) => {
  const checks = []
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)), {
    verifyStart: (item) => item.id === '3' ? new Promise((resolve) => checks.push(resolve)) : Promise.resolve(true),
  })
  await app.play()
  const command = (action) => {
    const { generation, choice } = app.actions.readAgentPlayer()
    return () => app.actions.controlAgentPlayback({ expectedGeneration: generation, expectedChoice: choice, action, track: track('9') })
  }
  const older = command('play')
  const chosen = app.actions.playFromQueue('3')
  assert.deepEqual(app.actions.playAlbum([], []), { added: 0, dropped: 0 })
  assert.deepEqual(await older(), { stale: true })
  checks.shift()(true)
  assert.equal(await chosen, true)
  assert.equal(app.state().track.id, '3')

  app.actions.previousTrack()
  await settle()
  const dropped = app.actions.playFromQueue('3')
  await command('pause')()
  checks.shift()(true)
  assert.equal(await dropped, false)
  assert.deepEqual([app.state().track.id, app.state().isPlaying], ['2', false])
  // Pausing a player that is paused already still means "do not start another song".
  const late = app.actions.playFromQueue('3')
  await command('pause')()
  checks.shift()(true)
  assert.equal(await late, false)
  assert.deepEqual([app.state().track.id, app.state().isPlaying], ['2', false])
})

test('Previous wins over a pending Play Now check even if its target is still in the queue', async (t) => {
  const check = Promise.withResolvers()
  const app = setup(t, ['1', '2', '3'].map((id) => track(id)), {
    verifyStart: async (item) => item.id === '3' ? check.promise : true,
  })
  await app.play()
  app.actions.nextTrack()
  await settle()
  assert.equal(app.state().track.id, '2')
  const pending = app.actions.playFromQueue('3')
  app.actions.previousTrack()
  await settle()
  check.resolve(true)
  assert.equal(await pending, false)
  assert.equal(app.state().track.id, '1')
  assert.deepEqual(ids(app.state()), ['1', '2', '3'])
  assert.deepEqual(app.notices, [])
})
