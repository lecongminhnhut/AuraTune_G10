import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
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
// The real migrations behind the 7/30-day numbers (shared with PR #100), in deployment order.
const EVENT_MIGRATIONS=['021_listening_history_event_idempotency.sql','022_public_play_count_events.sql','025_public_listener_and_follower_counts.sql'];
const ARTIST_A={userId:'account-a',sessionId:'session-a',device:null};
const migration=name=>readFile(new URL(`../../database/migrations/${name}`,import.meta.url),'utf8');
let db,server,base,beforeEvents;
const client=()=>({...studioSqlClient(db),...postgrestQueryShim(db)});
// The dashboard of artist A without HTTP, for database states the server test does not have.
const dashboard=(getClient=async()=>client())=>createArtistDashboardRepository({getClient,
  trackRepository:{read:async()=>({id:OWN,name:'Public Artist',imageUrl:null,profileVisibility:'public'})}});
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
  `);
  // One play from before the event store exists; migration 022 must bring it into the dashboard.
  await db.exec(await migration('007_listening_history.sql'));
  await db.exec("INSERT INTO listening_history(user_id,song_id,played_at) SELECT 'fan-1',song_id,now()-interval '1 hour' FROM songs WHERE title='Owned active'");
  beforeEvents=await dashboard().read(ARTIST_A,7);
  for(const name of EVENT_MIGRATIONS)await db.exec(await migration(name));
  await db.exec(`
    INSERT INTO listening_history(user_id,song_id,played_at) SELECT u,s.song_id,now()-interval '1 hour' FROM songs s,unnest(ARRAY['fan-1','fan-2']) u WHERE s.title='Owned active';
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

