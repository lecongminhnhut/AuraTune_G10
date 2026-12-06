import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArtistTrackApi} from './artistTrackService.js';
test('metadata update sends explicit payload and reports server failure',async()=>{
 let call;const api=createArtistTrackApi({request:async(path,options)=>{call={path,options};return {ok:true,json:async()=>({success:true})};}});
 await api.updateMetadata('12',{title:'Test'});assert.equal(call.path,'/studio/me/tracks/12/metadata');assert.equal(call.options.method,'PUT');assert.deepEqual(JSON.parse(call.options.body),{title:'Test'});
 const failed=createArtistTrackApi({request:async()=>({ok:false,json:async()=>({success:false})})});await assert.rejects(failed.updateMetadata('12',{title:'Test'}));
});
test('owned albums rejects incomplete or invalid responses',async()=>{
 const api=createArtistTrackApi({request:async()=>({ok:true,json:async()=>({success:true,data:{artistId:'7',complete:true,albums:[{id:'2',title:'Own'}]}})})});
 assert.deepEqual(await api.albums(),{artistId:'7',albums:[{id:'2',title:'Own'}]});
 const bad=createArtistTrackApi({request:async()=>({ok:true,json:async()=>({success:true,data:{artistId:'7',complete:false,albums:[]}})})});await assert.rejects(bad.albums());
});
