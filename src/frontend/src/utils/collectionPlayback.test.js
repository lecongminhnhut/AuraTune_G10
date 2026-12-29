import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { createCardPlayback, createCollectionPlayback } from './collectionPlayback.js'

const tracks = [{ id: '1' }, { id: '2' }, { id: '3' }]
const playlist = { id: 'pl-9', title: 'Đi làm' }

function setup({ playlistId = null, isPlaying = false, playable = () => true, fits = 50, dropped = 0 } = {}) {
  const calls = []
  const player = {
    playlistId,
    isPlaying,
    playCollection: (...args) => calls.push(['playCollection', ...args]),
    playAlbum: (items) => { calls.push(['playAlbum', items.map((track) => track.id)]); return { added: Math.min(items.length, fits), dropped } },
    playAlbumFrom: (track, later) => { calls.push(['playAlbumFrom', track.id, later.map(({ id }) => id)]); return { added: Math.min(later.length + 1, fits), dropped } },
    togglePlayback: () => calls.push(['togglePlayback']),
  }
  const actions = createCollectionPlayback({
    player,
    isPlayable: (id) => playable(id),
    getPlaylistTracks: () => tracks,
    openFullScreen: () => calls.push(['openFullScreen']),
    toast: (...args) => calls.push(['toast', ...args]),
    maxQueueItems: 50,
    trimmedMessage: 'trimmed',
  })
  return { actions, calls, opened: () => calls.some(([name]) => name === 'openFullScreen') }
}

describe('playlist and album Play/Shuffle buttons play in the bottom player', () => {
  test('Play on a playlist page starts the playlist without opening the full-screen player', () => {
    const { actions, calls, opened } = setup()
    actions.playPlaylist(playlist)
    assert.deepEqual(calls, [['playCollection', tracks, { playlistId: 'pl-9', shuffle: false }]])
    assert.equal(opened(), false)
  })

  test('Shuffle on a playlist page shuffles without opening the full-screen player', () => {
    const { actions, calls, opened } = setup({ playlistId: 'pl-9', isPlaying: true })
    actions.playPlaylist(playlist, { shuffle: true })
    assert.deepEqual(calls, [['playCollection', tracks, { playlistId: 'pl-9', shuffle: true }]])
    assert.equal(opened(), false)
  })

  test('Play on the playlist that is already loaded resumes it in place', () => {
    const { actions, calls, opened } = setup({ playlistId: 'pl-9', isPlaying: false })
    actions.playPlaylist(playlist)
    assert.deepEqual(calls, [['togglePlayback']])
    assert.equal(opened(), false)
  })

  test('Play on an album page starts the album without opening the full-screen player', () => {
    const { actions, calls, opened } = setup()
    assert.equal(actions.playAlbum(tracks, tracks), 3)
    assert.deepEqual(calls, [['playAlbum', ['1', '2', '3']]])
    assert.equal(opened(), false)
  })

  test('an album that does not fit in the queue says how many of its songs were added', () => {
    const { actions, calls } = setup({ fits: 2 })
    assert.equal(actions.playAlbum(tracks, tracks), 2)
    assert.deepEqual(calls.at(-1), ['toast', 'Danh sách chờ giữ tối đa 50 bài, nên chỉ 2 bài đầu của album được đưa vào.'])
  })

  test('waiting songs that leave a full queue are counted in the message', () => {
    const full = setup({ dropped: 2 })
    assert.equal(full.actions.playAlbum(tracks, tracks), 3)
    assert.deepEqual(full.calls.at(-1), ['toast', 'Danh sách chờ giữ tối đa 50 bài, nên 2 bài chờ ở cuối đã được bỏ ra.'])
    const both = setup({ fits: 2, dropped: 4 })
    both.actions.playAlbum(tracks, tracks)
    assert.deepEqual(both.calls.at(-1), ['toast', 'Danh sách chờ giữ tối đa 50 bài, nên chỉ 2 bài đầu của album được đưa vào và 4 bài chờ ở cuối đã được bỏ ra.'])
  })

  test('a song row of an album starts it with the later playable songs of the album', () => {
    const { actions, calls, opened } = setup({ playable: (id) => id !== '2', dropped: 1 })
    assert.equal(actions.playSelectedTrack(tracks[0], tracks, { openPlayer: false }), true)
    assert.deepEqual(calls, [['playAlbumFrom', '1', ['3']], ['toast', 'Danh sách chờ giữ tối đa 50 bài, nên 1 bài chờ ở cuối đã được bỏ ra.']])
    assert.equal(actions.playSelectedTrack(tracks[1], tracks), false)
    assert.equal(opened(), false)
    assert.equal(actions.playSelectedTrack(tracks[2], tracks), true)
    assert.deepEqual(calls.slice(-2), [['toast', 'Danh sách chờ giữ tối đa 50 bài, nên 1 bài chờ ở cuối đã được bỏ ra.'], ['openFullScreen']])
  })

  test('Shuffle on an album page (a shuffled collection with openPlayer: false) stays in the bottom player', () => {
    const { actions, calls, opened } = setup()
    actions.playCollection(tracks, { shuffle: true, openPlayer: false })
    assert.deepEqual(calls, [['playCollection', tracks, { playlistId: null, shuffle: true }]])
    assert.equal(opened(), false)
  })

  test('callers can still ask for the full-screen player explicitly', () => {
    for (const run of [
      ({ actions }) => actions.playPlaylist(playlist, { openPlayer: true }),
      ({ actions }) => actions.playAlbum(tracks, tracks, { openPlayer: true }),
      ({ actions }) => actions.playCollection(tracks),
    ]) {
      const context = setup()
      run(context)
      assert.equal(context.opened(), true)
    }
  })

  test('unplayable songs are skipped and an empty collection only shows an error', () => {
    const { actions, calls, opened } = setup({ playable: (id) => id !== '2' })
    actions.playPlaylist(playlist)
    assert.deepEqual(calls, [['playCollection', [{ id: '1' }, { id: '3' }], { playlistId: 'pl-9', shuffle: false }]])
    const empty = setup({ playable: () => false })
    empty.actions.playPlaylist(playlist)
    assert.equal(empty.actions.playAlbum(tracks), 0)
    assert.deepEqual(empty.calls.map(([name]) => name), ['toast', 'playAlbum', 'toast'])
    assert.equal(opened() || empty.opened(), false)
  })
})

