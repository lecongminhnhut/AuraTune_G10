import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import {
  allSectionsFailed,
  chartGenreChips,
  chartGenreOptions,
  parseChartPeriod,
  selectAlbumTracks,
  selectChartTracks,
  selectRecentTracks,
  toAlbumCard,
  toArtistCard,
} from './homeSections.js'

// Group 020 Home selection rules (023, 024, 025).

const catalog = new Map(['1', '2', '3', '4', '5', '6'].map((id) => [id, { id, title: `Song ${id}`, playCount: 0 }]))
const findTrack = (id) => catalog.get(String(id)) ?? null
const unavailable = new Set(['3'])
const isPlayable = (id) => catalog.has(String(id)) && !unavailable.has(String(id))

describe('selectRecentTracks (023)', () => {
  test('keeps the newest play of each track and stops at 4', () => {
    const history = ['2', '1', '2', '4', '5', '6'].map((trackId) => ({ trackId }))
    assert.deepEqual(selectRecentTracks(history, { findTrack, isPlayable }).map((track) => track.id), ['2', '1', '4', '5'])
  })

  test('leaves out unavailable and unknown tracks; the next distinct track takes the place', () => {
    const history = ['3', 'x9', '1', '3', '2'].map((trackId) => ({ trackId }))
    assert.deepEqual(selectRecentTracks(history, { findTrack, isPlayable }).map((track) => track.id), ['1', '2'])
  })

  test('returns nothing for an empty or missing history', () => {
    assert.deepEqual(selectRecentTracks([], { findTrack, isPlayable }), [])
    assert.deepEqual(selectRecentTracks(undefined, { findTrack, isPlayable }), [])
  })
})

describe('selectChartTracks (024)', () => {
  const toTrack = (song) => ({ id: String(song.song_id), title: song.title, playCount: song.play_count ?? 0 })

  test('keeps the ranked order, uses the catalog copy and the period play count', () => {
    const items = [{ rank: 1, song_id: '2', title: 'API 2', play_count: 4 }, { rank: 2, song_id: '1', title: 'API 1', play_count: 1 }]
    const tracks = selectChartTracks(items, { toTrack, findTrack, isPlayable })
    assert.deepEqual(tracks.map((track) => [track.id, track.title, track.playCount, track.rank]), [['2', 'Song 2', 4, 1], ['1', 'Song 1', 1, 2]])
    assert.equal(catalog.get('2').playCount, 0, 'the catalog track is not changed')
  })

  test('leaves out unavailable tracks', () => {
    const items = [{ rank: 1, song_id: '3', play_count: 9 }, { rank: 2, song_id: '99', play_count: 5 }, { rank: 3, song_id: '4', play_count: 0 }]
    assert.deepEqual(selectChartTracks(items, { toTrack, findTrack, isPlayable }).map((track) => track.id), ['4'])
  })

  test('shows all-time plays when the chart fell back to them', () => {
    const items = [{ rank: 1, song_id: '2', play_count: 0, total_play_count: 7 }, { rank: 2, song_id: '1', play_count: 0, total_play_count: 2 }]
    assert.deepEqual(selectChartTracks(items, { toTrack, findTrack, isPlayable, rankedBy: 'total' }).map((track) => [track.id, track.playCount]), [['2', 7], ['1', 2]])
    assert.deepEqual(selectChartTracks(items, { toTrack, findTrack, isPlayable, rankedBy: 'period' }).map((track) => track.playCount), [0, 0])
  })
})

describe('chartGenreChips (024)', () => {
  const apiGenres = [{ id: 'rnb', name: 'R&B / Soul', song_count: 4 }, { id: 'vinahouse', name: 'Vinahouse', song_count: 13 }, { id: '', name: 'bad' }]

  test('offers only the genres the chart API lists, in its order', () => {
    assert.deepEqual(chartGenreChips(apiGenres, 'rnb'), [{ id: 'rnb', name: 'R&B / Soul' }, { id: 'vinahouse', name: 'Vinahouse' }])
    assert.deepEqual(chartGenreChips(apiGenres), [{ id: 'rnb', name: 'R&B / Soul' }, { id: 'vinahouse', name: 'Vinahouse' }])
  })

  test('keeps the genre from the address selectable before the list has loaded', () => {
    assert.deepEqual(chartGenreChips([], 'Soul-RnB'), [{ id: 'Soul-RnB', name: 'Soul-RnB' }])
    assert.deepEqual(chartGenreChips(undefined, ''), [])
  })
})

describe('selectAlbumTracks (025)', () => {
  test('plays the available tracks in album order', () => {
    const album = { trackIds: ['5', '3', '1', '42'] }
    assert.deepEqual(selectAlbumTracks(album, { findTrack, isPlayable }).map((track) => track.id), ['5', '1'])
  })

  test('returns nothing when no track can be played', () => {
    assert.deepEqual(selectAlbumTracks({ trackIds: ['3'] }, { findTrack, isPlayable }), [])
    assert.deepEqual(selectAlbumTracks({}, { findTrack, isPlayable }), [])
  })
})

describe('API mapping', () => {
  test('toAlbumCard keeps cover, artist and track order', () => {
    const card = toAlbumCard({ id: 3, title: 'The Man', cover_url: 'https://img/a.jpg', release_date: null, artist: { id: '4', name: 'Soft and Furious' }, track_ids: ['14', '15'] })
    assert.deepEqual(card, { id: '3', title: 'The Man', coverArt: 'https://img/a.jpg', cover: 'aurora', releaseDate: '', artistId: '4', artistName: 'Soft and Furious', trackIds: ['14', '15'] })
  })

  test('toArtistCard maps the image and play count', () => {
    assert.deepEqual(toArtistCard({ id: 2, name: 'HoliznaCC0', image_url: null, play_count: '5' }), { id: '2', name: 'HoliznaCC0', imageUrl: null, playCount: 5 })
  })
})

describe('Charts filters', () => {
  test('parseChartPeriod accepts day, week and month and defaults to week', () => {
    assert.equal(parseChartPeriod('day'), 'day')
    assert.equal(parseChartPeriod('month'), 'month')
    assert.equal(parseChartPeriod(''), 'week')
    assert.equal(parseChartPeriod('year'), 'week')
  })

  test('chartGenreOptions adds catalog genres the taxonomy does not name, once', () => {
    const taxonomy = [{ id: 'rnb', name: 'R&B / Soul' }, { id: 'lofi', name: 'Lofi' }]
    const tracks = [{ genre: 'Soundtrack' }, { genre: 'soundtrack' }, { genre: 'LoFi' }, { genre: null }, { genre: 'Soul-RnB' }]
    assert.deepEqual(chartGenreOptions(taxonomy, tracks), [
      { id: 'rnb', name: 'R&B / Soul' }, { id: 'lofi', name: 'Lofi' }, { id: 'Soundtrack', name: 'Soundtrack' }, { id: 'Soul-RnB', name: 'Soul-RnB' },
    ])
  })
})

test('allSectionsFailed is true only when every section failed', () => {
  assert.equal(allSectionsFailed(['error', 'error']), true)
  assert.equal(allSectionsFailed(['error', 'loading']), false)
  assert.equal(allSectionsFailed(['error', 'ready']), false)
  assert.equal(allSectionsFailed([]), false)
})
