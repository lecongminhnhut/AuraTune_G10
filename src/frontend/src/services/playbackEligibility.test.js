import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyPlaybackStart} from './playbackEligibility.js';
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
