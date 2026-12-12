import test from 'node:test'
import assert from 'node:assert/strict'
import { normalizeSearchText } from '../utils/searchNormalization.js'
import { createSearchController } from '../controllers/searchController.js'
import { createSearchRepository } from '../repositories/searchRepository.js'

const repository = { search: async ({ q, type, limit, offset }) => ({ data: [{ id: 't1', type: type === 'artists' ? 'artist' : 'track', title: q }], pagination: { limit, offset, next_offset: null, has_more: false } }) }

test('search excludes unavailable songs before pagination using public catalog visibility', async () => {
  const song = { song_id: '9007199254740993', title: 'Local song', management_artist_id: '7', artist_preference: 'active' }
  const rows = [
    {...song, song_id:'1', artist_preference:'hidden'},
    {...song, song_id:'2', deleted_at:'2026-01-01'},
    {...song, song_id:'3', admin_restricted:true},
    {...song, song_id:'4', management_artist_id:'8'},
    {...song, song_id:'5', is_active:false},
    {...song, song_id:'6', status:'hidden'},
    song,
    {...song, song_id:'9', management_artist_id:null},
  ]
  const client = {from:table=>({select:async()=>({data:table==='songs'?rows:[{id:'7'}],error:null})})}
  const result=await createSearchRepository(client).search({q:'Local',type:'tracks',limit:1})
  assert.deepEqual(result.data.map(item=>item.id),['9007199254740993'])
  assert.equal(result.pagination.has_more,true)
  const next=await createSearchRepository(client).search({q:'Local',type:'tracks',limit:1,offset:1})
  assert.deepEqual(next.data.map(item=>item.id),['9'])
  assert.equal(next.pagination.has_more,false)
})
const invoke = async (controller, query) => {
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } }
  await controller({ query }, response)
  return response
}

test('normalizes case, diacritics, punctuation, and whitespace', () => {
  assert.equal(normalizeSearchText('  CÓ-EM!  '), 'co em')
})

test('returns the approved success envelope', async () => {
  const response = await invoke(createSearchController(repository), { q: 'co em', type: 'tracks', limit: '10' })
  assert.equal(response.statusCode, 200)
  assert.equal(response.body.success, true)
  assert.equal(response.body.pagination.limit, 10)
  assert.equal(response.body.error, null)
})

test('rejects unknown, invalid, and inapplicable parameters', async () => {
  const response = await invoke(createSearchController(repository), { q: 'x', type: 'playlists', genre: 'lofi', unexpected: 'yes' })
  assert.equal(response.statusCode, 400)
  assert.equal(response.body.error.code, 'VALIDATION_ERROR')
  assert.ok(response.body.error.details.length >= 3)
})

test('rejects unavailable catalog failures as internal errors', async () => {
  const response = await invoke(createSearchController({ search: async () => { throw new Error('database details') } }), { q: 'valid' })
  assert.equal(response.statusCode, 500)
  assert.equal(response.body.error.code, 'INTERNAL_ERROR')
  assert.deepEqual(response.body.error.details, [])
})
