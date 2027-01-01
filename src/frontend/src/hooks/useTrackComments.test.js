import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { addComment, appendOlder, mergeReplies, removeComment } from './useTrackComments.js'

// Feature 046: how a posted, loaded or deleted comment changes the loaded threads.

const threads = () => [
  { id: '2', parentId: null, text: 'newest', replies: [], replyCount: 0 },
  { id: '1', parentId: null, text: 'older', author: 'Minh Anh', canDelete: true, replies: [{ id: '3', parentId: '1', text: 'reply' }], replyCount: 5, replyCursor: '3' },
]

describe('useTrackComments thread updates', () => {
  test('a new comment goes first with an empty reply list', () => {
    const next = addComment(threads(), { id: '9', parentId: null, text: 'new' })
    assert.deepEqual(next.map((thread) => thread.id), ['9', '2', '1'])
    assert.deepEqual([next[0].replies, next[0].replyCount], [[], 0])
  })

  test('a comment found again keeps its place between newer and older ones', () => {
    const threads = ['9', '7', '3'].map((id) => ({ id, replies: [] }))
    const order = (id) => addComment(threads, { id, parentId: null }).map((thread) => thread.id)
    assert.deepEqual([order('10'), order('8'), order('1')], [['10', '9', '7', '3'], ['9', '8', '7', '3'], ['9', '7', '3', '1']])
  })

  test('a reply goes at the end of its thread and counts', () => {
    const next = addComment(threads(), { id: '9', parentId: '1', text: 'second reply' })
    assert.deepEqual(next.map((thread) => thread.id), ['2', '1'])
    assert.deepEqual(next[1].replies.map((reply) => reply.id), ['3', '9'])
    assert.equal(next[1].replyCount, 6)
    assert.equal(next[1].replyCursor, '3', 'the next page still starts after the last reply read from the server')
    assert.deepEqual(addComment(threads(), { id: '9', parentId: 'gone' }), threads(), 'a reply to an unloaded thread is not shown')
  })

  test('a comment that is already loaded is not added twice', () => {
    assert.deepEqual(addComment(threads(), { id: '2', parentId: null, text: 'newest' }), threads())
    assert.deepEqual(addComment(threads(), { id: '3', parentId: '1', text: 'reply' }), threads())
  })

  test('older comments go after the loaded ones, once', () => {
    assert.deepEqual(appendOlder(threads(), [{ id: '1' }, { id: '0' }]).map((thread) => thread.id), ['2', '1', '0'])
  })

  test('mergeReplies adds a page in order, once, and settles the count on the last page', () => {
    const posted = addComment(threads(), { id: '9', parentId: '1', text: 'posted here' })
    const page = [{ id: '4', parentId: '1' }, { id: '5', parentId: '1' }]
    const more = mergeReplies(posted, '1', page, true)[1]
    assert.deepEqual(more.replies.map((reply) => reply.id), ['3', '4', '5', '9'])
    assert.deepEqual([more.replyCursor, more.repliesComplete, more.replyCount], ['5', false, 6])
    const last = mergeReplies([more], '1', [{ id: '6', parentId: '1' }, { id: '9', parentId: '1' }], false)[0]
    assert.deepEqual(last.replies.map((reply) => reply.id), ['3', '4', '5', '6', '9'])
    assert.deepEqual([last.replyCursor, last.repliesComplete, last.replyCount], ['9', true, 5])
  })

  test('removing a reply keeps the thread and lowers its count', () => {
    const next = removeComment(threads(), '3')
    assert.deepEqual(next.map((thread) => [thread.id, thread.replies.length, thread.replyCount]), [['2', 0, 0], ['1', 0, 4]])
  })

  test('a soft-deleted comment stays as "deleted" with its replies', () => {
    const [, deleted] = removeComment(threads(), '1', { softDeleted: true })
    assert.deepEqual(
      [deleted.deleted, deleted.text, deleted.author, deleted.canDelete, deleted.replies.length, deleted.replyCount],
      [true, '', '', false, 1, 5],
    )
  })

  test('a removed comment goes; so does a deleted comment with its last reply', () => {
    assert.deepEqual(removeComment(threads(), '2').map((thread) => thread.id), ['1'])
    const deleted = [{ ...threads()[1], deleted: true, replyCount: 1 }]
    assert.deepEqual(removeComment(deleted, '3', { removedParentId: '1' }), [])
    assert.deepEqual(removeComment(deleted, '3'), [], 'also when the response did not say so')
  })
})
