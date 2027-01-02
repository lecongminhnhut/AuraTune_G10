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

test('playlist search preserves saved cover URLs and uses visible member artwork for collages', async () => {
  const cover = 'https://covers.example/playlist.png?v=4'
  const first = 'https://covers.example/first.png'
  const second = 'https://covers.example/second.png'
  const playlists = [
    { playlist_id: '12', name: 'Chill set', status: 'Public', cover_url: cover },
    { playlist_id: '13', name: 'Chill blend', status: 'Public', playlist_songs: [
      { song_id: '2', sort_order: 3 }, { song_id: '3', sort_order: 2 }, { song_id: '1', sort_order: 1 },
    ] },
    { playlist_id: '14', name: 'Chill private', status: 'Private', cover_url: 'https://covers.example/private.png' },
  ]
  const songs = [
    { song_id: '1', image_url: first, is_active: true },
    { song_id: '2', image_url: second, is_active: true },
    { song_id: '3', image_url: 'https://covers.example/hidden.png', is_active: false },
  ]
  const client = { from: table => ({ select: () => table === 'playlists'
    ? Promise.resolve({ data: playlists, error: null })
    : { in: (_column, ids) => Promise.resolve({ data: songs.filter(song => ids.includes(song.song_id)), error: null }) } }) }
  const { data } = await createSearchRepository(client).search({ q: 'chill', type: 'playlists' })

  assert.deepEqual(data.map(item => item.id), ['12', '13'])
  assert.equal(data[0].cover_url, cover)
  assert.deepEqual(data[1].artwork_sources, [first, second])
})
const invoke = async (controller, query) => {
  const response = { statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } }
  await controller({ query }, response)
  return response
}

test('artist search returns only public artists from artist_profile_public before pagination (030-001-02)', async () => {
  const artists = [
    { artist_id: '9100001', name: 'AuraTune Public Artist', image_url: null, users: { role: 'artist' } },
    { artist_id: '9100002', name: 'AuraTune Hidden Artist', image_url: null, users: { role: 'artist' } },
    { artist_id: '9100003', name: 'AuraTune Unreviewed Artist', image_url: null, users: { role: 'artist' } },
    { artist_id: '9100004', name: 'AuraTune Banned Artist', image_url: null, users: { role: 'artist' } },
  ]
  const client = {
    from(table) {
      let filterIds = null
      const q = {
        select() { return q },
        in(_col, ids) { filterIds = new Set(ids.map(String)); return q },
        order() { return q },
        range() { return q },
        then(resolve) {
          if (table === 'artists') return Promise.resolve({ data: artists, error: null }).then(resolve)
          if (table === 'artist_profile_public') {
            const data = filterIds?.has('9100001') ? [{ id: '9100001' }] : []
            return Promise.resolve({ data, error: null }).then(resolve)
          }
          return Promise.resolve({ data: [], error: null }).then(resolve)
        },
      }
      return q
    },
    async rpc() { return { data: [], error: null } },
  }
  const result = await createSearchRepository(client).search({ q: 'AuraTune', type: 'artists', limit: 20, offset: 0 })
  assert.deepEqual(result.data.map((item) => item.id), ['9100001'])
  assert.equal(result.pagination.has_more, false)
})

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
