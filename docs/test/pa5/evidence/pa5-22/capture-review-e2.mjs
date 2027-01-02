// Operator-only evidence collector for the disposable PA5 Supabase CLI stack.
// No credentials, session IDs, provider object IDs/URLs, or raw auth payloads printed.
// This script intentionally does not upload/delete files or change shared services.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { createHash } from 'node:crypto';

const [confirmation, stack, statusFile, mediaFile] = process.argv.slice(2);
if (confirmation !== '--confirm-disposable' || !stack || !statusFile) {
  console.error('Usage: node capture-review-e2.mjs --confirm-disposable STACK_DIR STATUS_JSON [ORIGINAL_MP3]');
  process.exit(2);
}
const base = 'http://127.0.0.1:5000/api/v1';
const emit = (caseName, data) => console.log(JSON.stringify({ at: new Date().toISOString(), case: caseName, ...data }));
let step = 'preflight';
let db;
try {
  const status = JSON.parse(await readFile(statusFile, 'utf8'));
  for (const url of [status.DB_URL, status.API_URL]) {
    assert.ok(['127.0.0.1', 'localhost'].includes(new URL(url).hostname), 'Loopback only');
  }
  const { password, accounts } = JSON.parse(await readFile(resolve(stack, 'accounts.json'), 'utf8'));
  const { Client } = createRequire(resolve(stack, 'package.json'))('pg');
  db = new Client({ connectionString: status.DB_URL });
  await db.connect();
  const row = async (sql, params = []) => {
    const { rows } = await db.query(sql, params);
    assert.equal(rows.length, 1);
    return rows[0];
  };
  const expected = [
    ['Listener A', 'pa5-listener-a', 'user'], ['Listener B', 'pa5-listener-b', 'user'],
    ['Artist', 'pa5-artist-public', 'artist'], ['Admin', 'pa5-admin-demo', 'admin'],
    ['Lockout', 'pa5-lockout-demo', 'user'],
  ];
  const people = {};
  for (const [name, alias, role] of expected) {
    const account = accounts.find(a => a.name === name && a.email === alias + '@example.test');
    assert.ok(account && account.role === role);
    const user = await row('SELECT id, user_id, role, is_banned FROM public.users WHERE id=$1 AND email=$2', [account.id, account.email]);
    assert.equal(user.role, role);
    assert.equal(user.is_banned, false);
    people[name] = { ...account, userId: user.user_id };
  }
  const ownArtist = await row('SELECT artist_id::text AS id FROM public.artists WHERE user_id=$1', [people.Artist.userId]);
  assert.equal(ownArtist.id, '9100001');
  const foreign = await row("SELECT song_id::text AS song_id, title, management_artist_id::text AS owner, artist_preference, admin_restricted, deleted_at FROM public.songs WHERE song_id=9300061");
  assert.equal(foreign.owner, '9100002');
  assert.equal(foreign.title, 'Hidden Artist Managed');
  emit('preflight', { fixtureVerified: true, localOnly: true });

  const tokens = {};
  async function http(label, path, { method = 'GET', actor, json, expectedStatus, range } = {}) {
    const response = await fetch(base + path, {
      method, redirect: 'manual', signal: AbortSignal.timeout(15000),
      headers: { ...(actor && { Authorization: 'Bearer ' + tokens[actor] }),
        ...(json !== undefined && { 'Content-Type': 'application/json' }), ...(range && { Range: range }) },
      ...(json !== undefined && { body: JSON.stringify(json) }),
    });
    const contentType = response.headers.get('content-type') || '';
    const bytes = Buffer.from(await response.arrayBuffer());
    const data = contentType.includes('application/json') ? JSON.parse(bytes.toString()) : null;
    const record = { method, route: label, status: response.status };
    if (data) Object.assign(record, { success: data.success, errorCode: data.error?.code ?? null });
    else Object.assign(record, {
      contentRange: response.headers.get('content-range'),
      contentLength: response.headers.get('content-length'),
      receivedBytes: bytes.length, redirected: response.headers.has('location'),
      ...(bytes.length && { sha256: createHash('sha256').update(bytes).digest('hex') }),
    });
    // Redact auth routes/target IDs; do not emit tokens or unrestricted JSON bodies.
    emit(label, record);
    if (expectedStatus !== undefined) assert.equal(response.status, expectedStatus);
    return { response, data, bytes };
  }
  async function login(name, expectedStatus = 200) {
    const p = people[name];
    const { data } = await http('login ' + name, '/auth/login', {
      method: 'POST', json: { email: p.email, password }, expectedStatus,
    });
    if (expectedStatus === 200) {
      const token = data?.data?.session?.access_token;
      assert.ok(typeof token === 'string' && token.length);
      // Validate the API belongs to exactly the same disposable account as SQL.
      assert.equal(String(data.data.user.id), String(p.id));
      tokens[name] = token;
    } else assert.equal(data?.error?.code, 'USER_BANNED');
  }
  step = 'fixture login';
  for (const [name] of expected) await login(name);

  step = 'follow/unfollow';
  const followState = async () => row(
    'SELECT EXISTS(SELECT 1 FROM public.user_follows_artist WHERE user_id=$1 AND artist_id=9100001) AS a, EXISTS(SELECT 1 FROM public.user_follows_artist WHERE user_id=$2 AND artist_id=9100001) AS b',
    [people['Listener A'].userId, people['Listener B'].userId]);
  const originalFollow = await followState();
  emit('follow SQL initial', originalFollow);
  try {
    for (const [method, desired] of [['DELETE', false], ['PUT', true], ['DELETE', false]]) {
      await http('Listener A ' + method + ' follow 9100001', '/artists/9100001/follow', {
        actor: 'Listener A', method, expectedStatus: 200,
      });
      const actual = await followState();
      emit('follow SQL after ' + method, actual);
      assert.deepEqual(actual, { a: desired, b: originalFollow.b });
    }
  } finally {
    await http('restore Listener A initial follow', '/artists/9100001/follow', {
      method: originalFollow.a ? 'PUT' : 'DELETE', actor: 'Listener A', expectedStatus: 200,
    });
    assert.deepEqual(await followState(), originalFollow);
  }

  step = 'ban/unban';
  const lockout = people.Lockout;
  const lockoutState = async () => row(
    'SELECT is_banned, ban_reason, sessions_revoked_at IS NOT NULL AS revocation_recorded, (SELECT count(*)::int FROM public.user_sessions WHERE user_id=users.id AND NOT is_revoked) AS unrevoked FROM public.users WHERE id=$1',
    [lockout.id]);
  const lockoutRoute = '/admin/users/' + encodeURIComponent(lockout.userId);
  emit('Lockout SQL initial', await lockoutState());
  try {
    await http('Admin ban Lockout', lockoutRoute + '/ban', { actor: 'Admin', method: 'PUT', json: { reason: 'PA5-22 disposable test' }, expectedStatus: 200 });
    const banned = await lockoutState();
    emit('Lockout SQL banned', banned);
    assert.equal(banned.is_banned, true);
    assert.equal(banned.unrevoked, 0);
    await login('Lockout', 403);
  } finally {
    await http('Admin unban Lockout', lockoutRoute + '/unban', { actor: 'Admin', method: 'PUT', json: {}, expectedStatus: 200 });
    const restored = await lockoutState();
    emit('Lockout SQL restored', restored);
    assert.equal(restored.is_banned, false);
    assert.equal(restored.ban_reason, null);
    await login('Lockout');
  }

  step = 'foreign-owner write';
  emit('foreign SQL before', foreign);
  await http('Artist foreign metadata write 9300061', '/studio/me/tracks/9300061/metadata', {
    actor: 'Artist', method: 'PUT', json: { title: 'PA5-22 foreign write must fail' }, expectedStatus: 404,
  });
  const foreignAfter = await row("SELECT song_id::text AS song_id, title, management_artist_id::text AS owner, artist_preference, admin_restricted, deleted_at FROM public.songs WHERE song_id=9300061");
  emit('foreign SQL after', foreignAfter);
  assert.deepEqual(foreignAfter, foreign);

  step = 'managed song 1';
  const songState = async () => row(`SELECT s.song_id::text AS song_id,s.title,s.management_artist_id::text AS owner,
    s.artist_preference,s.admin_restricted,s.moderation_reason,s.deleted_at,
    s.audio_url LIKE 'managed:%' AS managed_audio,
    EXISTS(SELECT 1 FROM public.artist_upload_operations o WHERE o.song_id=s.song_id AND o.artist_id=s.management_artist_id AND o.owner_user_id=$1 AND o.rights IS NOT NULL AND o.provider_object_id LIKE 'auratune/managed/%') AS provider_linked
    FROM public.songs s WHERE s.song_id=1`, [people.Artist.userId]);
  const song = await songState();
  emit('song 1 SQL initial', song);
  assert.equal(song.title, 'PA5-22 Cloudinary Smoke');
  assert.equal(song.owner, '9100001');
  assert.equal(song.managed_audio, true);
  assert.equal(song.provider_linked, true);
  assert.equal(song.deleted_at, null);
  assert.equal(song.admin_restricted, false);
  const originalMedia = mediaFile ? await readFile(mediaFile) : null;
  const visibility = (pref) => http('Artist song 1 ' + pref, '/studio/me/tracks/1/visibility', {
    actor: 'Artist', method: 'PUT', json: { artistPreference: pref }, expectedStatus: 200,
  });
  const moderation = (action) => http('Admin song 1 ' + action, '/admin/songs/1', {
    actor: 'Admin', method: 'PUT', json: { action, ...(action === 'restrict' && { reason: 'PA5-22 disposable test' }) }, expectedStatus: 200,
  });
  const stream = '/songs/1/stream';
  async function checkRange(label, start, end, size) {
    const { response, bytes } = await http(label, stream, { range: 'bytes=' + start + '-' + end, expectedStatus: 206 });
    assert.equal(response.headers.get('content-range'), 'bytes ' + start + '-' + end + '/' + size);
    assert.equal(response.headers.get('content-length'), String(end - start + 1));
    assert.equal(bytes.length, end - start + 1);
    assert.equal(response.headers.has('location'), false);
    if (originalMedia) assert.deepEqual(bytes, originalMedia.subarray(start, end + 1));
    emit(label + ' comparison', { exactLength: true, originalBytesCompared: Boolean(originalMedia) });
  }
  try {
    await visibility('hidden');
    emit('song 1 SQL hidden', await songState());
    await http('hidden song 1 playback', stream, { range: 'bytes=0-15', expectedStatus: 410 });
    await visibility('active');
    const head = await http('song 1 HEAD', stream, { method: 'HEAD', expectedStatus: 200 });
    const size = Number(head.response.headers.get('content-length'));
    assert.ok(Number.isSafeInteger(size) && size >= 16 && size <= 52428800);
    if (originalMedia) assert.equal(originalMedia.length, size);
    await checkRange('song 1 first range', 0, 15, size);
    await checkRange('song 1 last range', size - 16, size - 1, size);
    const invalid = await http('song 1 invalid range', stream, { range: 'bytes=' + size + '-', expectedStatus: 416 });
    assert.equal(invalid.response.headers.get('content-range'), 'bytes */' + size);
    await moderation('restrict');
    const restricted = await songState();
    emit('song 1 SQL restricted', restricted);
    assert.equal(restricted.admin_restricted, true);
    assert.equal(restricted.artist_preference, 'active');
    assert.equal(restricted.moderation_reason, 'PA5-22 disposable test');
    await http('restricted song 1 playback', stream, { range: 'bytes=0-15', expectedStatus: 410 });
    await moderation('restore');
    const restored = await songState();
    emit('song 1 SQL restored', restored);
    assert.equal(restored.admin_restricted, false);
    assert.equal(restored.moderation_reason, null);
    assert.equal(restored.artist_preference, 'active');
    await checkRange('restored song 1 range', 0, 15, size);
  } finally {
    const current = await songState();
    if (current.admin_restricted) await moderation('restore');
    if (current.artist_preference !== song.artist_preference) await visibility(song.artist_preference);
    emit('song 1 SQL final', await songState());
  }
  emit('result', { passed: true, originalBytesCompared: Boolean(originalMedia), studioDelete: 'not run', transferProgress: 'not run', providerCleanup: 'not run' });
} catch (error) {
  // Assertion diffs and raw transport errors can contain secrets. Do not print them.
  emit('result', { passed: false, step, errorType: error?.name ?? 'Error' });
  process.exitCode = 1;
} finally {
  if (db) await db.end().catch(() => {});
}
