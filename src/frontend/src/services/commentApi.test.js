import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { CommentApiError, createCommentApi, fromApiComment } from './commentApi.js'
import { fetchSongLyrics, isCatalogSongId } from './songApi.js'

// Feature 046 comments client and Feature 044 (T031) lyrics client.

const jsonResponse = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

function fakeFetch(responses) {
  const calls = []
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, ...options })
    const next = responses.shift()
    if (next instanceof Error) throw next
    return next
  }
  return { calls, fetchImpl }
}

const apiComment = { id: '5', song_id: '17', content: 'Hay quá', created_at: '2026-11-25T01:00:00.000Z', author: { id: 'u1', name: 'Minh Anh', avatar_url: null }, can_delete: true }

describe('commentApi', () => {
  test('list maps comments and has_more', async () => {
    const { calls, fetchImpl } = fakeFetch([jsonResponse(200, { success: true, data: [apiComment], pagination: { has_more: true } })])
    const result = await createCommentApi(fetchImpl).list('17', { limit: 20 })
    assert.equal(calls[0].url, '/songs/17/comments?limit=20')
    assert.deepEqual(result, {
      comments: [{ id: '5', parentId: null, userId: 'u1', author: 'Minh Anh', avatarUrl: null, text: 'Hay quá', createdAt: '2026-11-25T01:00:00.000Z', deleted: false, canDelete: true, replies: [], replyCount: 0, replyCursor: null }],
      hasMore: true,
      nextBefore: null,
    })
  })

  test('list reads an older page and returns where the next one starts', async () => {
    const page = (pagination) => jsonResponse(200, { success: true, data: [], pagination })
    const { calls, fetchImpl } = fakeFetch([page({ has_more: true, next_before: '12' }), page({ has_more: false, next_before: null })])
    const api = createCommentApi(fetchImpl)
    assert.equal((await api.list('17', { before: '40' })).nextBefore, '12')
    assert.equal(calls[0].url, '/songs/17/comments?limit=50&before=40')
    assert.equal((await api.list('17')).nextBefore, null)
  })

  test('list maps the replies of each comment', async () => {
    const reply = { ...apiComment, id: '6', parent_id: '5', content: 'Đồng ý', author: { id: 'u2', name: 'Hoàng Thái', avatar_url: 'https://example.com/a.png' }, can_delete: false }
    const { fetchImpl } = fakeFetch([jsonResponse(200, { success: true, data: [{ ...apiComment, parent_id: null, replies: [reply], reply_count: 40 }] })])
    const { comments: [thread] } = await createCommentApi(fetchImpl).list('17')
    assert.equal(thread.parentId, null)
    assert.equal(thread.replyCount, 40, 'the true count, not the preview length')
    assert.equal(thread.replyCursor, '6')
    assert.deepEqual(thread.replies, [{ id: '6', parentId: '5', userId: 'u2', author: 'Hoàng Thái', avatarUrl: 'https://example.com/a.png', text: 'Đồng ý', createdAt: '2026-11-25T01:00:00.000Z', deleted: false, canDelete: false, replies: [], replyCount: 0, replyCursor: null }])
  })

  test('a deleted comment has no author or text and cannot be deleted again', () => {
    const comment = fromApiComment({ ...apiComment, content: '', author: null, deleted: true, can_delete: true, reply_count: 2 })
    assert.deepEqual([comment.deleted, comment.author, comment.text, comment.avatarUrl, comment.canDelete, comment.replyCount], [true, '', '', null, false, 2])
  })

  test('listReplies reads the next page of a thread', async () => {
    const reply = { ...apiComment, id: '9', parent_id: '5' }
    const { calls, fetchImpl } = fakeFetch([
      jsonResponse(200, { success: true, data: [reply], pagination: { has_more: true } }),
      jsonResponse(200, { success: true, data: [], pagination: { has_more: false } }),
    ])
    const api = createCommentApi(fetchImpl)
    const page = await api.listReplies('5', { after: '8' })
    assert.equal(calls[0].url, '/comments/5/replies?limit=50&after=8')
    assert.deepEqual([page.hasMore, page.replies.map((item) => [item.id, item.parentId])], [true, [['9', '5']]])
    assert.deepEqual(await api.listReplies('5', { limit: 10 }), { replies: [], hasMore: false })
    assert.equal(calls[1].url, '/comments/5/replies?limit=10')
  })

  test('create sends parent_id for a reply', async () => {
    const { calls, fetchImpl } = fakeFetch([jsonResponse(201, { success: true, data: { ...apiComment, id: '6', parent_id: '5' } })])
    const reply = await createCommentApi(fetchImpl).create('17', 'Đồng ý', { parentId: '5' })
    assert.deepEqual(JSON.parse(calls[0].body), { content: 'Đồng ý', parent_id: '5' })
    assert.equal(reply.parentId, '5')
  })

  test('create posts the content and returns the new comment', async () => {
    const { calls, fetchImpl } = fakeFetch([jsonResponse(201, { success: true, data: apiComment })])
    const comment = await createCommentApi(fetchImpl).create('17', 'Hay quá')
    assert.equal(calls[0].method, 'POST')
    assert.equal(calls[0].url, '/songs/17/comments')
    assert.deepEqual(JSON.parse(calls[0].body), { content: 'Hay quá' })
    assert.equal(comment.text, 'Hay quá')
  })

  test('an answer that breaks off counts as lost', async () => {
    const broken = { ok: true, status: 200, json: async () => { throw new SyntaxError('Unexpected end of JSON input') } }
    const api = createCommentApi(fakeFetch([broken, broken, broken]).fetchImpl)
    for (const call of [() => api.create('17', 'Hay quá'), () => api.list('17'), () => api.listReplies('5')]) {
      await assert.rejects(call, (error) => error.status === 0 && /Không kết nối/.test(error.message))
    }
  })

  test('remove sends DELETE /comments/:id', async () => {
    const { calls, fetchImpl } = fakeFetch([
      jsonResponse(200, { success: true, data: { id: '5', soft_deleted: false, removed_parent_id: null } }),
      jsonResponse(200, { success: true, data: { id: '5', soft_deleted: true, removed_parent_id: null } }),
      jsonResponse(200, { success: true, data: { id: '7', soft_deleted: false, removed_parent_id: 5 } }),
    ])
    const api = createCommentApi(fetchImpl)
    assert.deepEqual(await api.remove('5'), { softDeleted: false, removedParentId: null })
    assert.deepEqual([calls[0].method, calls[0].url], ['DELETE', '/comments/5'])
    assert.deepEqual(await api.remove('5'), { softDeleted: true, removedParentId: null })
    assert.deepEqual(await api.remove('7'), { softDeleted: false, removedParentId: '5' })
  })

  test('errors carry the status, code and a readable message', async () => {
    const api = (response) => createCommentApi(fakeFetch([response]).fetchImpl)
    await assert.rejects(api(jsonResponse(403, { success: false, error: 'forbidden', message: 'Bạn chỉ có thể xóa bình luận của mình.' })).remove('5'),
      (error) => error instanceof CommentApiError && error.status === 403 && error.code === 'forbidden' && /chỉ có thể xóa/.test(error.message))
    await assert.rejects(api(jsonResponse(401, { success: false, message: 'Authentication is required.' })).create('17', 'x'),
      (error) => error.status === 401 && /đăng nhập lại/.test(error.message))
    await assert.rejects(api(jsonResponse(503, null)).list('17'), (error) => error.status === 503 && /tạm thời không khả dụng/.test(error.message))
    await assert.rejects(api(new TypeError('Failed to fetch')).list('17'), (error) => error.status === 0 && /Không kết nối/.test(error.message))
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' })
    await assert.rejects(api(abort).list('17'), (error) => error.name === 'AbortError')
  })

  test('fromApiComment falls back to a generic author name', () => {
    assert.equal(fromApiComment({ ...apiComment, author: null }).author, 'Người nghe AuraTune')
  })
})

