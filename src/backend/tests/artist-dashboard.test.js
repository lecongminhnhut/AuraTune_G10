import assert from 'node:assert/strict';
import {before,after,test} from 'node:test';
import express from 'express';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
import {createStudioDatabase,studioSqlClient} from './fixtures/studioDatabase.mjs';
import {postgrestQueryShim} from './fixtures/postgrestQueryShim.mjs';
import {createArtistTrackRepository,StudioError} from '../repositories/artistTrackRepository.js';
import {createArtistDashboardRepository,dashboardWindow} from '../repositories/artistDashboardRepository.js';
import {createStudioRouter} from '../routes/studioRoutes.js';

const OWN='9007199254740993';
let db,server,base;
const client=()=>({...studioSqlClient(db),...postgrestQueryShim(db)});
before(async()=>{
  db=await createStudioDatabase();
  await db.exec(`
    INSERT INTO users(user_id,id,role) VALUES('account-c','legacy-c','artist'),('fan-1','legacy-fan-1','user'),('fan-2','legacy-fan-2','user');
    INSERT INTO user_sessions(session_id,user_id,expires_at,inactive_at) VALUES('session-c','legacy-c',now()+interval '1 day',now()+interval '1 day');
    INSERT INTO artists(artist_id,user_id,name,artist_visibility) VALUES(7,'account-c','Second Artist','public');
    INSERT INTO songs(title,duration,audio_url,genre,total_plays,management_artist_id,artist_preference) VALUES
      ('Second artist song',200,'https://example.test/c.mp3','pop',900,7,'active'),
      ('Owned deleted',100,'https://example.test/d.mp3','pop',40,${OWN},'active');
    UPDATE songs SET deleted_at=now() WHERE title='Owned deleted';
    CREATE TABLE listening_history(history_id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id text,song_id bigint REFERENCES songs(song_id),played_at timestamptz DEFAULT now(),duration_listened integer,event_id uuid NOT NULL DEFAULT gen_random_uuid());
    -- Same shape and capture trigger as migration 022 (public_play_events).
    CREATE TABLE public_play_events(event_id uuid PRIMARY KEY,song_id bigint NOT NULL REFERENCES songs(song_id) ON DELETE CASCADE,played_at timestamptz NOT NULL);
    CREATE FUNCTION capture_public_play_event() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN
      INSERT INTO public_play_events(event_id,song_id,played_at) VALUES(NEW.event_id,NEW.song_id,COALESCE(NEW.played_at,now())) ON CONFLICT(event_id) DO NOTHING; RETURN NEW; END $$;
    CREATE TRIGGER listening_history_capture_public_play AFTER INSERT ON listening_history FOR EACH ROW EXECUTE FUNCTION capture_public_play_event();
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT u,s.song_id,now()-interval '1 hour' FROM songs s,unnest(ARRAY['fan-1','fan-2','fan-1']) u WHERE s.title='Owned active';
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT 'fan-1',song_id,now()-interval '3 days' FROM songs WHERE title='Owned hidden';
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT 'fan-2',song_id,now()-interval '20 days' FROM songs WHERE title='Owned active';
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT 'fan-2',song_id,now()-interval '60 days' FROM songs WHERE title='Owned active';
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT 'fan-1',song_id,now()-interval '1 hour' FROM songs WHERE title IN ('Other private','Legacy unreviewed','Second artist song','Owned deleted');
    INSERT INTO user_follows_artist(user_id,artist_id,created_at) VALUES('fan-1',${OWN},now()),('fan-2',${OWN},now()),('fan-1',7,now());
  `);
  const tracks=createArtistTrackRepository({getClient:async()=>client()});
  const app=express();
  app.use('/studio',createStudioRouter(tracks,{dashboardRepository:createArtistDashboardRepository({getClient:async()=>client(),trackRepository:tracks})}));
  server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}`;
});
after(async()=>{await new Promise(resolve=>server?.close(resolve));await db?.close();});
const token=(user='account-a',session='session-a')=>jwt.sign({user_id:user,session_id:session},JWT_SECRET,{expiresIn:'1h'});
async function get(path,auth=token()) {const response=await fetch(base+path,{headers:auth?{Authorization:`Bearer ${auth}`}:{}});return {status:response.status,body:await response.json(),cache:response.headers.get('Cache-Control')};}

test('dashboard requires a signed-in, linked artist account and accepts no owner selector',async()=>{
  assert.equal((await get('/studio/me/dashboard',null)).status,401);
  assert.equal((await get('/studio/me/dashboard','not-a-token')).status,401);
  for(const user of ['admin','listener','unlinked']) {
    const denied=await get('/studio/me/dashboard',token(user,'session-'+user));
    assert.equal(denied.status,403);assert.equal(denied.body.data,null);
  }
  for(const query of ['?artistId=7','?days=7&artistId=7','?days=14','?days=7&days=30','?userId=account-c'])
    assert.equal((await get('/studio/me/dashboard'+query)).status,400,query);
});

test('artist sees only their own songs, plays, listeners and followers',async()=>{
  const own=await get('/studio/me/dashboard');
  assert.equal(own.status,200);assert.match(own.cache,/private.*no-store/);
  const data=own.body.data;
  assert.equal(data.artist.id,OWN);assert.equal(data.window.days,30);
  assert.deepEqual(data.songs.map(song=>song.title),['Owned active','Owned hidden']);
  assert.deepEqual(data.songs.map(song=>[song.totalPlays,song.windowPlays,song.status]),[[7,4,'public'],[3,1,'hidden']]);
  assert.deepEqual(data.totals,{tracks:2,publicTracks:1,totalPlays:10,followers:2,windowPlays:5,windowListeners:2});
  assert.equal(data.daily.length,30);assert.equal(data.daily.reduce((sum,day)=>sum+day.plays,0),5);
  assert.equal(data.history.available,true);
  assert.doesNotMatch(JSON.stringify(own.body),/Other private|Legacy unreviewed|Second artist|Owned deleted|fan-1|fan-2|audio_url|example\.test|user_id/);

  const week=(await get('/studio/me/dashboard?days=7')).body.data;
  assert.equal(week.daily.length,7);assert.equal(week.totals.windowPlays,4);
  assert.deepEqual(week.songs.map(song=>song.windowPlays),[3,1]);

  const other=(await get('/studio/me/dashboard',token('account-c','session-c'))).body.data;
  assert.equal(other.artist.id,'7');
  assert.deepEqual(other.songs.map(song=>song.title),['Second artist song']);
  assert.deepEqual(other.totals,{tracks:1,publicTracks:1,totalPlays:900,followers:1,windowPlays:1,windowListeners:1});
});

test('revoked, mismatched or banned sessions cannot read the dashboard',async()=>{
  assert.equal((await get('/studio/me/dashboard',token('account-a','session-c'))).status,401);
  await db.exec("UPDATE user_sessions SET is_revoked=true WHERE session_id='session-a'");
  try {assert.equal((await get('/studio/me/dashboard')).status,401);}
  finally {await db.exec("UPDATE user_sessions SET is_revoked=false WHERE session_id='session-a'");}
  await db.exec("UPDATE users SET is_banned=true WHERE user_id='account-a'");
  try {const banned=await get('/studio/me/dashboard');assert.equal(banned.status,403);assert.equal(banned.body.error.code,'USER_BANNED');}
  finally {await db.exec("UPDATE users SET is_banned=false WHERE user_id='account-a'");}
});

test('no catalog or history query runs before the artist link is authorized',async()=>{
  const tables=[];
  const repository=createArtistDashboardRepository({
    getClient:async()=>({...studioSqlClient(db),...postgrestQueryShim(db,{onQuery:table=>tables.push(table)})}),
    trackRepository:{read:async()=>{throw new StudioError(403,'FORBIDDEN');}},
  });
  await assert.rejects(repository.read({userId:'listener',sessionId:'session-listener',device:null},30),error=>error.status===403);
  assert.deepEqual(tables,[]);
  await assert.rejects(repository.read({userId:'account-a'},14),error=>error.status===400);
});

test('a listener deleting their history keeps recorded plays but leaves the unique-listener count',async()=>{
  const before=(await get('/studio/me/dashboard?days=7')).body.data;
  assert.equal(before.totals.windowPlays,4);assert.equal(before.totals.windowListeners,2);
  assert.deepEqual(before.sources,{plays:'public_play_events',listeners:'listening_history'});
  const removed=await db.query("DELETE FROM listening_history WHERE user_id='fan-2' RETURNING *");
  try {
    const after=(await get('/studio/me/dashboard?days=7')).body.data;
    assert.equal(after.totals.windowPlays,4);
    assert.deepEqual(after.songs.map(song=>song.windowPlays),[3,1]);
    assert.equal(after.daily.reduce((sum,day)=>sum+day.plays,0),4);
    assert.equal(after.totals.windowListeners,1);
  } finally {
    for(const row of removed.rows)await db.query('INSERT INTO listening_history(user_id,song_id,played_at,event_id) VALUES($1,$2,$3,$4)',[row.user_id,row.song_id,row.played_at,row.event_id]);
  }
});

test('missing play events leave plays unavailable instead of falling back to deletable history',async()=>{
  const repository=createArtistDashboardRepository({
    getClient:async()=>{const base=postgrestQueryShim(db);return {from:table=>table==='public_play_events'?base.from('missing_events_table'):base.from(table)};},
    trackRepository:{read:async()=>({id:OWN,name:'Public Artist',imageUrl:null,profileVisibility:'public'})},
  });
  const data=await repository.read({userId:'account-a'},7);
  assert.equal(data.history.available,false);assert.equal(data.daily,null);
  assert.equal(data.totals.totalPlays,10);assert.equal(data.totals.windowPlays,null);
  assert.deepEqual(data.songs.map(song=>song.windowPlays),[null,null]);
  assert.equal(data.totals.windowListeners,2);
});

test('window buckets use Vietnam calendar days',()=>{
  const {start,dates}=dashboardWindow(7,new Date('2026-12-20T18:30:00Z'));
  assert.equal(start.toISOString(),'2026-12-14T17:00:00.000Z');
  assert.deepEqual([dates[0],dates.at(-1)],['2026-12-15','2026-12-21']);
});
