import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';
import { createHomeRouter } from '../routes/homeRoutes.js';
import { createHomeRepository } from '../repositories/homeRepository.js';
import { postgrestQueryShim } from './fixtures/postgrestQueryShim.mjs';

// The chart API on a real PostgreSQL (PGlite) with the repository's own migrations: public play
// events (021, 022, 025) and the counting functions (027, 028). Artist B's only play is the last of
// 50,001 events, past the 50,000 rows the backend used to read.

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');
const NOW = '2026-12-02T12:00:00.000Z';
const song = (id, artistId, extra = {}) => ({
  song_id: String(id), title: `Song ${id}`, artist: `Artist ${artistId}`, artist_id: String(artistId), album_id: '1',
  genre: null, duration: 120, audio_url: `https://cdn.example/${id}.mp3`, is_active: true, ...extra,
});
const songs = [song(1, 10), song(2, 10), song(3, 20), song(4, 30), song(5, 20, { is_active: false })];
const artists = [{ id: '10', name: 'A' }, { id: '20', name: 'B' }, { id: '30', name: 'C' }];

let db;
let server;
let base;
const calls = [];

// Runs the same calls PostgREST would: named arguments, ordering and one page of rows.
const client = {
  rpc(name, args) {
    calls.push(name);
    let orderBy = '';
    return {
      order(column) { orderBy = ` ORDER BY ${column}`; return this; },
      async range(from, to) {
        const names = Object.keys(args);
        const { rows } = await db.query(
          `SELECT * FROM public.${name}(${names.map((key, index) => `${key} => $${index + 1}`).join(', ')})${orderBy} LIMIT ${to - from + 1} OFFSET ${from}`,
          names.map((key) => args[key]),
        );
        return { data: rows, error: null };
      },
    };
  },
  from(table) {
    assert.ok(['songs', 'artist_song_credits'].includes(table), `${table} must not be read row by row`);
    return postgrestQueryShim(db).from(table);
  },
};
const get = async (path) => {
  const response = await fetch(`${base}${path}`);
  return { status: response.status, body: await response.json() };
};
const ranking = async (path) => (await get(path)).body.data.items.map((artist) => [artist.name, artist.play_count, artist.unique_listener_count]);

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS; -- as on Supabase
    CREATE TABLE users (user_id text PRIMARY KEY, is_banned boolean NOT NULL DEFAULT false);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text NOT NULL, management_artist_id bigint,
      featured_artist_id bigint, total_plays bigint DEFAULT 0, deleted_at timestamptz);
    CREATE TABLE artists (artist_id bigint PRIMARY KEY, user_id text, name text, image_url text, biography text, artist_visibility text DEFAULT 'public');
    CREATE TABLE artist_song_credits (artist_id bigint, song_id bigint);
    CREATE TABLE user_follows_artist (user_id text, artist_id bigint);
    CREATE VIEW artist_profile_public AS SELECT artist_id::text AS id, name, image_url, biography FROM artists;
    INSERT INTO users (user_id) SELECT 'fan-' || n FROM generate_series(1, 3) n;
    INSERT INTO songs (song_id, title) SELECT n, 'Song ' || n FROM generate_series(1, 5) n;
    INSERT INTO artist_song_credits (song_id, artist_id) VALUES (1, 10), (2, 10), (3, 20), (4, 30), (5, 20);
  `);
  for (const name of ['007_listening_history.sql', '021_listening_history_event_idempotency.sql', '022_public_play_count_events.sql', '025_public_listener_and_follower_counts.sql']) {
    await db.exec(await migration(name));
  }
  // 50,000 plays of artist A by two listeners, then one play of artist B by a third listener.
  await db.exec(`
    INSERT INTO public_play_events (event_id, song_id, played_at, listener_id)
      SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, 1 + n % 2, '2026-11-30T00:00:00Z', 'fan-' || (1 + n % 2) FROM generate_series(1, 50000) n;
    INSERT INTO public_play_events (event_id, song_id, played_at, listener_id)
      VALUES ('ffffffff-ffff-4fff-bfff-ffffffffffff', 3, '2026-12-02T08:00:00Z', 'fan-3');
  `);
  // Applied twice: both files are safe to run again.
  for (const name of ['027_chart_song_play_counts.sql', '028_chart_artist_listener_counts.sql', '027_chart_song_play_counts.sql', '028_chart_artist_listener_counts.sql']) {
    await db.exec(await migration(name));
  }
  const repository = { ...createHomeRepository({ client }), listSongs: async () => songs, listPublicArtists: async () => artists };
  const app = express();
  app.use('/api/v1', createHomeRouter(repository, { now: () => new Date(NOW) }));
  server = await new Promise((resolve) => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await db?.close();
});

test('an artist whose only play is event 50,001 gets exactly 1 play and 1 listener', async () => {
  assert.deepEqual(await ranking('/charts/artists?period=week'), [['A', 50000, 2], ['B', 1, 1], ['C', 0, 0]]);
  assert.deepEqual(await ranking('/artists/featured'), [['A', 50000, 2], ['B', 1, 1], ['C', 0, 0]]);
  assert.deepEqual(await ranking('/charts/artists?period=day'), [['B', 1, 1], ['A', 0, 0], ['C', 0, 0]]);
  const chart = (await get('/charts/songs?period=week')).body.data.items;
  assert.deepEqual(chart.map((item) => [item.song_id, item.play_count]), [['1', 25000], ['2', 25000], ['3', 1], ['4', 0]]);
  assert.deepEqual([...new Set(calls)].sort(), ['chart_artist_listener_counts', 'chart_song_play_counts']);
});

test('clearing personal history keeps public plays and listeners; an unavailable song counts for nobody', async () => {
  await db.exec(`
    INSERT INTO listening_history (user_id, song_id, duration_listened, played_at) VALUES
      ('fan-1', 4, 60, '2026-12-02T09:00:00Z'), ('fan-1', 4, 60, '2026-12-02T10:00:00Z'),
      ('fan-2', 4, 60, '2026-12-02T10:30:00Z'), ('fan-1', 5, 60, '2026-12-02T10:45:00Z');
  `);
  const counted = [['C', 3, 2], ['B', 1, 1], ['A', 0, 0]];
  assert.deepEqual(await ranking('/charts/artists?period=day'), counted);
  await db.query("DELETE FROM listening_history WHERE user_id IN ('fan-1', 'fan-2')");
  assert.equal((await db.query('SELECT count(*)::int AS n FROM listening_history')).rows[0].n, 0);
  assert.deepEqual(await ranking('/charts/artists?period=day'), counted);
});

test('only the service role may call the counting functions', async () => {
  await db.exec('GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role');
  for (const call of ['chart_song_play_counts(NULL)', "chart_artist_listener_counts(ARRAY[3]::bigint[], ARRAY['20'], NULL)"]) {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await assert.rejects(db.query(`SELECT * FROM public.${call}`), { code: '42501' });
      await db.exec('RESET ROLE');
    }
    await db.exec('SET ROLE service_role');
    try { assert.ok((await db.query(`SELECT * FROM public.${call}`)).rows.length); } finally { await db.exec('RESET ROLE'); }
  }
});