describe('lyrics client', () => {
  test('isCatalogSongId', () => {
    assert.equal(isCatalogSongId('17'), true)
    assert.equal(isCatalogSongId(17), true)
    assert.equal(isCatalogSongId('9007199254740993'), true)
    assert.equal(isCatalogSongId('9223372036854775807'), true)
    assert.equal(isCatalogSongId('9223372036854775808'), false)
    assert.equal(isCatalogSongId(9007199254740993), false)
    assert.equal(isCatalogSongId('t1'), false)
    assert.equal(isCatalogSongId(''), false)
    assert.equal(isCatalogSongId(null), false)
  })

  test('fetchSongLyrics returns synced and plain lyrics', async () => {
    const { calls, fetchImpl } = fakeFetch([jsonResponse(200, { success: true, data: { song_id: '17', has_lyrics: true, synced: [{ time: 1, text: 'a' }], plain: null } })])
    assert.deepEqual(await fetchSongLyrics('17', { fetchImpl }), { synced: [{ time: 1, text: 'a' }], plain: null })
    assert.match(calls[0].url, /\/songs\/17\/lyrics$/)
  })

  test('fetchSongLyrics throws with the status when the request fails', async () => {
    const { fetchImpl } = fakeFetch([jsonResponse(404, { success: false, message: 'Không tìm thấy bài hát.' })])
    await assert.rejects(fetchSongLyrics('17', { fetchImpl }), (error) => error.status === 404 && error.message === 'Không tìm thấy bài hát.')
  })
})
