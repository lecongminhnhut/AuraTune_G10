import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createCommentRouter } from '../routes/commentRoutes.js';
import { canDeleteComment, groupComments, normalizeCommentContent, toComment } from '../controllers/commentController.js';
import { CommentRepliesUnavailableError, CommentStorageUnavailableError, createCommentRepository } from '../repositories/commentRepository.js';

// Group 040, Feature 046: song comments API with an in-test repository double.
// Persistence against Supabase is checked with specs/040-music-player/quickstart.md rows 18–21 (T047).

const songs = new Map([
  ['17', { song_id: '17', title: 'Glad To Be Stuck Inside', is_active: true }],
  ['9', { song_id: '9', title: 'Removed', is_active: false }],
]);

const users = {
  u1: { user_id: 'u1', name: 'listener-one', display_name: 'Minh Anh', avatar_url: null },
  u2: { user_id: 'u2', name: 'listener-two', display_name: null, avatar_url: 'https://example.com/a.png' },
  admin: { user_id: 'admin', name: 'Admin', display_name: 'Quản trị viên', avatar_url: null },
};

function createFakeRepository() {
  let rows = [];
  let sequence = 0;
  return {
    failWith: null,
    get rows() { return rows; },
    reset() { rows = []; sequence = 0; this.failWith = null; },
    seed(songId, userId, content, parentId = null) {
      const row = { id: ++sequence, song_id: Number(songId), user_id: userId, content, parent_id: parentId === null ? null : Number(parentId), created_at: new Date(Date.now() - 1000 * (100 - sequence)).toISOString(), author: users[userId] };
      rows.push(row);
      return row;
    },
    async listBySong(songId, limit) {
      if (this.failWith) throw this.failWith;
      const matching = rows.filter((row) => String(row.song_id) === String(songId) && row.parent_id === null).sort((a, b) => b.id - a.id);
      const page = matching.slice(0, limit);
      const ids = new Set(page.map((row) => row.id));
      const replies = rows.filter((row) => ids.has(row.parent_id)).sort((a, b) => a.id - b.id);
      return { rows: page, replies, hasMore: matching.length > limit };
    },
    async insert({ songId, userId, content, parentId = null }) {
      if (this.failWith) throw this.failWith;
      return this.seed(songId, userId, content, parentId);
    },
    async findById(commentId) {
      if (this.failWith) throw this.failWith;
      return rows.find((row) => String(row.id) === String(commentId)) ?? null;
    },
    async remove(commentId) {
      const before = rows.length;
      // Mirrors ON DELETE CASCADE of migration 025.
      rows = rows.filter((row) => String(row.id) !== String(commentId) && String(row.parent_id) !== String(commentId));
      return rows.length < before;
    },
  };
}

const repository = createFakeRepository();
let server;
let baseUrl;

// Stand-in for authenticateToken: the user and role come from test headers.
const fakeAuth = (req, res, next) => {
  const match = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization || '');
  if (!match || match[1] === 'invalid') return res.status(401).json({ success: false, message: 'Authentication is required.' });
  req.user = { id: match[1], user_id: match[1], role: match[1] === 'admin' ? 'admin' : 'user' };
  return next();
};

const call = (method, path, { user, body } = {}) => fetch(`${baseUrl}${path}`, {
  method,
  headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${user}` } : {}) },
  body: body === undefined ? undefined : JSON.stringify(body),
});

before(async () => {
  const app = express();
  app.use('/api/v1', createCommentRouter({
    repository,
    authenticate: fakeAuth,
    findSong: async (id) => songs.get(id) ?? null,
  }));
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  baseUrl = `http://127.0.0.1:${server.address().port}/api/v1`;
});

after(() => server?.close());
beforeEach(() => repository.reset());

