import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { updateMe, validateDisplayName } from '../controllers/authController.js';
import { firebaseExchange, isFirebaseAdminConfigError, linkFacebook } from '../controllers/firebaseExchangeController.js';
import { adminAuth, initializeFirebaseAdmin, resolveCredentialsPath, resolveFirebaseProjectId } from '../config/firebaseAdmin.js';
import { db } from '../repositories/authRepository.js';
import { createOriginPolicy } from '../utils/corsOrigins.js';
import authRoutes from '../routes/authRoutes.js';

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie() {},
    clearCookie() {},
  };
}

const storedUser = { id: 'u-1', user_id: 'u-1', email: 'cong@example.test', display_name: 'Lê Công', avatar_url: 'https://lh3.googleusercontent.com/a/photo', role: 'user' };

test('display name validation trims, collapses whitespace and enforces 1-50 characters', () => {
  assert.deepEqual(validateDisplayName('  Lê   Công '), { ok: true, displayName: 'Lê Công' });
  assert.equal(validateDisplayName('').ok, false);
  assert.equal(validateDisplayName('   \t ').ok, false);
  assert.equal(validateDisplayName(42).ok, false);
  assert.equal(validateDisplayName('é'.repeat(50)).ok, true);
  assert.equal(validateDisplayName('é'.repeat(51)).ok, false);
  assert.equal(validateDisplayName('tab\u0000name').ok, false);
});

test('PATCH /auth/me is mounted behind authentication', () => {
  const layer = authRoutes.stack.find((entry) => entry.route?.path === '/me' && entry.route.methods.patch);
  assert.ok(layer, 'PATCH /me route exists');
  const handlers = layer.route.stack.map((entry) => entry.handle.name);
  assert.deepEqual(handlers, ['authenticateToken', 'updateMe']);
});

