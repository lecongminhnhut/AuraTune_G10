import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { AppStoreProvider } from '../../src/context/AppStore.jsx'
import { PlayerContext } from '../../src/context/PlayerContext.jsx'
import HomePage from '../../src/pages/Home/HomePage.jsx'
import NewAlbumsPage, { NewAlbumsGrid } from '../../src/pages/Collections/NewAlbumsPage.jsx'
import ForYouPlaylistsPage, { ForYouPlaylistGrid } from '../../src/pages/Collections/ForYouPlaylistsPage.jsx'
import GenresPage, { GenreGrid } from '../../src/pages/Collections/GenresPage.jsx'
import { renderRoute } from '../../src/routes/AppRouter.jsx'
import { NotFound } from '../../src/components/common/ui.jsx'
import { genres } from '../../src/config/genres.js'
import { CATALOG_MIX_PRESETS, SEE_ALL_PATHS, buildCatalogMixes, catalogMixPath, toPlaylistCard } from '../../src/utils/homeSections.js'

// Item 11: the Home section links open their own "see all" pages.

const text = (html) => html.replaceAll('<!-- -->', '')
const hrefs = (html) => [...html.matchAll(/href="([^"]*)"/g)].map((match) => match[1].replaceAll('&amp;', '&'))

const withShell = (t, pathname, element) => {
  const previousWindow = globalThis.window
  globalThis.window = { location: { pathname, search: '' } }
  t.after(() => { globalThis.window = previousWindow })
  return renderToStaticMarkup(
    <AppStoreProvider>
      <PlayerContext.Provider value={{}}>{element}</PlayerContext.Provider>
    </AppStoreProvider>,
  )
}

const album = (id, title, releaseDate) => ({ id, title, releaseDate, artistName: `Nghệ sĩ ${id}`, cover: 'aurora', coverArt: null, trackIds: [] })
const playlist = (id, title) => ({ id, title, description: '', cover: 'aurora', trackIds: [] })

describe('Home section links', () => {
  test('the see-all addresses are distinct pages, not Explore', () => {
    assert.deepEqual(SEE_ALL_PATHS, { newAlbums: '/albums/new', forYouPlaylists: '/playlists/for-you', genres: '/genres' })
  })

  test('Home links each section heading to its own page', (t) => {
    const html = text(withShell(t, '/', <HomePage />))
    const links = [...html.matchAll(/<a href="([^"]*)"[^>]*>([^<]*)<\/a>/g)].map((match) => [match[2], match[1]])
    const byLabel = (label) => links.filter(([name]) => name === label).map(([, href]) => href)
    assert.deepEqual(byLabel('Khám phá thêm'), ['/albums/new', '/playlists/for-you'])
    assert.deepEqual(byLabel('Tất cả thể loại'), ['/genres'])
  })

  test('the router renders a page for each see-all address', () => {
    assert.equal(renderRoute('/albums/new').type, NewAlbumsPage)
    assert.equal(renderRoute('/playlists/for-you').type, ForYouPlaylistsPage)
    assert.equal(renderRoute('/genres').type, GenresPage)
    assert.equal(renderRoute('/albums/new/extra').type, NotFound)
    assert.equal(renderRoute('/playlists').type, NotFound)
  })
})

