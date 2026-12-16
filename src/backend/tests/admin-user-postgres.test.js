// Opt-in independent-connection tests. Only this dedicated disposable container.
import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
const container=process.env.ADMIN_USER_PG_CONTAINER;
if(container&&container!=='auratune-admin-111-local')throw Error('Dedicated disposable container required');
function worker(sql,interactive=false) {
  const child=spawn('docker',['exec','-i',container,'psql','-X','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-f','-'],{stdio:['pipe','pipe','pipe']});
  let output='',errors='';child.stdout.on('data',data=>output+=data);child.stderr.on('data',data=>errors+=data);
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',code=>resolve({code,output:output.trim(),errors}));});
  child.stdin.write(sql+'\n');if(!interactive)child.stdin.end();
  return {done,commit:()=>child.stdin.end('COMMIT;\n'),async ready(){
    const end=Date.now()+10000;
    while(!output.includes('READY')){if(Date.now()>end)throw Error('Lock barrier unavailable');await new Promise(resolve=>setTimeout(resolve,20));}
  }};
}
async function query(sql){const result=await worker(sql).done;assert.equal(result.code,0,result.errors);return result.output;}
const ban=(value,reason='fixture')=>`SELECT admin_user_set_ban('admin','admin-session',NULL,'target',${value},'${reason}');`;
before(async()=>{
  if(!container)return;
  const auth=await readFile(new URL('../../database/migrations/001_auth_tables.sql',import.meta.url),'utf8');
  const admin=await readFile(new URL('../../database/migrations/017_admin_user_management.sql',import.meta.url),'utf8');
  await query(`DROP SCHEMA public CASCADE;CREATE SCHEMA public;GRANT USAGE ON SCHEMA public TO PUBLIC;DROP ROLE IF EXISTS anon,authenticated,service_role;CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;${auth}
    INSERT INTO users(id,user_id,email,display_name,role) VALUES('admin-internal','admin','admin@fixture.invalid','Admin','admin'),('target-internal','target','target@fixture.invalid','Target','artist');
    INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at) VALUES('admin-session','admin-internal','admin-hash',now()+interval '1 day',now()+interval '1 day'),('old-session','target-internal','old-hash',now()+interval '1 day',now()+interval '1 day');
    CREATE TABLE artists(artist_id int PRIMARY KEY,user_id text REFERENCES users(user_id));INSERT INTO artists VALUES(1,'target');
    CREATE TABLE songs(song_id int PRIMARY KEY,management_artist_id int REFERENCES artists(artist_id));INSERT INTO songs VALUES(1,1);
    CREATE TABLE user_follows_artist(user_id text REFERENCES users(user_id),artist_id int REFERENCES artists(artist_id));INSERT INTO user_follows_artist VALUES('target',1);
    CREATE TABLE listening_history(history_id int PRIMARY KEY,user_id text REFERENCES users(user_id),song_id int REFERENCES songs(song_id));INSERT INTO listening_history VALUES(1,'target',1);
    ${admin}`);
});
async function ordered(first,second,{failure=false}={}) {
  const a=worker(`BEGIN;${first};\n\\echo READY`,true);await a.ready();
  const b=worker(`SET application_name='admin-111-waiter';${second}`);
  try {
    const end=Date.now()+10000;let waiting=false;
    while(Date.now()<end){if(await query("SELECT count(*) FROM pg_stat_activity WHERE application_name='admin-111-waiter' AND wait_event_type='Lock'")==='1'){waiting=true;break;}await new Promise(resolve=>setTimeout(resolve,20));}
    assert.equal(waiting,true,'second connection must block on an actual database lock');
  }finally{a.commit();}
  assert.equal((await a.done).code,0);const result=await b.done;
  assert.equal(result.code===0,!failure,result.errors);return result;
}
test('independent connections order duplicate and opposing bans without overwriting reasons',{skip:!container},async()=>{
  await ordered(ban(true,'first'),ban(true,'second'));
  assert.equal(await query("SELECT ban_reason FROM users WHERE user_id='target'"),'first');
  assert.equal(await query("SELECT is_revoked FROM user_sessions WHERE session_id='old-session'"),'t');
  await ordered(ban(false),ban(true,'last'));
  assert.equal(await query("SELECT is_banned::text||':'||ban_reason FROM users WHERE user_id='target'"),'true:last');
});
test('ban serializes concurrent session creation, unban cannot revive old credentials',{skip:!container},async()=>{
  await query(ban(false));
  await ordered(ban(true),"INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at) VALUES('raced','target-internal','raced',now()+interval '1 day',now()+interval '1 day')",{failure:true});
  await query(ban(false));
  assert.notEqual((await worker("UPDATE user_sessions SET is_revoked=false WHERE session_id='old-session'").done).code,0);
  assert.notEqual((await worker("INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at,created_at) VALUES('late','target-internal','late',now()+interval '1 day',now()+interval '1 day','2020-01-01')").done).code,0);
  await query("INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at,created_at) VALUES('fresh','target-internal','fresh',now()+interval '1 day',now()+interval '1 day',clock_timestamp())");
});
test('session rotation and actor demotion order with bans; rollback preserves account/session state',{skip:!container},async()=>{
  await ordered("UPDATE user_sessions SET refresh_token_hash='rotated' WHERE session_id='fresh'",ban(true));
  assert.equal(await query("SELECT is_revoked FROM user_sessions WHERE session_id='fresh'"),'t');
  await query('BEGIN;'+ban(false)+'ROLLBACK;');assert.equal(await query("SELECT is_banned FROM users WHERE user_id='target'"),'t');
  await ordered("UPDATE users SET role='user' WHERE user_id='admin'",ban(false),{failure:true});
  assert.equal(await query("SELECT is_banned FROM users WHERE user_id='target'"),'t');
  await query("UPDATE users SET role='admin' WHERE user_id='admin'");
});
test('migration privilege boundaries and unrelated relationships survive real PostgreSQL actions',{skip:!container},async()=>{
  for(const role of ['anon','authenticated'])assert.notEqual((await worker(`SET ROLE ${role};${ban(true)}`).done).code,0);
  assert.match(await query("SET ROLE service_role;SELECT admin_user_list('admin','admin-session',NULL);"),/target/);
  assert.equal(await query('SELECT (SELECT count(*) FROM artists)::text||\':\'||(SELECT count(*) FROM songs)::text||\':\'||(SELECT count(*) FROM user_follows_artist)::text||\':\'||(SELECT count(*) FROM listening_history)::text'),'1:1:1:1');
});
