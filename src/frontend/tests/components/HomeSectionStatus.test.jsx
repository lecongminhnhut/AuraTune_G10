import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../src/components/home/SectionStatus.jsx'
import { AlbumCard } from '../../src/components/playlist/MediaCards.jsx'

// Group 020: per-section states on Home and Charts (021-FR-006..FR-008, 024-FR-013).

const text = (html) => html.replaceAll('<!-- -->', '')

describe('Home section states', () => {
  test('the loading state is announced and shows placeholders', () => {
    const html = renderToStaticMarkup(<SectionSkeleton label="Đang tải album mới" count={3} />)
    assert.match(html, /role="status"/)
    assert.match(html, /aria-label="Đang tải album mới"/)
    assert.match(html, /aria-busy="true"/)
    assert.equal(html.match(/animate-pulse/g).length, 3)
  })

  test('the row placeholder is used for ranked lists', () => {
    const html = renderToStaticMarkup(<SectionSkeleton variant="rows" count={2} />)
    assert.equal(html.match(/h-14 animate-pulse/g).length, 2)
  })

  test('the error state shows the message and a Thử lại button', () => {
    const html = text(renderToStaticMarkup(<SectionError message="Không tải được album mới." onRetry={() => {}} />))
    assert.match(html, /role="alert"/)
    assert.match(html, /Không tải được album mới\./)
    assert.match(html, /<button type="button"[^>]*>.*Thử lại<\/button>/)
  })

  test('the error state has no button without a retry action', () => {
    assert.doesNotMatch(renderToStaticMarkup(<SectionError />), /<button/)
  })

  test('the empty state shows its text', () => {
    assert.match(renderToStaticMarkup(<SectionEmpty>Chưa có album mới.</SectionEmpty>), /Chưa có album mới\./)
  })
})

describe('AlbumCard on Home (025-FR-004)', () => {
  test('shows the artist without a stray separator when the release date is unknown', () => {
    const html = text(renderToStaticMarkup(<AlbumCard album={{ id: '3', title: 'The Man I’m Not', cover: 'aurora', releaseDate: '' }} artistName="Soft and Furious" onPlay={() => {}} />))
    assert.match(html, />Soft and Furious</)
    assert.match(html, /href="\/album\/3"/)
    assert.match(html, /aria-label="Phát album The Man I’m Not"/)
  })

  test('shows the year and the artist when both are known', () => {
    const html = text(renderToStaticMarkup(<AlbumCard album={{ id: '1', title: 'Lo-fi', cover: 'aurora', releaseDate: '2025-06-01' }} artistName="HoliznaCC0" />))
    assert.match(html, />2025 · HoliznaCC0</)
    assert.doesNotMatch(html, /Phát album/)
  })
})
