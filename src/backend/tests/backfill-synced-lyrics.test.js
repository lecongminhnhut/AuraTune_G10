import test from 'node:test'
import assert from 'node:assert/strict'
import { backfill, findLyrics, lyricCoverage, pick } from '../scripts/backfill-synced-lyrics.mjs'

const plain = 'Mùa thu lá vàng rơi\nEm đi qua phố cũ'
const song = { title: 'Mùa thu', artist: 'Nghệ sĩ', duration: 180, plain }
const lrc = '[00:01.50]Mùa thu lá vàng rơi\n[00:05.00]Em đi qua phố cũ'
const hit = { trackName: song.title, artistName: song.artist, duration: 181, syncedLyrics: lrc }
const otherWords = '[00:01.00]Một bài hát khác hẳn\n[00:04.00]Không cùng lời nào cả'

test('fallback rejects namesakes and malformed LRC, ranks duplicate uploads by duration', async () => {
  const calls = []
  const result = await findLyrics(song, async (path, params) => {
    calls.push(path)
    if (path === 'get') return null
    assert.equal(params.q, 'Mùa thu Nghệ sĩ')
    return [{ ...hit, duration: 184 }, { ...hit, artistName: 'Other', duration: 180 },
      { ...hit, duration: 180, syncedLyrics: '[00:90]bad' }, hit]
  })
  assert.deepEqual(calls, ['get', 'search'])
  assert.equal(result.item, hit)
})

test('prefers the catalog album over a closer release from another album', () => {
  const album = { ...song, album: 'Thu Hà Nội' }
  const wrongAlbum = { ...hit, albumName: 'Live 2020', duration: 180 }
  const rightAlbum = { ...hit, albumName: 'Thu Hà Nội', duration: 182 }
  assert.equal(pick(album, [wrongAlbum, rightAlbum]).item, rightAlbum)
  assert.equal(pick(album, [wrongAlbum]).item, undefined)
})

test('skips records whose words differ from the stored lyrics, and ambiguous releases', () => {
  assert.equal(pick(song, [{ ...hit, syncedLyrics: otherWords }]).item, undefined)
  const live = { ...hit, albumName: 'Live', duration: 180 }
  const studio = { ...hit, albumName: 'Studio', duration: 182 }
  assert.deepEqual(pick(song, [live, studio]), { reason: 'Ambiguous LRCLIB match' })
  const remix = { ...hit, duration: 182, syncedLyrics: lrc + '\n[00:09.00]Thêm một đoạn điệp khúc mới hoàn toàn khác biệt' }
  assert.equal(pick(song, [hit, remix]).reason, 'Ambiguous LRCLIB match')
})

test('reads m:ss durations, so a release 29 s off is rejected and the request sends the duration', async () => {
  const rows = [{ song_id: '1', title: song.title, duration: '3:00', artists: { name: song.artist }, lyrics: plain }]
  const db = async (query, text) => {
    if (text !== undefined) throw new Error('must not write')
    return query.song_id ? [] : rows
  }
  const requests = []
  const report = await backfill({ db, dryRun: false, find: (target) => findLyrics(target, async (path, params) => {
    requests.push(params)
    return path === 'get' ? null : [{ ...hit, duration: 209 }]
  }) })
  assert.equal(requests[0].duration, '180')
  assert.equal(report.updated, 0)
  assert.deepEqual(report.failures.map(failure => failure.reason), ['No reliable synced match'])
})

test('skip instrumentals and timed lyrics, preview, conditionally write once, then skip', async () => {
  const rows = [null, ' ', '[00:12]OK', '[{"time":1,"text":"OK"}]', plain].map((lyrics, i) =>
    ({ song_id: String(i + 1), title: song.title, artists: { name: song.artist }, lyrics }))
  let writes = 0
  const db = async (query, text) => {
    if (text === undefined) return query.song_id ? [] : rows
    assert.equal(query.song_id, 'eq.5')
    assert.equal(query.lyrics, 'eq.' + plain)
    assert.equal(text, hit.syncedLyrics)
    writes++
    rows[4].lyrics = text
    return [rows[4]]
  }
  const find = async (target) => {
    assert.equal(target.plain, plain)
    return { item: { ...hit, syncedLyrics: hit.syncedLyrics.normalize('NFD') } }
  }
  const preview = await backfill({ db, find, dryRun: true })
  assert.equal(preview.matched, 1)
  assert.equal(preview.instrumental, 2)
  assert.equal('plain' in preview.matches[0], false)
  assert.equal(writes, 0)
  assert.equal((await backfill({ db, find, dryRun: false })).updated, 1)
  assert.equal((await backfill({ db, find, dryRun: false })).processed, 0)
  assert.equal(writes, 1)
})

test('a /get hit without a catalog album is not written when search shows another take', async () => {
  const live = { ...hit, id: 1, albumName: 'Live', duration: 180 }
  const studio = { ...hit, id: 2, albumName: 'Studio', duration: 180 }
  const rows = [{ song_id: '1', title: song.title, duration: 180, artists: { name: song.artist }, lyrics: plain }]
  let writes = 0
  const db = async (query, text) => {
    if (text !== undefined) { writes++; return [] }
    return query.song_id ? [] : rows
  }
  const calls = []
  const report = await backfill({ db, dryRun: false, find: target => findLyrics(target, async path => {
    calls.push(path)
    return path === 'get' ? live : [live, studio]
  }) })
  assert.deepEqual(calls, ['get', 'search'])
  assert.equal(writes, 0)
  assert.deepEqual(report.failures.map(failure => failure.reason), ['Ambiguous LRCLIB match'])
})

test('a /get hit that confirms the catalog album is used without searching', async () => {
  const calls = []
  const result = await findLyrics({ ...song, album: 'Studio' }, async path => {
    calls.push(path)
    return path === 'get' ? { ...hit, albumName: 'Studio' } : []
  })
  assert.deepEqual(calls, ['get'])
  assert.equal(result.item.albumName, 'Studio')
})

test('a single unambiguous /get hit without album is still used after search confirms it', async () => {
  const result = await findLyrics(song, async path => path === 'get' ? { ...hit, id: 7 } : [{ ...hit, id: 7 }])
  assert.equal(result.item.id, 7)
})

test('a synced file that drops part of the stored lyrics is skipped and nothing is written', async () => {
  const partial = { ...hit, id: 9, syncedLyrics: '[00:01.50]Mùa thu lá vàng rơi' }
  assert.ok(lyricCoverage(plain, 'Mùa thu lá vàng rơi') < 0.9)
  assert.equal(pick(song, [partial]).item, undefined)
  const rows = [{ song_id: '1', title: song.title, duration: 180, artists: { name: song.artist }, lyrics: plain }]
  let writes = 0
  const db = async (query, text) => {
    if (text !== undefined) { writes++; return [] }
    return query.song_id ? [] : rows
  }
  const report = await backfill({ db, dryRun: false, find: target => findLyrics(target, async path => path === 'get' ? partial : [partial]) })
  assert.equal(writes, 0)
  assert.equal(report.updated, 0)
  assert.deepEqual(report.failures.map(failure => failure.reason), ['No reliable synced match'])
})

test('coverage counts repeated chorus lines, and a complete synced file still passes', () => {
  const chorus = 'Em ơi\nEm ơi\nĐừng đi'
  assert.ok(lyricCoverage(chorus, 'Em ơi\nĐừng đi') < 0.9)
  assert.equal(lyricCoverage(chorus, 'Em ơi\nEm ơi\nĐừng đi'), 1)
  assert.equal(pick(song, [hit]).item, hit)
})

