import test from 'node:test'
import assert from 'node:assert/strict'
import { backfill, findLyrics } from './backfill-synced-lyrics.mjs'

const song = { title: 'Mùa thu', artist: 'Nghệ sĩ', duration: 180 }
const hit = { trackName: song.title, artistName: song.artist, duration: 181, syncedLyrics: '[00:01.50]Mùa thu' }

test('fallback rejects namesakes and malformed LRC, ranks by duration', async () => {
  const calls = []
  const result = await findLyrics(song, async (path, params) => {
    calls.push(path)
    if (path === 'get') return null
    assert.equal(params.q, 'Mùa thu Nghệ sĩ')
    return [{ ...hit, duration: 184 }, { ...hit, artistName: 'Other', duration: 180 },
      { ...hit, duration: 180, syncedLyrics: '[00:90]bad' }, hit]
  })
  assert.deepEqual(calls, ['get', 'search'])
  assert.equal(result, hit)
})

test('skip instrumentals and timed lyrics, preview, conditionally write once, then skip', async () => {
  const rows = [null, ' ', '[00:12]OK', '[{"time":1,"text":"OK"}]', 'Mùa thu'].map((lyrics, i) =>
    ({ song_id: String(i+1), title: song.title, artists: {name: song.artist}, lyrics }))
  let writes = 0
  const db = async (query, text) => {
    if (text === undefined) return query.song_id ? [] : rows
    assert.equal(query.song_id, 'eq.5')
    assert.equal(query.lyrics, 'eq.Mùa thu')
    assert.equal(text, hit.syncedLyrics)
    writes++
    rows[4].lyrics = text
    return [rows[4]]
  }
  const find = async () => ({ ...hit, syncedLyrics: hit.syncedLyrics.normalize('NFD') })
  const preview = await backfill({ db, find, dryRun: true })
  assert.equal(preview.matched, 1)
  assert.equal(preview.instrumental, 2)
  assert.equal(writes, 0)
  assert.equal((await backfill({ db, find, dryRun: false })).updated, 1)
  assert.equal((await backfill({ db, find, dryRun: false })).processed, 0)
  assert.equal(writes, 1)
})
