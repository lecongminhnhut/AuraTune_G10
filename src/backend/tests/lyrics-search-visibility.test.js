import test from 'node:test'
import assert from 'node:assert/strict'
import { createLyricsSearchRepository } from '../repositories/lyricsSearchRepository.js'

const song = (song_id, extra = {}) => ({ song_id, title: `Song ${song_id}`, lyrics: 'rain falls tonight', total_plays: Number(song_id), ...extra })

function clientFor(rows, { oldSchema = false, missingView = false } = {}) {
  const calls = []
  return {
    calls,
    from(table) {
      return {
        select(columns) {
          calls.push({ table, columns })
          const result = () => {
            if (table === 'songs' && oldSchema && columns.includes('management_artist_id:')) return { data: null, error: { code: '42703' } }
            if (table === 'artist_profile_public') return missingView
              ? { data: null, error: { code: 'PGRST205' } }
              : { data: [{ id: '7' }], error: null }
            return { data: rows, error: null }
          }
          return { then: (resolve) => Promise.resolve(result()).then(resolve), not: () => Promise.resolve(result()) }
        },
      }
    },
  }
}

test('AI lyric mapping and fallback exclude hidden, restricted and unverified managed songs', async () => {
  const client = clientFor([
    song('1'),
    song('2', { management_artist_id: '7', artist_preference: 'hidden' }),
    song('3', { management_artist_id: '8', artist_preference: 'active' }),
    song('4', { admin_restricted: true }),
    song('5', { management_artist_id: '7', artist_preference: 'active' }),
  ])
  const repository = createLyricsSearchRepository(client)
  const items = ['1', '2', '3', '4', '5'].map((id) => ({ id, matched_lyric: 'rain falls tonight' }))
  assert.deepEqual((await repository.mapAiResults(items)).data.map((item) => item.id), ['1'])
  assert.deepEqual((await repository.searchFallback({ query: 'rain falls tonight' })).data.map((item) => item.id), ['1'])
  const ready = createLyricsSearchRepository(client, { managedMediaReady: true })
  assert.deepEqual((await ready.mapAiResults(items)).data.map((item) => item.id), ['1', '5'])
  assert.deepEqual((await ready.searchFallback({ query: 'rain falls tonight' })).data.map((item) => item.id), ['5', '1'])
})

test('lyric searches recheck visibility after a cached candidate is hidden', async () => {
  const rows = [song('7', { management_artist_id: '7', artist_preference: 'active' })]
  const repository = createLyricsSearchRepository(clientFor(rows), { managedMediaReady: true })
  assert.equal((await repository.mapAiResults([{ id: '7', matched_lyric: 'rain' }])).data.length, 1)
  rows[0].artist_preference = 'hidden'
  assert.deepEqual((await repository.mapAiResults([{ id: '7', matched_lyric: 'rain' }])).data, [])
  assert.deepEqual((await repository.searchFallback({ query: 'rain falls tonight' })).data, [])
})

test('legacy Studio streams remain searchable when the managed adapter is disabled', async (t) => {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = 'fixture-media';
  t.after(() => { if (cloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME; else process.env.CLOUDINARY_CLOUD_NAME = cloud; });
  const repository = createLyricsSearchRepository(clientFor([
    song('22', { management_artist_id: '7', artist_preference: 'active', audio_url: 'https://res.cloudinary.com/fixture-media/video/upload/fixture.mp3' }),
    song('45', { management_artist_id: '7', artist_preference: 'active', audio_url: 'https://example.invalid/fixture.mp3' }),
  ]));
  assert.deepEqual(await repository.legacyManagedIds(), ['22']);
  assert.deepEqual((await repository.searchFallback({ query: 'rain falls tonight' })).data.map(row => row.id), ['22']);
});

test('lyric search supports old song schema and absent public artist view', async () => {
  const client = clientFor([song('1'), song('2', { management_artist_id: '7', artist_preference: 'active' })], { oldSchema: true, missingView: true })
  const result = await createLyricsSearchRepository(client).searchFallback({ query: 'rain falls tonight' })
  assert.deepEqual(result.data.map((item) => item.id), ['1'])
  assert.equal(client.calls.filter((call) => call.table === 'songs').length, 2)
})
