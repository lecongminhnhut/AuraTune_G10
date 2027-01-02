import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { checkResetToken, forgotPassword, getSessions, login, logoutAll, register } from '../controllers/authController.js';
import { firebaseExchange } from '../controllers/firebaseExchangeController.js';
import { createHistoryController } from '../controllers/historyController.js';
import { adminAuth } from '../config/firebaseAdmin.js';
import { db } from '../repositories/authRepository.js';
import { playlistRepository } from '../repositories/playlistRepository.js';
import { normalizeAiPlaylistResponse } from '../services/aiPlaylistService.js';
import { inviteCollaborator } from '../services/playlistService.js';
import { supabase } from '../../database/supabaseClient.js';

function createRes() {
  return {
    statusCode: 200,
    cleared: false,
    cookies: [],
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(name, value) { this.cookies.push({ name, value }); },
    clearCookie() { this.cleared = true; },
  };
}

test('PA5-20 register maps concurrent 23505 duplicate to 400 and other DB failures to 503', async (t) => {
  t.mock.method(db, 'findUserByEmail', async () => null);

  let mode = 'duplicate';
  t.mock.method(db, 'createUser', async () => {
    if (mode === 'duplicate') {
      throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
    }
    throw new Error('database unavailable');
  });

  const duplicateRes = createRes();
  await register({
    body: { email: 'dup@example.test', password: 'Password1!', display_name: 'Dup', terms_accepted: true },
    headers: { 'user-agent': 'pa5-20-test' },
  }, duplicateRes);
  assert.equal(duplicateRes.statusCode, 400);
  assert.equal(duplicateRes.body.message, 'Email đã được sử dụng.');

  mode = 'outage';
  const outageRes = createRes();
  await register({
    body: { email: 'outage@example.test', password: 'Password1!', display_name: 'Out', terms_accepted: true },
    headers: { 'user-agent': 'pa5-20-test' },
  }, outageRes);
  assert.equal(outageRes.statusCode, 503);
  assert.equal(outageRes.body.message, 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.');
});

test('PA5-20 login maps DB failures to 503', async (t) => {
  t.mock.method(db, 'findUserByEmail', async () => {
    throw new Error('permission denied for table users');
  });
  const res = createRes();
  await login({ body: { email: 'user@example.test', password: 'Password1!' }, headers: {} }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.message, 'Dịch vụ tạm thời không khả dụng. Vui lòng thử lại sau.');
});

test('PA5-20 getSessions returns UC-010-007 EF-01 message on failure', async (t) => {
  t.mock.method(db, 'getActiveUserSessions', async () => {
    throw new Error('column inactive_at does not exist');
  });
  const res = createRes();
  await getSessions({ user: { user_id: 'u-1', session_id: 's-1' } }, res);
  assert.equal(res.statusCode, 500);
  assert.equal(res.body.message, 'Không thể tải danh sách phiên làm việc. Vui lòng thử lại sau.');
});

test('PA5-20 logoutAll revokes atomically and preserves cookie on failure', async (t) => {
  const revoke = t.mock.method(db, 'revokeAllActiveUserSessions', async () => 3);
  const okRes = createRes();
  await logoutAll({ user: { user_id: 'u-1' } }, okRes);
  assert.equal(okRes.statusCode, 200);
  assert.equal(okRes.body.revoked_count, 3);
  assert.equal(okRes.cleared, true);
  assert.equal(revoke.mock.callCount(), 1);

  revoke.mock.restore();
  t.mock.method(db, 'revokeAllActiveUserSessions', async () => {
    throw new Error('pa5 fault');
  });
  const failRes = createRes();
  await logoutAll({ user: { user_id: 'u-1' } }, failRes);
  assert.equal(failRes.statusCode, 500);
  assert.equal(failRes.cleared, false);
  assert.equal(failRes.body.message, 'Không thể đăng xuất khỏi tất cả thiết bị lúc này. Vui lòng thử lại.');
});

test('PA5-20 forgotPassword keeps 200 for unknown email and answers the same when Resend fails', async (t) => {
  const origKey = process.env.RESEND_API_KEY;
  const origFrom = process.env.MAIL_FROM;
  process.env.RESEND_API_KEY = 'test-resend-key';
  process.env.MAIL_FROM = 'noreply@example.test';
  t.after(() => {
    if (origKey === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = origKey;
    if (origFrom === undefined) delete process.env.MAIL_FROM; else process.env.MAIL_FROM = origFrom;
  });

  const findUser = t.mock.method(db, 'findUserByEmail', async () => null);
  const unknownRes = createRes();
  await forgotPassword({ body: { email: 'missing@example.test' } }, unknownRes);
  assert.equal(unknownRes.statusCode, 200);
  assert.equal(unknownRes.body.success, true);

  findUser.mock.restore();
  let cleanedHash = null;
  t.mock.method(db, 'findUserByEmail', async () => ({ id: 'u-local', email: 'local@example.test', password_hash: 'hash' }));
  t.mock.method(db, 'deletePasswordResetTokensForUser', async () => {});
  t.mock.method(db, 'createPasswordResetToken', async (row) => row);
  t.mock.method(db, 'consumePasswordResetToken', async (hash) => { cleanedHash = hash; return { token_hash: hash }; });
  t.mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 500 }));

  const failRes = createRes();
  await forgotPassword({ body: { email: 'local@example.test' } }, failRes);
  assert.deepEqual([failRes.statusCode, failRes.body], [unknownRes.statusCode, unknownRes.body], 'the answer does not tell known addresses apart');
  assert.ok(cleanedHash, 'undelivered reset token must be cleaned up');

  // UC-010-009 AF-01: an account that only has Google or Facebook sets its first password by the same mail.
  let mails = 0;
  db.findUserByEmail.mock.mockImplementation(async () => ({ id: 'u-google', email: 'google@example.test', password_hash: null }));
  globalThis.fetch.mock.mockImplementation(async () => { mails += 1; return new Response('{}', { status: 200 }); });
  await forgotPassword({ body: { email: 'google@example.test' } }, createRes());
  assert.equal(mails, 1);
});

