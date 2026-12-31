import { after, before, beforeEach, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { createCommentRouter } from '../routes/commentRoutes.js';
import { canDeleteComment, groupComments, normalizeCommentContent, toComment } from '../controllers/commentController.js';
import { CommentRepliesUnavailableError, CommentStorageUnavailableError, REPLY_PREVIEW_COUNT, createCommentRepository } from '../repositories/commentRepository.js';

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
      const row = { id: ++sequence, song_id: Number(songId), user_id: userId, content, parent_id: parentId === null ? null : Number(parentId), deleted_at: null, created_at: new Date(Date.now() - 1000 * (100 - sequence)).toISOString(), author: users[userId] };
      rows.push(row);
      return row;
    },
    // Mirrors the repository: a preview of REPLY_PREVIEW_COUNT replies per thread and true counts.
    async listBySong(songId, limit, { before = null } = {}) {
      if (this.failWith) throw this.failWith;
      const matching = rows.filter((row) => String(row.song_id) === String(songId) && row.parent_id === null && (before === null || row.id < Number(before))).sort((a, b) => b.id - a.id);
      const page = matching.slice(0, limit);
      const replies = [];
      const replyCounts = new Map();
      for (const parent of page) {
        const thread = rows.filter((row) => row.parent_id === parent.id).sort((a, b) => a.id - b.id);
        replyCounts.set(String(parent.id), thread.length);
        replies.push(...thread.slice(0, REPLY_PREVIEW_COUNT));
      }
      return { rows: page, replies, replyCounts, hasMore: matching.length > limit };
    },
    async listReplies(parentId, { after = null, limit }) {
      if (this.failWith) throw this.failWith;
      const thread = rows.filter((row) => String(row.parent_id) === String(parentId) && (after === null || row.id > Number(after))).sort((a, b) => a.id - b.id);
      return { rows: thread.slice(0, limit), hasMore: thread.length > limit };
    },
    async countReplies(parentId) {
      return rows.filter((row) => String(row.parent_id) === String(parentId)).length;
    },
    async softDelete(commentId) {
      if (this.failWith) throw this.failWith;
      const row = rows.find((item) => String(item.id) === String(commentId) && !item.deleted_at);
      if (!row) return false;
      Object.assign(row, { deleted_at: new Date().toISOString(), content: '' });
      return true;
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
      rows = rows.filter((row) => String(row.id) !== String(commentId));
      // Mirrors ON DELETE SET NULL (parent_id) of migration 026.
      for (const row of rows) if (String(row.parent_id) === String(commentId)) row.parent_id = null;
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
    assert.deepEqual(payload.pagination, { limit: 50, has_more: false, next_before: null });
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
    assert.deepEqual(payload.pagination, { limit: 2, has_more: true, next_before: '2' });
    assert.equal((await call('GET', '/songs/17/comments?limit=0')).status, 400);
    assert.equal((await call('GET', '/songs/17/comments?limit=101')).status, 400);
  });

  test('older comments are paged with next_before, also past a deleted comment without replies', async () => {
    for (let index = 1; index <= 5; index += 1) repository.seed('17', 'u1', `c${index}`);
    await repository.softDelete('4');
    const pages = [];
    for (let before = ''; before !== null;) {
      const payload = await (await call('GET', `/songs/17/comments?limit=2${before && `&before=${before}`}`)).json();
      pages.push(payload.data.map((comment) => comment.content));
      before = payload.pagination.next_before;
    }
    assert.deepEqual(pages, [['c5'], ['c3', 'c2'], ['c1']]);
    for (const before of ['', 'x', '-1', '1.5']) assert.equal((await (await call('GET', `/songs/17/comments?before=${before}`)).json()).error, 'invalid_before', before);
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
    assert.deepEqual(payload.pagination, { limit: 1, has_more: false, next_before: null });
  });

  test('a long thread returns its true reply count and a preview; the rest is paged with /replies', async () => {
    const quiet = repository.seed('17', 'u1', 'quiet');
    const busy = repository.seed('17', 'u1', 'busy');
    for (let index = 0; index < 1001; index += 1) repository.seed('17', 'u2', `r${index}`, busy.id);
    const newest = repository.seed('17', 'u1', 'newest reply', quiet.id);
    const payload = await (await call('GET', '/songs/17/comments')).json();
    const [busyThread, quietThread] = payload.data;
    assert.deepEqual([busyThread.content, busyThread.reply_count, busyThread.replies.length], ['busy', 1001, REPLY_PREVIEW_COUNT]);
    assert.deepEqual(busyThread.replies.map((reply) => reply.content), ['r0', 'r1', 'r2']);
    assert.deepEqual([quietThread.reply_count, quietThread.replies.map((reply) => reply.id)], [1, [String(newest.id)]], 'a reply never disappears from another thread');

    const page = await (await call('GET', `/comments/${busy.id}/replies?after=${busyThread.replies.at(-1).id}&limit=100`)).json();
    assert.equal(page.success, true);
    assert.deepEqual(page.data.map((reply) => reply.content).slice(0, 2), ['r3', 'r4']);
    assert.equal(page.data.length, 100);
    assert.deepEqual(page.pagination, { limit: 100, has_more: true });
    const last = await (await call('GET', `/comments/${busy.id}/replies?after=${Number(busyThread.replies[0].id) + 999}`)).json();
    assert.deepEqual(last.data.map((reply) => reply.content), ['r1000']);
    assert.deepEqual(last.pagination, { limit: 50, has_more: false });
  });

  test('/replies: viewer rights, validation and unknown comments', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const reply = repository.seed('17', 'u2', 'reply', parent.id);
    const own = await (await call('GET', `/comments/${parent.id}/replies`, { user: 'u2' })).json();
    assert.deepEqual(own.data.map((item) => [item.content, item.can_delete, item.parent_id]), [['reply', true, String(parent.id)]]);
    assert.equal((await (await call('GET', `/comments/${parent.id}/replies`)).json()).data[0].can_delete, false);
    assert.equal((await call('GET', `/comments/${parent.id}/replies`, { user: 'invalid' })).status, 401);
    const notThread = await call('GET', `/comments/${reply.id}/replies`);
    assert.equal(notThread.status, 400);
    assert.equal((await notThread.json()).error, 'not_a_thread');
    assert.equal((await call('GET', '/comments/999/replies')).status, 404);
    assert.equal((await call('GET', '/comments/abc/replies')).status, 400);
    const badAfter = await call('GET', `/comments/${parent.id}/replies?after=x`);
    assert.equal((await badAfter.json()).error, 'invalid_after');
    assert.equal((await call('GET', `/comments/${parent.id}/replies?limit=101`)).status, 400);
    repository.failWith = new CommentRepliesUnavailableError();
    assert.equal((await call('GET', `/comments/${parent.id}/replies`)).status, 503);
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

  test('delete rights stay per comment: the parent author cannot delete a reply of someone else', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const reply = repository.seed('17', 'u2', 'reply', parent.id);
    assert.equal((await call('DELETE', `/comments/${reply.id}`, { user: 'u1' })).status, 403);
    const own = await call('DELETE', `/comments/${reply.id}`, { user: 'u2' });
    assert.equal(own.status, 200);
    assert.deepEqual((await own.json()).data, { id: String(reply.id), soft_deleted: false, removed_parent_id: null });
    assert.deepEqual(repository.rows.map((row) => row.content), ['parent']);
  });

  test('deleting a comment with replies keeps the replies of others and shows it as deleted', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const reply = repository.seed('17', 'u2', 'reply by someone else', parent.id);
    const response = await call('DELETE', `/comments/${parent.id}`, { user: 'u1' });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, { id: String(parent.id), soft_deleted: true, removed_parent_id: null });
    assert.equal(repository.rows.length, 2);

    const payload = await (await call('GET', '/songs/17/comments', { user: 'admin' })).json();
    assert.equal(payload.data.length, 1);
    const [thread] = payload.data;
    assert.deepEqual(
      { deleted: thread.deleted, content: thread.content, author: thread.author, can_delete: thread.can_delete, reply_count: thread.reply_count },
      { deleted: true, content: '', author: null, can_delete: false, reply_count: 1 },
      'no author or text, and nothing left to delete, even for an administrator',
    );
    assert.deepEqual(thread.replies.map((item) => [item.content, item.deleted]), [['reply by someone else', false]]);

    assert.equal((await call('DELETE', `/comments/${parent.id}`, { user: 'u1' })).status, 404, 'already deleted');
    const reply2 = await call('POST', '/songs/17/comments', { user: 'u1', body: { content: 'still answering', parent_id: String(reply.id) } });
    assert.equal((await reply2.json()).data.parent_id, String(parent.id), 'the thread stays open for replies');
  });

  test('an administrator soft-deletes too, and the last reply removes the deleted comment', async () => {
    const parent = repository.seed('17', 'u1', 'parent');
    const first = repository.seed('17', 'u2', 'first', parent.id);
    const second = repository.seed('17', 'u1', 'second', parent.id);
    assert.equal((await (await call('DELETE', `/comments/${parent.id}`, { user: 'admin' })).json()).data.soft_deleted, true);
    assert.equal((await (await call('DELETE', `/comments/${first.id}`, { user: 'u2' })).json()).data.removed_parent_id, null);
    const last = await (await call('DELETE', `/comments/${second.id}`, { user: 'u1' })).json();
    assert.deepEqual(last.data, { id: String(second.id), soft_deleted: false, removed_parent_id: String(parent.id) });
    assert.equal(repository.rows.length, 0);
    assert.deepEqual((await (await call('GET', '/songs/17/comments')).json()).data, []);
  });

  test('a comment without replies is still removed; without migration 026 a comment with replies is not deleted', async () => {
    const lonely = repository.seed('17', 'u1', 'no replies');
    assert.equal((await (await call('DELETE', `/comments/${lonely.id}`, { user: 'u1' })).json()).data.soft_deleted, false);
    assert.equal(repository.rows.length, 0);
    const parent = repository.seed('17', 'u1', 'parent');
    repository.seed('17', 'u2', 'reply', parent.id);
    repository.failWith = new CommentRepliesUnavailableError();
    const response = await call('DELETE', `/comments/${parent.id}`, { user: 'u1' });
    assert.equal(response.status, 503);
    assert.equal((await response.json()).error, 'replies_unavailable');
    assert.equal(repository.rows.length, 2, 'nothing was deleted');
  });
});

