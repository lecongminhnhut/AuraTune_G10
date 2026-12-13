import assert from 'node:assert/strict';
import { test } from 'node:test';
import { apiFetch, authApi, configureAuthContext } from './sessionApiClient.js';

test('refresh cannot replay an A mutation with B credentials or after logout',async()=>{
  const oldFetch=globalThis.fetch;
  try {
    for(const replacement of ['B','A-new-session',null]) {
      let origin='A'; let resolveRefresh; const sent=[];
      configureAuthContext({getAccessToken:()=>origin, getSessionIdentity:()=>origin,
        refreshSession:()=>new Promise(resolve=>{resolveRefresh=resolve;})});
      globalThis.fetch=async(url,options)=>{sent.push(options.headers.get('Authorization'));return new Response('{}',{status:401});};
      const request=apiFetch('/artists/2/follow',{method:'PUT'});
      await new Promise(resolve=>setTimeout(resolve,0));
      origin=replacement; resolveRefresh({ok:true,accessToken:replacement});
      await assert.rejects(request,e=>e.name==='AbortError');
      assert.deepEqual(sent,['Bearer A']);
    }
  } finally {globalThis.fetch=oldFetch;configureAuthContext({});}
});
test('one refresh for same origin may replay; 500 mutations are not replayed',async()=>{
  const oldFetch=globalThis.fetch;
  try {
    let count=0;let refreshes=0;
    configureAuthContext({getAccessToken:()=> 'old',getSessionIdentity:()=> 'same-session',refreshSession:async()=>{refreshes++;return {ok:true,accessToken:'renewed'};}});
    globalThis.fetch=async()=>new Response('{}',{status:++count===1?401:200});
    assert.equal((await apiFetch('/artists/2/follow',{method:'PUT'})).status,200);
    assert.equal(refreshes,1);assert.equal(count,2);
    count=0;globalThis.fetch=async()=>{count++;return new Response('{}',{status:500});};
    assert.equal((await apiFetch('/artists/2/follow',{method:'PUT'})).status,500);assert.equal(count,1);
  } finally {globalThis.fetch=oldFetch;configureAuthContext({});}
});

test('concurrent requests share one retry after a refresh-token rotation conflict', async () => {
  const oldFetch = globalThis.fetch;
  try {
    let fetches = 0;
    let refreshes = 0;
    let revoked = 0;
    configureAuthContext({
      getAccessToken: () => 'old',
      getSessionIdentity: () => 'same-session',
      refreshSession: async () => ++refreshes === 1
        ? { ok: false, code: 'SESSION_REFRESH_CONFLICT' }
        : { ok: true, accessToken: 'new' },
      onSessionRevoked: () => { revoked += 1; },
    });
    globalThis.fetch = async (_url, options) => {
      fetches += 1;
      return new Response('{}', { status: options.headers.get('Authorization') === 'Bearer new' ? 200 : 401 });
    };

    const requests = Array.from({ length: 4 }, () => apiFetch('/users/me/history', { method: 'GET' }));
    const responses = await Promise.all(requests);
    assert.ok(responses.every(response => response.status === 200));
    assert.equal(refreshes, 2);
    assert.equal(fetches, 8);
    assert.equal(revoked, 0);
  } finally {
    globalThis.fetch = oldFetch;
    configureAuthContext({});
  }
});

test('restoring a cookie session retries a conflict once and stops on a second conflict', async () => {
  const oldFetch = globalThis.fetch;
  const conflict = { status: 'error', code: 'SESSION_REFRESH_CONFLICT' };
  const success = { status: 'success', data: { access_token: 'restored' } };
  const replies = [conflict, success, conflict, conflict];
  let requests = 0;
  try {
    configureAuthContext({});
    globalThis.fetch = async (url, options) => {
      assert.ok(url.endsWith('/auth/refresh'));
      assert.equal(options.credentials, 'include');
      const reply = replies[requests++];
      return new Response(JSON.stringify(reply), { status: reply === success ? 200 : 401 });
    };

    assert.deepEqual(await authApi.restoreSession(), success);
    assert.equal(requests, 2);
    assert.deepEqual(await authApi.restoreSession(), conflict);
    assert.equal(requests, 4);
  } finally {
    globalThis.fetch = oldFetch;
    configureAuthContext({});
  }
});

test('aborting one request does not cancel another request waiting on the shared refresh retry', async () => {
  const oldFetch = globalThis.fetch;
  const retryStarted = Promise.withResolvers();
  const retry = Promise.withResolvers();
  const controller = new AbortController();
  let refreshes = 0;
  try {
    configureAuthContext({
      getAccessToken: () => 'old',
      getSessionIdentity: () => 'same-session',
      refreshSession: async () => {
        if (++refreshes === 1) return { ok: false, code: 'SESSION_REFRESH_CONFLICT' };
        retryStarted.resolve();
        return retry.promise;
      },
    });
    globalThis.fetch = async (_url, options) =>
      new Response('{}', { status: options.headers.get('Authorization') === 'Bearer new' ? 200 : 401 });
    const aborted = assert.rejects(apiFetch('/users/me/history', { signal: controller.signal }), { name: 'AbortError' });
    const remaining = apiFetch('/users/me/playlists');
    await retryStarted.promise;
    controller.abort();
    retry.resolve({ ok: true, accessToken: 'new' });
    await aborted;
    assert.equal((await remaining).status, 200);
    assert.equal(refreshes, 2);
  } finally {
    globalThis.fetch = oldFetch;
    configureAuthContext({});
  }
});
