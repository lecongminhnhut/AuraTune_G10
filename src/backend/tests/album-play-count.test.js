import test from 'node:test'
import assert from 'node:assert/strict'
import { createAlbumRepository } from '../repositories/albumRepository.js'

test('albumRepository preserves 0 play count and leaves null missing (081-FR-008, 081-FR-009)', async () => {
  const albumRow = {
    album_id: '9200002',
    title: 'Rainy Window Mixed',
    artist_id: '9100001',
    release_date: '2026-02-20',
    image_url: null,
    artists: { artist_id: '9100001', name: 'AuraTune Public Artist' },
    songs: [
      { song_id: '9300057', title: 'Sparse A', duration: 175, total_plays: 0, track_number: null, management_artist_id: null, admin_restricted: false, deleted_at: null },
      { song_id: '9300058', title: 'Sparse B', duration: 185, total_plays: null, track_number: null, management_artist_id: null, admin_restricted: false, deleted_at: null },
    ],
  }
  const client = {
    from(table) {
      const q = {
        select() { return q },
        eq() { return q },
        in() { return q },
        async maybeSingle() { return { data: albumRow, error: null } },
        then(resolve) { return Promise.resolve({ data: table === 'artist_profile_public' ? [{ id: '9100001' }] : [], error: null }).then(resolve) },
      }
      return q
    },
    async rpc() { return { data: [], error: null } },
  }
  const album = await createAlbumRepository(client).findAlbumDetails('9200002')
  assert.equal(album.tracks.find((t) => t.id === '9300057').playCount, 0)
  assert.equal(album.tracks.find((t) => t.id === '9300058').playCount, null)
})
