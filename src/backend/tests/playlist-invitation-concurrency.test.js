import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';

// The service needs a client object. Nothing is sent: `from` is replaced below.
process.env.SUPABASE_URL = 'http://127.0.0.1:1';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'not-a-key';
const { supabase } = await import('../../database/supabaseClient.js');
const { playlistRepository } = await import('../repositories/playlistRepository.js');
const { inviteCollaborator } = await import('../services/playlistService.js');

const migration = name => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');

async function database(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE users (user_id text PRIMARY KEY);
    CREATE TABLE playlists (playlist_id bigint PRIMARY KEY);
    INSERT INTO users VALUES ('owner-a'), ('b'), ('c');
    INSERT INTO playlists VALUES (1), (2);
  `);
  await db.exec(await migration('023_playlist_invitations.sql'));
  return db;
}
const add = (db, { playlist = 1, user = 'b', token, status = 'pending', expires = '7 days', created = '0 days' }) => db.query(
  `INSERT INTO playlist_invitations (playlist_id, invited_by, invited_user_id, token_hash, invite_token, status, expires_at, created_at)
   VALUES ($1, 'owner-a', $2, $3, $3, $4, now() + $5::interval, now() + $6::interval)`, [playlist, user, token, status, expires, created]);
const open = async db => (await db.query("SELECT invite_token AS token FROM playlist_invitations WHERE status = 'pending' ORDER BY 1")).rows.map(row => row.token);

/** The few calls of the client that inviteCollaborator makes, on a real table. */
function client(db) {
  return table => {
    if (table === 'users') return { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: { id: 'b', email: 'b@example.test', display_name: 'B' }, error: null }) };
    const where = []; const values = []; let set = null;
    const filter = sign => function add(column, value) { values.push(value); where.push(`${column} ${sign} $${values.length}`); return this; };
    const run = async () => {
      const text = `WHERE ${where.join(' AND ')}`;
      const result = set ? await db.query(`UPDATE ${table} SET status = '${set.status}' ${text}`, values) : await db.query(`SELECT invitation_id FROM ${table} ${text}`, values);
      return { data: result.rows, error: null };
    };
    return {
      select() { return this; }, update(row) { set = row; return this; }, limit() { return this; },
      eq: filter('='), gt: filter('>'), lte: filter('<='),
      then(done, failed) { return run().then(done, failed); },
      async insert(row) {
        const columns = Object.keys(row);
        try { await db.query(`INSERT INTO ${table} (${columns}) VALUES (${columns.map((_, i) => `$${i + 1}`)})`, Object.values(row)); return { error: null }; }
        catch (error) { return { error: { code: error.code, message: error.message } }; }
      },
    };
  };
}

test('migration 031 closes old duplicates and then allows one open invitation for each person', async (t) => {
  const db = await database(t);
  await add(db, { token: 'older', created: '-2 days' });
  await add(db, { token: 'newer', created: '-1 day' });
  await add(db, { token: 'expired', user: 'c', expires: '-1 day' });
  await add(db, { token: 'other-playlist', playlist: 2 });
  await add(db, { token: 'link-1', user: null });
  await add(db, { token: 'link-2', user: null });
  await add(db, { token: 'declined', status: 'declined' });
  const sql = await migration('031_playlist_invitation_one_pending.sql');
  await db.exec(sql);
  await db.exec(sql); // safe to run again
  assert.deepEqual(await open(db), ['link-1', 'link-2', 'newer', 'other-playlist']);
  await assert.rejects(add(db, { token: 'second' }), error => error.code === '23505');
  await add(db, { token: 'link-3', user: null });
  await db.query("UPDATE playlist_invitations SET status = 'declined' WHERE invite_token = 'newer'");
  await add(db, { token: 'after-decline' });
});

test('two invitations at the same time leave one open invitation, the other answers ALREADY_INVITED', async (t) => {
  const db = await database(t);
  await db.exec(await migration('031_playlist_invitation_one_pending.sql'));
  t.mock.method(playlistRepository, 'findById', async () => ({ playlist_id: '1', user_id_creator: 'owner-a', is_official: false, is_collaborative: true }));
  t.mock.method(playlistRepository, 'isCollaborator', async () => false);
  t.mock.method(supabase, 'from', client(db));
  const invite = () => inviteCollaborator('1', 'owner-a', 'b@example.test');

  const results = await Promise.allSettled([invite(), invite(), invite()]);
  assert.equal(results.filter(result => result.status === 'fulfilled').length, 1);
  for (const { reason } of results.filter(result => result.status === 'rejected')) assert.deepEqual([reason.status, reason.code], [409, 'ALREADY_INVITED']);
  assert.equal((await open(db)).length, 1);

  // An expired invitation does not block a new one.
  await db.exec("UPDATE playlist_invitations SET expires_at = now() - interval '1 day'");
  assert.equal((await invite()).status, 'pending');
  assert.equal((await open(db)).length, 1);
});
