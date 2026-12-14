import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createAdminSongApi} from './adminSongApi.js';
const song={id:'9007199254740993',title:'Fixture',artistId:'7',artistName:'Artist',managementArtistId:'7',artistVisibility:'public',artistPreference:'active',adminRestricted:false,moderationReason:null,uploadedAt:null,rights:null};
test('moderation API sends fixed-page filters and projects rights without provider internals',async()=>{
  const api=createAdminSongApi({request:async(path,options)=>{
    assert.equal(path,'/admin/songs?page=2&q=Fixture&restricted=false');assert.equal(options.cache,'no-store');
    return Response.json({success:true,data:{songs:[{...song,provider_object_id:'private',rights:{type:'licensed',source:'declared',permission:'license',attributionRequired:false,providerKey:'private'}}],page:2,page_size:20,has_more:false}});
  }});
  const result=await api.list({q:' Fixture ',restricted:'false',page:2});assert.equal(result.songs[0].id,song.id);assert.doesNotMatch(JSON.stringify(result),/provider|private/);
});
test('moderation writes cannot auto-replay; malformed or failed acknowledgement remains uncertain',async()=>{
  const api=createAdminSongApi({request:async(path,options)=>{assert.equal(options.retryUnauthorized,false);assert.deepEqual(JSON.parse(options.body),{action:'restore'});return Response.json({success:true,data:{id:song.id,changed:true,adminRestricted:false}});}});
  assert.equal((await api.moderate(song.id,'restore')).changed,true);
  await assert.rejects(createAdminSongApi({request:async()=>{throw Error('offline');}}).moderate(song.id,'restrict','reason'),error=>error.uncertain);
  await assert.rejects(createAdminSongApi({request:async()=>Response.json({error:{code:'FORBIDDEN'}},{status:403})}).list(),error=>error.denied);
});
