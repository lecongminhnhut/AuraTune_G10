import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
import {createStudioUploadService} from '../services/studioUploadService.js';
import {createStudioRouter} from '../routes/studioRoutes.js';

test('injected upload HTTP path reconciles a lost commit response and avoids duplicate uploads',async()=>{
  let stored=null,uploads=0,fingerprint;const repository={
    async reserve(input){if(fingerprint && input.fingerprint!==fingerprint)throw Object.assign(Error('conflict'),{status:409});fingerprint=input.fingerprint;return stored?{status:'committed',songId:stored}:{status:'acquired',token:1,objectId:'fixture/object'};},
    async finalize({declaration}){assert.equal(declaration.albumId,null);stored='42';throw Error('response lost');},
    async lookup(){return {status:'committed',songId:stored};}
  };
  const service=createStudioUploadService({repository,provider:{async upload(){uploads++;}},validateAudio:async()=>{}});
  const app=express();app.use('/studio',createStudioRouter({}, {uploadService:service}));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
  try {
    const url=`http://127.0.0.1:${server.address().port}/studio/me/tracks`;const token=jwt.sign({user_id:'artist',session_id:'s'},JWT_SECRET,{expiresIn:'1h'});
    const form=()=>{const f=new FormData();f.set('operationId','11111111-1111-4111-8111-111111111111');f.set('metadata',JSON.stringify({title:'Song',genre:'indie',duration:'3:45',albumId:null,rights:{confirmed:true,type:'self_owned',attributionRequired:false}}));f.set('file',new Blob(['synthetic']),'song.mp3');return f;};
    assert.equal((await fetch(url,{method:'POST',body:form()})).status,401);
    for(let i=0;i<2;i++){const response=await fetch(url,{method:'POST',headers:{Authorization:`Bearer ${token}`},body:form()});assert.equal(response.status,200);assert.equal((await response.json()).data.songId,'42');}
    assert.equal(uploads,1);
  }finally{await new Promise(resolve=>server.close(resolve));}
});

test('invalid rights, provider failure and unknown commit do not delete media',async()=>{
  const base={actor:{userId:'u'},operationId:'11111111-1111-4111-8111-111111111111',metadata:{title:'Song',genre:'indie',duration:'3:45',rights:{confirmed:true,type:'self_owned',attributionRequired:false}},audio:Buffer.from('fixture')};
  let uploads=0,cleanup=0;const provider={async upload(){uploads++;},async remove(){cleanup++;}};
  const repository={async reserve(){return {status:'acquired',objectId:'fixture/object',token:1};},async finalize(){throw Error('uncertain commit');},async lookup(){throw Error('database unavailable');}};
  const service=createStudioUploadService({repository,provider,validateAudio:async()=>{}});
  await assert.rejects(service.upload({...base,metadata:{...base.metadata,rights:{...base.metadata.rights,confirmed:false}}}),TypeError);assert.equal(uploads,0);
  await assert.rejects(service.upload(base),/uncertain commit/);assert.equal(uploads,1);assert.equal(cleanup,0);
  const fail=createStudioUploadService({repository,provider:{async upload(){throw Error('provider unavailable');}},validateAudio:async()=>{}});
  await assert.rejects(fail.upload(base),/provider unavailable/);
});

test('provider failure reconciles a concurrently committed operation without deleting media',async()=>{
  let cleanup=0,finalizations=0;
  const repository={async reserve(){return {status:'acquired',objectId:'fixture/object',token:1};},async finalize(){finalizations++;},async lookup(){return {status:'committed',songId:'42'};}};
  const provider={async upload(){throw Error('response lost');},async remove(){cleanup++;}};
  const service=createStudioUploadService({repository,provider,validateAudio:async()=>{}});
  const result=await service.upload({actor:{userId:'u'},operationId:'11111111-1111-4111-8111-111111111111',metadata:{title:'Song',genre:'indie',duration:'3:45',rights:{confirmed:true,type:'self_owned',attributionRequired:false}},audio:Buffer.from('fixture')});
  assert.deepEqual(result,{songId:'42',replayed:true});assert.equal(finalizations,0);assert.equal(cleanup,0);
});
