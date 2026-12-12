import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {createStudioDatabase} from './fixtures/studioDatabase.mjs';
import express from 'express';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
import {createArtistTrackRepository} from '../repositories/artistTrackRepository.js';
import {createStudioRouter} from '../routes/studioRoutes.js';

test('lifecycle SQL enforces ownership and session, preserves restrictions, counts, legacy and rollback',async()=>{
  const db=await createStudioDatabase();
  try {
    await db.exec(await readFile(new URL('../../database/migrations/013_artist_studio_lifecycle.sql',import.meta.url),'utf8'));
    const call=(id,action,preference,actor='account-a',session='session-a')=>db.query('SELECT artist_studio_lifecycle($1,$2,NULL,$3,$4,$5)',[actor,session,id,action,preference]);
    const rows=async()=> (await db.query('SELECT song_id::text,title,artist_preference,admin_restricted,deleted_at,total_plays,audio_url FROM songs ORDER BY song_id')).rows;
    const original=await rows();const owned=original.find(x=>x.title==='Owned active');const foreign=original.find(x=>x.title==='Other private');const legacy=original.find(x=>x.title==='Legacy unreviewed');
    await assert.rejects(call(foreign.song_id,'visibility','active'),{code:'P0404'});
    await assert.rejects(call(legacy.song_id,'delete',null),{code:'P0404'});
    await assert.rejects(call(owned.song_id,'visibility',null),{code:'22023'});
    await db.exec("UPDATE user_sessions SET is_revoked=true WHERE session_id='session-a'");await assert.rejects(call(owned.song_id,'delete',null),{code:'P0401'});
    await db.exec("UPDATE user_sessions SET is_revoked=false WHERE session_id='session-a'; UPDATE users SET is_banned=true WHERE user_id='account-a'");await assert.rejects(call(owned.song_id,'delete',null),{code:'P0403'});
    await db.exec("UPDATE users SET is_banned=false WHERE user_id='account-a'; UPDATE songs SET admin_restricted=true WHERE title='Owned active'");
    await call(owned.song_id,'visibility','hidden');await call(owned.song_id,'visibility','active');
    let item=(await rows()).find(x=>x.song_id===owned.song_id);assert.equal(item.artist_preference,'active');assert.equal(item.admin_restricted,true);
    await db.exec('BEGIN');await call(owned.song_id,'delete',null);await db.exec('ROLLBACK');assert.equal((await rows()).find(x=>x.song_id===owned.song_id).deleted_at,null);
    await call(owned.song_id,'delete',null);item=(await rows()).find(x=>x.song_id===owned.song_id);assert.ok(item.deleted_at);assert.equal(item.total_plays,owned.total_plays);assert.equal(item.audio_url,owned.audio_url);
    await assert.rejects(call(owned.song_id,'visibility','active'),{code:'P0404'});await assert.rejects(call(owned.song_id,'delete',null),{code:'P0404'});
    assert.deepEqual((await rows()).find(x=>x.song_id===legacy.song_id),legacy);
  } finally {await db.close();}
});

test('lifecycle HTTP API is gated, authenticated and reaches transaction-bound SQL',async()=>{
  const db=await createStudioDatabase();let server;
  try {
    await db.exec(await readFile(new URL('../../database/migrations/013_artist_studio_lifecycle.sql',import.meta.url),'utf8'));
    const client={rpc:async(_name,a)=>{try{await db.query('SELECT artist_studio_lifecycle($1,$2,$3,$4,$5,$6)',[a.p_user_id,a.p_session_id,a.p_device,a.p_song_id,a.p_action,a.p_preference]);return {error:null};}catch(e){return {error:{code:e.code}};}}};
    const repo=createArtistTrackRepository({getClient:async()=>client});const app=express();app.use(express.json());app.use('/enabled',createStudioRouter(repo,{lifecycleEnabled:true}));app.use('/disabled',createStudioRouter(repo,{lifecycleEnabled:false}));
    server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));const base=`http://127.0.0.1:${server.address().port}`;
    const id=(await db.query("SELECT song_id::text id FROM songs WHERE title='Owned active'")).rows[0].id;
    const token=jwt.sign({user_id:'account-a',session_id:'session-a'},JWT_SECRET,{expiresIn:'1h'});
    const send=(path,body,auth=true)=>fetch(base+path,{method:'PUT',headers:{'Content-Type':'application/json',...(auth?{Authorization:`Bearer ${token}`}:{})},body:JSON.stringify(body)});
    assert.equal((await send('/enabled/me/tracks/'+id+'/visibility',{artistPreference:'hidden'},false)).status,401);
    assert.equal((await send('/disabled/me/tracks/'+id+'/visibility',{artistPreference:'hidden'})).status,503);
    assert.equal((await send('/enabled/me/tracks/'+id+'/visibility',{artistPreference:'hidden',admin_restricted:false})).status,400);
    assert.equal((await send('/enabled/me/tracks/'+id+'/visibility',{artistPreference:'hidden'})).status,200);
    assert.equal((await db.query('SELECT artist_preference FROM songs WHERE song_id=$1',[id])).rows[0].artist_preference,'hidden');
  } finally {if(server)await new Promise(resolve=>server.close(resolve));await db.close();}
});

test('the environment flag cannot enable lifecycle routes in production',async()=>{
  const previousNodeEnv=process.env.NODE_ENV,previousFlag=process.env.STUDIO_LIFECYCLE_ENABLED;
  process.env.NODE_ENV='production';process.env.STUDIO_LIFECYCLE_ENABLED='true';
  let server;
  try {
    const app=express();app.use(express.json());app.use(createStudioRouter({}));
    server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
    const token=jwt.sign({user_id:'account-a',session_id:'session-a'},JWT_SECRET,{expiresIn:'1h'});
    const response=await fetch(`http://127.0.0.1:${server.address().port}/me/tracks/1/visibility`,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({artistPreference:'hidden'})});
    assert.equal(response.status,503);
    const metadata=await fetch(`http://127.0.0.1:${server.address().port}/me/tracks/1/metadata`,{method:'PUT',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify({title:'Test'})});
    assert.equal(metadata.status,503);
  } finally {
    if(server)await new Promise(resolve=>server.close(resolve));
    if(previousNodeEnv===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=previousNodeEnv;
    if(previousFlag===undefined)delete process.env.STUDIO_LIFECYCLE_ENABLED;else process.env.STUDIO_LIFECYCLE_ENABLED=previousFlag;
  }
});