describe('album and playlist cards on the see-all pages play in the bottom player', () => {
  // The cards use the actions above, as the player context does, so opening the player would show.
  const cards = (options) => {
    const { actions, calls, opened } = setup(options)
    const toasts = []
    const card = createCardPlayback({
      player: actions,
      findTrack: (id) => tracks.find((track) => track.id === id) ?? null,
      isPlayable: options?.playable ?? (() => true),
      toast: (...args) => toasts.push(args),
    })
    return { card, calls, opened, toasts }
  }

  test('a playlist, a catalog mix and an album start without opening the full-screen player', () => {
    for (const [name, item, expected] of [
      ['playPlaylist', { id: 'pl-9', title: 'Đi làm', trackIds: ['3', '1', 'unknown'] }, ['playCollection', [tracks[2], tracks[0]], { playlistId: 'pl-9', shuffle: false }]],
      ['playCatalogMix', { title: 'Tuyển tập', songs: [tracks[1]] }, ['playCollection', [tracks[1]], { playlistId: null, shuffle: false }]],
      ['playAlbum', { id: 'al-1', title: 'Album', trackIds: ['1', '2'] }, ['playAlbum', ['1', '2']]],
    ]) {
      const { card, calls, opened } = cards()
      card[name](item)
      assert.deepEqual(calls, [expected], name)
      assert.equal(opened(), false, name)
    }
  })

  test('a card without a playable track says so and plays nothing', () => {
    const { card, calls, toasts } = cards({ playable: () => false })
    card.playPlaylist({ id: 'pl-9', title: 'Đi làm', trackIds: ['1'] })
    card.playAlbum({ id: 'al-1', title: 'Album', trackIds: [] })
    assert.deepEqual(calls, [])
    assert.deepEqual(toasts.map(([message]) => message), ['Playlist “Đi làm” chưa có bài nào phát được.', 'Album “Album” chưa có bài nào phát được.'])
  })
})
