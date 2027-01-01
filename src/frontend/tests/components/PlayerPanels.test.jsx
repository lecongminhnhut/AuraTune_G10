import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import CommentThread, { CommentAvatar, initialOf, limitText } from '../../src/components/player/CommentThread.jsx'
import LyricsPanel from '../../src/components/player/LyricsPanel.jsx'

// Group 040: comment thread (Feature 046) and lyrics loading states (Feature 044, T031).

// loginPath() reads the current address for the "next" parameter.
globalThis.window ??= { location: { pathname: '/', search: '' } }

const now = Date.parse('2026-11-25T12:00:00Z')
const comments = [
  { id: '2', author: 'Linh', text: 'Mới nhất', createdAt: new Date(now - 60000 * 3).toISOString(), canDelete: true },
  { id: '1', author: 'Minh Anh', text: 'Cũ hơn', createdAt: new Date(now - 86400000).toISOString(), canDelete: false },
]
const render = (props) => renderToStaticMarkup(
  <CommentThread title="Glad" comments={[]} signedIn={false} canPost={false} onSubmit={async () => null} onDelete={() => {}} now={now} {...props} />,
)

describe('CommentThread (Feature 046)', () => {
  test('guests read comments and see a sign-in prompt instead of the input (FR-006, FR-015)', () => {
    const html = render({ comments })
    assert.match(html, /Mới nhất[\s\S]*Cũ hơn/, 'newest first, as given')
    assert.match(html, /3 phút trước/)
    assert.match(html, /1 ngày trước/)
    assert.match(html, /Đăng nhập<\/a> để bình luận/)
    assert.doesNotMatch(html, /Viết bình luận/)
  })

  test('only comments the viewer may delete show the delete action (FR-011)', () => {
    const html = render({ comments, signedIn: true, canPost: true })
    assert.equal(html.match(/aria-label="Xóa bình luận"/g)?.length, 1)
    assert.match(html, /aria-label="Viết bình luận"/)
  })

  test('the input holds 300 characters, counting an emoji as one like the server does (FR-009)', () => {
    const full = `${'a'.repeat(299)}🎧`
    assert.equal(limitText(full), full)
    assert.equal(limitText(`${full}b`), full)
  })

  test('older comments are offered only while there are some', () => {
    assert.doesNotMatch(render({ comments }), /Xem bình luận cũ hơn/)
    assert.match(render({ comments, onLoadOlder: () => {} }), /Xem bình luận cũ hơn/)
  })

  test('a signed-in account that cannot post here is told to use an AuraTune account', () => {
    assert.match(render({ signedIn: true, canPost: false }), /bằng tài khoản AuraTune để bình luận/)
  })

  test('empty, loading and error states (FR-014)', () => {
    assert.match(render({ status: 'ready' }), /Chưa có bình luận nào/)
    const loading = render({ status: 'loading' })
    assert.match(loading, /Đang tải bình luận/)
    assert.doesNotMatch(loading, /Chưa có bình luận nào/)
    const error = render({ status: 'error', error: 'Bình luận tạm thời không khả dụng.', onRetry: () => {} })
    assert.match(error, /role="alert"/)
    assert.match(error, /Bình luận tạm thời không khả dụng\./)
    assert.match(error, /Thử lại/)
  })

  test('long words wrap inside the panel', () => {
    assert.match(render({ comments: [{ ...comments[0], text: 'a'.repeat(300) }] }), /overflow-wrap:anywhere/)
  })
})

