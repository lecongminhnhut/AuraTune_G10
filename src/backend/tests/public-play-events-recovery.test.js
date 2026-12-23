import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

const sql = (path) => readFile(new URL(`../../database/${path}`, import.meta.url), 'utf8');

test('the 022 repair recovers remaining history once, before and after 025', async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role;
    CREATE TABLE users (user_id text PRIMARY KEY, is_banned boolean DEFAULT false);
    CREATE TABLE songs (song_id bigint PRIMARY KEY);
    CREATE TABLE artists (
      artist_id bigint PRIMARY KEY, user_id text, name text, image_url text,
      biography text, artist_visibility text
    );
    CREATE TABLE user_follows_artist (user_id text, artist_id bigint);
    CREATE VIEW artist_profile_public AS SELECT artist_id::text AS id, name, image_url, biography FROM artists;
    INSERT INTO users (user_id) VALUES ('listener');
    INSERT INTO songs VALUES (1);
  `);
  const apply = async (name) => db.exec(await sql(`migrations/${name}`));
  await apply('007_listening_history.sql');
  await apply('021_listening_history_event_idempotency.sql');
  await apply('022_public_play_count_events.sql');

  const record = () => db.exec("INSERT INTO listening_history (user_id, song_id) VALUES ('listener', 1)");
  async function missEvent() {
    // Recreate the state left by a write between the original backfill and trigger installation.
    await db.exec('ALTER TABLE listening_history DISABLE TRIGGER listening_history_capture_public_play');
    await record();
    await db.exec('ALTER TABLE listening_history ENABLE TRIGGER listening_history_capture_public_play');
  }
  const repair = await sql('rollouts/recover_public_play_events.sql');
  const recoverTwice = async () => {
    await db.exec(repair);
    await db.exec(repair);
  };
  const idsIn = async (table) => (await db.query(`SELECT event_id FROM ${table} ORDER BY event_id`)).rows;

  await record();
  await missEvent();
  await recoverTwice();
  const initialEvents = await idsIn('listening_history');
  assert.equal(initialEvents.length, 2);
  assert.deepEqual(await idsIn('public_play_events'), initialEvents);

  await apply('025_public_listener_and_follower_counts.sql');
  await missEvent();
  await recoverTwice();
  await record();
  const { rows } = await db.query('SELECT listener_id FROM public_play_events ORDER BY event_id');
  assert.deepEqual(rows.map(({ listener_id }) => listener_id), Array(4).fill('listener'));
  assert.deepEqual(await idsIn('public_play_events'), await idsIn('listening_history'));
});
