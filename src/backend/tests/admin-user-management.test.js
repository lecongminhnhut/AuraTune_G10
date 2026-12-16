import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import {createAdminUserDatabase,adminUserSqlClient} from './fixtures/adminUserDatabase.mjs';
import {createAdminUserRepository} from '../repositories/adminUserRepository.js';
import {createAdminUserRouter,adminUserTransportError} from '../routes/adminUserRoutes.js';
import {JWT_SECRET} from '../utils/authHelpers.js';
let db,server,base,repo;
const actor={userId:'admin',sessionId:'session-admin',device:'fixture-browser'};
const token=(user='admin',session='session-admin',extra={})=>jwt.sign({user_id:user,...(session?{session_id:session}:{}),role:'admin',...extra},JWT_SECRET,extra.exp?{}:{expiresIn:'1h'});
before(async()=>{
  db=await createAdminUserDatabase();repo=createAdminUserRepository({getClient:async()=>adminUserSqlClient(db)});
  const app=express();app.use(express.json());app.use('/api/v1/admin/users',createAdminUserRouter(repo));
  app.use(adminUserTransportError);
  server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}/api/v1/admin/users`;
});
after(async()=>{await new Promise(resolve=>server?.close(resolve));await db?.close();});
async function request(path='',{auth=token(),body,method='GET'}={}) {
  const response=await fetch(base+path,{method,headers:{'user-agent':'fixture-browser',...(auth?{authorization:'Bearer '+auth}:{}),'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,body:await response.json(),cache:response.headers.get('cache-control')};
}
test('only a current active database Admin receives directory data',async()=>{
  assert.equal((await request('',{auth:null})).status,401);
  for(const auth of ['invalid',token('admin',null),token('admin','missing'),token('missing','missing'),token('admin','session-admin',{exp:1})]) {
    assert.equal((await request('',{auth})).status,401);
  }
  for(const user of ['listener','unlinked','account-a']) {
    const auth=token(user,user==='account-a'?'session-a':'session-'+user);
    assert.equal((await request('',{auth})).status,403);
    for(const action of ['ban','unban'])assert.equal((await request('/page-01/'+action,{auth,method:'PUT',body:{}})).status,403);
  }
  await db.exec("UPDATE users SET role='user' WHERE user_id='admin'");assert.equal((await request()).status,403);
  await db.exec("UPDATE users SET role='admin',is_banned=true WHERE user_id='admin'");assert.equal((await request()).body.error.code,'USER_BANNED');
  await db.exec("UPDATE users SET is_banned=false WHERE user_id='admin';UPDATE user_sessions SET is_revoked=true WHERE session_id='session-admin'");assert.equal((await request()).status,401);
  // Reset fixture via a fresh session; revoked sessions cannot be resurrected.
  await db.exec("INSERT INTO user_sessions(session_id,user_id,expires_at,inactive_at,created_at) VALUES('replacement','legacy-admin',now()+interval '1 day',now()+interval '1 day',clock_timestamp());DELETE FROM user_sessions WHERE session_id='session-admin';UPDATE user_sessions SET session_id='session-admin' WHERE session_id='replacement'");
  await db.exec("UPDATE user_sessions SET expires_at=now()-interval '1 day' WHERE session_id='session-admin'");assert.equal((await request()).status,401);
  await db.exec("UPDATE user_sessions SET expires_at=now()+interval '1 day' WHERE session_id='session-admin'");
  assert.equal((await request()).status,200);
});
test('literal substring AND filters, deterministic 20-row pages and minimal projection',async()=>{
  const first=await request('?q=%20PAGE-%20&role=user&is_banned=false');assert.equal(first.status,200);assert.match(first.cache,/no-store/);
  assert.equal(first.body.data.users.length,20);assert.equal(first.body.data.has_more,true);assert.equal(first.body.data.users[0].user_id,'page-01');
  const second=await request('?q=page-&role=user&page=2');assert.equal(second.body.data.users.length,5);assert.equal(second.body.data.has_more,false);
  assert.equal(new Set([...first.body.data.users,...second.body.data.users].map(u=>u.user_id)).size,25);
  assert.equal((await request('?q=%25_')).body.data.users.length,1);
  assert.equal((await request('?q=missing')).body.data.users.length,0);
  assert.deepEqual(Object.keys(first.body.data.users[0]).sort(),['ban_reason','created_at','display_name','email','is_banned','role','user_id']);
  assert.equal(first.body.data.capabilities.change_role,false);
});
test('invalid queries, payloads, missing targets and Admin targets cannot mutate',async()=>{
  const malformed=await fetch(base+'/account-a/ban',{method:'PUT',headers:{authorization:'Bearer '+token(),'content-type':'application/json'},body:'{"reason":'});
  assert.equal(malformed.status,400);assert.equal((await malformed.json()).error.code,'VALIDATION_ERROR');
  for(const query of ['?role=listener','?is_banned=1','?page=0','?page=1&page=2','?q[a]=x','?size=100','?page=1000001'])assert.equal((await request(query)).status,400);
  for(const body of [{reason:' '},{reason:3},{role:'admin'},[],{reason:'x'.repeat(1001)}])assert.equal((await request('/account-a/ban',{method:'PUT',body})).status,400);
  for(const action of ['ban','unban'])assert.equal((await request('/admin/'+action,{method:'PUT',body:{}})).status,403);
  assert.equal((await request('/missing/ban',{method:'PUT',body:{}})).status,404);
  assert.equal((await request('/account-a/unban',{method:'PUT',body:{reason:'extra'}})).status,400);
});
test('migration revokes legacy banned sessions before an unban',async()=>{
  assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='session-b'")).rows[0].is_revoked,true);
  assert.equal((await request('/account-b/unban',{method:'PUT',body:{}})).status,200);
  assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='session-b'")).rows[0].is_revoked,true);
});
test('ban persists reason, revokes all sessions, repeats preserve reason, unban never revives; related data unchanged',async()=>{
  const before=(await db.query('SELECT (SELECT count(*) FROM user_follows_artist) follows,(SELECT count(*) FROM listening_history) history,(SELECT management_artist_id FROM songs WHERE song_id=2) owner,(SELECT user_id FROM artists WHERE artist_id=9007199254740993) artist')).rows;
  const result=await request('/account-a/ban',{method:'PUT',body:{reason:'  Fixture violation  '}});
  assert.equal(result.status,200);assert.equal(result.body.data.changed,true);assert.equal(result.body.data.user.ban_reason,'Fixture violation');
  assert.equal((await db.query("SELECT bool_and(is_revoked) revoked FROM user_sessions WHERE user_id='different-legacy-id-a'")).rows[0].revoked,true);
  const repeat=await request('/account-a/ban',{method:'PUT',body:{reason:'Different'}});assert.equal(repeat.body.data.changed,false);assert.equal(repeat.body.data.user.ban_reason,'Fixture violation');
  assert.equal((await request('/account-a/unban',{method:'PUT',body:{}})).body.data.user.ban_reason,null);
  assert.equal((await request('/account-a/unban',{method:'PUT',body:{}})).body.data.changed,false);
  await assert.rejects(db.exec("UPDATE user_sessions SET is_revoked=false WHERE session_id='session-a'"),/Revoked/);
  await assert.rejects(db.exec("INSERT INTO user_sessions(session_id,user_id,expires_at,inactive_at,created_at) VALUES('late','different-legacy-id-a',now()+interval '1 day',now()+interval '1 day','2020-01-01')"),/predates/);
  await db.exec("INSERT INTO user_sessions(session_id,user_id,expires_at,inactive_at,created_at) VALUES('fresh','different-legacy-id-a',now()+interval '1 day',now()+interval '1 day',clock_timestamp())");
  assert.equal((await request('',{auth:token('account-a','fresh')})).status,403);
  const after=(await db.query('SELECT (SELECT count(*) FROM user_follows_artist) follows,(SELECT count(*) FROM listening_history) history,(SELECT management_artist_id FROM songs WHERE song_id=2) owner,(SELECT user_id FROM artists WHERE artist_id=9007199254740993) artist')).rows;
  assert.deepEqual(after,before);
});
test('default reason, transaction rollback, concurrent calls and session writes respect ban state',async()=>{
  const result=await repo.setBan(actor,'listener',true,null);assert.equal(result.user.ban_reason,'Vi phạm tiêu chuẩn cộng đồng');
  await assert.rejects(db.exec("INSERT INTO user_sessions(session_id,user_id,expires_at,inactive_at,created_at) VALUES('blocked','legacy-listener',now()+interval '1 day',now()+interval '1 day',clock_timestamp())"),/banned/);
  await db.exec("BEGIN;SELECT admin_user_set_ban('admin','session-admin','fixture-browser','listener',false,NULL);ROLLBACK");
  assert.equal((await db.query("SELECT is_banned FROM users WHERE user_id='listener'")).rows[0].is_banned,true);
  const results=await Promise.all([repo.setBan(actor,'unlinked',true,'first'),repo.setBan(actor,'unlinked',true,'second')]);
  assert.deepEqual(results.map(r=>r.changed),[true,false]);assert.equal(results[1].user.ban_reason,'first');
});
test('browser roles cannot execute privileged functions, storage failure is safe',async()=>{
  for(const role of ['anon','authenticated']) {
    const result=await db.query("SELECT has_function_privilege($1,'public.admin_user_set_ban(text,text,text,text,boolean,text)','EXECUTE') allowed",[role]);assert.equal(result.rows[0].allowed,false);
  }
  assert.equal((await db.query("SELECT has_function_privilege('service_role','public.admin_user_list(text,text,text,text,text,boolean,integer)','EXECUTE') allowed")).rows[0].allowed,true);
  const failed=createAdminUserRepository({getClient:async()=>({rpc:async()=>({error:{code:'42P01',message:'private data'}})})});
  await assert.rejects(failed.list(actor,{}),error=>error.code==='INTERNAL_ERROR'&&!error.message.includes('private'));
});
test('session persistence failure rolls back the account, reason and revocation watermark',async()=>{
  await db.exec("CREATE FUNCTION fixture_revoke_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Fixture failure';END;$$;CREATE TRIGGER fixture_revoke_failure BEFORE UPDATE ON user_sessions FOR EACH ROW WHEN (NEW.session_id='fresh') EXECUTE FUNCTION fixture_revoke_failure()");
  await assert.rejects(repo.setBan(actor,'account-a',true,'Must roll back'),error=>error.code==='INTERNAL_ERROR');
  const user=(await db.query("SELECT is_banned,ban_reason FROM users WHERE user_id='account-a'")).rows[0];assert.deepEqual(user,{is_banned:false,ban_reason:null});
  assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='fresh'")).rows[0].is_revoked,false);
  await db.exec('DROP TRIGGER fixture_revoke_failure ON user_sessions;DROP FUNCTION fixture_revoke_failure()');
});
test('ambiguous cross-account legacy identifiers block migration instead of targeting the wrong account',async()=>{
  await assert.rejects(createAdminUserDatabase({beforeMigration:db=>db.exec("UPDATE users SET id='admin' WHERE user_id='page-02'")}),/collision/);
});
