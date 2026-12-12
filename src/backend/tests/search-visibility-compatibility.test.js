import test from 'node:test'
import assert from 'node:assert/strict'
import { createSearchRepository } from '../repositories/searchRepository.js'
import { createSemanticCatalogRepository } from '../repositories/semanticCatalogRepository.js'

const song = (song_id, extra = {}) => ({ song_id, title: 'Rain song', is_active: true, deleted_at: null, ...extra })
const clientFor = (songs, { oldSchema = false, missingView = false } = {}) => {
  const calls = []
  return {
    calls,
    from(table) {
      return {
        async select(columns) {
          calls.push({ table, columns })
          if (table === 'songs' && oldSchema && columns.includes('management_artist_id:')) return { data: null, error: { code: '42703' } }
          if (table === 'artist_profile_public') return missingView
            ? { data: null, error: { code: 'PGRST205' } }
            : { data: [{ id: '7' }], error: null }
          return { data: table === 'songs' ? songs : [], error: null }
        },
      }
    },
  }
}

test('regular search retries the old song schema without the management column', async () => {
  const client = clientFor([song('1')], { oldSchema: true })
  const result = await createSearchRepository(client).search({ q: 'rain', type: 'tracks' })
  assert.deepEqual(result.data.map((item) => item.id), ['1'])
  assert.equal(client.calls.filter((call) => call.table === 'songs').length, 2)
})

test('regular search preserves legacy songs when public artist view is absent', async () => {
  const client = clientFor([song('1'), song('2', { management_artist_id: '7', artist_preference: 'active' })], { missingView: true })
  const result = await createSearchRepository(client).search({ q: 'rain', type: 'tracks' })
  assert.deepEqual(result.data.map((item) => item.id), ['1'])
})

test('semantic hydration and fallback exclude hidden and unverified managed songs', async () => {
  const client = clientFor([
    song('1'),
    song('2', { management_artist_id: '7', artist_preference: 'hidden' }),
    song('3', { management_artist_id: '8', artist_preference: 'active' }),
    song('4', { management_artist_id: '7', artist_preference: 'active' }),
  ])
  const repository = createSemanticCatalogRepository(client)
  assert.deepEqual((await repository.getRows()).map((row) => row.song_id), ['1', '4'])
  assert.deepEqual((await repository.hydrate(['1', '2', '3', '4'].map((id) => ({ id })), 10, 0)).data.map((item) => item.id), ['1', '4'])
  assert.deepEqual((await repository.fallback({ q: 'rain', limit: 10, offset: 0 })).data.map((item) => item.id), ['1', '4'])
  assert.equal(client.calls.filter((call) => call.table === 'songs').length, 3)
})

test('semantic hydration rechecks visibility after a song is hidden', async () => {
  const rows = [song('1', { management_artist_id: '7', artist_preference: 'active' })]
  const repository = createSemanticCatalogRepository(clientFor(rows))
  assert.deepEqual((await repository.getRows()).map((row) => row.song_id), ['1'])
  rows[0].artist_preference = 'hidden'
  assert.deepEqual((await repository.hydrate([{ id: '1' }], 10, 0)).data, [])
  assert.deepEqual((await repository.fallback({ q: 'rain', limit: 10, offset: 0 })).data, [])
})
