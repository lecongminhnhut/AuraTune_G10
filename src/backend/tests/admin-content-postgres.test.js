import {test,before} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {moderationSetupSql} from './fixtures/adminSongDatabase.mjs';
const container=process.env.ADMIN_SONG_PG_CONTAINER;
if(container&&container!=='auratune-moderation-112-local')throw Error('Dedicated disposable moderation container required');
function worker(sql,interactive=false) {
  const child=spawn('docker',['exec','-i',container,'psql','-X','-U','postgres','-d','postgres','-At','-v','ON_ERROR_STOP=1','-f','-'],{stdio:['pipe','pipe','pipe']});
  let output='',errors='';child.stdout.on('data',data=>output+=data);child.stderr.on('data',data=>errors+=data);
  const done=new Promise((resolve,reject)=>{child.on('error',reject);child.on('close',code=>resolve({code,output:output.trim(),errors}));});
  child.stdin.write(sql+'\n');if(!interactive)child.stdin.end();
  return {done,commit:()=>child.stdin.end('COMMIT;\n'),async ready(){const end=Date.now()+10000;while(!output.includes('READY')){if(Date.now()>end)throw Error('No fixture lock barrier');await new Promise(resolve=>setTimeout(resolve,20));}}};
}
async function query(sql){const result=await worker(sql).done;assert.equal(result.code,0,result.errors);return result.output;}
const moderate=(action,reason='fixture',id=2)=>`SELECT admin_song_moderate('admin','s-admin','fixture-browser',${id},'${action}',${action==='restrict'?"'"+reason+"'":'NULL'});`;
const artist=(preference,id=2)=>`SELECT artist_studio_lifecycle('owner','s-owner','fixture-browser',${id},'visibility','${preference}');`;
before(async()=>{if(container)await query('DROP SCHEMA public CASCADE;CREATE SCHEMA public;GRANT USAGE ON SCHEMA public TO PUBLIC;DROP ROLE IF EXISTS anon,authenticated,service_role;'+await moderationSetupSql());});
async function ordered(first,second,{failure=false}={}) {
  const a=worker(`BEGIN;${first};\n\\echo READY`,true);await a.ready();
  const b=worker(`SET application_name='moderation-112-waiter';${second}`);
  try {
    const end=Date.now()+10000;let waiting=false;
    while(Date.now()<end){if(await query("SELECT count(*) FROM pg_stat_activity WHERE application_name='moderation-112-waiter' AND wait_event_type='Lock'")==='1'){waiting=true;break;}await new Promise(resolve=>setTimeout(resolve,20));}
    assert.equal(waiting,true,'second independent connection must wait on a real database lock');
  }finally{a.commit();}
  assert.equal((await a.done).code,0);const result=await b.done;assert.equal(result.code===0,!failure,result.errors);return result;
}
test('independent transactions serialize duplicate/opposing moderation and preserve first reason on no-op',{skip:!container},async()=>{
  await ordered(moderate('restrict','first'),moderate('restrict','second'));
  assert.equal(await query('SELECT moderation_reason FROM songs WHERE song_id=2'),'first');assert.equal(await query('SELECT count(*) FROM song_moderation_events'),'1');
  await ordered(moderate('restore'),moderate('restrict','last'));assert.equal(await query('SELECT admin_restricted::text||\':\'||moderation_reason FROM songs WHERE song_id=2'),'true:last');
});
test('Artist preference and Admin restriction cannot overwrite each other under concurrency',{skip:!container},async()=>{
  await ordered(artist('active'),moderate('restrict','unchanged'));
  assert.equal(await query('SELECT artist_preference||\':\'||admin_restricted::text FROM songs WHERE song_id=2'),'active:true');
  await ordered(moderate('restore'),artist('hidden'));
  assert.equal(await query('SELECT artist_preference||\':\'||admin_restricted::text FROM songs WHERE song_id=2'),'hidden:false');
});
test('terminal Artist deletion wins against a later Admin restore; no resurrection or historical deletion',{skip:!container},async()=>{
  await ordered("SELECT artist_studio_lifecycle('owner','s-owner','fixture-browser',3,'delete',NULL);",moderate('restore','',3),{failure:true});
  assert.equal(await query('SELECT deleted_at IS NOT NULL FROM songs WHERE song_id=3'),'t');
  assert.equal(await query("SELECT (SELECT count(*) FROM listening_history)::text||':'||(SELECT count(*) FROM playlist_songs)::text||':'||(SELECT total_plays FROM songs WHERE song_id=2)::text"),'1:1:42');
});
test('current actor demotion/revocation and failure rollback cannot acknowledge moderation',{skip:!container},async()=>{
  await ordered("UPDATE users SET role='user' WHERE user_id='admin'",moderate('restrict'),{failure:true});
  await query("UPDATE users SET role='admin' WHERE user_id='admin'");
  await ordered("UPDATE user_sessions SET is_revoked=true WHERE session_id='s-admin'",moderate('restrict'),{failure:true});
  await query("DELETE FROM user_sessions WHERE session_id='s-admin';INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at,device_info) VALUES('s-admin','internal-admin','new-admin-hash',now()+interval '1 day',now()+interval '1 day','fixture-browser')");
  await query('BEGIN;'+moderate('restrict','rollback')+'ROLLBACK;');assert.equal(await query('SELECT admin_restricted FROM songs WHERE song_id=2'),'f');
  await query("CREATE FUNCTION fixture_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'failure';END;$$;CREATE TRIGGER fixture_failure BEFORE INSERT ON song_moderation_events FOR EACH ROW EXECUTE FUNCTION fixture_failure()");
  assert.notEqual((await worker(moderate('restrict','must rollback')).done).code,0);assert.equal(await query('SELECT admin_restricted FROM songs WHERE song_id=2'),'f');await query('DROP TRIGGER fixture_failure ON song_moderation_events;DROP FUNCTION fixture_failure()');
});
test('public profile filtering, minimal owner reason and private privilege boundaries use real PostgreSQL',{skip:!container},async()=>{
  await query(artist('active'));const profile="SET app.managed_playback_ready='on';SELECT artist_profile_content(7,'songs');";
  assert.match(await query(profile),/Owned active/);await query(moderate('restrict','Owner reason'));assert.doesNotMatch(await query(profile),/Owned active/);
  const own=await query("SELECT artist_studio_read('owner','s-owner','fixture-browser','catalog');");assert.match(own,/Owner reason/);assert.doesNotMatch(own,/Fixture license|fixture-private-object|internal-admin/);
  assert.doesNotMatch(await query("SELECT artist_studio_read('other','s-other','fixture-browser','catalog');"),/Owner reason/);
  for(const role of ['anon','authenticated'])assert.notEqual((await worker(`SET ROLE ${role};${moderate('restrict')}`).done).code,0);
  assert.notEqual((await worker("SET ROLE service_role;SELECT * FROM song_moderation_events;").done).code,0);
  assert.match(await query("SET ROLE service_role;SELECT admin_song_list('admin','s-admin','fixture-browser');"),/Owned active/);
  assert.equal(await query("SELECT management_artist_id::text||':'||audio_url||':'||(SELECT count(*) FROM user_follows_artist)::text FROM songs WHERE song_id=2"),'7:fixture:private:1');
});
