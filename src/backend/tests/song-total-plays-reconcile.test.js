import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Review of PR #119: listens already in listening_history before migration 021 were never added
// to songs.total_plays. Migration 022 brings the totals up to the recorded history without double
// counting listens that 021 already counted, and can be run again safely.

const migration = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');
let db;

const totals = async () => Object.fromEntries((await db.query('SELECT song_id::text AS id, total_plays FROM songs ORDER BY song_id')).rows.map((row) => [row.id, row.total_plays]));
const listen = (songId, user = 'listener-a') => db.query('INSERT INTO listening_history (user_id, song_id, duration_listened) VALUES ($1, $2, 31)', [user, songId]);

before(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE users (user_id text PRIMARY KEY);
    CREATE TABLE songs (song_id bigint PRIMARY KEY, title text NOT NULL, total_plays integer DEFAULT 0);
    INSERT INTO users VALUES ('listener-a'), ('listener-b');
    INSERT INTO songs (song_id, title, total_plays) VALUES
      (1, 'Two listens before 021', 0),
      (2, 'Never counted', NULL),
      (3, 'Seeded total above its history', 500),
      (4, 'No listens', NULL),
      (5, 'No listens yet', 0);
  `);
  await db.exec(await migration('007_listening_history.sql'));
});

after(async () => { await db?.close(); });

test('listens recorded before 021 plus a live listen after it add up once 022 has run', async () => {
  // History as it was on the shared project before 021.
  await listen(1); await listen(1, 'listener-b');
  await listen(2); await listen(2); await listen(2);
  await listen(3);

  await db.exec(await migration('021_song_total_plays.sql'));
  await listen(1);
  assert.equal((await totals())['1'], 1, 'the trigger alone only counts the new listen');

  await db.exec(await migration('022_reconcile_song_total_plays.sql'));
  assert.deepEqual(await totals(), { 1: 3, 2: 3, 3: 500, 4: null, 5: 0 });
});

test('running 022 again changes nothing, and later listens keep counting once each', async () => {
  await db.exec(await migration('022_reconcile_song_total_plays.sql'));
  assert.deepEqual(await totals(), { 1: 3, 2: 3, 3: 500, 4: null, 5: 0 });

  await listen(1); await listen(5);
  await db.exec(await migration('022_reconcile_song_total_plays.sql'));
  assert.deepEqual(await totals(), { 1: 4, 2: 3, 3: 500, 4: null, 5: 1 });
});

test('cleared or purged history never lowers a lifetime total, even after another run', async () => {
  await db.query("DELETE FROM listening_history WHERE user_id = 'listener-a'");
  await db.exec(await migration('022_reconcile_song_total_plays.sql'));
  assert.deepEqual(await totals(), { 1: 4, 2: 3, 3: 500, 4: null, 5: 1 });
});