test('updateMe persists the trimmed display name and returns the formatted user', async (t) => {
  const updates = [];
  t.mock.method(db, 'findUserById', async (id) => (id === 'u-1' ? { ...storedUser } : null));
  t.mock.method(db, 'updateUser', async (id, changes) => { updates.push({ id, changes }); return { ...storedUser, ...changes }; });
  t.mock.method(db, 'getOAuthLinksForUser', async () => [{ provider: 'google' }]);

  const res = response();
  await updateMe({ user: { user_id: 'u-1' }, body: { display_name: '  Công   Mới ' } }, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(updates, [{ id: 'u-1', changes: { display_name: 'Công Mới', name: 'Công Mới' } }]);
  assert.equal(res.body.data.display_name, 'Công Mới');
  assert.equal(res.body.data.avatar_url, storedUser.avatar_url);
  assert.deepEqual(res.body.data.linked_providers, ['google']);
});

test('updateMe rejects empty, overlong and unauthenticated updates without writing', async (t) => {
  const updateUser = t.mock.method(db, 'updateUser', async () => storedUser);
  t.mock.method(db, 'findUserById', async () => ({ ...storedUser }));

  for (const display_name of ['', '    ', 'x'.repeat(51), undefined]) {
    const res = response();
    await updateMe({ user: { user_id: 'u-1' }, body: { display_name } }, res);
    assert.equal(res.statusCode, 400, String(display_name));
    assert.equal(res.body.code, 'INVALID_DISPLAY_NAME');
  }

  const anonymous = response();
  await updateMe({ body: { display_name: 'Ai đó' } }, anonymous);
  assert.equal(anonymous.statusCode, 401);
  assert.equal(updateUser.mock.callCount(), 0);
});

test('updateMe returns 404 for a deleted account', async (t) => {
  t.mock.method(db, 'findUserById', async () => null);
  const updateUser = t.mock.method(db, 'updateUser', async () => storedUser);
  const res = response();
  await updateMe({ user: { user_id: 'gone' }, body: { display_name: 'Tên' } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(updateUser.mock.callCount(), 0);
});

test('Firebase Admin configuration problems are reported as configuration errors', () => {
  assert.equal(isFirebaseAdminConfigError({ message: 'Unable to detect a Project Id in the current environment.' }), true);
  assert.equal(isFirebaseAdminConfigError({ message: 'Could not load the default credentials.' }), true);
  assert.equal(isFirebaseAdminConfigError({ code: 'app/invalid-credential' }), true);
  assert.equal(isFirebaseAdminConfigError({ code: 'auth/invalid-credential' }), true);
  assert.equal(isFirebaseAdminConfigError({ code: 'auth/id-token-expired', message: 'Firebase ID token has expired.' }), false);
  assert.equal(isFirebaseAdminConfigError({ code: 'auth/argument-error', message: 'Decoding Firebase ID token failed.' }), false);
});

test('a missing Firebase project ID makes the Google exchange answer 503, not a misleading 401', async (t) => {
  t.mock.method(adminAuth, 'verifyIdToken', async () => {
    throw new Error('Unable to detect a Project Id in the current environment.');
  });
  const res = response();
  await firebaseExchange({ headers: { authorization: 'Bearer some.id.token' }, body: {} }, res);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, 'FIREBASE_ADMIN_CONFIGURATION_ERROR');

  t.mock.method(adminAuth, 'verifyIdToken', async () => {
    throw Object.assign(new Error('Firebase ID token has expired.'), { code: 'auth/id-token-expired' });
  });
  const expired = response();
  await firebaseExchange({ headers: { authorization: 'Bearer some.id.token' }, body: {} }, expired);
  assert.equal(expired.statusCode, 401);
});

test('Firebase Admin reads its project ID and credentials path from the project env files', () => {
  assert.equal(resolveFirebaseProjectId({ FIREBASE_PROJECT_ID: ' auratune-dev ' }), 'auratune-dev');
  assert.equal(resolveFirebaseProjectId({ GOOGLE_CLOUD_PROJECT: 'gcp-project' }), 'gcp-project');
  assert.equal(resolveFirebaseProjectId({ VITE_FIREBASE_PROJECT_ID: 'from-frontend' }), 'from-frontend');
  assert.equal(resolveFirebaseProjectId({ FIREBASE_PROJECT_ID: '' }), undefined);

  const backendDir = path.resolve('/repo/src/backend');
  const srcDir = path.resolve('/repo/src');
  const inSrc = path.join(srcDir, 'keys', 'service-account.json');
  assert.equal(resolveCredentialsPath('keys/service-account.json', [backendDir, srcDir], (candidate) => candidate === inSrc), inSrc);
  assert.equal(resolveCredentialsPath('keys/service-account.json', [backendDir, srcDir], () => false), path.join(backendDir, 'keys', 'service-account.json'));
  const absolute = path.resolve('/secure/key.json');
  assert.equal(resolveCredentialsPath(absolute, [backendDir], () => false), absolute);
});

test('development CORS accepts any loopback port; production and explicit lists stay strict', () => {
  const dev = createOriginPolicy({ NODE_ENV: 'development' });
  assert.equal(dev(undefined), true);
  assert.equal(dev('http://localhost:5173'), true);
  assert.equal(dev('http://localhost:5174'), true);
  assert.equal(dev('http://127.0.0.1:4173'), true);
  assert.equal(dev('http://[::1]:5173'), true);
  assert.equal(dev('http://localhost.evil.test:5173'), false);
  assert.equal(dev('https://auratune.example.com'), false);

  const production = createOriginPolicy({ NODE_ENV: 'production' });
  assert.equal(production('http://localhost:5173'), false);

  const explicit = createOriginPolicy({ NODE_ENV: 'production', CORS_ALLOWED_ORIGINS: 'https://auratune.example.com/, https://staging.example.com' });
  assert.equal(explicit('https://auratune.example.com'), true);
  assert.equal(explicit('https://staging.example.com'), true);
  assert.equal(explicit('http://localhost:5173'), false);
});

test('updateMe does not confirm a rename the repository did not store', async (t) => {
  t.mock.method(db, 'findUserById', async () => ({ ...storedUser }));
  // maybeSingle() resolves to null when the row disappeared between lookup and update.
  t.mock.method(db, 'updateUser', async () => null);
  const res = response();
  await updateMe({ user: { user_id: 'u-1' }, body: { display_name: 'Tên mới' } }, res);
  assert.equal(res.statusCode, 404);
  assert.equal(res.body.success, false);
  assert.equal(res.body.code, 'PROFILE_NOT_UPDATED');
  assert.equal(res.body.data, undefined);
});

const MALFORMED_KEY_ENV = {
  FIREBASE_PROJECT_ID: 'demo-project',
  FIREBASE_CLIENT_EMAIL: 'svc@demo-project.iam.gserviceaccount.com',
  FIREBASE_PRIVATE_KEY: 'not-a-pem-key',
};

test('a malformed Firebase key does not stop the backend from loading', () => {
  const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const script = [
    "await import('./config/firebaseAdmin.js');",
    "await import('./controllers/firebaseExchangeController.js');",
    "await import('./routes/authRoutes.js');",
    "console.log('loaded');",
  ].join('');
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: backendDir,
    env: { ...process.env, ...MALFORMED_KEY_ENV, GOOGLE_APPLICATION_CREDENTIALS: '' },
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.match(output, /loaded/);
});

test('initialization reports malformed keys and missing key files as configuration errors', () => {
  assert.throws(() => initializeFirebaseAdmin({ ...MALFORMED_KEY_ENV }), (error) => error.code === 'app/invalid-credential' && isFirebaseAdminConfigError(error));
  assert.throws(
    () => initializeFirebaseAdmin({ FIREBASE_PROJECT_ID: 'demo-project', GOOGLE_APPLICATION_CREDENTIALS: 'missing/key.json' }, { exists: () => false }),
    (error) => error.code === 'app/invalid-credential' && /missing file/.test(error.message),
  );
});

test('Firebase sign-in and Facebook linking answer 503 when Admin credentials are malformed', async (t) => {
  const saved = Object.fromEntries(Object.keys(MALFORMED_KEY_ENV).map((key) => [key, process.env[key]]));
  Object.assign(process.env, MALFORMED_KEY_ENV);
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]; else process.env[key] = value;
    }
  });

  const exchange = response();
  await firebaseExchange({ headers: { authorization: 'Bearer some.id.token' }, body: {} }, exchange);
  assert.equal(exchange.statusCode, 503);
  assert.equal(exchange.body.code, 'FIREBASE_ADMIN_CONFIGURATION_ERROR');

  t.mock.method(db, 'findUserById', async () => ({ ...storedUser }));
  const link = response();
  await linkFacebook({ user: { user_id: 'u-1' }, headers: { 'x-firebase-id-token': 'some.id.token' } }, link);
  assert.equal(link.statusCode, 503);
  assert.equal(link.body.code, 'FIREBASE_ADMIN_CONFIGURATION_ERROR');
});

