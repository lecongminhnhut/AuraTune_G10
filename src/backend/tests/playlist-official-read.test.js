import test from 'node:test';
import assert from 'node:assert/strict';

// Keep every storage call local, including deployments without Supabase credentials.
process.env.SUPABASE_URL='https://local-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY='local-test-key';
const {supabase}=await import('../../database/supabaseClient.js');
const {playlistRepository:repo}=await import('../repositories/playlistRepository.js');
const service=await import('../services/playlistService.js');

test('official public playlist is readable while private reads and mutations remain blocked',async()=>{
  let row={id:'7',title:'Official playlist',is_official:true,status:'Public',user_id_creator:null};
  const originals={findById:repo.findById,getSongs:repo.getSongs,from:supabase.from};
  try {
    repo.findById=async()=>row;
    repo.getSongs=async()=>[{song_id:'9007199254740993',title:'Public song',duration:10}];
    supabase.from=()=>({select:()=>({eq:async()=>({data:[],error:null})})});
    const playlist=await service.getPlaylist('7');
    assert.equal(playlist.title,'Official playlist');
    assert.deepEqual(playlist.trackIds,['9007199254740993']);
    await assert.rejects(service.updatePlaylist('7','owner',{title:'Changed'}),{status:404});
    await assert.rejects(service.deletePlaylist('7','owner'),{status:404});
    await assert.rejects(service.authorizeTrackEdit('7','owner'),{status:404});
    row={...row,status:'Private',user_id_creator:'owner'};
    await assert.rejects(service.getPlaylist('7','owner'),{status:404});
    await assert.rejects(service.getPlaylist('7'),{status:404});
  } finally {repo.findById=originals.findById;repo.getSongs=originals.getSongs;supabase.from=originals.from;}
});