describe('GET /api/v1/songs/:id/comments (FR-006, FR-007, FR-014)', () => {
  test('guests read comments newest first with author, time and text', async () => {
    repository.seed('17', 'u1', 'Nghe mỗi tối');
    repository.seed('17', 'u2', 'Hay quá');
    repository.seed('9', 'u1', 'Other song');
    const response = await call('GET', '/songs/17/comments');
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.success, true);
    assert.deepEqual(payload.data.map((comment) => comment.content), ['Hay quá', 'Nghe mỗi tối']);
    assert.deepEqual(payload.data[1].author, { id: 'u1', name: 'Minh Anh', avatar_url: null });
    assert.equal(payload.data[0].author.name, 'listener-two', 'falls back to the account name');
    assert.equal(payload.data.every((comment) => comment.can_delete === false), true, 'guests cannot delete');
    assert.match(payload.data[0].created_at, /^\d{4}-\d{2}-\d{2}T/);
    assert.deepEqual(payload.pagination, { limit: 50, has_more: false });
  });

  test('a song without comments returns an empty list', async () => {
    const payload = await (await call('GET', '/songs/17/comments')).json();
    assert.deepEqual(payload.data, []);
  });

  test('with a token, can_delete is true only for the author, and for administrators on every comment (FR-011)', async () => {
    repository.seed('17', 'u1', 'mine');
    repository.seed('17', 'u2', 'theirs');
    const own = await (await call('GET', '/songs/17/comments', { user: 'u1' })).json();
    assert.deepEqual(own.data.map((comment) => [comment.content, comment.can_delete]), [['theirs', false], ['mine', true]]);
    const admin = await (await call('GET', '/songs/17/comments', { user: 'admin' })).json();
    assert.equal(admin.data.every((comment) => comment.can_delete), true);
  });

  test('an invalid token is rejected instead of being treated as a guest', async () => {
    assert.equal((await call('GET', '/songs/17/comments', { user: 'invalid' })).status, 401);
  });

  test('limit and has_more', async () => {
    for (let index = 0; index < 3; index += 1) repository.seed('17', 'u1', `c${index}`);
    const payload = await (await call('GET', '/songs/17/comments?limit=2')).json();
    assert.deepEqual(payload.data.map((comment) => comment.content), ['c2', 'c1']);
    assert.deepEqual(payload.pagination, { limit: 2, has_more: true });
    assert.equal((await call('GET', '/songs/17/comments?limit=0')).status, 400);
    assert.equal((await call('GET', '/songs/17/comments?limit=101')).status, 400);
  });

  test('unknown songs, demo ids and storage errors', async () => {
    assert.equal((await call('GET', '/songs/404/comments')).status, 404);
    const demo = await call('GET', '/songs/t1/comments');
    assert.equal(demo.status, 400);
    assert.equal((await demo.json()).error, 'invalid_song_id');
    repository.failWith = new CommentStorageUnavailableError();
    const missing = await call('GET', '/songs/17/comments');
    assert.equal(missing.status, 503);
    assert.equal((await missing.json()).error, 'comments_unavailable');
    repository.failWith = new Error('network down');
    assert.equal((await call('GET', '/songs/17/comments')).status, 503);
  });
});

describe('POST /api/v1/songs/:id/comments (FR-008, FR-009)', () => {
  test('a signed-in user posts a trimmed comment', async () => {
    const response = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: '  Giai điệu tuyệt vời 🎧  ' } });
    assert.equal(response.status, 201);
    const payload = await response.json();
    assert.equal(payload.data.content, 'Giai điệu tuyệt vời 🎧');
    assert.equal(payload.data.author.id, 'u1');
    assert.equal(payload.data.can_delete, true);
    assert.equal(repository.rows.length, 1);
    assert.equal(repository.rows[0].user_id, 'u1');
  });

  test('guests cannot post', async () => {
    assert.equal((await call('POST', '/songs/17/comments', { body: { content: 'hello' } })).status, 401);
    assert.equal(repository.rows.length, 0);
  });

  test('empty, whitespace-only, non-string and over-long comments are rejected', async () => {
    for (const content of ['', '   \n\t ', 42, null, undefined, 'a'.repeat(301)]) {
      const response = await call('POST', '/songs/17/comments', { user: 'u1', body: { content } });
      assert.equal(response.status, 400, `content ${JSON.stringify(content)?.slice(0, 20)}`);
      assert.equal((await response.json()).error, 'invalid_comment');
    }
    assert.equal(repository.rows.length, 0);
  });

  test('300 characters is accepted, counting emoji as one character', async () => {
    assert.equal((await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'a'.repeat(300) } })).status, 201);
    assert.equal((await call('POST', '/songs/17/comments', { user: 'u1', body: { content: '🎧'.repeat(300) } })).status, 201);
  });

  test('unknown or unavailable songs, and storage errors', async () => {
    assert.equal((await call('POST', '/songs/404/comments', { user: 'u1', body: { content: 'hi' } })).status, 404);
    assert.equal((await call('POST', '/songs/9/comments', { user: 'u1', body: { content: 'hi' } })).status, 410);
    repository.failWith = Object.assign(new Error('fk'), { code: '23503' });
    assert.equal((await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'hi' } })).status, 404);
    repository.failWith = new CommentStorageUnavailableError();
    assert.equal((await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'hi' } })).status, 503);
  });
});

