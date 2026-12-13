import assert from 'node:assert/strict';
import { test } from 'node:test';
import { refreshSession } from '../controllers/authController.js';
import { db } from '../repositories/authRepository.js';
import { hashToken } from '../utils/authHelpers.js';

function refresh(token) {
  const res = {
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(_name, value) { this.replacement = value; },
    clearCookie() { this.cleared = true; },
  };
  return refreshSession({
    cookies: { auratune_refresh_token: token },
    headers: { 'user-agent': 'test-browser' },
  }, res);
}

test('a stale lookup leaves the current refresh cookie intact and permits one retry with it', async (t) => {
  const originalToken = 'fixture-refresh-token';
  const expiry = new Date(Date.now() + 60_000).toISOString();
  const session = {
    session_id: 'test-session',
    user_id: 'test-user',
    refresh_token_hash: hashToken(originalToken),
    previous_token_hash: null,
    expires_at: expiry,
    inactive_at: expiry,
    device_info: 'test-browser',
    is_revoked: false,
  };

  const lookupStarted = Promise.withResolvers();
  const releaseLookup = Promise.withResolvers();
  let firstLookup = true;
  t.mock.method(db, 'findSessionByTokenHash', async hash => {
    if (firstLookup) {
      firstLookup = false;
      lookupStarted.resolve();
      await releaseLookup.promise;
    }
    return hash === session.refresh_token_hash ? { ...session } : null;
  });
  t.mock.method(db, 'findSessionByPreviousTokenHash', async hash =>
    hash === session.previous_token_hash ? { ...session } : null);
  t.mock.method(db, 'findUserById', async () => ({ id: session.user_id, role: 'user' }));
  t.mock.method(db, 'getOAuthLinksForUser', async () => []);
  t.mock.method(db, 'rotateSessionToken', async (_id, hash, updates) => {
    if (hash !== session.refresh_token_hash || session.is_revoked) return null;
    Object.assign(session, updates);
    return { ...session };
  });

  const pending = refresh(originalToken);
  await lookupStarted.promise;
  try {
    const first = await refresh(originalToken);
    assert.equal(first.statusCode, 200);
    const second = await refresh(first.replacement);
    assert.equal(second.statusCode, 200);

    releaseLookup.resolve();
    const stale = await pending;
    assert.equal(stale.statusCode, 401);
    assert.equal(stale.body.code, 'SESSION_REFRESH_CONFLICT');
    assert.equal(stale.cleared, undefined);
    assert.equal(stale.replacement, undefined);

    const retry = await refresh(second.replacement);
    assert.equal(retry.statusCode, 200);

    session.is_revoked = true;
    const revoked = await refresh(retry.replacement);
    assert.equal(revoked.statusCode, 401);
    assert.equal(revoked.cleared, true);
    assert.equal(revoked.body.code, undefined);
  } finally {
    releaseLookup.resolve();
    await pending;
  }
});
