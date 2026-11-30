import assert from 'node:assert/strict';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';
import { createClient } from '@supabase/supabase-js';
import jwt from 'jsonwebtoken';
import supertest from 'supertest';

const publicArtist = '9007199254740993';
const hiddenArtist = '9007199254740994';
const authPath = '/api/v1/auth';
const followingPath = '/api/v1/users/me/following-artists';
const device = 'AuraTune integration test';
const emulator = process.env.FIREBASE_AUTH_EMULATOR_HOST;
let server;
let request;
let adminAuth;
let serviceClient;
let anonClient;

before(async () => {
  assert.equal(emulator, '127.0.0.1:9099', 'Run with the CI Firebase Auth Emulator');
  const status = JSON.parse(await readFile(process.env.AURATUNE_LOCAL_SUPABASE_STATUS, 'utf8'));
  const apiUrl = new URL(status.API_URL);
  assert.equal(apiUrl.protocol, 'http:');
  assert.ok(['127.0.0.1', 'localhost', 'host.docker.internal'].includes(apiUrl.hostname));
  assert.equal(apiUrl.port, '54351');
  assert.ok(status.SERVICE_ROLE_KEY && status.ANON_KEY, 'Local Supabase credentials are required');

  Object.assign(process.env, {
    NODE_ENV: 'test',
    PORT: '0',
    JWT_SECRET: 'auratune-local-integration',
    FIREBASE_PROJECT_ID: 'demo-auratune-ci',
    SUPABASE_URL: apiUrl.origin,
    SUPABASE_SERVICE_ROLE_KEY: status.SERVICE_ROLE_KEY,
  });
  const options = { auth: { persistSession: false, autoRefreshToken: false } };
  serviceClient = createClient(apiUrl.origin, status.SERVICE_ROLE_KEY, options);
  anonClient = createClient(apiUrl.origin, status.ANON_KEY, options);

  ({ server } = await import('../../../server.js'));
  if (!server.listening) await once(server, 'listening');
  ({ adminAuth } = await import('../../../config/firebaseAdmin.js'));
  request = supertest(server);
});

after(async () => {
  if (server?.listening) {
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});

async function firebaseToken(email, password) {
  const response = await fetch(
    `http://${emulator}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo-key`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
      signal: AbortSignal.timeout(5000),
    }
  );
  assert.equal(response.status, 200, 'Sign in to the Firebase Auth emulator');
  const { idToken } = await response.json();
  assert.ok(idToken);
  return idToken;
}

function exchange(token, termsAccepted = false) {
  return request.post(`${authPath}/firebase/exchange`)
    .set('Authorization', `Bearer ${token}`)
    .set('User-Agent', device)
    .send({ terms_accepted: termsAccepted });
}

test('reads the public Artist projection through Supabase REST', async () => {
  const response = await request.get(`/api/v1/artists/${publicArtist}`).expect(200);
  assert.deepEqual(response.body.data, {
    id: publicArtist,
    name: 'CI Public Artist',
    imageUrl: null,
    biography: 'Seeded for integration testing',
  });
  await request.get(`/api/v1/artists/${hiddenArtist}`).expect(404);
});

test('rejects an invalid Firebase token', async () => {
  await exchange('invalid-token').expect(401);
});

test('exchanges an emulator token, stores the session and uses the real artist RPCs', async t => {
  const email = `${randomUUID()}@example.invalid`;
  const password = 'Disposable-fixture-1!';
  const identity = await adminAuth.createUser({ email, password });

  const unverified = await exchange(await firebaseToken(email, password), true).expect(403);
  assert.equal(unverified.body.code, 'EMAIL_VERIFICATION_REQUIRED');
  await adminAuth.updateUser(identity.uid, { emailVerified: true });
  const token = await firebaseToken(email, password);
  const noConsent = await exchange(token).expect(400);
  assert.equal(noConsent.body.code, 'TERMS_ACCEPTANCE_REQUIRED');

  const created = await exchange(token, true).expect(201);
  const { user, session } = created.body.data;
  const cookie = created.headers['set-cookie'][0].split(';', 1)[0];
  const claims = jwt.verify(session.access_token, process.env.JWT_SECRET);
  assert.equal(user.email, email);
  assert.equal(user.role, 'user');
  assert.equal(claims.user_id, user.id);
  assert.match(cookie, /^auratune_refresh_token=/);
  const persisted = await serviceClient.from('user_sessions').select('user_id')
    .eq('session_id', claims.session_id).single();
  assert.equal(persisted.error, null);
  assert.equal(persisted.data.user_id, user.id);

  const authorize = call => call.set('Authorization', `Bearer ${session.access_token}`)
    .set('User-Agent', device);

  await t.test('follows and unfollows the public Artist through PostgREST', async () => {
    await authorize(request.put(`/api/v1/artists/${hiddenArtist}/follow`)).expect(404);
    await authorize(request.put(`/api/v1/artists/${publicArtist}/follow`)).expect(200);
    const followed = await authorize(request.get(followingPath)).expect(200);
    assert.deepEqual(followed.body.data.artists.map(artist => artist.id), [publicArtist]);
    await authorize(request.delete(`/api/v1/artists/${publicArtist}/follow`)).expect(200);
    const cleared = await authorize(request.get(followingPath)).expect(200);
    assert.deepEqual(cleared.body.data.artists, []);
  });

  await t.test('blocks anonymous reads and RPC access even with valid session identifiers', async () => {
    const anonUsers = await anonClient.from('users').select('id').eq('id', user.id);
    if (anonUsers.error) assert.equal(anonUsers.error.code, '42501');
    else assert.deepEqual(anonUsers.data, []);

    const { error } = await anonClient.rpc('artist_follow_list', {
      p_user_id: user.id,
      p_session_id: claims.session_id,
      p_device: device,
    });
    assert.equal(error?.code, '42501');
  });

  await authorize(request.get(`${authPath}/me`)).expect(200);
  await request.post(`${authPath}/logout`).set('Cookie', cookie).expect(200);
  await authorize(request.get(`${authPath}/me`)).expect(401);
});