describe('replies (one level)', () => {
  test('GET returns top-level comments newest first with their replies oldest first', async () => {
    const first = repository.seed('17', 'u1', 'first');
    const second = repository.seed('17', 'u2', 'second');
    repository.seed('17', 'u2', 'reply 1', first.id);
    repository.seed('17', 'u1', 'reply 2', first.id);
    const payload = await (await call('GET', '/songs/17/comments', { user: 'u1' })).json();
    assert.deepEqual(payload.data.map((comment) => [comment.content, comment.parent_id, comment.reply_count]), [['second', null, 0], ['first', null, 2]]);
    assert.deepEqual(payload.data[1].replies.map((reply) => [reply.content, reply.parent_id, reply.can_delete]), [['reply 1', String(first.id), false], ['reply 2', String(first.id), true]]);
    assert.deepEqual(payload.data[0].replies, []);
    assert.equal(payload.data.some((comment) => comment.id === String(second.id) && comment.replies.length === 0), true);
  });

  test('limit counts top-level comments only', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    for (let index = 0; index < 3; index += 1) repository.seed('17', 'u2', `r${index}`, parent.id);
    const payload = await (await call('GET', '/songs/17/comments?limit=1')).json();
    assert.equal(payload.data.length, 1);
    assert.equal(payload.data[0].reply_count, 3);
    assert.deepEqual(payload.pagination, { limit: 1, has_more: false });
  });

  test('a signed-in user replies to a comment of the same song', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const response = await call('POST', '/songs/17/comments', { user: 'u2', body: { content: ' Đồng ý ', parent_id: String(parent.id) } });
    assert.equal(response.status, 201);
    const { data } = await response.json();
    assert.equal(data.content, 'Đồng ý');
    assert.equal(data.parent_id, String(parent.id));
    assert.equal(data.can_delete, true);
    assert.equal(data.replies, undefined, 'replies have no nested list');
    assert.equal(repository.rows.at(-1).parent_id, parent.id);
    const numeric = await call('POST', '/songs/17/comments', { user: 'u2', body: { content: 'numeric id', parent_id: parent.id } });
    assert.equal(numeric.status, 201);
  });

  test('a new top-level comment comes back with an empty reply list', async () => {
    const { data } = await (await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'top' } })).json();
    assert.equal(data.parent_id, null);
    assert.deepEqual([data.replies, data.reply_count], [[], 0]);
  });

  test('replying to a reply attaches to the top-level comment', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const reply = repository.seed('17', 'u2', 'reply', parent.id);
    const response = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: '@listener-two cảm ơn', parent_id: String(reply.id) } });
    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.parent_id, String(parent.id));
  });

  test('the parent must exist, be well-formed and belong to the same song', async () => {
    const other = repository.seed('9', 'u1', 'other song');
    const onOtherSong = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'x', parent_id: String(other.id) } });
    assert.equal(onOtherSong.status, 400);
    assert.equal((await onOtherSong.json()).error, 'parent_song_mismatch');
    const missing = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'x', parent_id: '999' } });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, 'parent_not_found');
    for (const parentId of ['abc', '', '1.5', -1, true, {}]) {
      const response = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'x', parent_id: parentId } });
      assert.equal(response.status, 400, `parent_id ${JSON.stringify(parentId)}`);
      assert.equal((await response.json()).error, 'invalid_parent_id');
    }
    assert.equal((await call('POST', '/songs/17/comments', { body: { content: 'x', parent_id: String(other.id) } })).status, 401, 'guests still cannot post');
    assert.equal(repository.rows.length, 1);
  });

  test('content rules apply to replies too', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const response = await call('POST', '/songs/17/comments', { user: 'u2', body: { content: '   ', parent_id: String(parent.id) } });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error, 'invalid_comment');
  });

  test('a parent deleted before the insert, and storage without replies', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const insert = repository.insert;
    try {
      repository.insert = async () => { throw Object.assign(new Error('fk'), { code: '23503' }); };
      const gone = await call('POST', '/songs/17/comments', { user: 'u2', body: { content: 'x', parent_id: String(parent.id) } });
      assert.equal(gone.status, 404);
      assert.equal((await gone.json()).error, 'parent_not_found');
      repository.insert = async () => { throw new CommentRepliesUnavailableError(); };
      const unavailable = await call('POST', '/songs/17/comments', { user: 'u2', body: { content: 'x', parent_id: String(parent.id) } });
      assert.equal(unavailable.status, 503);
      assert.equal((await unavailable.json()).error, 'replies_unavailable');
    } finally {
      repository.insert = insert;
    }
  });

  test('deleting follows the same author/administrator rules; deleting a parent removes its replies', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const reply = repository.seed('17', 'u2', 'reply', parent.id);
    assert.equal((await call('DELETE', `/comments/${reply.id}`, { user: 'u1' })).status, 403, 'the parent author cannot delete a reply of someone else');
    assert.equal((await call('DELETE', `/comments/${reply.id}`, { user: 'u2' })).status, 200);
    repository.seed('17', 'u2', 'reply again', parent.id);
    assert.equal((await call('DELETE', `/comments/${parent.id}`, { user: 'admin' })).status, 200);
    assert.equal(repository.rows.length, 0);
  });
});

