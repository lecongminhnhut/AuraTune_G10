import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createAdminSongDatabase} from './fixtures/adminSongDatabase.mjs';
import {createAdminStatsRepository} from '../repositories/adminStatsRepository.js';
import express from 'express';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
import {createAdminStatsRouter} from '../routes/adminStatsRoutes.js';
const migration=await readFile(new URL('../../database/migrations/019_admin_platform_statistics.sql',import.meta.url),'utf8');
test('SQL full aggregates, lifecycle retention, partial failures, zero, authorization and grants',async()=>{
 const db=await createAdminSongDatabase();
 try {
  await db.exec(migration);
  const read=async(user='admin',session='s-admin')=>(await db.query('SELECT admin_platform_stats($1,$2,$3) result',[user,session,'fixture-browser'])).rows[0].result.metrics;
  let result=await read();assert.equal(result.users.value,'4');assert.equal(result.artists.value,'2');assert.equal(result.plays.value,'1');assert.equal(result.tracks.status,'unavailable');assert.ok(Date.parse(result.users.calculatedAt));
  await db.exec("INSERT INTO listening_history(history_id,user_id,song_id) SELECT n,'owner',2 FROM generate_series(2,1501) n;UPDATE songs SET deleted_at=now(),admin_restricted=true WHERE song_id=2;UPDATE users SET is_banned=true WHERE user_id='owner'");
  result=await read();assert.equal(result.plays.value,'1501');assert.equal(result.users.value,'4');assert.equal(result.artists.value,'1');
  for(const [user,session] of [['listener','s-listener'],['other','s-other'],['admin','missing']])await assert.rejects(read(user,session));
  await db.exec("UPDATE user_sessions SET is_revoked=true WHERE session_id='s-admin'");await assert.rejects(read());
  await db.exec("DELETE FROM user_sessions WHERE session_id='s-admin';INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at,device_info) VALUES('s-admin','internal-admin','replacement',now()+interval '1 day',now()+interval '1 day','fixture-browser')");
  await db.exec('ALTER TABLE listening_history RENAME TO unavailable_history');result=await read();assert.equal(result.plays.value,null);assert.equal(result.users.value,'4');await db.exec('ALTER TABLE unavailable_history RENAME TO listening_history');
  await db.exec('UPDATE listening_history SET user_id=NULL WHERE history_id=1');assert.equal((await read()).plays.status,'unavailable');
  await db.exec('DELETE FROM listening_history');assert.equal((await read()).plays.value,'0');
  assert.equal((await db.query("SELECT 9007199254740993::bigint::text n")).rows[0].n,'9007199254740993');
  for(const role of ['anon','authenticated'])assert.equal((await db.query("SELECT has_function_privilege($1,'admin_platform_stats(text,text,text)','EXECUTE') allowed",[role])).rows[0].allowed,false);
 }finally{await db.close();}
});
test('repository fails closed and maps database authority without exposing diagnostics',async()=>{
 for(const [code,status] of [['P0401',401],['P0403',403],['P0405',403],['XX000',500]]) {
  const repo=createAdminStatsRepository({getClient:async()=>({rpc:async()=>({error:{code,message:'private'}})})});
  await assert.rejects(repo.read({}),e=>e.status===status&&!e.message.includes('private'));
 }
});
test('HTTP endpoint denies anonymous, invalid, expired, sessionless and non-Admin credentials',async()=>{
 const db=await createAdminSongDatabase();let server;
 try {
  await db.exec(migration);
  const repo=createAdminStatsRepository({getClient:async()=>({rpc:async(_name,args)=>{
   try{return {data:(await db.query('SELECT admin_platform_stats($1,$2,$3) result',[args.p_user_id,args.p_session_id,args.p_device])).rows[0].result};}catch(e){return {error:{code:e.code}};}
  }})});
  const app=express();app.use(express.json());app.use('/api/v1/admin/stats',createAdminStatsRouter(repo));server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
  const token=(user,session,expired=false)=>jwt.sign({user_id:user,...(session?{session_id:session}:{}),role:'admin'},JWT_SECRET,{expiresIn:expired?-1:3600});
  const request=(auth,query='')=>fetch(`http://127.0.0.1:${server.address().port}/api/v1/admin/stats`+query,{headers:{'user-agent':'fixture-browser',...(auth?{authorization:'Bearer '+auth}:{})}});
  for(const auth of [null,'invalid',token('admin',null),token('admin','missing'),token('admin','s-admin',true)])assert.equal((await request(auth)).status,401);
  for(const user of ['listener','owner'])assert.equal((await request(token(user,'s-'+user))).status,403);
  assert.equal((await request(token('admin','s-admin'),'?page=1')).status,400);
  const response=await request(token('admin','s-admin'));assert.equal(response.status,200);assert.match(response.headers.get('cache-control'),/no-store/);
  assert.doesNotMatch(JSON.stringify(await response.json()),/internal-admin|fixture-browser|refresh_token|email|password/);
 }finally{if(server)await new Promise(r=>server.close(r));await db.close();}
});
