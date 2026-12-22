import assert from 'node:assert/strict';
import { test } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import UserAvatar, { AvatarView } from '../../src/components/common/UserAvatar.jsx';
import { DisplayNameEditor } from '../../src/pages/Settings/AccountSettings.jsx';
import { usableAvatarUrl, userInitial, validateDisplayName } from '../../src/utils/profile.js';
import { getFirebaseAuthErrorMessage, isOAuthPopupCancellation } from '../../src/pages/Auth/authErrorMessages.js';
import { authApi, configureAuthContext } from '../../src/services/sessionApiClient.js';

const GOOGLE_PHOTO = 'https://lh3.googleusercontent.com/a/photo=s96-c';

test('display names are trimmed, whitespace-collapsed and length-checked', () => {
  assert.deepEqual(validateDisplayName('  Lê   Công  '), { ok: true, displayName: 'Lê Công' });
  assert.equal(validateDisplayName('   ').ok, false);
  assert.equal(validateDisplayName('').ok, false);
  assert.equal(validateDisplayName(null).ok, false);
  assert.equal(validateDisplayName('a'.repeat(50)).ok, true);
  assert.equal(validateDisplayName('a'.repeat(51)).ok, false);
  assert.equal(validateDisplayName('bad\u0007name').ok, false);
});

test('initials and avatar URLs are derived safely', () => {
  assert.equal(userInitial('lê công'), 'L');
  assert.equal(userInitial('  ánh'), 'Á');
  assert.equal(userInitial(''), 'U');
  assert.equal(userInitial(undefined), 'U');
  assert.equal(usableAvatarUrl(` ${GOOGLE_PHOTO} `), GOOGLE_PHOTO);
  assert.equal(usableAvatarUrl('javascript:alert(1)'), null);
  assert.equal(usableAvatarUrl(''), null);
});

test('avatar shows the profile photo without sending a referrer', () => {
  const html = renderToStaticMarkup(<UserAvatar name="Lê Công" avatarUrl={GOOGLE_PHOTO} className="h-9 w-9" />);
  assert.match(html, /<img/);
  assert.match(html, /src="https:\/\/lh3\.googleusercontent\.com\/a\/photo=s96-c"/);
  assert.match(html, /referrerPolicy="no-referrer"/i);
  // The name is announced by the surrounding control, never as broken-image alt text.
  assert.match(html, /alt=""/);
  assert.doesNotMatch(html, /alt="Lê Công"/);
});

test('avatar falls back to the initial when the photo is missing, invalid or failed', () => {
  for (const html of [
    renderToStaticMarkup(<UserAvatar name="Lê Công" avatarUrl={null} />),
    renderToStaticMarkup(<UserAvatar name="Lê Công" avatarUrl="not a url" />),
    renderToStaticMarkup(<AvatarView name="Lê Công" avatarUrl={GOOGLE_PHOTO} failed />),
  ]) {
    assert.doesNotMatch(html, /<img/);
    assert.match(html, />L</);
  }
});

test('display name editor shows the name with an edit control, then an input when editing', () => {
  const idle = renderToStaticMarkup(<DisplayNameEditor displayName="Lê Công" onSave={async () => ({ ok: true })} />);
  assert.match(idle, /Lê Công/);
  assert.match(idle, /aria-label="Đổi tên hiển thị"/);
  assert.doesNotMatch(idle, /<input/);

  const editing = renderToStaticMarkup(<DisplayNameEditor displayName="Lê Công" onSave={async () => ({ ok: true })} initialEditing />);
  assert.match(editing, /<input[^>]*id="account-display-name"[^>]*value="Lê Công"/);
  assert.match(editing, />Lưu</);
  assert.match(editing, /aria-label="Hủy đổi tên"/);
});