describe('DELETE /api/v1/comments/:id (FR-010, FR-012)', () => {
  test('the author deletes their comment', async () => {
    const row = repository.seed('17', 'u1', 'mine');
    const response = await call('DELETE', `/comments/${row.id}`, { user: 'u1' });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, { id: String(row.id) });
    assert.equal(repository.rows.length, 0);
  });

  test('another user cannot delete it, and an administrator can', async () => {
    const row = repository.seed('17', 'u1', 'mine');
    const forbidden = await call('DELETE', `/comments/${row.id}`, { user: 'u2' });
    assert.equal(forbidden.status, 403);
    assert.equal((await forbidden.json()).error, 'forbidden');
    assert.equal(repository.rows.length, 1);
    assert.equal((await call('DELETE', `/comments/${row.id}`, { user: 'admin' })).status, 200);
    assert.equal(repository.rows.length, 0);
  });

  test('guests, unknown ids and invalid ids', async () => {
    const row = repository.seed('17', 'u1', 'mine');
    assert.equal((await call('DELETE', `/comments/${row.id}`)).status, 401);
    assert.equal((await call('DELETE', '/comments/999', { user: 'u1' })).status, 404);
    assert.equal((await call('DELETE', '/comments/abc', { user: 'u1' })).status, 400);
    assert.equal(repository.rows.length, 1);
  });
});

describe('comment helpers', () => {
  test('normalizeCommentContent', () => {
    assert.equal(normalizeCommentContent(' hi '), 'hi');
    assert.equal(normalizeCommentContent('a\u0000b'), 'ab');
    assert.equal(normalizeCommentContent('\u0007'), null);
    assert.equal(normalizeCommentContent('x'.repeat(300)), 'x'.repeat(300));
    assert.equal(normalizeCommentContent('x'.repeat(301)), null);
  });

  test('canDeleteComment and toComment', () => {
    const row = { id: 5, song_id: 17, user_id: 'u1', content: 'x', created_at: '2026-11-25T01:00:00Z', author: [users.u1] };
    assert.equal(canDeleteComment(null, row), false);
    assert.equal(canDeleteComment({ id: 'u1', role: 'user' }, row), true);
    assert.equal(canDeleteComment({ id: 'u2', role: 'user' }, row), false);
    assert.equal(canDeleteComment({ id: 'u2', role: 'admin' }, row), true);
    const comment = toComment(row);
    assert.equal(comment.id, '5');
    assert.equal(comment.song_id, '17');
    assert.equal(comment.author.name, 'Minh Anh', 'reads an embedded relation returned as an array');
    assert.equal(toComment({ ...row, author: null }).author.name, 'Người nghe AuraTune');
    assert.equal(comment.parent_id, null, 'rows read before migration 025 have no parent');
    assert.equal(toComment({ ...row, parent_id: 4 }).parent_id, '4');
  });

  test('groupComments drops replies whose parent is not in the page', () => {
    const top = { id: 1, song_id: 17, user_id: 'u1', content: 'top', created_at: '2026-11-25T01:00:00Z', parent_id: null };
    const reply = { ...top, id: 2, content: 'reply', parent_id: 1 };
    const stray = { ...top, id: 3, content: 'stray', parent_id: 99 };
    const [thread, ...rest] = groupComments([top], [reply, stray]);
    assert.equal(rest.length, 0);
    assert.deepEqual(thread.replies.map((item) => item.content), ['reply']);
    assert.equal(thread.reply_count, 1);
  });
});

