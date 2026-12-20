import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Group 040, Feature 046: migration 025 (comment replies) on top of 009, in an in-memory database.
// Only the referenced columns of songs and users are modeled; all rows are synthetic.
const read = (file) => readFile(new URL(`../../database/migrations/${file}`, import.meta.url), 'utf8');
const comments = await read('009_song_comments.sql');
const replies = await read('025_song_comment_replies.sql');

async function database() {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE public.users (user_id text PRIMARY KEY);
    CREATE TABLE public.songs (song_id bigint PRIMARY KEY);
    INSERT INTO public.users VALUES ('u1'), ('u2');
    INSERT INTO public.songs VALUES (17), (18);`);
  await db.exec(comments);
  await db.exec(`INSERT INTO public.song_comments (comment_id, song_id, user_id, content) VALUES (1, 17, 'u1', 'before replies');`);
  await db.exec(replies);
  return db;
}

const insert = (db, values) => db.query(
  'INSERT INTO public.song_comments (comment_id, song_id, user_id, content, parent_id) VALUES ($1, $2, $3, $4, $5)',
  values,
);

test('existing comments stay top-level and replies attach to a comment of the same song', async () => {
  const db = await database();
  try {
    const { rows: [old] } = await db.query('SELECT parent_id FROM public.song_comments WHERE comment_id = 1');
    assert.equal(old.parent_id, null);
    await insert(db, [2, 17, 'u2', 'reply', 1]);
    await assert.rejects(insert(db, [3, 18, 'u2', 'reply on another song', 1]), /song_comments_parent_fkey/);
    await assert.rejects(insert(db, [4, 17, 'u2', 'unknown parent', 999]), /song_comments_parent_fkey/);
    await assert.rejects(insert(db, [5, 17, 'u2', 'self', 5]), /song_comments_parent_not_self_check|song_comments_parent_fkey/);
    await assert.rejects(insert(db, [6, 17, 'u2', '   ', 1]), /song_comments_content_length_check/, 'content rules still apply');
  } finally {
    await db.close();
  }
});

test('deleting a comment or its song deletes the replies', async () => {
  const db = await database();
  try {
    await insert(db, [2, 17, 'u2', 'reply', 1]);
    await insert(db, [3, 17, 'u1', 'second top-level', null]);
    await insert(db, [4, 17, 'u2', 'reply to second', 3]);
    await db.exec('DELETE FROM public.song_comments WHERE comment_id = 1');
    const { rows } = await db.query('SELECT comment_id FROM public.song_comments ORDER BY comment_id');
    assert.deepEqual(rows.map((row) => Number(row.comment_id)), [3, 4]);
    await db.exec('DELETE FROM public.songs WHERE song_id = 17');
    const { rows: [left] } = await db.query('SELECT count(*)::int AS count FROM public.song_comments');
    assert.equal(left.count, 0);
  } finally {
    await db.close();
  }
});

test('the migration can be run again and keeps the access rules of 009', async () => {
  const db = await database();
  try {
    await db.exec(replies);
    const { rows } = await db.query(`SELECT conname FROM pg_constraint WHERE conrelid = 'public.song_comments'::regclass AND contype IN ('c', 'f', 'p', 'u') AND conname NOT LIKE '%_not_null' ORDER BY conname`);
    assert.deepEqual(rows.map((row) => row.conname), [
      'song_comments_comment_song_key',
      'song_comments_content_length_check',
      'song_comments_parent_fkey',
      'song_comments_parent_not_self_check',
      'song_comments_pkey',
      'song_comments_song_id_fkey',
      'song_comments_user_id_fkey',
    ]);
    const { rows: [acl] } = await db.query(`SELECT has_table_privilege('anon', 'public.song_comments', 'SELECT') AS anon, has_table_privilege('authenticated', 'public.song_comments', 'INSERT') AS authenticated`);
    assert.deepEqual(acl, { anon: false, authenticated: false });
  } finally {
    await db.close();
  }
});
