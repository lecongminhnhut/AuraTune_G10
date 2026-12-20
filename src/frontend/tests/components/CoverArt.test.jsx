import assert from 'node:assert/strict'
import test from 'node:test'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import CoverArt from '../../src/components/playlist/CoverArt.jsx'
import RecommendedItemCard from '../../src/components/recommendation/RecommendedItemCard.jsx'

const cover = 'https://example.invalid/cover.png'

test('real artwork renders at its original URL without the fallback motif', () => {
  const markup = renderToStaticMarkup(<CoverArt coverArt={cover} title="Quá Đã" showLabel />)

  assert.ok(markup.includes(`src="${cover}"`))
  assert.ok(markup.includes('alt="Quá Đã"'))
  assert.ok(!markup.includes('cover-motif'))
  assert.ok(markup.includes('>Quá Đã</span>'))
})

test('missing artwork still renders the decorative fallback', () => {
  const markup = renderToStaticMarkup(<CoverArt />)

  assert.ok(markup.includes('cover-motif'))
  assert.ok(!markup.includes('<img'))
})

test('recommendation artwork keeps its badge and play control without the motif', () => {
  const item = { type: 'song', id: '36', title: 'Quá Đã', image_url: cover, badge: 'Gợi ý' }
  const markup = renderToStaticMarkup(<RecommendedItemCard item={item} />)

  assert.ok(markup.includes(`src="${cover}"`))
  assert.ok(markup.includes('>Gợi ý</span>'))
  assert.ok(markup.includes('aria-label="Phát ngay bài hát Quá Đã"'))
  assert.ok(!markup.includes('cover-motif'))
})
