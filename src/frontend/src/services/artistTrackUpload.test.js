import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArtistTrackApi} from './artistTrackService.js';
test('upload submits multipart metadata and surfaces backend failure',async()=>{
  let sent;const api=createArtistTrackApi({request:async(path,options)=>{sent={path,options};return {ok:true,json:async()=>({success:true,data:{songId:'42'}})};}});
  const file=new Blob(['fixture'],{type:'audio/mpeg'});const result=await api.upload({operationId:'operation',metadata:{title:'Track'},file});
  assert.equal(sent.path,'/studio/me/tracks');assert.equal(sent.options.method,'POST');assert.equal(sent.options.body.get('operationId'),'operation');assert.deepEqual(JSON.parse(sent.options.body.get('metadata')),{title:'Track'});assert.equal(result.songId,'42');
  await assert.rejects(createArtistTrackApi({request:async()=>({ok:false,json:async()=>({success:false})})}).upload({operationId:'operation',metadata:{},file}));
});
