import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createArtistUploadRepository} from '../repositories/artistUploadRepository.js';
test('upload repository maps authorized operations to RPCs and rejects unsafe errors',async()=>{
  const calls=[];const repo=createArtistUploadRepository({getClient:async()=>({async rpc(name,args){calls.push({name,args});if(name==='artist_upload_reserve')return {data:{status:'acquired',objectId:'auratune/managed/11111111-1111-4111-8111-111111111111',token:{worker:'22222222-2222-4222-8222-222222222222',fence:'1'}}};if(name==='artist_upload_finalize')return {data:'42'};return {error:{code:'P0401',message:'secret'}};}})});
  const actor={userId:'u',sessionId:'s',device:null};const input={actor,operationId:'11111111-1111-4111-8111-111111111111',fingerprint:'a'.repeat(64),albumId:null};
  const result=await repo.reserve(input);assert.equal(result.status,'acquired');assert.equal(calls[0].args.p_user_id,'u');
  assert.equal(await repo.finalize({...input,token:result.token,declaration:{}}),'42');assert.equal(calls[1].args.p_fence,'1');assert.equal(calls[1].args.p_worker_id,result.token.worker);
  await assert.rejects(repo.lookup(input),error=>error.status===401 && !error.message.includes('secret'));
});
