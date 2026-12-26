import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import express from 'express';
import { createHomeRouter } from '../routes/homeRoutes.js';
import { createHomeRepository } from '../repositories/homeRepository.js';
import {
  chartGenre,
  compareIds,
  countArtistListeners,
  mapArtistSongs,
  countPlays,
  genreKey,
  listChartGenres,
  parseLimit,
  parsePeriod,
  periodStart,
  rankArtists,
  rankSongs,
  sortNewAlbums,
  withAlbumTracks,
} from '../services/homeChartService.js';

const song = (id, extra = {}) => ({
  song_id: String(id), title: `Song ${id}`, artist: 'Artist A', artist_id: '2', album: 'Album 1', album_id: '1',
  genre: null, duration: 120, audio_url: `https://cdn.example/${id}.mp3`, is_active: true, ...extra,
});

describe('homeChartService', () => {
  test('parsePeriod defaults to week and rejects unknown periods', () => {
    assert.equal(parsePeriod(undefined), 'week');
    assert.equal(parsePeriod(''), 'week');
    assert.equal(parsePeriod('day'), 'day');
    assert.equal(parsePeriod('month'), 'month');
    assert.equal(parsePeriod('year'), null);
    assert.equal(parsePeriod(['day']), null);
  });

  test('periodStart is a rolling window of 1, 7 or 30 days', () => {
    const now = new Date('2026-12-02T12:00:00.000Z');
    assert.equal(periodStart('day', now).toISOString(), '2026-12-01T12:00:00.000Z');
    assert.equal(periodStart('week', now).toISOString(), '2026-11-25T12:00:00.000Z');
    assert.equal(periodStart('month', now).toISOString(), '2026-11-02T12:00:00.000Z');
  });

  test('parseLimit accepts whole numbers within range only', () => {
    assert.equal(parseLimit(undefined, 5, 50), 5);
    assert.equal(parseLimit('20', 5, 50), 20);
    assert.equal(parseLimit('0', 5, 50), null);
    assert.equal(parseLimit('51', 5, 50), null);
    assert.equal(parseLimit('2.5', 5, 50), null);
    assert.equal(parseLimit('abc', 5, 50), null);
  });

  test('compareIds orders numeric ids as numbers', () => {
    assert.deepEqual(['10', '2', '1'].sort(compareIds), ['1', '2', '10']);
    assert.deepEqual(['b', 'a'].sort(compareIds), ['a', 'b']);
  });

  test('genreKey ignores case, accents and punctuation', () => {
    assert.equal(genreKey('Soul-RnB'), 'soulrnb');
    assert.equal(genreKey(' Nhạc Trẻ '), 'nhactre');
    assert.equal(genreKey(null), '');
  });

  test('countPlays counts one per history row', () => {
    const plays = countPlays([{ song_id: 2 }, { song_id: '2' }, { song_id: 1 }, { song_id: null }]);
    assert.equal(plays.get('2'), 2);
    assert.equal(plays.get('1'), 1);
    assert.equal(plays.size, 2);
  });

  test('countArtistListeners deduplicates listeners across an artist’s tracks and period rows', () => {
    const songs = [song(1), song(2), song(3, { audio_url: null, album_id: null }), song(4, { is_active: false }), song(5), song(6)];
    const stats = new Map([['2', { songIds: ['1', '2', '3'] }], ['3', { songIds: ['3', '4'] }]]);
    const artistBySong = mapArtistSongs(songs, stats);
    assert.deepEqual([...artistBySong], [['1', new Set(['2'])], ['2', new Set(['2'])], ['3', new Set(['3', '2'])]]);
    const rows = [
      { song_id: 1, listener_id: 'u1' }, { song_id: 2, listener_id: 'u1' },
      { song_id: 2, listener_id: 'u2' }, { song_id: 3, listener_id: 'u1' },
      { song_id: 1, listener_id: null }, { song_id: 4, listener_id: 'u3' }, { song_id: 5, listener_id: 'u3' },
    ];
    assert.deepEqual([...countArtistListeners(rows, artistBySong)], [['2', 2], ['3', 1]]);
  });

  test('rankSongs ranks by plays, keeps id order for ties and leaves out unavailable tracks', () => {
    const songs = [song(10), song(2), song(3), song(4, { is_active: false }), song(5, { audio_url: null }), song(1)];
    const plays = new Map([['3', 2], ['10', 2], ['4', 9], ['5', 9], ['1', 1]]);
    const { items, total } = rankSongs(songs, plays, { limit: 20 });
    assert.equal(total, 4);
    assert.deepEqual(items.map((item) => [item.rank, item.song_id, item.play_count]), [
      [1, '3', 2], [2, '10', 2], [3, '1', 1], [4, '2', 0],
    ]);
  });

  test('rankSongs gives the same order for the same data on every call', () => {
    const songs = [song(3), song(1), song(2)];
    const plays = new Map();
    const first = rankSongs(songs, plays).items.map((item) => item.song_id);
    const second = rankSongs([...songs].reverse(), plays).items.map((item) => item.song_id);
    assert.deepEqual(first, ['1', '2', '3']);
    assert.deepEqual(second, first);
  });

  test('rankSongs filters by genre and applies the limit', () => {
    const songs = [song(1, { genre: 'Soul-RnB' }), song(2, { genre: 'Soundtrack' }), song(3, { genre: 'soul rnb' })];
    const result = rankSongs(songs, new Map([['3', 1]]), { genre: 'soulrnb', limit: 1 });
    assert.equal(result.total, 2);
    assert.deepEqual(result.items.map((item) => item.song_id), ['3']);
    assert.equal(rankSongs(songs, new Map(), { genre: 'vpop' }).total, 0);
  });

  test('chartGenre maps taxonomy ids and legacy spellings to one genre', () => {
    for (const text of ['rnb', 'R&B / Soul', 'Soul-RnB', 'soul rnb', 'R&B', 'Soul']) {
      assert.deepEqual(chartGenre(text), { id: 'rnb', name: 'R&B / Soul' }, text);
    }
    assert.deepEqual(chartGenre('V-Pop'), { id: 'vpop', name: 'V-Pop' });
    assert.deepEqual(chartGenre('Indie Việt'), { id: 'indie', name: 'Indie Việt' });
    assert.deepEqual(chartGenre('Lo-fi'), { id: 'lofi', name: 'Lofi' });
    assert.deepEqual(chartGenre('Chill / Focus'), { id: 'chill', name: 'Chill / Focus' });
    assert.deepEqual(chartGenre('  Progressive   House '), { id: 'progressivehouse', name: 'Progressive House' });
    assert.equal(chartGenre('vinahouse').id, chartGenre('Vinahouse').id);
    assert.equal(chartGenre(''), null);
    assert.equal(chartGenre(null), null);
  });

  test('rankSongs matches a taxonomy id against legacy genre text, and the reverse', () => {
    const songs = [song(1, { genre: 'Soul-RnB' }), song(2, { genre: 'rnb' }), song(3, { genre: 'R&B / Soul' }), song(4, { genre: 'V-Pop' }), song(5, { genre: 'Vinahouse' })];
    assert.deepEqual(rankSongs(songs, new Map(), { genre: 'rnb' }).items.map((item) => item.song_id), ['1', '2', '3']);
    assert.deepEqual(rankSongs(songs, new Map(), { genre: 'Soul-RnB' }).items.map((item) => item.song_id), ['1', '2', '3']);
    assert.deepEqual(rankSongs(songs, new Map(), { genre: 'vpop' }).items.map((item) => item.song_id), ['4']);
    assert.deepEqual(rankSongs(songs, new Map(), { genre: 'vinahouse' }).items.map((item) => item.song_id), ['5']);
    assert.equal(rankSongs(songs, new Map(), { genre: '!!!' }).total, 0);
  });

  test('rankSongs ranks by period plays, then by all-time plays, and says when the period had none', () => {
    const songs = [song(1, { genre: 'Jazz' }), song(2, { genre: 'Jazz' }), song(3, { genre: 'Jazz' }), song(4, { genre: 'Pop' })];
    const totalPlays = new Map([['1', 1], ['2', 5], ['3', 3], ['4', 9]]);
    const quiet = rankSongs(songs, new Map(), { genre: 'Jazz', totalPlays });
    assert.equal(quiet.ranked_by, 'total');
    assert.deepEqual(quiet.items.map((item) => [item.rank, item.song_id, item.play_count, item.total_play_count]), [
      [1, '2', 0, 5], [2, '3', 0, 3], [3, '1', 0, 1],
    ]);
    const busy = rankSongs(songs, new Map([['1', 2]]), { genre: 'jazz', totalPlays });
    assert.equal(busy.ranked_by, 'period');
    assert.deepEqual(busy.items.map((item) => item.song_id), ['1', '2', '3']);
  });

  test('listChartGenres lists genres with available tracks once, taxonomy first', () => {
    const songs = [
      song(1, { genre: 'Soul-RnB' }), song(2, { genre: 'R&B / Soul' }), song(3, { genre: 'Vinahouse' }), song(4, { genre: 'vinahouse' }),
      song(5, { genre: 'Ballad' }), song(6, { genre: 'Jazz' }), song(7, { genre: 'Bolero', audio_url: null }), song(8, { genre: null }),
      song(9, { genre: 'Pop' }), song(10, { genre: 'Lofi', is_active: false }),
    ];
    assert.deepEqual(listChartGenres(songs), [
      { id: 'rnb', name: 'R&B / Soul', song_count: 2 },
      { id: 'ballad', name: 'Ballad', song_count: 1 },
      { id: 'vinahouse', name: 'Vinahouse', song_count: 2 },
      { id: 'jazz', name: 'Jazz', song_count: 1 },
      { id: 'pop', name: 'Pop', song_count: 1 },
    ]);
    assert.ok(listChartGenres(songs, { managedMediaReady: true }).length >= 5);
  });

  test('rankArtists ranks only public profiles, by the plays of their available tracks', () => {
    const songs = [
      song(1, { artist_id: '2', artist: 'A' }), song(2, { artist_id: '2', artist: 'A' }),
      song(3, { artist_id: '3', artist: 'B' }), song(4, { artist_id: '4', artist: 'C', is_active: false }),
      song(5, { artist_id: '5', artist: 'Hidden' }), song(6, { artist_id: null, artist: 'Unknown' }),
    ];
    const plays = new Map([['1', 1], ['2', 1], ['3', 2], ['4', 50], ['5', 99], ['6', 99]]);
    const publicArtists = [
      { id: '2', name: 'A', image_url: null },
      { id: '3', name: 'B (profile)', image_url: 'https://img/b.jpg' },
      { id: '4', name: 'C', image_url: null },
    ];
    const stats = new Map([['2', { songIds: ['1', '2'] }], ['3', { songIds: ['3'] }], ['4', { songIds: ['4'] }]]);
    const { items, total } = rankArtists(plays, publicArtists, mapArtistSongs(songs, stats), { limit: 5 });
    // 5 has the most plays but no public profile; 4 is public but has no available track.
    assert.equal(total, 2);
    assert.deepEqual(items.map((item) => [item.id, item.play_count, item.song_count]), [['2', 2, 2], ['3', 2, 1]]);
    assert.equal(items[1].name, 'B (profile)');
    assert.equal(items[1].image_url, 'https://img/b.jpg');
  });

  test('rankArtists lists nobody when no profile is public', () => {
    assert.deepEqual(rankArtists(new Map([['1', 5]]), [], new Map()), { total: 0, items: [] });
  });

  test('sortNewAlbums puts newest first, undated last, and higher ids first on a tie', () => {
    const albums = [
      { album_id: 1, title: 'Old', release_date: '2024-01-01', artists: { artist_id: 2, name: 'A' } },
      { album_id: 2, title: 'Undated low', release_date: null, artist_id: 3 },
      { album_id: 3, title: 'Undated high', release_date: null, artists: [{ artist_id: 4, name: 'C' }] },
      { album_id: 4, title: 'New', release_date: '2025-06-01T00:00:00Z', artists: { artist_id: 2, name: 'A' } },
    ];
    const { items, total } = sortNewAlbums(albums, { limit: 3 });
    assert.equal(total, 4);
    assert.deepEqual(items.map((album) => album.id), ['4', '1', '3']);
    assert.equal(items[0].release_date, '2025-06-01');
    assert.deepEqual(items[2].artist, { id: '4', name: 'C' });
    assert.deepEqual(items[1].artist, { id: '2', name: 'A' });
  });

  test('withAlbumTracks lists each album\'s available tracks in album order', () => {
    const albums = [{ id: '4', title: 'New' }, { id: '1', title: 'Old' }];
    const songs = [song(12, { album_id: '1' }), song(3, { album_id: '1' }), song(7, { album_id: '1', is_active: false }), song(9, { album_id: '3' })];
    const items = withAlbumTracks(albums, songs);
    assert.deepEqual(items.map((album) => [album.id, album.track_ids]), [['4', []], ['1', ['3', '12']]]);
    assert.equal(items[1].title, 'Old');
  });

  test('Studio streams qualify for new albums and Ballad charts with the catalog playback rules', () => {
    const songs = [song(45, { managed: true, audio_url: null, genre: 'Ballad', track_number: 1 }),
      song(12, { genre: 'ballad', track_number: 2 }),
      song(46, { managed: true, audio_url: null, genre: 'Ballad', is_active: false }),
      song(47, { managed: true, audio_url: null, genre: 'Ballad', admin_restricted: true }),
      song(48, { managed: true, audio_url: null, genre: 'Ballad', status: 'hidden' })];
    const options = { managedMediaReady: true };
    assert.deepEqual(withAlbumTracks([{ id: '1' }], songs, options)[0].track_ids, ['45', '12']);
    assert.deepEqual(withAlbumTracks([{ id: '1' }], songs)[0].track_ids, ['12']);
    assert.deepEqual(rankSongs(songs, countPlays([{ song_id: 45 }]), { ...options, genre: 'ballad', limit: 1 }).items.map(row => row.song_id), ['45']);
  });
});

