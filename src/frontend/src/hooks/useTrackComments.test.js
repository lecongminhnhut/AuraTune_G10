import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { addComment, removeComment } from './useTrackComments.js'

// Feature 046: how a posted or deleted comment changes the loaded threads.

const threads = () => [
  { id: '2', parentId: null, text: 'newest', replies: [] },
  { id: '1', parentId: null, text: 'older', replies: [{ id: '3', parentId: '1', text: 'reply' }] },
]

describe('useTrackComments thread updates', () => {
  test('a new comment goes first with an empty reply list', () => {
    const next = addComment(threads(), { id: '9', parentId: null, text: 'new' })
    assert.deepEqual(next.map((thread) => thread.id), ['9', '2', '1'])
    assert.deepEqual(next[0].replies, [])
  })

  test('a reply goes at the end of its thread', () => {
    const next = addComment(threads(), { id: '9', parentId: '1', text: 'second reply' })
    assert.deepEqual(next.map((thread) => thread.id), ['2', '1'])
    assert.deepEqual(next[1].replies.map((reply) => reply.id), ['3', '9'])
    assert.deepEqual(addComment(threads(), { id: '9', parentId: 'gone' }), threads(), 'a reply to an unloaded thread is not shown')
  })

  test('removing a comment removes its replies; removing a reply keeps the thread', () => {
    assert.deepEqual(removeComment(threads(), '1').map((thread) => thread.id), ['2'])
    const next = removeComment(threads(), '3')
    assert.deepEqual(next.map((thread) => [thread.id, thread.replies.length]), [['2', 0], ['1', 0]])
  })
})