describe('New albums page', () => {
  test('shows its title and starts in the loading state', (t) => {
    const html = text(withShell(t, '/albums/new', <NewAlbumsPage />))
    assert.match(html, /<h1[^>]*>Album mới phát hành<\/h1>/)
    assert.match(html, /role="status" aria-label="Đang tải album mới" aria-busy="true"/)
  })

  test('lists every album in server order (newest first) with links and play buttons', () => {
    const albums = [album('a3', 'Mới nhất', '2026-12-01'), album('a2', 'Giữa', '2026-06-01'), album('a1', 'Cũ nhất', '2025-01-01')]
    const html = text(renderToStaticMarkup(<NewAlbumsGrid status="ready" albums={albums} total={3} onPlay={() => {}} />))
    assert.ok(html.indexOf('Mới nhất') < html.indexOf('Giữa') && html.indexOf('Giữa') < html.indexOf('Cũ nhất'))
    assert.deepEqual([...new Set(hrefs(html))], ['/album/a3', '/album/a2', '/album/a1'])
    assert.equal(html.match(/aria-label="Phát album /g).length, 3)
    assert.match(html, /<ul[^>]*aria-label="Album mới phát hành"/)
    assert.doesNotMatch(html, /Đang hiển thị/)
  })

  test('says when the server holds more albums than the page shows', () => {
    const html = text(renderToStaticMarkup(<NewAlbumsGrid status="ready" albums={[album('a1', 'Một', '2026-01-01')]} total={60} />))
    assert.match(html, /Đang hiển thị 1 trong 60 album mới nhất\./)
    assert.doesNotMatch(html, /Phát album/)
  })

  test('has error and empty states', () => {
    const error = text(renderToStaticMarkup(<NewAlbumsGrid status="error" onRetry={() => {}} />))
    assert.match(error, /role="alert"/)
    assert.match(error, /Không tải được album mới\./)
    assert.match(error, /Thử lại/)
    const empty = text(renderToStaticMarkup(<NewAlbumsGrid status="ready" albums={[]} />))
    assert.match(empty, /Chưa có album mới\./)
  })
})

describe('Playlists for you page', () => {
  test('shows its title and starts in the loading state', (t) => {
    const html = text(withShell(t, '/playlists/for-you', <ForYouPlaylistsPage />))
    assert.match(html, /<h1[^>]*>Tuyển tập dành cho bạn<\/h1>/)
    assert.match(html, /aria-label="Đang tải tuyển tập"/)
  })

  test('lists every public playlist, beyond the Home preview of five', () => {
    const playlists = Array.from({ length: 7 }, (_, index) => playlist(`p${index}`, `Playlist ${index}`))
    const html = text(renderToStaticMarkup(<ForYouPlaylistGrid status="ready" playlists={playlists} mixStatus="loading" onPlayPlaylist={() => {}} />))
    assert.equal(html.match(/aria-label="Xem playlist /g).length, 7)
    assert.ok(hrefs(html).includes('/playlist/p6'))
    assert.doesNotMatch(html, /Đang tải tuyển tập/)
  })

  test('falls back to catalog mixes when there is no public playlist', () => {
    const mixes = buildCatalogMixes([{ id: 't1' }, { id: 't2' }], { random: () => 0 })
    const html = text(renderToStaticMarkup(<ForYouPlaylistGrid status="ready" playlists={[]} mixStatus="ready" mixes={mixes} onPlayMix={() => {}} />))
    for (const preset of CATALOG_MIX_PRESETS) assert.match(html, new RegExp(`Xem playlist ${preset.title}`))
    const waiting = text(renderToStaticMarkup(<ForYouPlaylistGrid status="ready" playlists={[]} mixStatus="loading" />))
    assert.match(waiting, /aria-label="Đang tải tuyển tập"/)
  })

  test('has error and empty states', () => {
    const error = text(renderToStaticMarkup(<ForYouPlaylistGrid status="error" onRetry={() => {}} />))
    assert.match(error, /Không tải được tuyển tập\./)
    assert.match(error, /Thử lại/)
    const catalogError = text(renderToStaticMarkup(<ForYouPlaylistGrid status="ready" playlists={[]} mixStatus="error" onRetryMixes={() => {}} />))
    assert.match(catalogError, /role="alert"/)
    assert.match(catalogError, /Thử lại/)
    const empty = text(renderToStaticMarkup(<ForYouPlaylistGrid status="ready" playlists={[]} mixStatus="ready" mixes={[]} />))
    assert.match(empty, /Chưa có tuyển tập công khai\./)
    assert.deepEqual(hrefs(empty), ['/explore'])
  })

  test('catalog mixes and playlist cards keep the Home rules', () => {
    const tracks = Array.from({ length: 8 }, (_, index) => ({ id: `t${index}`, duration: 60 }))
    const mixes = buildCatalogMixes(tracks, { random: () => 0.5, durationOf: (track) => track.duration, formatDuration: (seconds) => `${seconds}s` })
    assert.equal(mixes.length, CATALOG_MIX_PRESETS.length)
    assert.ok(mixes.every((mix) => mix.count === 5 && mix.trackIds.length === 5 && mix.duration === '300s'))
    assert.deepEqual(buildCatalogMixes([]), [])
    assert.equal(catalogMixPath({ trackIds: ['t1', 't2'], title: 'Mix A' }), '/playlist/recommended?ids=t1%2Ct2&title=Mix+A')
    assert.deepEqual(toPlaylistCard({ id: 9, name: 'Tên', songs: [{ song_id: 3 }] }), { id: '9', title: 'Tên', description: '', cover: 'aurora', trackIds: ['3'] })
  })
})

describe('Genres page', () => {
  test('shows its title and a tile for every genre, each opening that genre', () => {
    const html = text(renderToStaticMarkup(<GenresPage />))
    assert.match(html, /<h1[^>]*>Tất cả thể loại<\/h1>/)
    assert.deepEqual(hrefs(html), genres.map((genre) => `/explore?genre=${genre.id}`))
    for (const genre of genres) assert.ok(html.includes(genre.description))
    assert.match(html, /<ul[^>]*aria-label="Tất cả thể loại"/)
  })

  test('has an empty state', () => {
    assert.match(text(renderToStaticMarkup(<GenreGrid genres={[]} />)), /Chưa có thể loại nào\./)
  })
})
