import test from 'node:test'
import assert from 'node:assert/strict'
import { readPublicSongRows } from '../repositories/publicSongRows.js'

test('public song reader traverses catalog and artist-view pages before filtering', async () => {
  const songs = Array.from({ length: 1201 }, (_, index) => ({
    song_id: String(index + 1),
    management_artist_id: index === 1200 ? '1201' : null,
    artist_preference: 'active',
  }))
  const artists = Array.from({ length: 1201 }, (_, index) => ({ id: String(index + 1) }))
  const calls = []
  const client = { from(table) {
    return { select() { return this }, order() { return this }, async range(start, end) {
      calls.push({ table, start, end })
      return { data: (table === 'songs' ? songs : artists).slice(start, end + 1), error: null }
    } }
  } }
  const rows = await readPublicSongRows(client, '*')
  assert.equal(rows.length, 1201)
  assert.equal(rows.at(-1).song_id, '1201')
  assert.deepEqual(calls.filter((call) => call.table === 'songs').map((call) => call.start), [0, 500, 1000])
  assert.deepEqual(calls.filter((call) => call.table === 'artist_profile_public').map((call) => call.start), [0, 500, 1000])
})