test('the exported adminAuth forwards every Firebase Admin Auth method, initialized on first use', () => {
  const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const script = `
    const { adminAuth } = await import('./config/firebaseAdmin.js');
    const report = { createUser: typeof adminAuth.createUser, updateUser: typeof adminAuth.updateUser, getUser: typeof adminAuth.getUser };
    console.log(JSON.stringify(report));`;
  const run = (env) => execFileSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: backendDir, env: { ...process.env, GOOGLE_APPLICATION_CREDENTIALS: '', FIREBASE_CLIENT_EMAIL: '', FIREBASE_PRIVATE_KEY: '', ...env }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  // As in the emulator integration job: project ID plus FIREBASE_AUTH_EMULATOR_HOST.
  const output = run({ FIREBASE_PROJECT_ID: 'demo-project', FIREBASE_AUTH_EMULATOR_HOST: '127.0.0.1:9099' });
  assert.deepEqual(JSON.parse(output.trim().split('\n').pop()), { createUser: 'function', updateUser: 'function', getUser: 'function' });

  // With malformed credentials the import still succeeds; using the Admin API reports a configuration error.
  assert.throws(() => run({ ...MALFORMED_KEY_ENV }), (error) => /invalid-credential|credentials are invalid/i.test(String(error.stderr)));
});
