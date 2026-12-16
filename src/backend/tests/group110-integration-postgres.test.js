import {test} from 'node:test';import assert from 'node:assert/strict';
import {group110Database,setupGroup110,group110Rpc} from './fixtures/group110Postgres.mjs';
test('complete Group 090/110 migration integration, grants, RLS, ownership and legacy preservation',{skip:process.env.GROUP110_PG_INTEGRATION!=='1'},async()=>{
 const db=group110Database();await setupGroup110(db);const client=group110Rpc(db);
 assert.equal((await db.query('SELECT count(*)::int n FROM (SELECT * FROM fixture_before110 EXCEPT SELECT song_id,title,audio_url,total_plays FROM songs) changed')).rows[0].n,0);
 const data=(await client.rpc('admin_platform_stats',{p_user_id:'admin',p_session_id:'s-admin',p_device:'fixture-browser'})).data;
 assert.equal(data.metrics.users.value,'5');assert.equal(data.metrics.plays.value,'1');
 assert.equal((await db.query("SELECT is_revoked FROM user_sessions WHERE session_id='legacy-session'")).rows[0].is_revoked,true);
 assert.equal((await db.query("SELECT count(*)::int n FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('admin_user_authorize','admin_user_list','admin_user_set_ban','admin_song_list','admin_song_moderate','admin_platform_stats') AND prosecdef AND proowner=(SELECT oid FROM pg_roles WHERE rolname='postgres') AND proconfig @> ARRAY['search_path=\"\"']")).rows[0].n,6);
 for(const role of ['anon','authenticated']) {
  assert.equal((await db.query("SELECT has_function_privilege($1,'admin_platform_stats(text,text,text)','execute') allowed",[role])).rows[0].allowed,false);
  await assert.rejects(db.exec(`SET ROLE ${role};SELECT admin_user_list('admin','s-admin','fixture-browser');`));
  await assert.rejects(db.exec(`SET ROLE ${role};SELECT * FROM song_moderation_events;`));
  await assert.rejects(db.exec(`SET ROLE ${role};SELECT admin_user_set_ban('admin','s-admin','fixture-browser','listener',true,'Forbidden');`));
  await assert.rejects(db.exec(`SET ROLE ${role};SELECT admin_song_moderate('admin','s-admin','fixture-browser',2,'restrict','Forbidden');`));
  await assert.rejects(db.exec(`SET ROLE ${role};SELECT * FROM user_sessions;`));
 }
 assert.equal((await db.query("SELECT relrowsecurity enabled FROM pg_class WHERE oid='song_moderation_events'::regclass")).rows[0].enabled,true);
 assert.equal((await db.query("SELECT count(*)::int n FROM pg_class WHERE oid IN ('users'::regclass,'user_sessions'::regclass,'oauth_links'::regclass,'listening_history'::regclass,'artist_upload_operations'::regclass,'song_moderation_events'::regclass) AND relrowsecurity")).rows[0].n,6);
 assert.equal(JSON.parse(await db.exec("SET ROLE service_role;SELECT admin_platform_stats('admin','s-admin','fixture-browser');")).metrics.plays.value,'1');
 await assert.rejects(db.exec("UPDATE users SET ban_reason=' ' WHERE user_id='listener'"));
 await assert.rejects(db.exec("UPDATE songs SET moderation_reason=' ' WHERE song_id=2"));
 assert.equal((await db.query("SELECT management_artist_id::text owner,audio_url FROM songs WHERE song_id=2")).rows[0].owner,'7');
 assert.equal((await db.query('SELECT count(*)::int n FROM user_follows_artist')).rows[0].n,1);
 assert.equal((await db.query('SELECT count(*)::int n FROM playlist_songs')).rows[0].n,1);
});