describe('CommentThread replies (one level)', () => {
  const reply = (id, author, text) => ({ id, parentId: '1', author, text, createdAt: new Date(now - 60000).toISOString(), canDelete: false, replies: [] })
  const thread = { ...comments[1], replies: [reply('r1', 'Hoàng Thái', 'Phản hồi một'), reply('r2', 'Linh', 'Phản hồi hai'), reply('r3', 'Minh Anh', 'Phản hồi ba'), reply('r4', 'Linh', 'Phản hồi bốn')] }

  test('replies are indented under their comment and collapsed after the first two', () => {
    const html = render({ comments: [thread] })
    assert.match(html, /Cũ hơn[\s\S]*aria-label="Phản hồi bình luận của Minh Anh"[\s\S]*Phản hồi một[\s\S]*Phản hồi hai/)
    assert.doesNotMatch(html, /Phản hồi ba|Phản hồi bốn/)
    assert.match(html, /Xem thêm phản hồi \(<!-- -->2<!-- -->\)|Xem thêm phản hồi \(2\)/)
    assert.match(html, /ml-\[38px\][^"]*border-l/)
  })

  test('an expanded thread shows every reply and can be collapsed again', () => {
    const html = render({ comments: [thread], initialExpanded: ['1'] })
    assert.match(html, /Phản hồi một[\s\S]*Phản hồi hai[\s\S]*Phản hồi ba[\s\S]*Phản hồi bốn/)
    assert.doesNotMatch(html, /Xem thêm phản hồi/)
    assert.match(html, /Ẩn bớt phản hồi/)
  })

  test('two replies or fewer need no "see more"', () => {
    const html = render({ comments: [{ ...thread, replies: thread.replies.slice(0, 2) }] })
    assert.doesNotMatch(html, /Xem thêm phản hồi|Ẩn bớt phản hồi/)
  })

  test('"Trả lời" appears on comments and replies only for listeners who can post', () => {
    assert.doesNotMatch(render({ comments: [thread] }), />Trả lời</)
    const html = render({ comments: [thread], signedIn: true, canPost: true })
    assert.equal(html.match(/>Trả lời<\/button>/g)?.length, 3, 'the comment and its two visible replies')
    assert.match(html, /aria-label="Trả lời Hoàng Thái"/)
  })

  test('the input names who is being replied to and can be cancelled', () => {
    const html = render({ comments: [thread], signedIn: true, canPost: true, initialReplyTo: { parentId: '1', author: 'Hoàng Thái' } })
    assert.match(html, /Đang trả lời <span[^>]*>Hoàng Thái<\/span>/)
    assert.match(html, /placeholder="Trả lời Hoàng Thái…"/)
    assert.match(html, /aria-label="Hủy trả lời"/)
    assert.match(html, /aria-label="Gửi phản hồi"/)
  })

  test('replies not loaded yet count in "Xem thêm phản hồi" when the thread can load more', () => {
    const partial = { ...thread, replies: thread.replies.slice(0, 3), replyCount: 1001 }
    assert.match(render({ comments: [partial], onLoadReplies: () => {} }), /Xem thêm phản hồi \((<!-- -->)?999(<!-- -->)?\)/)
    assert.match(render({ comments: [partial], onLoadReplies: () => {}, initialExpanded: ['1'] }), /Phản hồi ba[\s\S]*Xem thêm phản hồi \((<!-- -->)?998(<!-- -->)?\)/)
    assert.match(render({ comments: [partial] }), /Xem thêm phản hồi \((<!-- -->)?1(<!-- -->)?\)/, 'without a loader only loaded replies count')
    assert.doesNotMatch(render({ comments: [{ ...partial, repliesComplete: true }], onLoadReplies: () => {}, initialExpanded: ['1'] }), /Xem thêm phản hồi/)
    const loading = render({ comments: [partial], onLoadReplies: () => {}, loadingRepliesId: '1', initialExpanded: ['1'] })
    assert.match(loading, /Đang tải phản hồi…/)
    assert.match(loading, /disabled=""[^>]*aria-busy="true"|aria-busy="true"[^>]*disabled=""/)
  })

  test('a deleted comment keeps its place and its replies, without author, text or actions', () => {
    const deleted = { ...thread, deleted: true, author: '', text: '', canDelete: false, replies: thread.replies.slice(0, 1), replyCount: 1 }
    const html = render({ comments: [deleted], signedIn: true, canPost: true })
    assert.match(html, /Bình luận đã bị xóa[\s\S]*aria-label="Phản hồi bình luận đã bị xóa"[\s\S]*Phản hồi một/)
    assert.doesNotMatch(html, /Cũ hơn/)
    assert.equal(html.match(/>Trả lời<\/button>/g)?.length, 1, 'only the reply can be answered')
    assert.doesNotMatch(html, /aria-label="Xóa bình luận"/)
  })

  test('a reply target whose thread is gone falls back to a new comment', () => {
    const html = render({ comments: [thread], signedIn: true, canPost: true, initialReplyTo: { parentId: 'deleted', author: 'Linh' } })
    assert.doesNotMatch(html, /Đang trả lời/)
    assert.match(html, /aria-label="Viết bình luận"/)
  })
})

describe('CommentAvatar', () => {
  test('shows the picture without sending the page as referrer, or the initial without one', () => {
    const picture = renderToStaticMarkup(<CommentAvatar url="https://example.com/a.png" name="Hoàng Thái" />)
    assert.match(picture, /<img[^>]*src="https:\/\/example.com\/a.png"/)
    assert.match(picture, /referrerPolicy="no-referrer"/)
    const initial = renderToStaticMarkup(<CommentAvatar url={null} name="  hoàng Thái" />)
    assert.doesNotMatch(initial, /<img/)
    assert.match(initial, />H<\/span>/)
  })

  test('initialOf handles accents, emoji and empty names', () => {
    assert.equal(initialOf('Ánh'), 'Á')
    assert.equal(initialOf('🎧 fan'), '🎧')
    assert.equal(initialOf('   '), '?')
    assert.equal(initialOf(null), '?')
  })
})

describe('LyricsPanel states (T031)', () => {
  const track = { id: '17', title: 'Glad', lyrics: [], plainLyrics: null }
  test('loading and error', () => {
    assert.match(renderToStaticMarkup(<LyricsPanel track={track} elapsed={0} onSeekLine={() => {}} status="loading" />), /Đang tải lời bài hát/)
    const error = renderToStaticMarkup(<LyricsPanel track={track} elapsed={0} onSeekLine={() => {}} status="error" onRetry={() => {}} />)
    assert.match(error, /Không tải được lời bài hát/)
    assert.match(error, /Thử lại/)
  })

  test('lyrics from the API: synced lines, plain text, or a no-lyrics notice', () => {
    const synced = renderToStaticMarkup(<LyricsPanel track={{ ...track, lyrics: [{ time: 0, text: 'Dòng một' }, { time: 5, text: 'Dòng hai' }] }} elapsed={6} onSeekLine={() => {}} />)
    assert.match(synced, /aria-current="true"[^>]*>Dòng hai/)
    assert.match(renderToStaticMarkup(<LyricsPanel track={{ ...track, plainLyrics: 'Lời thường' }} elapsed={0} onSeekLine={() => {}} />), /Lời thường/)
    const empty = renderToStaticMarkup(<LyricsPanel track={track} elapsed={0} onSeekLine={() => {}} />)
    assert.match(empty, /Bài hát này chưa có lời\./)
    assert.doesNotMatch(empty, /không lời/)
    const instrumental = renderToStaticMarkup(<LyricsPanel track={{ ...track, instrumental: true }} elapsed={0} onSeekLine={() => {}} />)
    assert.match(instrumental, /Đây là bài hát không lời\./)
    assert.match(renderToStaticMarkup(<LyricsPanel track={{ ...track, filterEvidence: { instrumental: true } }} elapsed={0} onSeekLine={() => {}} />), /không lời/)
  })

  test('synced lyrics show every line, with passed, current and upcoming lines marked', () => {
    const lines = [{ time: 0, text: 'Một' }, { time: 4, text: 'Hai' }, { time: 8, text: 'Ba' }, { time: 12, text: 'Bốn' }]
    const html = renderToStaticMarkup(<LyricsPanel track={{ ...track, lyrics: lines }} elapsed={9} onSeekLine={() => {}} />)
    const states = [...html.matchAll(/data-state="(\w+)"[^>]*>([^<]+)</g)].map(([, state, text]) => `${text}:${state}`)
    assert.deepEqual(states, ['Một:past', 'Hai:past', 'Ba:current', 'Bốn:upcoming'])
    assert.equal(html.match(/aria-current="true"/g).length, 1)
    assert.match(html, /title="Phát từ 0:08"/)
  })

  test('synced lyrics use the precise audio position when the player provides it', () => {
    const lines = [{ time: 0, text: 'Một' }, { time: 4, text: 'Hai' }]
    const html = renderToStaticMarkup(<LyricsPanel track={{ ...track, lyrics: lines }} elapsed={3} readPosition={() => 4.02} onSeekLine={() => {}} />)
    assert.match(html, /aria-current="true"[^>]*>Hai/)
  })
})
