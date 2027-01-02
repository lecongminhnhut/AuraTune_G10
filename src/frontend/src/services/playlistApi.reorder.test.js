import { test, mock } from 'node:test'
import assert from 'node:assert/strict'
import { playlistApi } from './playlistApi.js'

const detail = trackIds => ({ id: '7', trackIds })
const lostResponse = () => Object.assign(new TypeError('Failed to fetch'))

function stub(t, { live, reorder }) {
  const reads = []
  const get = mock.method(playlistApi, 'workflowGet', async () => { reads.push(true); return { data: detail(live()), etag: '"playlist-4"' } })
  const write = mock.method(playlistApi, 'workflowReorder', reorder)
  t.after(() => { get.mock.restore(); write.mock.restore() })
  return reads
}

test('a lost response counts as saved when the server already has the requested order', async t => {
  let live = ['1', '2', '3']
  stub(t, { live: () => live, reorder: async () => { live = ['3', '1', '2']; throw lostResponse() } })
  const result = await playlistApi.reorder('7', ['3', '1', '2'])
  assert.deepEqual(result.trackIds, ['3', '1', '2'])
})

test('readback accepts a committed partial reorder with unselected members in their original slots', async t => {
  let live = ['1', '2', '3']
  const requested = ['3', '1']
  stub(t, { live: () => live, reorder: async (_id, revision, songIds) => {
    assert.equal(revision, '"playlist-4"')
    assert.deepEqual(songIds, requested)
    live = ['3', '2', '1']
    throw lostResponse()
  } })
  const result = await playlistApi.reorder('7', requested)
  assert.deepEqual(result.trackIds, ['3', '2', '1'])
})

test('a lost response still fails when the server order differs, and the old order is never replayed', async t => {
  const writes = []
  stub(t, { live: () => ['1', '2', '3'], reorder: async (...args) => { writes.push(args); throw lostResponse() } })
  await assert.rejects(playlistApi.reorder('7', ['3', '1', '2']), /Failed to fetch/)
  assert.equal(writes.length, 1)
})

test('falls back to the plain reorder endpoint when the database lacks the workflow migration', async t => {
  const get = mock.method(playlistApi, 'workflowGet', async () => { throw Object.assign(new Error('not installed'), { status: 503, code: 'PLAYLIST_WORKFLOW_UNAVAILABLE' }) })
  const write = mock.method(playlistApi, 'workflowReorder', async () => assert.fail('must not use the workflow write'))
  const legacy = mock.method(playlistApi, 'legacyReorder', async (id, songIds) => ({ id, trackIds: songIds }))
  t.after(() => { get.mock.restore(); write.mock.restore(); legacy.mock.restore() })
  const result = await playlistApi.reorder('7', ['3', '1', '2'])
  assert.deepEqual(result.trackIds, ['3', '1', '2'])
  assert.equal(legacy.mock.callCount(), 1)
})

test('other read errors are not turned into a plain reorder', async t => {
  const get = mock.method(playlistApi, 'workflowGet', async () => { throw Object.assign(new Error('Server down'), { status: 503, code: 'INTERNAL_ERROR' }) })
  const legacy = mock.method(playlistApi, 'legacyReorder', async () => assert.fail('must not fall back'))
  t.after(() => { get.mock.restore(); legacy.mock.restore() })
  await assert.rejects(playlistApi.reorder('7', ['3', '1', '2']), /Server down/)
})

test('server errors are not hidden by a readback', async t => {
  const reads = stub(t, { live: () => ['3', '1', '2'], reorder: async () => { throw Object.assign(new Error('Conflict'), { status: 412 }) } })
  await assert.rejects(playlistApi.reorder('7', ['3', '1', '2']), /Conflict/)
  assert.equal(reads.length, 1)
})