describe('createCommentRepository (Supabase query shape)', () => {
  // `result` is used for every query, or one per query when an array is given.
  function fakeClient(result) {
    const calls = [];
    const results = Array.isArray(result) ? [...result] : null;
    const builder = new Proxy({}, {
      get(_target, method) {
        if (method === 'then') return (resolve) => resolve(results ? results.shift() : result);
        return (...args) => { calls.push([method, ...args]); return builder; };
      },
    });
    return { calls, from: (table) => { calls.push(['from', table]); return builder; } };
  }

  test('lists top-level comments newest first, then their replies oldest first', async () => {
    const client = fakeClient([
      { data: [{ id: 3 }, { id: 2 }, { id: 1 }], error: null },
      { data: [{ id: 4, parent_id: 2 }], error: null },
    ]);
    const result = await createCommentRepository(client).listBySong('17', 2);
    assert.deepEqual(result, { rows: [{ id: 3 }, { id: 2 }], replies: [{ id: 4, parent_id: 2 }], hasMore: true });
    assert.deepEqual(client.calls[0], ['from', 'song_comments']);
    assert.match(client.calls[1][1], /author:users\(.*parent_id/);
    assert.deepEqual(client.calls.slice(2, 6), [['eq', 'song_id', '17'], ['is', 'parent_id', null], ['order', 'comment_id', { ascending: false }], ['limit', 3]]);
    assert.deepEqual(client.calls[6], ['from', 'song_comments']);
    assert.deepEqual(client.calls.slice(8), [['in', 'parent_id', [3, 2]], ['order', 'comment_id', { ascending: true }], ['limit', 1000]]);
  });

  test('an empty page reads no replies', async () => {
    const client = fakeClient([{ data: [], error: null }]);
    assert.deepEqual(await createCommentRepository(client).listBySong('17', 5), { rows: [], replies: [], hasMore: false });
    assert.equal(client.calls.filter(([method]) => method === 'from').length, 1);
  });

  test('before migration 025, comments are listed flat and posted without replies', async () => {
    const missingColumn = { data: null, error: { code: '42703', message: 'column song_comments.parent_id does not exist' } };
    const list = fakeClient([missingColumn, { data: [{ id: 1 }], error: null }]);
    assert.deepEqual(await createCommentRepository(list).listBySong('17', 5), { rows: [{ id: 1 }], replies: [], hasMore: false });
    assert.doesNotMatch(list.calls.at(-4)[1], /parent_id/, 'the retry selects the original columns');
    assert.equal(list.calls.filter(([method]) => method === 'is').length, 1, 'the retry has no parent filter');

    const insert = fakeClient([missingColumn, { data: { id: 2 }, error: null }]);
    assert.deepEqual(await createCommentRepository(insert).insert({ songId: '17', userId: 'u1', content: 'x' }), { id: 2 });
    assert.deepEqual(insert.calls.filter(([method]) => method === 'insert').map(([, values]) => values), [
      { song_id: '17', user_id: 'u1', content: 'x' },
      { song_id: '17', user_id: 'u1', content: 'x' },
    ]);

    const find = fakeClient([{ data: null, error: { code: 'PGRST204' } }, { data: { id: 1, song_id: 17, user_id: 'u1' }, error: null }]);
    assert.deepEqual(await createCommentRepository(find).findById('1'), { id: 1, song_id: 17, user_id: 'u1' });

    await assert.rejects(
      createCommentRepository(fakeClient(missingColumn)).insert({ songId: '17', userId: 'u1', content: 'x', parentId: '1' }),
      CommentRepliesUnavailableError,
    );
  });

  test('a reply is inserted with its parent_id', async () => {
    const client = fakeClient({ data: { id: 5, parent_id: 1 }, error: null });
    await createCommentRepository(client).insert({ songId: '17', userId: 'u1', content: 'x', parentId: '1' });
    assert.deepEqual(client.calls.find(([method]) => method === 'insert')[1], { song_id: '17', user_id: 'u1', content: 'x', parent_id: '1' });
  });

  test('a missing table becomes CommentStorageUnavailableError; other errors pass through', async () => {
    await assert.rejects(createCommentRepository(fakeClient({ data: null, error: { code: 'PGRST205' } })).listBySong('17', 5), CommentStorageUnavailableError);
    await assert.rejects(createCommentRepository(fakeClient({ data: null, error: { code: '42P01' } })).findById('1'), CommentStorageUnavailableError);
    await assert.rejects(createCommentRepository(fakeClient({ data: null, error: { code: '08006', message: 'down' } })).insert({ songId: '17', userId: 'u1', content: 'x' }), (error) => error.code === '08006');
    await assert.rejects(createCommentRepository(null).listBySong('17', 5), CommentStorageUnavailableError);
  });

  test('remove reports whether a row was deleted', async () => {
    assert.equal(await createCommentRepository(fakeClient({ data: [{ comment_id: 1 }], error: null })).remove('1'), true);
    assert.equal(await createCommentRepository(fakeClient({ data: [], error: null })).remove('1'), false);
  });
});
