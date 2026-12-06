import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadArtistSection} from './artistProfileService.js';

test('artist sections distinguish an empty successful result from unavailable and malformed results',async()=>{
  const response=(data,status=200)=>({ok:status===200,json:async()=>data});
  const good=async()=>response({success:true,error:null,data:[]});
  assert.deepEqual(await loadArtistSection('1','albums',{fetchImpl:good}),[]);
  assert.deepEqual(await loadArtistSection('1','playlists',{fetchImpl:async()=>response({success:true,error:null,data:[{id:'official-1',title:'Official',secret:'private'}]})}),[{id:'official-1',title:'Official'}]);
  const bad=async()=>response({success:false,error:{code:'UNAVAILABLE'},data:null},503);
  await assert.rejects(loadArtistSection('1','albums',{fetchImpl:bad}));
  await assert.rejects(loadArtistSection('1','songs',{fetchImpl:async()=>response({success:true,error:null,data:[{id:'1',title:'A'},{id:'1',title:'B'}]})}));
  await assert.rejects(loadArtistSection('1','unknown',{fetchImpl:good}));
});
