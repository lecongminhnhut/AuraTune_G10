import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Group 040, Feature 046: migrations 025 (comment replies) and 026 (replies kept on delete,
// reply counts and previews) on top of 009, in an in-memory database.
// Only the referenced columns of songs and users are modeled; all rows are synthetic.
const read = (file) => readFile(new URL(`../../database/migrations/${file}`, import.meta.url), 'utf8');
const comments = await read('009_song_comments.sql');
const replies = await read('025_song_comment_replies.sql');
const keepOnDelete = await read('026_song_comment_replies_keep_on_delete.sql');

async function database({ through = 26 } = {}) {
  const db = new PGlite();
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TABLE public.users (user_id text PRIMARY KEY);
    CREATE TABLE public.songs (song_id bigint PRIMARY KEY);
    INSERT INTO public.users VALUES ('u1'), ('u2');
    INSERT INTO public.songs VALUES (17), (18);`);
  await db.exec(comments);
  await db.exec(`INSERT INTO public.song_comments (comment_id, song_id, user_id, content) VALUES (1, 17, 'u1', 'before replies');`);
  await db.exec(replies);
  if (through >= 26) await db.exec(keepOnDelete);
  return db;
}

const insert = (db, values) => db.query(
  'INSERT INTO public.song_comments (comment_id, song_id, user_id, content, parent_id) VALUES ($1, $2, $3, $4, $5)',
  values,
);
const ids = async (db, where = 'true') => (await db.query(`SELECT comment_id, parent_id FROM public.song_comments WHERE ${where} ORDER BY comment_id`))
  .rows.map((row) => [Number(row.comment_id), row.parent_id === null ? null : Number(row.parent_id)]);

test('existing comments stay top-level and replies attach to a comment of the same song', async () => {
  const db = await database();
  try {
    assert.deepEqual(await ids(db), [[1, null]]);
    await insert(db, [2, 17, 'u2', 'reply', 1]);
    await assert.rejects(insert(db, [3, 18, 'u2', 'reply on another song', 1]), /song_comments_parent_fkey/);
    await assert.rejects(insert(db, [4, 17, 'u2', 'unknown parent', 999]), /song_comments_parent_fkey/);
    await assert.rejects(insert(db, [5, 17, 'u2', 'self', 5]), /song_comments_parent_not_self_check|song_comments_parent_fkey/);
    await assert.rejects(insert(db, [6, 17, 'u2', '   ', 1]), /song_comments_content_length_check/, 'content rules still apply');
  } finally {
    await db.close();
  }
});

test('026: removing a parent row keeps the replies (as top-level comments of the same song)', async () => {
  const db = await database();
  try {
    await insert(db, [2, 17, 'u2', 'reply by someone else', 1]);
    await insert(db, [3, 17, 'u1', 'second top-level', null]);
    await insert(db, [4, 17, 'u2', 'reply to second', 3]);
    await db.exec('DELETE FROM public.song_comments WHERE comment_id = 1');
    assert.deepEqual(await ids(db), [[2, null], [3, null], [4, 3]]);
    await db.exec(`DELETE FROM public.users WHERE user_id = 'u1'`);
    assert.deepEqual(await ids(db), [[2, null], [4, null]], 'deleting the account keeps the replies of others');
    await db.exec('DELETE FROM public.songs WHERE song_id = 17');
    assert.deepEqual(await ids(db), [], 'deleting the song still deletes its comments');
  } finally {
    await db.close();
  }
});

test('025 alone cascaded the delete (the behaviour 026 replaces)', async () => {
  const db = await database({ through: 25 });
  try {
    await insert(db, [2, 17, 'u2', 'reply', 1]);
    await db.exec('DELETE FROM public.song_comments WHERE comment_id = 1');
    assert.deepEqual(await ids(db), []);
  } finally {
    await db.close();
  }
});

test('026: a soft-deleted comment keeps no text and keeps its replies', async () => {
  const db = await database();
  try {
    await insert(db, [2, 17, 'u2', 'reply', 1]);
    await assert.rejects(db.exec(`UPDATE public.song_comments SET deleted_at = now() WHERE comment_id = 1`), /song_comments_content_length_check/, 'text must be cleared');
    await db.exec(`UPDATE public.song_comments SET deleted_at = now(), content = '' WHERE comment_id = 1`);
    assert.deepEqual(await ids(db), [[1, null], [2, 1]]);
    await assert.rejects(insert(db, [3, 17, 'u2', '', null]), /song_comments_content_length_check/, 'live comments still need text');
  } finally {
    await db.close();
  }
});

test('026: reply counts and previews per thread, with no page-wide limit', async () => {
  const db = await database();
  try {
    await insert(db, [2, 17, 'u1', 'second top-level', null]);
    await insert(db, [3, 17, 'u1', 'third top-level', null]);
    await db.exec(`INSERT INTO public.song_comments (comment_id, song_id, user_id, content, parent_id)
      SELECT 100 + n, 17, 'u2', 'reply ' || n, 1 FROM generate_series(1, 1001) AS n;
      INSERT INTO public.song_comments (comment_id, song_id, user_id, content, parent_id) VALUES (5000, 17, 'u2', 'newest thread reply', 2);`);
    const { rows: counts } = await db.query('SELECT parent_id, reply_count FROM public.song_comment_reply_counts($1) ORDER BY parent_id', [[1, 2, 3]]);
    assert.deepEqual(counts.map((row) => [Number(row.parent_id), row.reply_count]), [[1, 1001], [2, 1]]);
    const { rows: preview } = await db.query('SELECT comment_id, parent_id FROM public.song_comment_reply_previews($1, 3)', [[2, 1, 3]]);
    assert.deepEqual(preview.map((row) => [Number(row.parent_id), Number(row.comment_id)]), [[1, 101], [1, 102], [1, 103], [2, 5000]]);
    const { rows: capped } = await db.query('SELECT count(*)::int AS count FROM public.song_comment_reply_previews($1, 1000)', [[1]]);
    assert.equal(capped[0].count, 100, 'at most 100 replies per thread');
  } finally {
    await db.close();
  }
});

test('the migrations can be run again and keep the access rules of 009', async () => {
  const db = await database();
  try {
    await db.exec(replies);
    await db.exec(keepOnDelete);
    const { rows } = await db.query(`SELECT conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid = 'public.song_comments'::regclass AND contype IN ('c', 'f', 'p', 'u') AND conname NOT LIKE '%_not_null' ORDER BY conname`);
    assert.deepEqual(rows.map((row) => row.conname), [
      'song_comments_comment_song_key',
      'song_comments_content_length_check',
      'song_comments_parent_fkey',
      'song_comments_parent_not_self_check',
      'song_comments_pkey',
      'song_comments_song_id_fkey',
      'song_comments_user_id_fkey',
    ]);
    assert.match(rows.find((row) => row.conname === 'song_comments_parent_fkey').definition, /ON DELETE SET NULL \(parent_id\)/);
    const { rows: [acl] } = await db.query(`SELECT
      has_table_privilege('anon', 'public.song_comments', 'SELECT') AS anon,
      has_table_privilege('authenticated', 'public.song_comments', 'INSERT') AS authenticated,
      has_function_privilege('anon', 'public.song_comment_reply_previews(bigint[], integer)', 'EXECUTE') AS anon_previews,
      has_function_privilege('authenticated', 'public.song_comment_reply_counts(bigint[])', 'EXECUTE') AS authenticated_counts,
      has_function_privilege('service_role', 'public.song_comment_reply_counts(bigint[])', 'EXECUTE') AS service_counts`);
    assert.deepEqual(acl, { anon: false, authenticated: false, anon_previews: false, authenticated_counts: false, service_counts: true });
  } finally {
    await db.close();
  }
});