test('PA5-20 checkResetToken reports a link without using it up', async (t) => {
  let row = { expires_at: new Date(Date.now() + 60_000).toISOString() };
  t.mock.method(db, 'findPasswordResetToken', async () => row);
  const consume = t.mock.method(db, 'consumePasswordResetToken', async () => null);
  const valid = async (body) => { const res = createRes(); await checkResetToken({ body }, res); return res.body.data.valid; };
  assert.equal(await valid({ token: 'x' }), true);
  row = { expires_at: new Date(Date.now() - 1).toISOString() };
  assert.equal(await valid({ token: 'x' }), false);
  row = null;
  assert.equal(await valid({ token: 'x' }), false);
  assert.equal(await valid({}), false);
  assert.equal(consume.mock.callCount(), 0);
});

test('PA5-20 firebaseExchange Facebook handles linked, unverified, existing-email, and new accounts', async (t) => {
  const existingUser = { id: 'u-existing', user_id: 'u-existing', email: 'existing@example.test', display_name: 'Existing', role: 'user', password_hash: 'hash' };
  const createdUsers = [];
  const addedLinks = [];
  let verifyClaims = null;
  let linkFails = false;

  t.mock.method(adminAuth, 'verifyIdToken', async () => verifyClaims);
  t.mock.method(db, 'findOAuthLink', async (_provider, uid) => (uid === 'fb-linked' ? { user_id: existingUser.id, provider: 'facebook' } : null));
  t.mock.method(db, 'findUserById', async (id) => (id === existingUser.id ? existingUser : createdUsers.find((u) => u.id === id) || null));
  t.mock.method(db, 'findUserByEmail', async (email) => [existingUser, ...createdUsers].find((u) => u.email === email) || null);
  t.mock.method(db, 'createUser', async (row) => { createdUsers.push(row); return row; });
  t.mock.method(db, 'addOAuthLink', async (userId, provider, uid) => { if (linkFails) throw new Error('link failed'); addedLinks.push({ userId, provider, uid }); });
  t.mock.method(db, 'getOAuthLinksForUser', async (userId) => addedLinks.filter((l) => l.userId === userId).map((l) => ({ provider: l.provider })));
  t.mock.method(db, 'getActiveUserSessions', async () => []);
  t.mock.method(db, 'createSession', async (session) => session);
  t.mock.method(db, 'updateUser', async (id, patch) => ({ ...createdUsers.find((u) => u.id === id), ...patch }));

  const call = async (claims, body = {}) => {
    verifyClaims = claims;
    const res = createRes();
    await firebaseExchange({ headers: { authorization: 'Bearer fb.token', 'user-agent': 'pa5-20-test' }, body }, res);
    return res;
  };

  // 1. Linked Facebook identity logs in (even without email)
  const linked = await call({ uid: 'fb-linked', firebase: { sign_in_provider: 'facebook.com' } });
  assert.equal(linked.statusCode, 200);
  assert.equal(linked.body.data.user.id, existingUser.id);

  // 2. Unlinked without email or unverified email -> 403 EMAIL_VERIFICATION_REQUIRED
  const noEmail = await call({ uid: 'fb-new-1', firebase: { sign_in_provider: 'facebook.com' } });
  assert.equal(noEmail.statusCode, 403);
  assert.equal(noEmail.body.code, 'EMAIL_VERIFICATION_REQUIRED');

  const unverified = await call({ uid: 'fb-new-2', email: 'unverified@example.test', email_verified: false, firebase: { sign_in_provider: 'facebook.com' } });
  assert.equal(unverified.statusCode, 403);
  assert.equal(unverified.body.code, 'EMAIL_VERIFICATION_REQUIRED');

  // 3. Unlinked matching existing AuraTune email -> 403 FACEBOOK_ACCOUNT_NOT_LINKED (no auto-link)
  const conflict = await call({ uid: 'fb-conflict', email: existingUser.email, email_verified: true, firebase: { sign_in_provider: 'facebook.com' } });
  assert.equal(conflict.statusCode, 403);
  assert.equal(conflict.body.code, 'FACEBOOK_ACCOUNT_NOT_LINKED');
  assert.equal(addedLinks.length, 0);

  // 4. Unlinked verified brand-new email -> no account without consent, like Google
  const fresh = { uid: 'fb-brand-new', email: 'brandnew@example.test', email_verified: true, name: 'FB New', firebase: { sign_in_provider: 'facebook.com' } };
  const noConsent = await call(fresh, { terms_accepted: false });
  assert.deepEqual([noConsent.statusCode, noConsent.body.code, createdUsers.length], [404, 'FACEBOOK_ACCOUNT_NOT_REGISTERED', 0]);

  // 5. With consent -> 201 creates user and links facebook
  const created = await call(fresh, { terms_accepted: true });
  assert.equal(created.statusCode, 201);
  assert.equal(createdUsers.length, 1);
  assert.equal(createdUsers[0].email, 'brandnew@example.test');
  assert.equal(createdUsers[0].role, 'user');
  assert.deepEqual(addedLinks, [{ userId: createdUsers[0].id, provider: 'facebook', uid: 'fb-brand-new' }]);

  // 6. The link could not be saved: the next try finishes the same account instead of locking the person out
  const half = { ...fresh, uid: 'fb-half', email: 'half@example.test' };
  linkFails = true;
  assert.equal((await call(half, { terms_accepted: true })).statusCode, 500);
  linkFails = false;
  assert.equal((await call(half, { terms_accepted: false })).statusCode, 200);
  assert.equal(createdUsers.length, 2);
  assert.equal(addedLinks.at(-1).userId, createdUsers[1].id);
});

