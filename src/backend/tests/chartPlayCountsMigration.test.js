import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';
import { createHomeRouter } from '../routes/homeRoutes.js';
import { createHomeRepository } from '../repositories/homeRepository.js';

// The song chart on a real PostgreSQL (PGlite) with the repository's own migrations: public play
// events (021, 022, shared with PR #100) and chart_song_play_counts (027). Song 2 has 50,001 plays
// and its last one is the newest event, past the 50,000 rows the backend used to read. The chart
// must be right both with the function and without it (PostgREST answers PGRST202).

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');
const NOW = '2026-12-02T12:00:00.000Z';
const song = (id, extra = {}) => ({
  song_id: String(id), title: `Song ${id}`, artist: 'A', artist_id: '10', album_id: '1', genre: 'Jazz',
  duration: 120, audio_url: `https://cdn.example/${id}.mp3`, is_active: true, ...extra,
});
const songs = [song(1), song(2), song(3, { artist_id: '20' }), song(4)];

let db;
let server;
let base;
let functionMissing = false;
const reads = { rpc: 0, pages: 0 };

// The part of PostgREST the repository uses: named function arguments, filters, ordering, pages.
const client = {
  rpc(name, args) {
    let orderBy = '';
    return {
      order(column) { orderBy = ` ORDER BY ${column}`; return this; },
      async range(from, to) {
        const missing = { data: null, error: { code: 'PGRST202', message: `Could not find the function public.${name}` } };
        if (functionMissing) return missing;
        try {
          const names = Object.keys(args);
          const { rows } = await db.query(`SELECT * FROM public.${name}(${names.map((key, index) => `${key} => $${index + 1}`).join(', ')})${orderBy} LIMIT ${to - from + 1} OFFSET ${from}`, names.map((key) => args[key]));
          reads.rpc += 1;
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
        if (columns === 'song_id') reads.pages += 1;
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
    CREATE TABLE users (user_id text PRIMARY KEY);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text);
    INSERT INTO users VALUES ('fan-1'), ('fan-2');
    INSERT INTO songs SELECT n, 'Song ' || n FROM generate_series(1, 4) n;
  `);
  for (const name of ['007_listening_history.sql', '021_listening_history_event_idempotency.sql', '022_public_play_count_events.sql']) {
    await db.exec(await migration(name));
  }
  await db.exec(`
    INSERT INTO public_play_events (event_id, song_id, played_at)
      SELECT ('00000000-0000-4000-8000-' || lpad(n::text, 12, '0'))::uuid, CASE WHEN n <= 50000 THEN 1 ELSE 2 END,
             timestamptz '2026-01-01T00:00:00Z' + n * interval '1 second'
      FROM generate_series(1, 100001) n;
  `);
  // Applied twice: the file is safe to run again.
  await db.exec(await migration('027_chart_song_play_counts.sql'));
  await db.exec(await migration('027_chart_song_play_counts.sql'));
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
  test(`the chart counts 50,000 and 50,001 plays exactly ${missing ? 'when PostgREST answers PGRST202' : 'with chart_song_play_counts'}`, async () => {
    functionMissing = missing;
    Object.assign(reads, { rpc: 0, pages: 0 });
    const warn = console.warn;
    console.warn = () => {};
    try {
      const data = await chart('/charts/songs?period=week&genre=jazz');
      assert.equal(data.ranked_by, 'total');
      assert.deepEqual(rows(data), [['2', 0, 50001], ['1', 0, 50000], ['3', 0, 0], ['4', 0, 0]]);
      const featured = await chart('/artists/featured');
      assert.deepEqual(featured.items.map((artist) => [artist.name, artist.play_count]), [['A', 100001], ['B', 0]]);
      assert.equal(missing ? reads.rpc : reads.pages, 0);
    } finally {
      console.warn = warn;
      functionMissing = false;
    }
  });
}

test('clearing personal history keeps the public plays in the chart', async () => {
  await db.exec(`
    INSERT INTO listening_history (user_id, song_id, duration_listened, played_at) VALUES
      ('fan-1', 3, 60, '2026-12-02T08:00:00Z'), ('fan-2', 3, 60, '2026-12-02T09:00:00Z'), ('fan-1', 4, 60, '2026-12-01T09:00:00Z');
  `);
  const counted = [['3', 2, 2], ['4', 1, 1], ['2', 0, 50001], ['1', 0, 50000]];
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
