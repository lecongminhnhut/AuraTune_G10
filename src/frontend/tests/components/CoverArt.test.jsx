import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import CoverArt from '../../src/components/playlist/CoverArt.jsx'
import PlaylistArtwork from '../../src/components/playlist/PlaylistArtwork.jsx'
import RecommendedItemCard from '../../src/components/recommendation/RecommendedItemCard.jsx'

const cover = 'https://example.invalid/cover.png'

test('saved artwork has priority over the playlist collage and uses its exact URL', () => {
  const saved = `${cover}?v=15&width=320`
  const markup = renderToStaticMarkup(<PlaylistArtwork playlist={{ id: '19', title: 'Quá Đã', coverUrl: saved, songs: [{ cover_url: cover }] }} showLabel />)

  assert.ok(markup.includes(`src="${cover}?v=15&amp;width=320"`))
  assert.ok(markup.includes('alt="Quá Đã"'))
  assert.ok(!markup.includes('artwork-illustration'))
  assert.ok(!markup.includes('artwork-mosaic'))
  assert.ok(!markup.includes('artwork-title'))
})

test('empty playlists get distinct generated compositions for their identities', () => {
  const markup = renderToStaticMarkup(<CoverArt kind="playlist" entityId="13" title="chill" />)
  const hello = renderToStaticMarkup(<CoverArt kind="playlist" entityId="12" title="hello" />)
  assert.ok(markup.includes('artwork-illustration'))
  assert.ok(!markup.includes('<img'))
  const artwork = (html) => html.match(/<path d="[^"]+" fill="url\(#[^"]+/g)?.map(path => path.split('fill=')[0])
  assert.notDeepEqual(artwork(markup), artwork(hello))
})

test('playlist collage deduplicates artwork from its own tracks and keeps their order', () => {
  const album = 'https://example.invalid/album.webp'
  const markup = renderToStaticMarkup(<PlaylistArtwork playlist={{
    id: '19', title: 'OKok', songs: [{ cover_url: cover }, { coverUrl: cover }, { coverArt: album }, { title: 'No image' }],
  }} />)

  assert.ok(markup.includes('data-artwork-tiles="2"'))
  assert.equal(markup.split(`src="${cover}"`).length, 2)
  assert.ok(markup.indexOf(cover) < markup.indexOf(album))
})

test('a catalog mix shows its category art only when its own cover is unavailable', () => {
  const mix = { id: 'home-pick-1', title: 'Nghe thêm một chút', artCategory: 'chill', songs: [{ cover_url: cover }] }
  const generated = renderToStaticMarkup(<PlaylistArtwork playlist={mix} />)
  assert.match(generated, /data-aura-category="chill"/)
  const saved = renderToStaticMarkup(<PlaylistArtwork playlist={{ ...mix, coverUrl: cover }} />)
  assert.ok(saved.includes(`src="${cover}"`))
  assert.doesNotMatch(saved, /data-aura-category/)
})

test('recommendation artwork keeps its badge and play control without the motif', () => {
  const item = { type: 'song', id: '36', title: 'Quá Đã', image_url: cover, badge: 'Gợi ý' }
  const markup = renderToStaticMarkup(<RecommendedItemCard item={item} />)

  assert.ok(markup.includes(`src="${cover}"`))
  assert.ok(markup.includes('>Gợi ý</span>'))
  assert.ok(markup.includes('aria-label="Phát ngay bài hát Quá Đã"'))
  assert.ok(!markup.includes('artwork-illustration'))
})
