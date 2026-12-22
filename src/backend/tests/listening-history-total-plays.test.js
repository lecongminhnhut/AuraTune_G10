import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import express from 'express';
import { PGlite } from '@electric-sql/pglite';
import { createHistoryRouter } from '../routes/historyRoutes.js';
import { createListeningHistoryRepository } from '../repositories/listeningHistoryRepository.js';

// Bug "Backend chưa cập nhật total play": every counted listen (one listening_history row,
// written by POST /users/me/history) adds one play to songs.total_plays, atomically.
// The real repository and migrations run against PostgreSQL (PGlite).

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');

// The listening_history calls the repository makes on insert, answered by real SQL.
function postgresClient(db) {
  return {
    from(table) {
      assert.equal(table, 'listening_history');
      return {
        insert(row) {
          return {
            select(columns) {
              const fields = columns.split(',').map((field) => {
                const [alias, column = alias] = field.trim().split(':');
                return `${column.trim()} AS ${alias.trim()}`;
              });
              return {
                async single() {
                  const keys = Object.keys(row);
                  try {
                    const result = await db.query(
                      `INSERT INTO listening_history (${keys.join(', ')}) VALUES (${keys.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING ${fields.join(', ')}`,
                      keys.map((key) => row[key]),
                    );
                    return { data: result.rows[0], error: null };
                  } catch (error) {
                    return { data: null, error };
                  }
                },
              };
            },
          };
        },
      };
    },
  };
}

let db;
let server;
let baseUrl;

const plays = async (songId) => (await db.query('SELECT total_plays FROM songs WHERE song_id = $1', [songId])).rows[0].total_plays;
const listen = (songId, user = 'listener-a', listenedSeconds = 31) => fetch(baseUrl, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'x-test-user': user },
  body: JSON.stringify({ songId: String(songId), listenedSeconds }),
});

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE users (user_id text PRIMARY KEY);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text NOT NULL, is_active boolean DEFAULT true, total_plays integer DEFAULT 0);
    INSERT INTO users VALUES ('listener-a'), ('listener-b');
    INSERT INTO songs (song_id, title, total_plays) VALUES (1, 'Counted', 41), (2, 'Untouched', 7), (3, 'Never counted', NULL);
  `);
  await db.exec(await migration('007_listening_history.sql'));
  await db.exec(await migration('021_listening_history_event_idempotency.sql'));
  await db.exec(await migration('022_public_play_count_events.sql'));
  // Applying the migration twice must not double count.
  await db.exec(await migration('029_song_total_plays.sql'));
  await db.exec(await migration('029_song_total_plays.sql'));

  const app = express();
  app.use('/history', createHistoryRouter({
    repository: createListeningHistoryRepository(postgresClient(db)),
    authenticate: (req, res, next) => { req.user = { user_id: req.headers['x-test-user'] }; next(); },
    findSong: async (id) => (await db.query('SELECT song_id::text, title, is_active FROM songs WHERE song_id::text = $1', [id])).rows[0] ?? null,
    findSongs: async () => new Map(),
  }));
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}/history`;
});

after(async () => {
  server?.close();
  await db?.close();
});

test('a counted listen recorded through the API adds exactly one play to that song only', async () => {
  const response = await listen(1);
  assert.equal(response.status, 201);
  assert.equal(await plays(1), 42);
  assert.equal(await plays(2), 7);
});

test('each counted listen counts, from any listener, and a song with no plays yet starts at one', async () => {
  for (const user of ['listener-a', 'listener-b', 'listener-a']) assert.equal((await listen(3, user)).status, 201);
  assert.equal(await plays(3), 3);
});

test('concurrent listens of the same song never lose a count', async () => {
  const before = await plays(2);
  const responses = await Promise.all(Array.from({ length: 25 }, (_, index) => listen(2, index % 2 ? 'listener-a' : 'listener-b')));
  assert.deepEqual(new Set(responses.map((response) => response.status)), new Set([201]));
  assert.equal(await plays(2), before + 25);
});

test('raising the listened time of a recorded listen does not count it again', async () => {
  const before = await plays(1);
  const { rows: [entry] } = await db.query("INSERT INTO listening_history (user_id, song_id, duration_listened) VALUES ('listener-a', 1, 30) RETURNING history_id");
  assert.equal(await plays(1), before + 1);
  await db.query('UPDATE listening_history SET duration_listened = 200 WHERE history_id = $1', [entry.history_id]);
  assert.equal(await plays(1), before + 1);
});

test('a listen that cannot be stored does not count', async () => {
  const before = await plays(1);
  const response = await listen(1, 'unknown-listener');
  assert.equal(response.status, 422);
  assert.equal(await plays(1), before);
});