describe('DELETE /api/v1/comments/:id (FR-010, FR-012)', () => {
  test('the author deletes their comment', async () => {
    const row = repository.seed('17', 'u1', 'mine');
    const response = await call('DELETE', `/comments/${row.id}`, { user: 'u1' });
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).data, { id: String(row.id), soft_deleted: false, removed_parent_id: null });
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
    const [thread, ...rest] = groupComments([top], [reply, stray], null, new Map([['1', 40]]));
    assert.equal(rest.length, 0);
    assert.deepEqual(thread.replies.map((item) => item.content), ['reply']);
    assert.equal(thread.reply_count, 40, 'the true count, not the preview length');
    assert.equal(groupComments([top], [reply])[0].reply_count, 1, 'never less than the replies returned');
    const deleted = { ...top, id: 4, content: '', deleted_at: '2026-12-01T00:00:00Z' };
    assert.deepEqual(groupComments([deleted], []), [], 'a deleted comment without replies is hidden');
    assert.equal(groupComments([deleted], [{ ...reply, parent_id: 4 }])[0].deleted, true);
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
    return {
      calls,
      from: (table) => { calls.push(['from', table]); return builder; },
      rpc: (name, args) => { calls.push(['rpc', name, args]); return builder; },
    };
  }
  const missingColumn = { data: null, error: { code: '42703', message: 'column song_comments.deleted_at does not exist' } };
  const missingFunction = { data: null, error: { code: 'PGRST202', message: 'Could not find the function' } };

  test('lists top-level comments newest first, then true reply counts and previews per thread', async () => {
    const client = fakeClient([
      { data: [{ id: 3 }, { id: 2 }, { id: 1 }], error: null },
      { data: [{ parent_id: 2, reply_count: 1001 }], error: null },
      { data: [{ id: 4, parent_id: 2 }], error: null },
    ]);
    const result = await createCommentRepository(client).listBySong('17', 2);
    assert.deepEqual(result, { rows: [{ id: 3 }, { id: 2 }], replies: [{ id: 4, parent_id: 2 }], replyCounts: new Map([['2', 1001]]), hasMore: true });
    assert.deepEqual(client.calls[0], ['from', 'song_comments']);
    assert.match(client.calls[1][1], /author:users\(.*parent_id, deleted_at/);
    assert.deepEqual(client.calls.slice(2, 6), [['eq', 'song_id', '17'], ['is', 'parent_id', null], ['order', 'comment_id', { ascending: false }], ['limit', 3]]);
    assert.deepEqual(client.calls[6], ['rpc', 'song_comment_reply_counts', { p_parent_ids: [3, 2] }]);
    assert.deepEqual(client.calls[7], ['rpc', 'song_comment_reply_previews', { p_parent_ids: [3, 2], p_per_parent: REPLY_PREVIEW_COUNT }]);
    assert.match(client.calls[8][1], /author:users\(/, 'previews embed the author');
    assert.equal(client.calls.some(([method]) => method === 'in'), false, 'no page-wide reply query');
  });

  test('without the functions of 026, each thread is counted and previewed on its own', async () => {
    const client = fakeClient([
      { data: [{ id: 3 }, { id: 2 }], error: null },
      missingFunction,
      missingFunction,
      { data: [], error: null, count: 0 },
      { data: [{ id: 9, parent_id: 2 }], error: null, count: 7 },
    ]);
    const result = await createCommentRepository(client).listBySong('17', 5);
    assert.deepEqual(result.replyCounts, new Map([['3', 0], ['2', 7]]));
    assert.deepEqual(result.replies, [{ id: 9, parent_id: 2 }]);
    const perThread = client.calls.filter(([method]) => method === 'eq' || method === 'limit').slice(2);
    assert.deepEqual(perThread, [['eq', 'parent_id', 3], ['limit', REPLY_PREVIEW_COUNT], ['eq', 'parent_id', 2], ['limit', REPLY_PREVIEW_COUNT]]);
    assert.deepEqual(client.calls.find(([method, , options]) => method === 'select' && options)?.[2], { count: 'exact' });
  });

  test('with migration 025 only, threads use the 025 columns and per-thread queries', async () => {
    const client = fakeClient([missingColumn, { data: [{ id: 2 }], error: null }, { data: [], error: null, count: 4 }]);
    const result = await createCommentRepository(client).listBySong('17', 5);
    assert.deepEqual(result.replyCounts, new Map([['2', 4]]));
    assert.equal(client.calls.some(([method]) => method === 'rpc'), false);
    const selects = client.calls.filter(([method]) => method === 'select').map(([, columns]) => columns);
    assert.match(selects[1], /parent_id$/);
    assert.doesNotMatch(selects[1], /deleted_at/);
  });

  test('an older page starts below the given comment', async () => {
    const client = fakeClient([{ data: [], error: null }]);
    await createCommentRepository(client).listBySong('17', 2, { before: '40' });
    assert.deepEqual(client.calls.slice(2), [['eq', 'song_id', '17'], ['is', 'parent_id', null], ['lt', 'comment_id', '40'], ['order', 'comment_id', { ascending: false }], ['limit', 3]]);
  });

  test('an empty page reads no replies', async () => {
    const client = fakeClient([{ data: [], error: null }]);
    assert.deepEqual(await createCommentRepository(client).listBySong('17', 5), { rows: [], replies: [], replyCounts: new Map(), hasMore: false });
    assert.equal(client.calls.filter(([method]) => method === 'from').length, 1);
  });

  test('listReplies pages one thread oldest first after a reply id', async () => {
    const client = fakeClient({ data: [{ id: 5 }, { id: 6 }, { id: 7 }], error: null });
    assert.deepEqual(await createCommentRepository(client).listReplies('2', { after: '4', limit: 2 }), { rows: [{ id: 5 }, { id: 6 }], hasMore: true });
    assert.deepEqual(client.calls.slice(2), [['eq', 'parent_id', '2'], ['gt', 'comment_id', '4'], ['order', 'comment_id', { ascending: true }], ['limit', 3]]);
    const first = fakeClient({ data: [], error: null });
    await createCommentRepository(first).listReplies('2', { limit: 50 });
    assert.equal(first.calls.some(([method]) => method === 'gt'), false);
  });

  test('countReplies, softDelete and the soft delete without migration 026', async () => {
    const count = fakeClient({ data: null, error: null, count: 3 });
    assert.equal(await createCommentRepository(count).countReplies('2'), 3);
    assert.deepEqual(count.calls.slice(1), [['select', 'comment_id', { count: 'exact', head: true }], ['eq', 'parent_id', '2']]);
    assert.equal(await createCommentRepository(fakeClient(missingColumn)).countReplies('2'), 0, 'nothing has replies before 025');

    const soft = fakeClient({ data: [{ comment_id: 2 }], error: null });
    assert.equal(await createCommentRepository(soft).softDelete('2'), true);
    const update = soft.calls.find(([method]) => method === 'update')[1];
    assert.equal(update.content, '');
    assert.match(update.deleted_at, /^\d{4}-\d{2}-\d{2}T/);
    assert.deepEqual(soft.calls.filter(([method]) => method === 'eq' || method === 'is'), [['eq', 'comment_id', '2'], ['is', 'deleted_at', null]]);
    assert.equal(await createCommentRepository(fakeClient({ data: [], error: null })).softDelete('2'), false);
    await assert.rejects(createCommentRepository(fakeClient(missingColumn)).softDelete('2'), CommentRepliesUnavailableError);
  });

  test('before migration 025, comments are listed flat and posted without replies', async () => {
    const list = fakeClient([missingColumn, missingColumn, { data: [{ id: 1 }], error: null }]);
    assert.deepEqual(await createCommentRepository(list).listBySong('17', 5), { rows: [{ id: 1 }], replies: [], replyCounts: new Map(), hasMore: false });
    assert.doesNotMatch(list.calls.at(-4)[1], /parent_id/, 'the last retry selects the original columns');
    assert.equal(list.calls.filter(([method]) => method === 'is').length, 2, 'the last retry has no parent filter');

    const insert = fakeClient([missingColumn, missingColumn, { data: { id: 2 }, error: null }]);
    assert.deepEqual(await createCommentRepository(insert).insert({ songId: '17', userId: 'u1', content: 'x' }), { id: 2 });
    assert.deepEqual(insert.calls.filter(([method]) => method === 'insert').map(([, values]) => values), Array(3).fill({ song_id: '17', user_id: 'u1', content: 'x' }));

    const find = fakeClient([{ data: null, error: { code: 'PGRST204' } }, missingColumn, { data: { id: 1, song_id: 17, user_id: 'u1' }, error: null }]);
    assert.deepEqual(await createCommentRepository(find).findById('1'), { id: 1, song_id: 17, user_id: 'u1' });

    await assert.rejects(
      createCommentRepository(fakeClient(missingColumn)).insert({ songId: '17', userId: 'u1', content: 'x', parentId: '1' }),
      CommentRepliesUnavailableError,
    );
    await assert.rejects(createCommentRepository(fakeClient(missingColumn)).listReplies('1', { limit: 5 }), CommentRepliesUnavailableError);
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
