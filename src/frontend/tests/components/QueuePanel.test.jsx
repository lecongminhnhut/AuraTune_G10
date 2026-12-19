import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { QueueDialog } from '../../src/components/player/QueuePanel.jsx'

// Group 050: queue panel controls (051 view and save, 053 step controls).

const track = (id, title = `Bài ${id}`) => ({ id, title, artist: 'AuraTune' })
const noop = () => {}
const render = ({ current = track('1', 'Đang phát'), upcoming = [] } = {}) => renderToStaticMarkup(
  <QueueDialog player={{ track: current, upcoming, clearUpcoming: noop }} onClose={noop} onSaveAsPlaylist={noop} />,
)
const buttonTag = (html, label) => html.match(new RegExp(`<button[^>]*aria-label="${label}"[^>]*>`))?.[0] ?? ''

describe('QueuePanel step controls (053)', () => {
  const html = render({ upcoming: [track('2', 'Một'), track('3', 'Hai'), track('4', 'Ba')] })

  test('every upcoming track has up and down controls named after the track (FR-002, FR-009)', () => {
    for (const title of ['Một', 'Hai', 'Ba']) {
      assert.ok(buttonTag(html, `Đưa ${title} lên trên`), `up control for ${title}`)
      assert.ok(buttonTag(html, `Đưa ${title} xuống dưới`), `down control for ${title}`)
    }
  })

  test('up is disabled on the first track and down on the last (FR-004)', () => {
    assert.match(buttonTag(html, 'Đưa Một lên trên'), /disabled=""/)
    assert.doesNotMatch(buttonTag(html, 'Đưa Một xuống dưới'), /disabled=""/)
    assert.doesNotMatch(buttonTag(html, 'Đưa Hai lên trên'), /disabled=""/)
    assert.doesNotMatch(buttonTag(html, 'Đưa Hai xuống dưới'), /disabled=""/)
    assert.match(buttonTag(html, 'Đưa Ba xuống dưới'), /disabled=""/)
  })

  test('with one upcoming track both step controls are disabled', () => {
    const single = render({ upcoming: [track('2', 'Một')] })
    assert.match(buttonTag(single, 'Đưa Một lên trên'), /disabled=""/)
    assert.match(buttonTag(single, 'Đưa Một xuống dưới'), /disabled=""/)
  })

  test('the current track has no move or remove controls (053-FR-005, 052-FR-009)', () => {
    assert.doesNotMatch(html, /Đưa Đang phát/)
    assert.doesNotMatch(html, /Xóa Đang phát/)
  })
})

describe('QueuePanel view and save (051)', () => {
  test('keeps the underlying page accessible with no dismissal backdrop', () => {
    const html = render()
    assert.match(html, /^<section id="playback-queue" role="dialog"/)
    assert.doesNotMatch(html, /aria-modal="true"|fixed inset-0/)
    assert.match(html, /aria-label="Đóng danh sách chờ"/)
  })

  test('shows the upcoming count and the capacity (FR-003, FR-013)', () => {
    const html = render({ upcoming: [track('2'), track('3')] }).replaceAll('<!-- -->', '')
    assert.match(html, /Tiếp theo · 2/)
    assert.match(html, /3\/50 bài/)
  })

  test('an empty queue shows guidance and hides clear all (FR-007)', () => {
    const html = render()
    assert.match(html, /Chưa có bài nào trong hàng chờ/)
    assert.doesNotMatch(html, /Xóa tất cả/)
  })

  test('offers Save as Playlist, disabled when nothing is playing (FR-012)', () => {
    assert.doesNotMatch(render().match(/<button[^>]*>(?:(?!<\/button>).)*Lưu thành playlist/s)?.[0] ?? '', /disabled=""/)
    const idle = render({ current: { id: '', title: 'Chưa phát nhạc', artist: '' } })
    assert.match(idle.match(/<button[^>]*>(?:(?!<\/button>).)*Lưu thành playlist/s)?.[0] ?? '', /disabled=""/)
  })
})