test('PA5-20 inviteCollaborator rejects an existing collaborator with 409 without inserting invitation', async (t) => {
  let rpcCalled = false;
  t.mock.method(playlistRepository, 'findById', async () => ({
    id: '9400103', playlist_id: '9400103', user_id_creator: 'owner-a', is_official: false, is_collaborative: true,
  }));
  t.mock.method(playlistRepository, 'isCollaborator', async (_id, uid) => uid === 'member-b');
  const fakeClient = {
    from(table) {
      if (table === 'users') {
        return {
          select() { return this; },
          eq() { return this; },
          async maybeSingle() {
            return { data: { id: 'member-b', email: 'b@example.test', display_name: 'Listener B' }, error: null };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
    async rpc() {
      rpcCalled = true;
      return { data: { invitation_id: 'inv-1' }, error: null };
    },
  };

  await assert.rejects(
    inviteCollaborator('9400103', 'owner-a', 'b@example.test', { client: fakeClient }),
    (error) => error.status === 409 && error.code === 'ALREADY_COLLABORATOR',
  );
  assert.equal(rpcCalled, false);
});

test('PA5-20 inviteCollaborator serializes concurrent invites and enforces single pending invitation via migration 031', async (t) => {
  const pg = new PGlite();
  t.after(() => pg.close());
  await pg.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
  const readMig = (name) => readFile(new URL(`../../database/migrations/${name}`, import.meta.url), 'utf8');
  await pg.exec(await readMig('001_auth_tables.sql'));
  await pg.exec(await readFile(new URL('../../database/seeds/pa5/pa5-catalog-baseline.sql', import.meta.url), 'utf8'));
  await pg.exec(await readMig('008_playlist_schema_alignment.sql'));
  await pg.exec(await readMig('023_playlist_invitations.sql'));
  await pg.exec(await readMig('031_playlist_unique_pending_invitation.sql'));

  await pg.exec(`
    INSERT INTO public.users (id, user_id, email, display_name, role)
    VALUES ('owner-a', 'owner-a', 'owner@example.test', 'Owner A', 'user'),
           ('member-b', 'member-b', 'b@example.test', 'Listener B', 'user');
    INSERT INTO public.playlists (playlist_id, user_id_creator, name, status, is_collaborative, is_official)
    VALUES (9400103, 'owner-a', 'Collab List', 'Public', true, false);
  `);

  t.mock.method(playlistRepository, 'findById', async () => ({
    id: '9400103', playlist_id: '9400103', user_id_creator: 'owner-a', is_official: false, is_collaborative: true,
  }));
  t.mock.method(playlistRepository, 'isCollaborator', async () => false);

  const pgClient = {
    from(table) {
      if (table === 'users') {
        return {
          select() { return this; },
          eq() { return this; },
          async maybeSingle() {
            return { data: { id: 'member-b', email: 'b@example.test', display_name: 'Listener B' }, error: null };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
    async rpc(fnName, params) {
      assert.equal(fnName, 'create_playlist_invitation');
      assert.equal(params.p_playlist_id, '9400103'); // text, so a large bigint keeps every digit
      const res = await pg.query(
        'SELECT public.create_playlist_invitation($1::bigint, $2::text, $3::text, $4::text, $5::text, $6::text) AS data',
        [
          params.p_playlist_id,
          params.p_invited_by,
          params.p_invited_user_id,
          params.p_invited_email,
          params.p_invite_token,
          params.p_token_hash,
        ],
      );
      return { data: res.rows[0].data, error: null };
    },
  };

  // Fire two concurrent invitations for the same user on the same playlist.
  const results = await Promise.allSettled([
    inviteCollaborator('9400103', 'owner-a', 'b@example.test', { client: pgClient }),
    inviteCollaborator('9400103', 'owner-a', 'b@example.test', { client: pgClient }),
  ]);
  const fulfilled = results.filter((r) => r.status === 'fulfilled');
  const rejected = results.filter((r) => r.status === 'rejected');
  assert.equal(fulfilled.length, 1, 'exactly one concurrent invite succeeds');
  assert.equal(rejected.length, 1, 'the second concurrent invite fails');
  assert.equal(rejected[0].reason.status, 409);
  assert.equal(rejected[0].reason.code, 'ALREADY_INVITED');

  const pendingCount = await pg.query(
    "SELECT count(*)::int AS n FROM public.playlist_invitations WHERE playlist_id = 9400103 AND invited_user_id = 'member-b' AND status = 'pending'",
  );
  assert.equal(pendingCount.rows[0].n, 1);

  // Direct duplicate insert is also blocked by the DB partial unique index (23505).
  await assert.rejects(
    pg.query(
      `INSERT INTO public.playlist_invitations (playlist_id, invited_by, invited_user_id, invited_email, invite_token, token_hash)
       VALUES (9400103, 'owner-a', 'member-b', 'b@example.test', 'dup-token', 'dup-hash')`,
    ),
    (err) => err.code === '23505',
  );

  // Once the pending invitation expires, a new invite revokes the expired row and creates a fresh pending one.
  await pg.exec(
    "UPDATE public.playlist_invitations SET expires_at = now() - interval '1 minute' WHERE playlist_id = 9400103 AND invited_user_id = 'member-b'",
  );
  const reInvited = await inviteCollaborator('9400103', 'owner-a', 'b@example.test', { client: pgClient });
  assert.equal(reInvited.status, 'pending');
  const statuses = await pg.query(
    "SELECT status, count(*)::int AS n FROM public.playlist_invitations WHERE playlist_id = 9400103 AND invited_user_id = 'member-b' GROUP BY status ORDER BY status",
  );
  assert.deepEqual(statuses.rows, [
    { status: 'pending', n: 1 },
    { status: 'revoked', n: 1 },
  ]);
});

test('PA5-20 normalizeAiPlaylistResponse filters out unplayable managed songs when adapter is absent', async () => {
  const songs = Array.from({ length: 10 }, (_, idx) => ({
    song_id: String(idx + 1), title: `Playable ${idx + 1}`, artist: 'Artist', is_active: true, managed: false,
  }));
  const managedNoLegacy = {
    song_id: '9300052', title: 'Managed Only', artist: 'Artist', is_active: true, managed: true, has_legacy_audio: false,
  };
  const findSongs = async (ids) => {
    const map = new Map([...songs, managedNoLegacy].filter((s) => ids.includes(s.song_id)).map((s) => [s.song_id, s]));
    return map;
  };
  const response = { title: 'Test', reason: 'Reason', tracks: [...songs, managedNoLegacy].map((s) => ({ song_id: s.song_id })) };

  const withoutAdapter = await normalizeAiPlaylistResponse(response, 'study', { findSongs, managedMediaReady: false });
  assert.equal(withoutAdapter.tracks.length, 10);
  assert.equal(withoutAdapter.tracks.some((s) => s.song_id === '9300052'), false);

  const withAdapter = await normalizeAiPlaylistResponse(response, 'study', { findSongs, managedMediaReady: true });
  assert.equal(withAdapter.tracks.length, 11);
  assert.equal(withAdapter.tracks.some((s) => s.song_id === '9300052'), true);
});

test('PA5-20 historyController.clear returns UC-070-004 EF-01 message on storage error', async () => {
  const controller = createHistoryController({
    repository: { async clear() { throw new Error('delete denied'); } },
    findSong: async () => null,
    findSongs: async () => new Map(),
  });
  const res = createRes();
  await controller.clear({ user: { user_id: 'u-1' } }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.error, 'history_storage_failed');
  assert.equal(res.body.message, 'Không thể xóa sạch lịch sử. Vui lòng thử lại sau.');
});
