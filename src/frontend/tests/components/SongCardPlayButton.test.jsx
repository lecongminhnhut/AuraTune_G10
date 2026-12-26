import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import RecommendedItemCard from '../../src/components/recommendation/RecommendedItemCard.jsx'
import MoodItemCard from '../../src/components/mood/MoodItemCard.jsx'
import { PlayerContext } from '../../src/context/PlayerContext.jsx'

const song = { id: 'rec-26', type: 'song', target_id: '26', title: 'Midnight Signal', subtitle: 'Nguyễn Thanh Huy', image_url: 'night', badge: 'Gợi ý' }

const render = (Card, player = null) => renderToStaticMarkup(
  <PlayerContext.Provider value={player}><Card item={song} /></PlayerContext.Provider>,
)

// Each <button> must close before the next one opens: a button inside a button is invalid HTML
// and makes the inner play button's click also count as a click on the card.
const hasNestedButton = (html) => {
  let depth = 0
  for (const [tag] of html.matchAll(/<\/?button\b/g)) {
    depth += tag === '<button' ? 1 : -1
    if (depth > 1) return true
  }
  return false
}

for (const [name, Card] of [['RecommendedItemCard', RecommendedItemCard], ['MoodItemCard', MoodItemCard]]) {
  describe(`${name} song play button`, () => {
    test('is a separate keyboard-accessible button, not nested in the card button', () => {
      const html = render(Card)
      assert.equal(hasNestedButton(html), false)
      assert.match(html, /<button type="button"[^>]*aria-label="Phát ngay bài hát Midnight Signal"/)
      assert.match(html, /<button type="button"[^>]*>(?:<span[^>]*>)?Midnight Signal/)
    })

    test('shows pause when the card song is playing in the bottom player', () => {
      const html = render(Card, { track: { id: 26 }, isPlaying: true })
      assert.match(html, /aria-label="Tạm dừng bài hát Midnight Signal"/)
      assert.doesNotMatch(html, /Phát ngay bài hát/)
    })

    test('offers play again when the card song is paused or another song is loaded', () => {
      assert.match(render(Card, { track: { id: 26 }, isPlaying: false }), /aria-label="Phát ngay bài hát Midnight Signal"/)
      assert.match(render(Card, { track: { id: 7 }, isPlaying: true }), /aria-label="Phát ngay bài hát Midnight Signal"/)
    })

    test('renders main and featured credits with their linked catalog identity', () => {
      const credits = [{ id: '11', name: 'nhien', is_public: true }, { id: '10', name: 'Yan', is_public: true, is_featured: true }]
      const html = renderToStaticMarkup(<Card item={{ ...song, extra: { artist_credits: credits } }} />)
      assert.match(html, /href="\/artist\/11"[^>]*>nhien<\/a> feat\. <a href="\/artist\/10"[^>]*>Yan<\/a>/)
    })
  })
}
