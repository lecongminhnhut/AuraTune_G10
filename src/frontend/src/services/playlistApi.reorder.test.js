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

test('a lost response still fails when the server order differs, and the old order is never replayed', async t => {
  const writes = []
  stub(t, { live: () => ['1', '2', '3'], reorder: async (...args) => { writes.push(args); throw lostResponse() } })
  await assert.rejects(playlistApi.reorder('7', ['3', '1', '2']), /Failed to fetch/)
  assert.equal(writes.length, 1)
})

test('server errors are not hidden by a readback', async t => {
  const reads = stub(t, { live: () => ['3', '1', '2'], reorder: async () => { throw Object.assign(new Error('Conflict'), { status: 412 }) } })
  await assert.rejects(playlistApi.reorder('7', ['3', '1', '2']), /Conflict/)
  assert.equal(reads.length, 1)
})
