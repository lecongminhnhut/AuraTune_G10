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
import { catalogGenre, catalogGenreId, genreExplorePath, listCatalogGenres } from '../../src/utils/catalogGenres.js'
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
  // Chromium review case: a Jazz song and a song labelled "Soul-RnB".
  const tracks = [
    { id: '1', genre: 'V-Pop' }, { id: '2', genre: 'Soul-RnB' }, { id: '3', genre: 'Jazz' },
    { id: '4', genre: 'jazz' }, { id: '5', genre: 'R&B' }, { id: '6', genre: 'Vinahouse' }, { id: '7', genre: '' },
  ]

  test('shows its title and starts in the loading state', (t) => {
    const html = text(withShell(t, '/genres', <GenresPage />))
    assert.match(html, /<h1[^>]*>Tất cả thể loại<\/h1>/)
    assert.match(html, /aria-label="Đang tải thể loại"/)
  })

  test('lists every catalog genre, merging spellings, each opening that genre', () => {
    const html = text(renderToStaticMarkup(<GenreGrid status="ready" genres={listCatalogGenres(tracks)} />))
    assert.deepEqual(hrefs(html), ['/explore?genre=vpop', '/explore?genre=rnb', '/explore?genre=jazz', '/explore?genre=vinahouse'])
    assert.match(html, />R&amp;B \/ Soul</)
    assert.match(html, />Jazz</)
    assert.match(html, /2 bài hát/)
    assert.match(html, /<ul[^>]*aria-label="Tất cả thể loại"/)
    // Taxonomy genres use responsive artwork; other catalog genres use a generated fallback.
    assert.deepEqual([...html.matchAll(/\bsrc="\/artwork\/genres\/([a-z]+)\.webp"/g)].map((match) => match[1]), ['vpop', 'rnb'])
    assert.match(html, /\/artwork\/genres\/vpop-480\.webp 480w/)
    assert.equal([...html.matchAll(/data-artwork-kind="genre" data-artwork-state="fallback"/g)].length, 2)
  })

  test('has loading, error and empty states', () => {
    assert.match(text(renderToStaticMarkup(<GenreGrid status="loading" />)), /role="status" aria-label="Đang tải thể loại"/)
    const error = text(renderToStaticMarkup(<GenreGrid status="error" onRetry={() => {}} />))
    assert.match(error, /role="alert"/)
    assert.match(error, /Thử lại/)
    assert.match(text(renderToStaticMarkup(<GenreGrid status="ready" genres={[]} />)), /Kho nhạc chưa có bài hát nào được gắn thể loại\./)
  })

  test('every tile opens a genre the Explore filter finds tracks for', () => {
    for (const genre of listCatalogGenres(tracks)) {
      const wanted = catalogGenreId(new URL(genreExplorePath(genre), 'http://x').searchParams.get('genre'))
      assert.ok(tracks.some((track) => catalogGenreId(track.genre) === wanted), genre.name)
    }
  })
})

describe('Shared genre rule', () => {
  test('maps catalog spellings to the taxonomy, other text to its own genre', () => {
    for (const spelling of ['Soul-RnB', 'R&B', 'RnB', 'R&B / Soul', 'rnb', 'Soul']) assert.equal(catalogGenreId(spelling), 'rnb', spelling)
    assert.equal(catalogGenreId('Lo-fi'), 'lofi')
    assert.equal(catalogGenreId('Nhạc Trẻ'), 'vpop')
    assert.deepEqual(catalogGenre('  Jazz  Fusion '), { id: 'jazzfusion', name: 'Jazz Fusion', taxonomy: null })
    assert.equal(catalogGenre(''), null)
    assert.equal(catalogGenreId(undefined), '')
  })

  test('orders taxonomy genres first, then the others by track count and name', () => {
    const list = listCatalogGenres([{ genre: 'Rock' }, { genre: 'Jazz' }, { genre: 'Jazz' }, { genre: 'Ballad' }, { genre: 'V-Pop' }, { genre: 'Blues' }])
    assert.deepEqual(list.map((genre) => [genre.id, genre.songCount]), [['vpop', 1], ['ballad', 1], ['jazz', 2], ['blues', 1], ['rock', 1]])
    assert.equal(list[0].description, genres[0].description)
  })

  test('genre addresses are encoded', () => {
    assert.equal(genreExplorePath({ id: 'r&b x' }), '/explore?genre=r%26b%20x')
  })
})