test('artist sees their managed songs and aggregate lifetime and window statistics',async()=>{
  const own=await get('/studio/me/dashboard');
  assert.equal(own.status,200);assert.match(own.cache,/private.*no-store/);
  const data=own.body.data;
  assert.equal(data.artist.id,OWN);assert.equal(data.window.days,30);
  assert.deepEqual(data.songs.map(song=>song.title),['Owned active','Owned hidden']);
  assert.deepEqual(data.songs.map(song=>[song.totalPlays,song.windowPlays,song.status]),[[7,4,'public'],[3,1,'hidden']]);
  assert.deepEqual(data.totals,{tracks:2,publicTracks:1,totalPlays:50,followers:2,windowPlays:5,windowListeners:2});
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

test('without the event migrations the window is unavailable; applying them shows earlier plays',async()=>{
  assert.equal(beforeEvents.history.available,false);assert.equal(beforeEvents.daily,null);
  assert.equal(beforeEvents.totals.windowPlays,null);assert.equal(beforeEvents.totals.windowListeners,null);
  assert.equal(beforeEvents.totals.totalPlays,50);assert.deepEqual(beforeEvents.songs.map(song=>song.windowPlays),[null,null]);
  // The play recorded before 022 is one of the three of "Owned active" once it has run.
  const week=(await get('/studio/me/dashboard?days=7')).body.data;
  assert.equal(week.history.available,true);assert.deepEqual(week.songs.map(song=>song.windowPlays),[3,1]);
});

test('a play stays in the chart, songs and listeners after the listener deletes their history',async()=>{
  const before=(await get('/studio/me/dashboard?days=7')).body.data;
  assert.equal(before.totals.windowPlays,4);assert.equal(before.totals.windowListeners,2);
  const removed=await db.query("DELETE FROM listening_history WHERE user_id='fan-2' RETURNING *");
  assert.ok(removed.rows.length>0);
  try {
    const after=(await get('/studio/me/dashboard?days=7')).body.data;
    assert.deepEqual(after.daily,before.daily);
    assert.deepEqual(after.songs,before.songs);
    assert.deepEqual(after.totals,before.totals);
    const month=(await get('/studio/me/dashboard')).body.data;
    assert.equal(month.totals.windowPlays,5);assert.equal(month.daily.reduce((sum,day)=>sum+day.plays,0),5);
  } finally {
    for(const row of removed.rows)await db.query('INSERT INTO listening_history(user_id,song_id,played_at,event_id) VALUES($1,$2,$3,$4)',[row.user_id,row.song_id,row.played_at,row.event_id]);
  }
  // Putting the same events back is a retry: nothing is counted twice.
  assert.deepEqual((await get('/studio/me/dashboard?days=7')).body.data.totals,before.totals);
});

test('unique listeners count people, and are unknown (not zero) without migration 025',async()=>{
  const without025=await dashboard(async()=>{const real=postgrestQueryShim(db);return {from:table=>{
    const query=real.from(table);const select=query.select;
    query.select=(columns,options)=>columns.includes('listener_id')?select('missing_column',options):select(columns,options);
    return query;}};}).read(ARTIST_A,7);
  assert.equal(without025.totals.windowPlays,4);assert.equal(without025.totals.windowListeners,null);
  // An event whose history was deleted before 025 has no listener: it is a play, not a person.
  await db.exec("INSERT INTO public_play_events(event_id,song_id,played_at) SELECT gen_random_uuid(),song_id,now()-interval '1 hour' FROM songs WHERE title='Owned hidden'");
  try {
    const {totals}=(await get('/studio/me/dashboard?days=7')).body.data;
    assert.equal(totals.windowPlays,5);assert.equal(totals.windowListeners,2);
  } finally {await db.exec('DELETE FROM public_play_events WHERE listener_id IS NULL');}
});

test('missing play events leave plays unavailable instead of falling back to deletable history',async()=>{
  const data=await dashboard(async()=>{const real=postgrestQueryShim(db);return {from:table=>real.from(table==='public_play_events'?'missing_events_table':table)};}).read(ARTIST_A,7);
  assert.equal(data.history.available,false);assert.equal(data.daily,null);
  assert.equal(data.totals.totalPlays,50);assert.equal(data.totals.windowPlays,null);assert.equal(data.totals.windowListeners,null);
  assert.deepEqual(data.songs.map(song=>song.windowPlays),[null,null]);
});

test('window buckets use Vietnam calendar days',()=>{
  const {start,dates}=dashboardWindow(7,new Date('2026-12-20T18:30:00Z'));
  assert.equal(start.toISOString(),'2026-12-14T17:00:00.000Z');
  assert.deepEqual([dates[0],dates.at(-1)],['2026-12-15','2026-12-21']);
});

test('collaborations contribute to Studio totals without changing which songs the artist manages', async () => {
  await db.exec(`
    ALTER TABLE songs ADD COLUMN featured_artist_id bigint REFERENCES artists(artist_id);
    CREATE TABLE artist_song_credits (artist_id bigint, song_id bigint);
    UPDATE songs SET featured_artist_id=${OWN} WHERE title='Second artist song';
    INSERT INTO artist_song_credits (artist_id, song_id)
    SELECT a, song_id FROM songs, unnest(ARRAY[7, ${OWN}]::bigint[]) a WHERE title='Second artist song';
  `);
  const {data}= (await get('/studio/me/dashboard?days=7')).body;
  assert.equal(data.totals.totalPlays,950);
  assert.equal(data.totals.windowPlays,5);
  assert.equal(data.daily.reduce((sum, day) => sum + day.plays, 0),5);
  assert.deepEqual(data.songs.map(song=>song.title),['Owned active','Owned hidden']);
  const {data:stats}= (await get('/studio/me/stats')).body;
  assert.equal(stats.historicalPlays,'950');
});

test('a new song displays one play in the seven-day window and in its lifetime total', async () => {
  await db.exec(await migration('029_song_total_plays.sql'));
  await db.exec(`
    INSERT INTO users (user_id, id, role) VALUES ('account-d', 'legacy-d', 'artist');
    INSERT INTO user_sessions (session_id, user_id, expires_at, inactive_at)
    VALUES ('session-d', 'legacy-d', now() + interval '1 day', now() + interval '1 day');
    INSERT INTO artists (artist_id, user_id, name, artist_visibility)
    VALUES (8, 'account-d', 'New Artist', 'public');
    INSERT INTO songs (title, duration, audio_url, total_plays, management_artist_id, artist_preference)
    VALUES ('New song', 180, 'https://example.test/new.mp3', 0, 8, 'active');
    INSERT INTO listening_history (user_id, song_id, played_at)
    SELECT 'fan-1', song_id, now() FROM songs WHERE title = 'New song';
  `);

  const { status, body } = await get('/studio/me/dashboard?days=7', token('account-d', 'session-d'));
  assert.equal(status, 200);
  assert.deepEqual(body.data.songs.map(({ title, windowPlays, totalPlays }) => [title, windowPlays, totalPlays]), [['New song', 1, 1]]);
  assert.equal(body.data.totals.windowPlays, 1);
  assert.equal(body.data.totals.totalPlays, 1);
});
