import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';
import express from 'express';
import { createHomeRouter } from '../routes/homeRoutes.js';
import { createHomeRepository } from '../repositories/homeRepository.js';
import {
  compareIds,
  countPlays,
  genreKey,
  parseLimit,
  parsePeriod,
  periodStart,
  rankArtists,
  rankSongs,
  sortNewAlbums,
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

  test('rankArtists sums plays of available tracks and uses the artist profile', () => {
    const songs = [
      song(1, { artist_id: '2', artist: 'A' }), song(2, { artist_id: '2', artist: 'A' }),
      song(3, { artist_id: '3', artist: 'B' }), song(4, { artist_id: '4', artist: 'C', is_active: false }),
      song(5, { artist_id: '5', artist: 'D' }),
    ];
    const plays = new Map([['1', 1], ['2', 1], ['3', 2], ['4', 50]]);
    const { items, total } = rankArtists(songs, plays, [{ artist_id: 3, name: 'B (profile)', image_url: 'https://img/b.jpg' }], { limit: 5 });
    assert.equal(total, 3);
    assert.deepEqual(items.map((item) => [item.id, item.play_count, item.song_count]), [['2', 2, 2], ['3', 2, 1], ['5', 0, 1]]);
    assert.equal(items[1].name, 'B (profile)');
    assert.equal(items[1].image_url, 'https://img/b.jpg');
  });

  test('sortNewAlbums puts newest first, undated last, and lists available tracks in album order', () => {
    const albums = [
      { album_id: 1, title: 'Old', release_date: '2024-01-01', artists: { artist_id: 2, name: 'A' } },
      { album_id: 2, title: 'Undated low', release_date: null, artist_id: 3 },
      { album_id: 3, title: 'Undated high', release_date: null, artists: [{ artist_id: 4, name: 'C' }] },
      { album_id: 4, title: 'New', release_date: '2025-06-01T00:00:00Z', artists: { artist_id: 2, name: 'A' } },
    ];
    const songs = [song(12, { album_id: '1' }), song(3, { album_id: '1' }), song(7, { album_id: '1', is_active: false }), song(9, { album_id: '3' })];
    const { items, total } = sortNewAlbums(albums, songs, { limit: 3 });
    assert.equal(total, 4);
    assert.deepEqual(items.map((album) => album.id), ['4', '1', '3']);
    assert.equal(items[0].release_date, '2025-06-01');
    assert.deepEqual(items[1].track_ids, ['3', '12']);
    assert.deepEqual(items[0].track_ids, []);
    assert.deepEqual(items[2].artist, { id: '4', name: 'C' });
  });
});

describe('Home routes', () => {
  const songs = [song(1, { genre: 'Soundtrack' }), song(2), song(3, { artist_id: '3', artist: 'B', album_id: '2' })];
  const history = [
    { song_id: 2, played_at: '2026-12-02T08:00:00.000Z' },
    { song_id: 2, played_at: '2026-11-30T08:00:00.000Z' },
    { song_id: 3, played_at: '2026-11-20T08:00:00.000Z' },
    { song_id: 3, played_at: '2026-11-19T08:00:00.000Z' },
    { song_id: 3, played_at: '2026-11-18T08:00:00.000Z' },
  ];
  let failing = false;
  const repository = {
    async listSongs() { if (failing) throw new Error('down'); return songs; },
    async listPlayRows(since) { return history.filter((row) => !since || new Date(row.played_at) >= since); },
    async listAlbums() { return [{ album_id: 1, title: 'Album 1', release_date: null, artists: { artist_id: 2, name: 'Artist A' } }, { album_id: 2, title: 'Album 2', release_date: '2025-01-01', artists: { artist_id: 3, name: 'B' } }]; },
    async listArtists() { return [{ artist_id: 2, name: 'Artist A', image_url: null }, { artist_id: 3, name: 'B', image_url: null }]; },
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
    assert.equal(cache, 'public, max-age=60');
    assert.equal(body.success, true);
    assert.equal(body.data.period, 'week');
    assert.equal(body.data.since, '2026-11-25T12:00:00.000Z');
    assert.deepEqual(body.data.items.map((item) => [item.rank, item.song_id, item.play_count]), [[1, '2', 2], [2, '1', 0], [3, '3', 0]]);
  });

  test('GET /charts/songs ranks by the selected period', async () => {
    const day = await get('/charts/songs?period=day');
    assert.deepEqual(day.body.data.items.map((item) => [item.song_id, item.play_count]), [['2', 1], ['1', 0], ['3', 0]]);
    const month = await get('/charts/songs?period=month&limit=2');
    assert.deepEqual(month.body.data.items.map((item) => [item.song_id, item.play_count]), [['3', 3], ['2', 2]]);
    assert.equal(month.body.data.total, 3);
  });

  test('GET /charts/songs filters by genre and returns an empty list when nothing matches', async () => {
    const soundtrack = await get('/charts/songs?genre=soundtrack');
    assert.deepEqual(soundtrack.body.data.items.map((item) => item.song_id), ['1']);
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

  test('GET /albums/new and GET /artists/featured', async () => {
    const albums = await get('/albums/new');
    assert.deepEqual(albums.body.data.items.map((album) => [album.id, album.track_ids]), [['2', ['3']], ['1', ['1', '2']]]);
    const artists = await get('/artists/featured');
    assert.deepEqual(artists.body.data.items.map((artist) => [artist.id, artist.play_count]), [['3', 3], ['2', 2]]);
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

describe('homeRepository', () => {
  test('listPlayRows reads every page of listening_history since the start of the period', async () => {
    const calls = [];
    const rows = Array.from({ length: 1500 }, (_, index) => ({ song_id: index % 3 }));
    const client = {
      from(table) {
        const call = { table, filters: [] };
        calls.push(call);
        const query = {
          select() { return query; },
          order() { return query; },
          gte(column, value) { call.filters.push([column, value]); return query; },
          range(from, to) { return Promise.resolve({ data: rows.slice(from, to + 1), error: null }); },
        };
        return query;
      },
    };
    const repository = createHomeRepository({ client, listSongs: async () => [] });
    const result = await repository.listPlayRows(new Date('2026-11-25T00:00:00.000Z'));
    assert.equal(result.length, 1500);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0].filters, [['played_at', '2026-11-25T00:00:00.000Z']]);
  });

  test('reads fail with HomeDataError when Supabase is not configured', async () => {
    const repository = createHomeRepository({ client: null, listSongs: async () => [] });
    await assert.rejects(repository.listAlbums(), { name: 'HomeDataError' });
  });
});
