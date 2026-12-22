import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import SongTable from '../../src/components/song/SongTable.jsx'
import { SuggestionList } from '../../src/pages/PlaylistDetail/PlaylistSuggestions.jsx'
import { AppStoreProvider } from '../../src/context/AppStore.jsx'
import { PlayerContext } from '../../src/context/PlayerContext.jsx'
import { playlistApi } from '../../src/services/playlistApi.js'
import {
  DUPLICATE_SONG_MESSAGE, createPendingGuard, createRequestKeys, describeAddResult, isUncertainFailure, mergeVisibleOrder, moveItem, newRequestKey, persistReorder, rankLocalSuggestions, saveNewPlaylist,
} from '../../src/utils/playlistEditing.js'

// Group 060 user-reported bugs: 13 (reorder inside a playlist), 15 (repeated saves create
// duplicates) and 18 (suggestions for this playlist).

const track = (id, extra = {}) => ({ id, title: `Bài ${id}`, artist: 'AuraTune', duration: '3:00', ...extra })

describe('item 13: reordering a playlist', () => {
  test('moveItem moves one track and ignores no-op or out-of-range moves', () => {
    assert.deepEqual(moveItem(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a'])
    assert.deepEqual(moveItem(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b'])
    const same = ['a', 'b']
    assert.equal(moveItem(same, 1, 1), same)
    assert.equal(moveItem(same, 0, 5), same)
  })

  test('hidden members keep their slots when the visible order changes', () => {
    assert.deepEqual(mergeVisibleOrder(['1', '2', '3', '4'], ['4', '1', '3']), ['4', '2', '1', '3'])
    assert.equal(mergeVisibleOrder(['1', '2'], ['1', '9']), null)
  })

  test('the new order shows at once and is kept when saving succeeds', async () => {
    const shown = []
    const saved = []
    const ok = await persistReorder({ previous: ['a', 'b'], next: ['b', 'a'], apply: (ids) => shown.push(ids), save: async (ids) => { saved.push(ids) } })
    assert.equal(ok, true)
    assert.deepEqual(shown, [['b', 'a']])
    assert.deepEqual(saved, [['b', 'a']])
  })

  test('a failed save rolls the order back and reports the error', async () => {
    const shown = []
    let reported = null
    const ok = await persistReorder({
      previous: ['a', 'b'], next: ['b', 'a'], apply: (ids) => shown.push(ids),
      save: async () => { throw Object.assign(new Error('offline'), { status: 503 }) },
      onError: (error) => { reported = error },
    })
    assert.equal(ok, false)
    assert.deepEqual(shown, [['b', 'a'], ['a', 'b']])
    assert.equal(reported.status, 503)
  })

  const renderTable = (props) => {
    const previousWindow = globalThis.window
    globalThis.window = { location: { pathname: '/', search: '' } }
    try {
      return renderToStaticMarkup(
        <AppStoreProvider>
          <PlayerContext.Provider value={{ track: null, isPlaying: false }}>
            <SongTable songs={[track('1'), track('2'), track('3')]} onPlayTrack={() => {}} {...props} />
          </PlayerContext.Provider>
        </AppStoreProvider>,
      )
    } finally {
      globalThis.window = previousWindow
    }
  }

  test('the owner gets draggable rows and keyboard handles that say how to move', () => {
    const html = renderTable({ onMove: () => {} })
    assert.equal((html.match(/draggable="true"/g) || []).length, 3)
    assert.match(html, /data-drag-handle="2"/)
    assert.match(html, /aria-label="Sắp xếp Bài 2, vị trí 2 trên 3\. Dùng phím mũi tên lên hoặc xuống để di chuyển"/)
    assert.match(html, /role="status" aria-live="polite"/)
  })

  test('rows are not draggable while the previous order is being saved', () => {
    const html = renderTable({ onMove: () => {}, reorderBusy: true })
    assert.doesNotMatch(html, /draggable="true"/)
    assert.match(html, /aria-busy="true"/)
  })

  test('listeners who cannot edit get no drag handles', () => {
    const html = renderTable({})
    assert.doesNotMatch(html, /draggable=|data-drag-handle/)
  })
})

describe('item 15: saving to a playlist several times', () => {
  test('a second call for the same key joins the running request', async () => {
    const guard = createPendingGuard()
    let calls = 0
    let release
    const task = () => { calls += 1; return new Promise((resolve) => { release = resolve }) }
    const first = guard.run('p1:s1', task)
    const second = guard.run('p1:s1', task)
    assert.equal(guard.isPending('p1:s1'), true)
    await Promise.resolve()
    release(true)
    assert.deepEqual(await Promise.all([first, second]), [true, true])
    assert.equal(calls, 1)
    assert.equal(guard.isPending('p1:s1'), false)
    await guard.run('p1:s1', async () => { calls += 1 })
    assert.equal(calls, 2)
  })

  test('a song that is already in the playlist is reported as a duplicate', () => {
    assert.equal(describeAddResult({ added: 1, duplicates: 0 }), 'added')
    assert.equal(describeAddResult({ added: 0, duplicates: 1 }), 'duplicate')
    assert.equal(describeAddResult({ added: 0 }), 'none')
    assert.equal(DUPLICATE_SONG_MESSAGE, 'Bài hát đã có trong playlist.')
  })

  test('retries of the same save share a request key; edited content is a new save', () => {
    const keyFor = createRequestKeys('create')
    const content = { title: 'Chill', description: '', cover: 'night', trackIds: ['1', '2'] }
    const first = keyFor(content)
    assert.match(first, /^create-[A-Za-z0-9:_-]{8,}$/)
    assert.equal(keyFor({ ...content, trackIds: [...content.trackIds] }), first)
    // Renaming, or changing or reordering songs after a failed save must not return the first version.
    const edited = [{ ...content, title: 'Chill 2' }, { ...content, trackIds: ['2', '1'] }, { ...content, trackIds: ['1'] }].map(keyFor)
    assert.equal(new Set([first, ...edited]).size, 4)
    assert.equal(keyFor(content), first)
    // Another form is another save even with the same content.
    assert.notEqual(createRequestKeys('create')(content), first)
  })

  test('request keys are unique and accepted by the backend format', () => {
    const first = newRequestKey('create')
    assert.match(first, /^[A-Za-z0-9:_-]{8,120}$/)
    assert.notEqual(first, newRequestKey('create'))
  })

  test('the create request carries the request key', async (t) => {
    const bodies = []
    t.mock.method(globalThis, 'fetch', async (url, options) => {
      bodies.push({ url: String(url), body: JSON.parse(options.body) })
      return Response.json({ success: true, data: { id: '5', title: 'Chill' } })
    })
    await playlistApi.create({ title: 'Chill', requestKey: 'create-abc12345' })
    assert.match(bodies[0].url, /\/playlists$/)
    assert.equal(bodies[0].body.requestKey, 'create-abc12345')
  })
})

describe('review #117: a lost response never deletes a saved playlist', () => {
  test('an unknown outcome is retried once with the same request, which returns the stored playlist', async () => {
    const server = { playlists: new Map(), requests: [] }
    let dropNextResponse = true
    const create = async (body) => {
      server.requests.push(body)
      if (!server.playlists.has(body.requestKey)) server.playlists.set(body.requestKey, { id: '42', songs: body.songIds })
      if (dropNextResponse) { dropNextResponse = false; throw new TypeError('Failed to fetch') }
      return server.playlists.get(body.requestKey)
    }
    const body = { title: 'Queue', requestKey: 'create-queue-0001', songIds: ['10', '11'] }
    assert.deepEqual(await saveNewPlaylist(create, body), { id: '42', songs: ['10', '11'] })
    assert.equal(server.requests.length, 2)
    assert.equal(server.requests[1], body)
    assert.equal(server.playlists.size, 1)
  })

  test('only failures with an unknown outcome are retried', async () => {
    for (const error of [Object.assign(new Error('bad'), { status: 400 }), Object.assign(new Error('nope'), { status: 422 }), Object.assign(new Error('stop'), { name: 'AbortError' })]) {
      let calls = 0
      await assert.rejects(saveNewPlaylist(async () => { calls += 1; throw error }, {}), error)
      assert.equal(calls, 1)
    }
    let calls = 0
    await assert.rejects(saveNewPlaylist(async () => { calls += 1; throw Object.assign(new Error('down'), { status: 503 }) }, {}))
    assert.equal(calls, 2)
    assert.equal(isUncertainFailure(new TypeError('Failed to fetch')), true)
    assert.equal(isUncertainFailure(Object.assign(new Error(), { status: 409 })), false)
  })

  test('the store saves songs in the create request and has no rollback DELETE', async () => {
    const { readFile } = await import('node:fs/promises')
    const source = await readFile(new URL('../../src/context/AppStore.jsx', import.meta.url), 'utf8')
    const create = source.slice(source.indexOf('const createPlaylist = useCallback'), source.indexOf('const updateOwnedPlaylist'))
    assert.match(create, /songIds: trackIds\.map\(String\)/)
    assert.doesNotMatch(create, /playlistApi\.(remove|addSongs)\(/)
  })
})

describe('item 18: suggestions for this playlist', () => {
  test('the client reads GET /playlists/:id/suggestions with a limit', async (t) => {
    const urls = []
    t.mock.method(globalThis, 'fetch', async (url) => {
      urls.push(String(url))
      return Response.json({ success: true, data: { id: '5', items: [] } })
    })
    assert.deepEqual(await playlistApi.suggestions('5', { limit: 10 }), { id: '5', items: [] })
    assert.match(urls[0], /\/playlists\/5\/suggestions\?limit=10$/)
  })

  test('local ranking prefers the same artist, then genre, then popularity, and skips members', () => {
    const playlist = [track('1', { artistId: 'a', genre: 'Pop' })]
    const catalog = [
      track('1', { artistId: 'a', genre: 'Pop' }), track('2', { artistId: 'b', genre: 'pop' }),
      track('3', { artistId: 'a', genre: 'Rock' }), track('4', { artistId: 'c', genre: 'Jazz', playCount: 50 }),
      track('5', { artistId: 'd', genre: 'Jazz', playCount: 5 }),
    ]
    const ranked = rankLocalSuggestions(playlist, catalog, { limit: 3 })
    assert.deepEqual(ranked.map((item) => item.id), ['3', '2', '4'])
    assert.deepEqual(ranked.map((item) => item.reason), ['artist', 'genre', 'popular'])
  })

  test('the section lists songs with a "+ Thêm" button each', () => {
    const html = renderToStaticMarkup(<SuggestionList items={[track('7', { reason: 'artist' }), track('8', { reason: 'popular' })]} status="ready" onAdd={() => {}} />)
    assert.match(html, /Gợi ý cho playlist này/)
    assert.match(html, /aria-label="Thêm Bài 7 vào playlist"/)
    assert.match(html, /aria-label="Thêm Bài 8 vào playlist"/)
    assert.match(html, /Cùng nghệ sĩ/)
    assert.match(html, /Đang được nghe nhiều/)
  })

  test('a song being added shows progress and cannot be added twice', () => {
    const html = renderToStaticMarkup(<SuggestionList items={[track('7')]} status="ready" pendingIds={new Set(['7'])} onAdd={() => {}} />)
    const button = html.match(/<button[^>]*aria-label="Thêm Bài 7 vào playlist"[^>]*>/)?.[0] ?? ''
    assert.match(button, /disabled=""/)
    assert.match(html, /Đang thêm…/)
  })

  test('loading, error and empty states', () => {
    assert.match(renderToStaticMarkup(<SuggestionList items={[]} status="loading" onAdd={() => {}} />), /Đang tìm bài hát phù hợp/)
    assert.match(renderToStaticMarkup(<SuggestionList items={[]} status="error" onAdd={() => {}} onRetry={() => {}} />), /Không tải được gợi ý\. <button[^>]*>Thử lại/)
    assert.match(renderToStaticMarkup(<SuggestionList items={[]} status="ready" onAdd={() => {}} />), /Chưa có gợi ý mới/)
  })
})