describe('Home routes', () => {
  const songs = [song(1, { genre: 'Soundtrack' }), song(2), song(3, { artist_id: '3', artist: 'B', album_id: '2' })];
  const history = [
    { song_id: 2, listener_id: 'listener-a', played_at: '2026-12-02T08:00:00.000Z' },
    { song_id: 2, listener_id: 'listener-a', played_at: '2026-11-30T08:00:00.000Z' },
    { song_id: 3, listener_id: 'listener-b', played_at: '2026-11-20T08:00:00.000Z' },
    { song_id: 3, listener_id: 'listener-c', played_at: '2026-11-19T08:00:00.000Z' },
    { song_id: 3, listener_id: 'listener-b', played_at: '2026-11-18T08:00:00.000Z' },
  ];
  const playsSince = (since) => history.filter((row) => !since || new Date(row.played_at) >= since);
  let failing = false;
  const albumSongReads = [];
  const albumLimits = [];
  const repository = {
    async listSongs() { if (failing) throw new Error('down'); return songs; },
    async listSongsByAlbum(ids) {
      albumSongReads.push(ids);
      return [...songs, song(40, { album_id: '9' })].filter((item) => ids.includes(item.album_id));
    },
    async listPlayCounts(since) { return countPlays(playsSince(since)); },
    async listArtistListenerCounts(since, artistBySong) { return countArtistListeners(playsSince(since), artistBySong); },
    async listArtistPlayStats() { return new Map([['3', { songIds: ['3'], playCount: 3 }]]); },
    // Newest first and limited, as the query does it.
    async listAlbums({ limit }) {
      albumLimits.push(limit);
      const albums = [{ album_id: 2, title: 'Album 2', release_date: '2025-01-01', artists: { artist_id: 3, name: 'B' } }, { album_id: 1, title: 'Album 1', release_date: null, artists: { artist_id: 2, name: 'Artist A' } }];
      return { albums: albums.slice(0, limit), total: albums.length };
    },
    // Artist 2 has a hidden profile, so only artist 3 is in the public view.
    async listPublicArtists() { return [{ id: '3', name: 'B', image_url: 'https://img/b.jpg' }]; },
  };
  let server;
  let base;
  const get = async (path) => {
    const response = await fetch(`${base}${path}`);
    return { status: response.status, body: await response.json(), cache: response.headers.get('cache-control') };
  };

  before(async () => {
    const app = express();
    app.use('/api/v1', createHomeRouter(repository, { now: () => new Date('2026-12-02T12:00:00.000Z') }));
    server = await new Promise((resolve) => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
    base = `http://127.0.0.1:${server.address().port}/api/v1`;
  });
  after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

  test('GET /charts/songs defaults to the week chart', async () => {
    const { status, body, cache } = await get('/charts/songs');
    assert.equal(status, 200);
    assert.equal(cache, 'no-store');
    assert.equal(body.success, true);
    assert.equal(body.data.period, 'week');
    assert.equal(body.data.since, '2026-11-25T12:00:00.000Z');
    // Song 3 has no play this week but 3 earlier ones, so it comes before song 1.
    assert.deepEqual(body.data.items.map((item) => [item.rank, item.song_id, item.play_count, item.total_play_count]), [[1, '2', 2, 2], [2, '3', 0, 3], [3, '1', 0, 0]]);
    assert.equal(body.data.ranked_by, 'period');
    assert.deepEqual(body.data.genres, [{ id: 'soundtrack', name: 'Soundtrack', song_count: 1 }]);
  });

  test('GET /charts/songs ranks by the selected period', async () => {
    const day = await get('/charts/songs?period=day');
    assert.deepEqual(day.body.data.items.map((item) => [item.song_id, item.play_count]), [['2', 1], ['3', 0], ['1', 0]]);
    const month = await get('/charts/songs?period=month&limit=2');
    assert.deepEqual(month.body.data.items.map((item) => [item.song_id, item.play_count]), [['3', 3], ['2', 2]]);
    assert.equal(month.body.data.total, 3);
  });

  test('GET /charts/songs filters by genre and returns an empty list when nothing matches', async () => {
    const soundtrack = await get('/charts/songs?genre=soundtrack');
    assert.deepEqual(soundtrack.body.data.items.map((item) => item.song_id), ['1']);
    assert.equal(soundtrack.body.data.genre, 'soundtrack');
    assert.equal(soundtrack.body.data.ranked_by, 'total');
    assert.equal((await get('/charts/songs?genre=Soundtrack')).body.data.genre, 'soundtrack');
    const none = await get('/charts/songs?genre=vpop');
    assert.equal(none.status, 200);
    assert.deepEqual(none.body.data.items, []);
  });

  test('GET /charts/songs rejects an unknown period or limit', async () => {
    const period = await get('/charts/songs?period=year');
    assert.equal(period.status, 400);
    assert.equal(period.body.error.code, 'VALIDATION_ERROR');
    assert.equal((await get('/charts/songs?limit=0')).status, 400);
  });

  test('GET /songs/popular returns the top of the week chart, 5 by default', async () => {
    const { status, body } = await get('/songs/popular');
    assert.equal(status, 200);
    assert.equal(body.data.period, 'week');
    assert.equal(body.data.items[0].song_id, '2');
    assert.ok(body.data.items.length <= 5);
  });

  test('GET /albums/new passes the limit to the query and reads the tracks of the listed albums only', async () => {
    const albums = await get('/albums/new');
    assert.equal(albumLimits.at(-1), 5);
    assert.equal(albums.cache, 'no-store');
    assert.deepEqual(albums.body.data.items.map((album) => [album.id, album.track_ids]), [['2', ['3']], ['1', ['1', '2']]]);
    assert.deepEqual(albumSongReads.at(-1), ['2', '1']);
    const first = await get('/albums/new?limit=1');
    assert.equal(albumLimits.at(-1), 1);
    assert.equal(first.body.data.total, 2);
    assert.deepEqual(albumSongReads.at(-1), ['2']);
  });

  test('GET /artists/featured lists public profiles only and is not cached', async () => {
    const artists = await get('/artists/featured');
    assert.equal(artists.cache, 'no-store');
    assert.deepEqual(artists.body.data.items.map((artist) => [artist.id, artist.name, artist.image_url, artist.play_count]), [['3', 'B', 'https://img/b.jpg', 3]]);
    assert.equal(artists.body.data.total, 1);
  });

  test('GET /charts/artists counts plays and unique listeners separately for the selected period', async () => {
    const artists = await get('/charts/artists?period=month');
    assert.equal(artists.status, 200);
    assert.equal(artists.body.data.period, 'month');
    assert.deepEqual(artists.body.data.items.map(({ play_count, unique_listener_count }) => [play_count, unique_listener_count]), [[3, 2]]);
  });

  test('GET /charts/artists rejects bad input with readable messages', async () => {
    const period = await get('/charts/artists?period=year');
    assert.deepEqual([period.status, period.body.message], [400, 'period phải là day, week hoặc month.']);
    const limit = await get('/charts/artists?limit=0');
    assert.deepEqual([limit.status, limit.body.message], [400, 'limit phải là số nguyên từ 1 đến 50.']);
  });

  test('a failed read returns 503 in the standard error format', async () => {
    failing = true;
    const original = console.error;
    console.error = () => {};
    try {
      const { status, body } = await get('/charts/songs');
      assert.equal(status, 503);
      assert.deepEqual(body, { success: false, message: 'Không tải được dữ liệu, vui lòng thử lại.', data: null, error: { code: 'SERVICE_UNAVAILABLE', details: [] } });
    } finally {
      console.error = original;
      failing = false;
    }
  });
});

describe('Home routes over a large catalog', () => {
  // 250 tracks: the period leader is the last one, past any first page of the catalog.
  const songs = Array.from({ length: 250 }, (_, index) => song(index + 1));
  const repository = {
    async listSongs() { return songs; },
    async listPlayCounts() { return countPlays([{ song_id: 250 }, { song_id: 250 }, { song_id: 7 }]); },
  };
  let server;
  let base;

  before(async () => {
    const app = express();
    app.use('/api/v1', createHomeRouter(repository, { now: () => new Date('2026-12-02T12:00:00.000Z') }));
    server = await new Promise((resolve) => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
    base = `http://127.0.0.1:${server.address().port}/api/v1`;
  });
  after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

  test('the chart ranks every track before applying the limit', async () => {
    const body = await (await fetch(`${base}/charts/songs?limit=3`)).json();
    assert.equal(body.data.total, 250);
    assert.deepEqual(body.data.items.map((item) => [item.rank, item.song_id, item.play_count]), [[1, '250', 2], [2, '7', 1], [3, '1', 0]]);
  });
});

describe('Home routes with more than 50,000 plays', () => {
  // All-time totals past the old 50,000-row read; nothing was played this week.
  const songs = [song(1, { genre: 'Jazz' }), song(2, { genre: 'Jazz' }), song(3, { genre: 'Pop', artist_id: '3' })];
  const sinceArgs = [];
  const repository = {
    async listSongs() { return songs; },
    async listPlayCounts(since) {
      sinceArgs.push(since);
      return since ? new Map() : new Map([['1', 50000], ['2', 50001], ['3', 7]]);
    },
    async listArtistListenerCounts() { return null; },
    async listArtistPlayStats() {
      return new Map([['2', { songIds: ['1', '2'], playCount: 100001 }], ['3', { songIds: ['3'], playCount: 7 }]]);
    },
    async listPublicArtists() { return [{ id: '2', name: 'Artist A' }, { id: '3', name: 'B' }]; },
  };
  let server;
  let base;

  before(async () => {
    const app = express();
    app.use('/api/v1', createHomeRouter(repository, { now: () => new Date('2026-12-02T12:00:00.000Z') }));
    server = await new Promise((resolve) => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
    base = `http://127.0.0.1:${server.address().port}/api/v1`;
  });
  after(async () => { if (server) await new Promise((resolve) => server.close(resolve)); });

  test('the chart falls back to the full all-time totals', async () => {
    const body = await (await fetch(`${base}/charts/songs?genre=jazz`)).json();
    assert.equal(body.data.ranked_by, 'total');
    assert.deepEqual(body.data.items.map((item) => [item.rank, item.song_id, item.play_count, item.total_play_count]), [[1, '2', 0, 50001], [2, '1', 0, 50000]]);
    assert.deepEqual(sinceArgs.map((since) => since && since.toISOString()), ['2026-11-25T12:00:00.000Z', null]);
  });

  test('featured artists add up the full all-time totals', async () => {
    const body = await (await fetch(`${base}/artists/featured`)).json();
    assert.deepEqual(body.data.items.map((artist) => [artist.id, artist.play_count]), [['2', 100001], ['3', 7]]);
  });
});

// A Supabase stand-in: every query on `table` answers from rows, filtered and sorted as asked,
// at most 1,000 rows per request (the PostgREST default), and records its calls.
function fakeClient(tables) {
  const calls = [];
  const compare = (a, b, { ascending = true, nullsFirst = !ascending } = {}) => {
    if (a == null || b == null) return a == null && b == null ? 0 : (a == null) === nullsFirst ? -1 : 1;
    const order = typeof a === 'number' && typeof b === 'number' ? a - b : String(a).localeCompare(String(b));
    return ascending ? order : -order;
  };
  return {
    calls,
    from(table) {
      const call = { table, select: null, count: null, filters: [], orders: [], ranges: [] };
      calls.push(call);
      const source = tables[table];
      const query = {
        select(columns, options = {}) { call.select = columns; call.count = options.count ?? null; return query; },
        order(column, options = {}) { call.orders.push([column, options]); return query; },
        gte(column, value) { call.filters.push(['gte', column, value]); return query; },
        in(column, values) { call.filters.push(['in', column, values]); return query; },
        range(from, to) {
          call.ranges.push([from, to]);
          if (source?.error) return Promise.resolve({ data: null, error: source.error });
          let rows = source?.rows ?? [];
          for (const [kind, column, values] of call.filters) {
            if (kind === 'in') rows = rows.filter((row) => values.includes(String(row[column])));
          }
          rows = [...rows].sort((a, b) => {
            for (const [column, options] of call.orders) {
              const order = compare(a[column], b[column], options);
              if (order) return order;
            }
            return 0;
          });
          const data = rows.slice(from, Math.min(to, from + 999) + 1);
          return Promise.resolve({ data, error: null, count: call.count ? rows.length : null });
        },
      };
      return query;
    },
  };
}

describe('homeRepository', () => {
  const songRow = (id, extra = {}) => ({ song_id: id, title: `Song ${id}`, album_id: (id % 4) + 1, audio_url: `https://cdn.example/${id}.mp3`, ...extra });

  test('listSongs reads every page of the catalog, ordered by song id', async () => {
    const rows = Array.from({ length: 2500 }, (_, index) => songRow(index + 1, index === 9 ? { deleted_at: '2026-01-01' } : {}));
    const client = fakeClient({ songs: { rows } });
    const result = await createHomeRepository({ client }).listSongs();
    assert.equal(result.length, 2499);
    assert.equal(result.at(-1).song_id, '2500');
    assert.ok(!result.some((item) => item.song_id === '10'));
    assert.equal(client.calls.length, 3);
    assert.ok(client.calls.every((call) => call.orders[0][0] === 'song_id'));
    assert.deepEqual(client.calls.map((call) => call.ranges[0]), [[0, 999], [1000, 1999], [2000, 2999]]);
  });

  test('listSongsByAlbum reads the songs of the given albums by album id', async () => {
    const rows = Array.from({ length: 12 }, (_, index) => songRow(index + 1));
    const client = fakeClient({ songs: { rows } });
    const result = await createHomeRepository({ client }).listSongsByAlbum(['2', '3', '2']);
    assert.deepEqual(client.calls[0].filters, [['in', 'album_id', ['2', '3']]]);
    assert.deepEqual(result.map((item) => item.song_id), ['1', '2', '5', '6', '9', '10']);
    assert.deepEqual(await createHomeRepository({ client }).listSongsByAlbum([]), []);
    assert.equal(client.calls.length, 1);
  });

  test('listPublicArtists reads artist_profile_public, and is empty when the view is missing', async () => {
    const client = fakeClient({ artist_profile_public: { rows: [{ id: '3', name: 'B', image_url: null }] } });
    assert.deepEqual(await createHomeRepository({ client }).listPublicArtists(), [{ id: '3', name: 'B', image_url: null }]);
    assert.equal(client.calls[0].table, 'artist_profile_public');
    assert.equal(client.calls[0].select, 'id:id::text,name,image_url');

    const missing = fakeClient({ artist_profile_public: { error: { code: 'PGRST205', message: 'not found' } } });
    assert.deepEqual(await createHomeRepository({ client: missing }).listPublicArtists(), []);

    const broken = fakeClient({ artist_profile_public: { error: { code: '57014', message: 'timeout' } } });
    await assert.rejects(createHomeRepository({ client: broken }).listPublicArtists(), { name: 'HomeDataError' });
  });

  test('listAlbums sorts by release date and applies the limit in the query', async () => {
    // 1,001 albums, the newest last in table order: one unsorted read of 1,000 rows would miss it.
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      album_id: index + 1,
      title: `Album ${index + 1}`,
      release_date: index === 1000 ? '2026-12-01' : (index % 3 ? `2024-0${(index % 9) + 1}-01` : null),
      artists: { artist_id: 1, name: 'A' },
    }));
    const client = fakeClient({ albums: { rows } });
    const { albums, total } = await createHomeRepository({ client }).listAlbums({ limit: 3 });
    assert.deepEqual(albums.map((album) => album.album_id), [1001, 999, 990]);
    assert.equal(total, 1001);
    assert.equal(client.calls.length, 1);
    assert.equal(client.calls[0].count, 'exact');
    assert.deepEqual(client.calls[0].orders, [['release_date', { ascending: false, nullsFirst: false }], ['album_id', { ascending: false }]]);
    assert.deepEqual(client.calls[0].ranges, [[0, 2]]);

    const undated = fakeClient({ albums: { rows: [{ album_id: 1, release_date: null }, { album_id: 2, release_date: null }, { album_id: 3, release_date: '2020-01-01' }] } });
    assert.deepEqual((await createHomeRepository({ client: undated }).listAlbums()).albums.map((album) => album.album_id), [3, 2, 1]);
  });

  test('a failed catalog read is a HomeDataError', async () => {
    const client = fakeClient({ songs: { error: { code: '57014', message: 'timeout' } } });
    await assert.rejects(createHomeRepository({ client }).listSongs(), { name: 'HomeDataError' });
  });

  test('play and listener totals come from the database functions, page by page', async () => {
    const calls = [];
    // 1,200 played songs: the second page of the function's result is read too.
    const totals = Array.from({ length: 1200 }, (_, index) => ({ song_id: String(index + 1), play_count: index === 1199 ? 50001 : 1 }));
    const client = {
      rpc(name, args) {
        const call = { name, args };
        calls.push(call);
        const rows = name === 'chart_song_play_counts' ? totals : [{ artist_id: '2', listener_count: '7' }];
        const query = {
          order(column) { call.order = column; return query; },
          range(from, to) { call.range = [from, to]; return Promise.resolve({ data: rows.slice(from, to + 1), error: null }); },
        };
        return query;
      },
      from() { throw new Error('play rows must not be read'); },
    };
    const repository = createHomeRepository({ client });
    const all = await repository.listPlayCounts(null);
    assert.equal(all.size, 1200);
    assert.equal(all.get('1200'), 50001);
    await repository.listPlayCounts(new Date('2026-11-25T00:00:00.000Z'));
    const listeners = await repository.listArtistListenerCounts(new Date('2026-11-25T00:00:00.000Z'), new Map([['1', new Set(['2', '3'])], ['t1', new Set(['demo'])], ['3', new Set(['2'])]]));
    assert.deepEqual([...listeners], [['2', 7]]);
    assert.deepEqual(calls.map((call) => [call.name, call.args, call.order, call.range]), [
      ['chart_song_play_counts', { p_since: null }, 'song_id', [0, 999]],
      ['chart_song_play_counts', { p_since: null }, 'song_id', [1000, 1999]],
      ['chart_song_play_counts', { p_since: '2026-11-25T00:00:00.000Z' }, 'song_id', [0, 999]],
      ['chart_song_play_counts', { p_since: '2026-11-25T00:00:00.000Z' }, 'song_id', [1000, 1999]],
      // The demo id t1 is not a database song, so it is not sent.
      ['chart_artist_listener_counts', { p_song_ids: ['1', '1', '3'], p_artist_ids: ['2', '3', '2'], p_since: '2026-11-25T00:00:00.000Z' }, 'artist_id', [0, 999]],
    ]);
    assert.equal((await repository.listArtistListenerCounts(null, new Map())).size, 0);
    assert.equal(calls.length, 5);
  });

  test('without the functions every play row is counted, past 50,000 rows', async () => {
    // Song 9 is only played in the last row, 50,001.
    const rows = Array.from({ length: 50001 }, (_, index) => ({
      event_id: String(index).padStart(6, '0'), song_id: index === 50000 ? 9 : 4, listener_id: index === 50000 ? 'late' : `u${index % 3}`, played_at: '2026-12-01',
    }));
    const events = fakeClient({ public_play_events: { rows } });
    const client = { from: events.from, rpc: () => { const query = { order: () => query, range: () => Promise.resolve({ data: null, error: { code: 'PGRST202' } }) }; return query; } };
    const warnings = [];
    const warn = console.warn;
    console.warn = (message) => warnings.push(message);
    try {
      const repository = createHomeRepository({ client });
      const since = new Date('2026-11-25T00:00:00.000Z');
      assert.deepEqual([...await repository.listPlayCounts(since)], [['4', 50000], ['9', 1]]);
      assert.equal(events.calls.length, 51);
      assert.equal(events.calls[0].select, 'song_id:song_id::text,event_id');
      assert.deepEqual(events.calls[0].filters, [['gte', 'played_at', '2026-11-25T00:00:00.000Z']]);
      // Newest plays come last, so plays recorded while the pages are read shift nothing.
      assert.deepEqual(events.calls[0].orders.map(([column]) => column), ['played_at', 'event_id']);
      assert.deepEqual([...await repository.listArtistListenerCounts(since, new Map([['4', new Set(['2'])], ['9', new Set(['3'])]]))], [['2', 3], ['3', 1]]);
      await repository.listPlayCounts(null);
      assert.equal(warnings.length, 2, 'one warning per missing function');
    } finally {
      console.warn = warn;
    }
  });

  test('before migration 025 plays are counted and listeners are unknown, not zero and not an error', async () => {
    const missing = () => { const query = { order: () => query, range: () => Promise.resolve({ data: null, error: { code: 'PGRST202' } }) }; return query; };
    const client = {
      rpc: missing,
      from() {
        let columns = '';
        const query = {
          select(value) { columns = value; return query; }, order: () => query, gte: () => query,
          range: () => Promise.resolve(columns.includes('listener_id') ? { data: null, error: { code: '42703' } } : { data: [{ song_id: 1 }], error: null }),
        };
        return query;
      },
    };
    const warn = console.warn;
    console.warn = () => {};
    try {
      const repository = createHomeRepository({ client });
      const songs = [song(1)];
      const plays = await repository.listPlayCounts(null);
      const listenerCounts = await repository.listArtistListenerCounts(null, new Map([['1', new Set(['2'])]]));
      assert.equal(listenerCounts, null);
      const [artist] = rankArtists(plays, [{ id: '2', name: 'A' }], mapArtistSongs(songs, new Map([['2', { songIds: ['1'] }]])), { listenerCounts }).items;
      assert.deepEqual([artist.play_count, artist.unique_listener_count], [1, null]);
    } finally {
      console.warn = warn;
    }
  });

  test('a failing function is an error, never a partial or empty chart', async () => {
    const client = { rpc: () => { const query = { order: () => query, range: () => Promise.resolve({ data: null, error: { code: '57014' } }) }; return query; } };
    await assert.rejects(createHomeRepository({ client }).listPlayCounts(null), { name: 'HomeDataError' });
    await assert.rejects(createHomeRepository({ client }).listArtistListenerCounts(null, new Map([['1', new Set(['2'])]])), { name: 'HomeDataError' });
  });

  test('reads fail with HomeDataError when Supabase is not configured', async () => {
    const repository = createHomeRepository({ client: null });
    await assert.rejects(repository.listAlbums(), { name: 'HomeDataError' });
    await assert.rejects(repository.listSongs(), { name: 'HomeDataError' });
    await assert.rejects(repository.listPublicArtists(), { name: 'HomeDataError' });
  });
});