test('updateMe sends a PATCH to /auth/me and returns the API user', async () => {
  const oldFetch = globalThis.fetch;
  const calls = [];
  try {
    configureAuthContext({ getAccessToken: () => 'access-token', getSessionIdentity: () => 'session' });
    globalThis.fetch = async (url, options) => {
      calls.push({ url, method: options.method, body: options.body, auth: options.headers.get('Authorization') });
      return new Response(JSON.stringify({ success: true, data: { id: 'u-1', display_name: 'Công Mới', avatar_url: GOOGLE_PHOTO } }), { status: 200 });
    };
    const user = await authApi.updateMe({ displayName: 'Công Mới' });
    assert.equal(user.display_name, 'Công Mới');
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/auth\/me$/);
    assert.equal(calls[0].method, 'PATCH');
    assert.deepEqual(JSON.parse(calls[0].body), { display_name: 'Công Mới' });
    assert.equal(calls[0].auth, 'Bearer access-token');

    globalThis.fetch = async () => new Response(JSON.stringify({ success: false, code: 'INVALID_DISPLAY_NAME', message: 'Tên hiển thị không được để trống.' }), { status: 400 });
    await assert.rejects(authApi.updateMe({ displayName: '' }), (error) => error.status === 400 && error.code === 'INVALID_DISPLAY_NAME' && /không được để trống/.test(error.message));
  } finally {
    globalThis.fetch = oldFetch;
    configureAuthContext({});
  }
});

test('firebase exchange keeps the HTTP status when the backend answers with non-JSON', async () => {
  const oldFetch = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('<html>Bad gateway</html>', { status: 502 });
    await assert.rejects(authApi.firebaseExchange('id-token'), (error) => error.status === 502);
  } finally {
    globalThis.fetch = oldFetch;
  }
});

test('Google sign-in failures get a specific message instead of the generic one', () => {
  const generic = /^Đăng nhập Google thất bại\. Hãy kiểm tra/;
  const unreachable = getFirebaseAuthErrorMessage({ name: 'TypeError', message: 'Failed to fetch', code: null, status: null });
  assert.match(unreachable, /Không thể kết nối tới máy chủ AuraTune/);
  // Older callers dropped the error name; the fetch text alone still identifies it.
  assert.match(getFirebaseAuthErrorMessage({ message: 'Failed to fetch' }), /Không thể kết nối tới máy chủ AuraTune/);
  assert.match(getFirebaseAuthErrorMessage({ code: 'auth/configuration-not-found' }), /Sign-in method/);
  assert.match(getFirebaseAuthErrorMessage({ code: 'auth/unauthorized-domain' }), /Authorized domains/);
  assert.match(getFirebaseAuthErrorMessage({ code: 'FIREBASE_ADMIN_CONFIGURATION_ERROR', status: 503 }), /FIREBASE_PROJECT_ID/);
  assert.match(getFirebaseAuthErrorMessage({ status: 502 }), /Máy chủ đăng nhập AuraTune đang gặp lỗi/);
  for (const error of [
    { name: 'TypeError' },
    { code: 'auth/configuration-not-found' },
    { code: 'auth/invalid-credential' },
    { code: 'auth/admin-restricted-operation' },
    { code: 'FIREBASE_ADMIN_CONFIGURATION_ERROR' },
  ]) {
    assert.doesNotMatch(getFirebaseAuthErrorMessage(error), generic, JSON.stringify(error));
  }
  // Anything still unknown names its code so the next report is diagnosable.
  assert.match(getFirebaseAuthErrorMessage({ code: 'auth/something-new' }), /\(auth\/something-new\)/);
  assert.match(getFirebaseAuthErrorMessage({ status: 409 }), /\(HTTP 409\)/);
});

test('closing or cancelling the provider popup is silent', () => {
  assert.equal(isOAuthPopupCancellation({ code: 'auth/popup-closed-by-user' }), true);
  assert.equal(isOAuthPopupCancellation({ code: 'auth/user-cancelled' }), true);
  assert.equal(isOAuthPopupCancellation({ code: 'auth/popup-blocked' }), false);
});
