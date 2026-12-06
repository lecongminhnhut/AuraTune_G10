import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArtistTrackApi} from './artistTrackService.js';
test('lifecycle requests send explicit desired state and surface errors',async()=>{
  const calls=[];const api=createArtistTrackApi({request:async(path,options)=>{calls.push({path,options});return {ok:true,json:async()=>({success:true})};}});
  await api.lifecycle('12','hidden');await api.lifecycle('12','active');await api.lifecycle('12',null);
  assert.equal(calls[0].path,'/studio/me/tracks/12/visibility');assert.deepEqual(JSON.parse(calls[0].options.body),{artistPreference:'hidden'});
  assert.deepEqual(JSON.parse(calls[1].options.body),{artistPreference:'active'});assert.equal(calls[2].options.method,'DELETE');
  await assert.rejects(api.lifecycle('12','toggle'));
  const failed=createArtistTrackApi({request:async()=>({ok:false,json:async()=>({success:false})})});await assert.rejects(failed.lifecycle('12','hidden'));
});
