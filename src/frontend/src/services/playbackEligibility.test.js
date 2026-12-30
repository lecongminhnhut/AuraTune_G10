import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkPlayNext, verifyPlaybackStart} from './playbackEligibility.js';
import {fetchSongMetadata} from './songApi.js';
test('each new catalog start rechecks current server eligibility, including replay with cached audio',async()=>{
  let active=true,calls=0;const lookup=async()=>{calls++;return {id:'2',is_active:active};};
  const track={id:'2',audioUrl:'fixture:cached'};assert.equal(await verifyPlaybackStart(track,lookup),true);active=false;assert.equal(await verifyPlaybackStart(track,lookup),false);assert.equal(calls,2);
});

test('playback eligibility retries a temporary server failure without requesting credits', async () => {
  let reads = 0;
  const data = await fetchSongMetadata('34', {
    playbackOnly: true,
    fetchImpl: async (url, options) => {
      assert.ok(url.endsWith('/songs/34?view=playback'));
      assert.equal(options.cache, 'no-store');
      if (++reads === 1) return { ok: false, status: 503 };
      return { ok: true, status: 200, json: async () => ({ success: true, data: { id: '34', is_active: true } }) };
    },
  });
  assert.equal(reads, 2);
  assert.deepEqual(data, { id: '34', is_active: true });
});
test('missing, wrong-target and failed eligibility reads fail closed without changing symbolic fixtures',async()=>{
  for(const lookup of [async()=>null,async()=>({id:'3',is_active:true}),async()=>{throw Error('outage');}])assert.equal(await verifyPlaybackStart({id:'2'},lookup),false);
  assert.equal(await verifyPlaybackStart({id:'fixture-symbolic'},async()=>{throw Error('must not call');}),true);
});

test('Play Next tells a withdrawn song from a missing answer and never waits longer than its limit (054-FR-008)', async () => {
  const reply = (status, data) => async () => ({ ok: status < 400, status, json: async () => ({ success: status < 400, data }) });
  const ask = (fetchImpl, options) => checkPlayNext({ id: '34' }, { fetchImpl, ...options });
  let request;
  assert.equal(await ask(async (url, options) => { request = { url, cache: options.cache }; return reply(200, { id: '34', is_active: true })(); }), 'available');
  assert.ok(request.url.endsWith('/songs/34?view=playback'));
  assert.equal(request.cache, 'no-store');
  for (const [status, data, expected] of [
    [200, { id: '34', is_active: false }, 'unavailable'], [404, null, 'unavailable'], [410, null, 'unavailable'],
    [200, { id: '35', is_active: true }, 'unconfirmed'], [200, null, 'unconfirmed'], [429, null, 'unconfirmed'], [503, null, 'unconfirmed'],
  ]) assert.equal(await ask(reply(status, data)), expected, `${status} ${JSON.stringify(data)}`);
  assert.equal(await ask(async () => { throw Error('offline'); }), 'unconfirmed');
  // The limit covers a server that accepts the request and never answers.
  const silent = (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  const keepAlive = setInterval(() => {}, 1000);
  try { assert.equal(await ask(silent, { timeoutMs: 20 }), 'unconfirmed'); } finally { clearInterval(keepAlive); }
  assert.equal(await checkPlayNext({ id: 'fixture-symbolic' }, { fetchImpl: () => { throw Error('must not call'); } }), 'available');
});
