import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';
import { createHomeRouter } from '../routes/homeRoutes.js';
import { createHomeRepository } from '../repositories/homeRepository.js';

// The song and artist charts use the real PostgreSQL migrations. The two jazz songs have
// 50,000 and 50,001 plays, and the only play this week is from a different genre.

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');
const counters = ['027_chart_song_play_counts.sql', '028_chart_artist_listener_counts.sql'];
const NOW = '2026-12-02T12:00:00.000Z';
const song = (id, extra = {}) => ({
  song_id: String(id), title: `Song ${id}`, artist: 'A', artist_id: '10', album_id: '1', genre: 'Jazz',
  duration: 120, audio_url: `https://cdn.example/${id}.mp3`, is_active: true, ...extra,
});
const songs = [song(1), song(2), song(3, { artist_id: '20', genre: 'Pop' }), song(4)];

let db;
let server;
let base;
const reads = { rpc: new Set(), pages: 0 };

// The part of PostgREST the repository uses: named function arguments, filters, ordering, pages.
const client = {
  rpc(name, args) {
    let orderBy = '';
    return {
      order(column) { orderBy = ` ORDER BY ${column}`; return this; },
      async range(from, to) {
        const missing = { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${name}` } };
        try {
          const names = Object.keys(args);
          const { rows } = await db.query(`SELECT * FROM public.${name}(${names.map((key, index) => `${key} => $${index + 1}`).join(', ')})${orderBy} LIMIT ${to - from + 1} OFFSET ${from}`, names.map((key) => args[key]));
          reads.rpc.add(name);
          return { data: rows, error: null };
        } catch (error) {
          if (error.code === '42883') return missing;
          throw error;
        }
      },
    };
  },
  from(table) {
    const orders = [];
    let since = null;
    let columns = '';
    const query = {
      select(value) { columns = value; return query; },
      order(column) { orders.push(column); return query; },
      gte(column, value) { assert.equal(column, 'played_at'); since = value; return query; },
      async range(from, to) {
        assert.equal(table, 'public_play_events', 'charts must not read deletable history');
        reads.pages += 1;
        try {
          const { rows } = await db.query(`SELECT ${columns} FROM public.${table} WHERE $1::timestamptz IS NULL OR played_at >= $1 ORDER BY ${orders.join(', ')} LIMIT ${to - from + 1} OFFSET ${from}`, [since]);
          return { data: rows, error: null };
        } catch (error) {
          return { data: null, error: { code: error.code } };
        }
      },
    };
    return query;
  },
};
const chart = async (path) => {
  const response = await fetch(`${base}${path}`);
  assert.equal(response.status, 200);
  return (await response.json()).data;
};
const rows = (data) => data.items.map((item) => [item.song_id, item.play_count, item.total_play_count]);

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; -- as on Supabase
    CREATE TABLE users (user_id text PRIMARY KEY, is_banned boolean NOT NULL DEFAULT false);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text);
    CREATE TABLE artists (artist_id bigint PRIMARY KEY, user_id text, name text, image_url text, biography text, artist_visibility text);
    CREATE TABLE user_follows_artist (user_id text, artist_id bigint);
    CREATE VIEW artist_profile_public AS SELECT artist_id::text AS id, name, image_url, biography FROM artists;
    INSERT INTO users (user_id) VALUES ('fan-1'), ('fan-2');
    INSERT INTO songs SELECT n, 'Song ' || n FROM generate_series(1, 4) n;
  `);
  for (const name of ['007_listening_history.sql', '021_listening_history_event_idempotency.sql', '022_public_play_count_events.sql', '025_public_listener_and_follower_counts.sql']) {
    await db.exec(await migration(name));
  }
  await db.exec(`
    INSERT INTO public_play_events (event_id, song_id, played_at, listener_id)
      SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, CASE WHEN n <= 50000 THEN 1 ELSE 2 END,
             timestamptz '2026-01-01T00:00:00Z' + n * interval '1 second', 'fan-' || (1 + n % 2)
      FROM generate_series(1, 100001) n;
    INSERT INTO listening_history (user_id, song_id, duration_listened, played_at)
      VALUES ('fan-1', 3, 60, '2026-12-02T07:00:00Z');
  `);
  for (const name of [...counters, ...counters]) await db.exec(await migration(name));
  const repository = { ...createHomeRepository({ client }), listSongs: async () => songs, listPublicArtists: async () => [{ id: '10', name: 'A' }, { id: '20', name: 'B' }] };
  const app = express();
  app.use('/api/v1', createHomeRouter(repository, { now: () => new Date(NOW) }));
  server = await new Promise((resolve) => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close();
});

for (const missing of [false, true]) {
  test(`genre and artist charts count every play ${missing ? 'before the counter RPCs are installed' : 'through the counter RPCs'}`, async () => {
    if (missing) await db.exec('DROP FUNCTION public.chart_song_play_counts(timestamptz), public.chart_artist_listener_counts(bigint[], text[], timestamptz)');
    reads.rpc.clear();
    reads.pages = 0;
    const warn = console.warn;
    console.warn = () => {};
    try {
      const data = await chart('/charts/songs?period=week&genre=Jazz');
      assert.equal(data.genre, 'jazz');
      assert.equal(data.ranked_by, 'total');
      assert.deepEqual(rows(data), [['2', 0, 50001], ['1', 0, 50000], ['4', 0, 0]]);
      const ranked = (data) => data.items.map((artist) => [artist.name, artist.play_count, artist.unique_listener_count]);
      assert.deepEqual(ranked(await chart('/charts/artists?period=week')), [['B', 1, 1], ['A', 0, 0]]);
      const featured = await chart('/artists/featured');
      assert.deepEqual(ranked(featured), [['A', 100001, 2], ['B', 1, 1]]);
      assert.deepEqual([...reads.rpc].sort(), missing ? [] : ['chart_artist_listener_counts', 'chart_song_play_counts']);
      assert.equal(reads.pages > 0, missing);
    } finally {
      console.warn = warn;
      if (missing) for (const name of counters) await db.exec(await migration(name));
    }
  });
}

test('clearing personal history keeps the public plays in the chart', async () => {
  await db.exec(`
    INSERT INTO listening_history (user_id, song_id, duration_listened, played_at) VALUES
      ('fan-1', 3, 60, '2026-12-02T08:00:00Z'), ('fan-2', 3, 60, '2026-12-02T09:00:00Z'), ('fan-1', 4, 60, '2026-12-01T09:00:00Z');
  `);
  const counted = [['3', 3, 3], ['4', 1, 1], ['2', 0, 50001], ['1', 0, 50000]];
  assert.deepEqual(rows(await chart('/charts/songs?period=week')), counted);
  await db.query("DELETE FROM listening_history WHERE user_id IN ('fan-1', 'fan-2')");
  assert.deepEqual(rows(await chart('/charts/songs?period=week')), counted);
});

test('only the service role may call chart_song_play_counts', async () => {
  await db.exec('GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role');
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    await assert.rejects(db.query('SELECT * FROM public.chart_song_play_counts(NULL)'), { code: '42501' });
    await db.exec('RESET ROLE');
  }
  await db.exec('SET ROLE service_role');
  try { assert.equal((await db.query('SELECT * FROM public.chart_song_play_counts(NULL)')).rows.length, 4); } finally { await db.exec('RESET ROLE'); }
});
