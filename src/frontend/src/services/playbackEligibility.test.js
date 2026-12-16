import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifyPlaybackStart} from './playbackEligibility.js';
test('each new catalog start rechecks current server eligibility, including replay with cached audio',async()=>{
  let active=true,calls=0;const lookup=async()=>{calls++;return {id:'2',is_active:active};};
  const track={id:'2',audioUrl:'fixture:cached'};assert.equal(await verifyPlaybackStart(track,lookup),true);active=false;assert.equal(await verifyPlaybackStart(track,lookup),false);assert.equal(calls,2);
});
test('missing, wrong-target and failed eligibility reads fail closed without changing symbolic fixtures',async()=>{
  for(const lookup of [async()=>null,async()=>({id:'3',is_active:true}),async()=>{throw Error('outage');}])assert.equal(await verifyPlaybackStart({id:'2'},lookup),false);
  assert.equal(await verifyPlaybackStart({id:'fixture-symbolic'},async()=>{throw Error('must not call');}),true);
});
