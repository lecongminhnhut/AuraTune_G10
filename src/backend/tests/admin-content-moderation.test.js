import {test,before,after} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import jwt from 'jsonwebtoken';
import {JWT_SECRET} from '../utils/authHelpers.js';
import {createAdminSongDatabase,adminSongSqlClient,moderationCatalogClient} from './fixtures/adminSongDatabase.mjs';
import {createAdminSongRepository} from '../repositories/adminSongRepository.js';
import {createAdminSongRouter,adminSongTransportError} from '../routes/adminSongRoutes.js';
import {createArtistTrackRepository} from '../repositories/artistTrackRepository.js';
import {listCatalogSongs,listAllCatalogSongs,findSongById,findSongsByIds,normalizeSong} from '../repositories/songRepository.js';
import {createHomeRepository} from '../repositories/homeRepository.js';
import {createPlaylistRepository} from '../repositories/playlistRepository.js';
import {createHistoryRouter} from '../routes/historyRoutes.js';
import {indexCatalog} from '../repositories/catalogRepository.js';
import {hydrateCandidates} from '../services/catalogHydrationService.js';
import {hydrateMoodCandidates} from '../services/moodCatalogHydrationService.js';
import {createAlbumRepository} from '../repositories/albumRepository.js';
import {createSearchRepository} from '../repositories/searchRepository.js';
import {readPublicSongRows} from '../repositories/publicSongRows.js';
import {createSongRouter} from '../routes/songRoutes.js';
import {Readable} from 'node:stream';
let db,repo,studio,client,server,base;
const actor={userId:'admin',sessionId:'s-admin',device:'fixture-browser'};
const owner={userId:'owner',sessionId:'s-owner',device:'fixture-browser'};
const token=(user='admin',session='s-admin',expired=false)=>jwt.sign({user_id:user,...(session?{session_id:session}:{}),role:'admin'},JWT_SECRET,{expiresIn:expired?-1:3600});
before(async()=>{
  db=await createAdminSongDatabase();client=moderationCatalogClient(db);repo=createAdminSongRepository({getClient:async()=>adminSongSqlClient(db)});studio=createArtistTrackRepository({getClient:async()=>adminSongSqlClient(db)});
  const app=express();app.use(express.json());app.use('/api/v1/admin/songs',createAdminSongRouter(repo));app.use(adminSongTransportError);
  app.use('/api/v1/users/me/history',createHistoryRouter({authenticate:(req,_res,next)=>{req.user={id:'owner'};next();},
    repository:{listRecent:async()=> (await db.query("SELECT history_id::text AS id,song_id::text AS song_id,duration_listened AS listened_duration,played_at FROM listening_history WHERE user_id='owner'")).rows},
    findSong:id=>findSongById(id,{client}),findSongs:ids=>findSongsByIds(ids,{client})}));
  app.use('/api/v1/songs',createSongRouter({lookup:id=>findSongById(id,{client}),managedMedia:{open:async()=>({size:4,contentType:'audio/mpeg',createReadStream:({start,end})=>Readable.from(Buffer.from('test').subarray(start,end+1))})}}));
  server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}/api/v1`;
});
after(async()=>{await new Promise(resolve=>server?.close(resolve));await db?.close();});
async function request(path='',{auth=token(),method='GET',body}={}) {
  const response=await fetch(base+'/admin/songs'+path,{method,headers:{'user-agent':'fixture-browser','content-type':'application/json',...(auth?{authorization:'Bearer '+auth}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
  return {status:response.status,body:await response.json(),cache:response.headers.get('cache-control')};
}
test('Admin session/database authorization covers reads, mutations and disabled deletion',async()=>{
  for(const auth of [null,'invalid',token('admin',null),token('admin','missing'),token('admin','s-admin',true)])for(const method of ['GET','PUT','DELETE'])assert.equal((await request(method==='GET'?'':'/2',{auth,method,...(method==='PUT'?{body:{action:'restrict'}}:{})})).status,401);
  for(const user of ['owner','listener','other'])for(const method of ['GET','PUT','DELETE'])assert.equal((await request(method==='GET'?'':'/2',{auth:token(user,'s-'+user),method,...(method==='PUT'?{body:{action:'restrict'}}:{})})).status,403);
  await db.exec("UPDATE users SET role='user' WHERE user_id='admin'");assert.equal((await request()).status,403);await db.exec("UPDATE users SET role='admin',is_banned=true WHERE user_id='admin'");assert.equal((await request()).body.error.code,'USER_BANNED');await db.exec("UPDATE users SET is_banned=false WHERE user_id='admin'");
  await db.exec("UPDATE user_sessions SET is_revoked=true WHERE session_id='s-admin'");assert.equal((await request()).status,401);
  await db.exec("DELETE FROM user_sessions WHERE session_id='s-admin';INSERT INTO user_sessions(session_id,user_id,refresh_token_hash,expires_at,inactive_at,device_info) VALUES('s-admin','internal-admin','replacement',now()+interval '1 day',now()+interval '1 day','fixture-browser')");
});
test('directory excludes deleted rows, pages/filter/search before slicing, and projects declared rights without private data',async()=>{
  const first=await request();assert.equal(first.status,200);assert.match(first.cache,/no-store/);assert.equal(first.body.data.songs.length,20);assert.equal(first.body.data.songs[0].id,'2');assert.equal(first.body.data.capabilities.terminalDelete,false);
  assert.equal((await request('?q=page%20TRACK&page=2')).body.data.songs.length,5);
  const own=(await request('?q=Owned')).body.data.songs;assert.deepEqual(own.map(s=>s.id),['2','3']);
  assert.equal((await request('?q=Deleted')).body.data.songs.length,0);
  const text=JSON.stringify(first.body);assert.match(text,/Fixture license/);assert.doesNotMatch(text,/fixture-private-object|fingerprint|owner_user_id|privateField|password|session_id|@fixture/);
  assert.equal((await request('?q=Legacy')).body.data.songs[0].rights,null);
  for(const query of ['?page=0','?page=1&page=2','?restricted=yes','?q[a]=x','?unknown=x'])assert.equal((await request(query)).status,400);
});
test('durable reasons, duplicates and Artist/Admin independence preserve ownership and history',async()=>{
  const result=await request('/2',{method:'PUT',body:{action:'restrict',reason:'  Fixture moderation  '}});assert.equal(result.status,200);assert.equal(result.body.data.moderationReason,'Fixture moderation');
  const duplicate=await request('/2',{method:'PUT',body:{action:'restrict',reason:'Other'}});assert.equal(duplicate.body.data.changed,false);assert.equal(duplicate.body.data.moderationReason,'Fixture moderation');
  assert.equal((await request('?restricted=true')).body.data.songs.length,1);
  const catalog=await studio.read(owner,'catalog');assert.equal(catalog.tracks.find(t=>t.id==='2').moderationReason,'Fixture moderation');assert.doesNotMatch(JSON.stringify(catalog),/Fixture license|admin@|fixture-private-object/);
  const otherCatalog=await studio.read({userId:'other',sessionId:'s-other',device:'fixture-browser'},'catalog');assert.equal(otherCatalog.tracks.some(t=>t.id==='2'),false);assert.doesNotMatch(JSON.stringify(otherCatalog),/Fixture moderation/);
  await studio.lifecycle(owner,'2','visibility','hidden');await studio.lifecycle(owner,'2','visibility','active');assert.equal((await repo.list(actor,{q:'Owned active',restricted:null,page:1})).songs[0].adminRestricted,true);
  await studio.lifecycle(owner,'2','visibility','hidden');await repo.moderate(actor,'2','restore');assert.equal((await findSongById('2',{client})).is_active,false);
  assert.equal((await studio.read(owner,'catalog')).tracks.find(t=>t.id==='2').moderationReason,null);
  await studio.lifecycle(owner,'2','visibility','active');
  assert.equal((await db.query('SELECT total_plays,management_artist_id,audio_url FROM songs WHERE song_id=2')).rows[0].total_plays,42);
  assert.equal((await db.query('SELECT count(*)::int n FROM listening_history')).rows[0].n,1);assert.equal((await db.query('SELECT count(*)::int n FROM playlist_songs')).rows[0].n,1);assert.equal((await db.query('SELECT count(*)::int n FROM user_follows_artist')).rows[0].n,1);
  assert.equal((await db.query('SELECT count(*)::int n FROM song_moderation_events WHERE song_id=2')).rows[0].n,2);
});
test('invalid/missing/deleted targets and terminal deletion never mutate or resurrect',async()=>{
  for(const body of [{action:'restrict',reason:' '},{action:'restore',reason:'x'},{action:'restrict',title:'injected'},{action:'delete'},{action:'restrict',reason:'x'.repeat(1001)}])assert.equal((await request('/2',{method:'PUT',body})).status,400);
  for(const id of ['0','abc','9223372036854775808'])assert.equal((await request('/'+id,{method:'PUT',body:{action:'restore'}})).status,400);
  for(const id of ['4','9999'])assert.equal((await request('/'+id,{method:'PUT',body:{action:'restore'}})).status,404);
  assert.equal((await request('/2',{method:'DELETE'})).status,403);
});
test('moderation excludes public catalog/search/albums before pagination and denies fresh streams; restore respects legacy eligibility',async()=>{
  await repo.moderate(actor,'2','restrict');
  assert.equal((await listAllCatalogSongs({client})).some(t=>t.song_id==='2'),false);
  assert.equal((await createHomeRepository({client}).listSongs()).some(t=>t.song_id==='2'),false);
  const publicRows=await readPublicSongRows(client,'*');assert.equal(publicRows.some(t=>String(t.song_id)==='2'),false);
  const search=await createSearchRepository(client).search({q:'Owned',type:'tracks'});assert.equal(JSON.stringify(search).includes('Owned active'),false);
  assert.equal((await createAlbumRepository(client).findAlbumDetails('1')).tracks.some(t=>t.id==='2'),false);
  assert.equal((await createPlaylistRepository(client).getSongs('1')).some(t=>t.song_id==='2'),false);
  const history=await (await fetch(base+'/users/me/history')).json();assert.equal(history.data.length,1);assert.equal(history.data[0].song.is_active,false);assert.doesNotMatch(JSON.stringify(history),/moderationReason|Fixture moderation|Fixture license/);
  const catalog=indexCatalog({song:publicRows.map(row=>({...row,id:String(row.song_id)})),artist:[],album:[],playlist:[]});
  const candidates=[{type:'song',id:'2'},{type:'song',id:'1'}];
  assert.deepEqual((await hydrateCandidates(candidates,{catalog})).map(item=>item.id),['1']);
  assert.deepEqual((await hydrateMoodCandidates(candidates,{catalog,tag:'chill',isServiceDegraded:false})).map(item=>item.id),['1']);
  const stream=await fetch(base+'/songs/2/stream',{headers:{range:'bytes=0-1'}});assert.equal(stream.status,410);
  const page=await listCatalogSongs({client,limit:2,offset:0,managedMediaReady:true});assert.equal(page.songs.length,2);assert.equal(page.songs.some(t=>t.song_id==='2'),false);assert.equal(page.hasMore,true);
  const before=normalizeSong({song_id:'1',artist_preference:'hidden',audio_url:'fixture:legacy'});assert.equal(before.is_active,true);
  await repo.moderate(actor,'1','restrict');assert.equal((await findSongById('1',{client})).is_active,false);await repo.moderate(actor,'1','restore');assert.equal((await findSongById('1',{client})).is_active,true);
  await repo.moderate(actor,'2','restore');assert.equal((await fetch(base+'/songs/2/stream',{headers:{range:'bytes=0-1'}})).status,206);
});
test('reason/event persistence failure rolls back flags and duplicate actions add no events; private RPCs are denied to browser roles',async()=>{
  await repo.moderate(actor,'2','restore');
  await db.exec("CREATE FUNCTION fixture_moderation_failure() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Fixture failure'; END;$$;CREATE TRIGGER fixture_moderation_failure BEFORE INSERT ON song_moderation_events FOR EACH ROW EXECUTE FUNCTION fixture_moderation_failure()");
  await assert.rejects(repo.moderate(actor,'2','restrict','Must rollback'),error=>error.code==='INTERNAL_ERROR');assert.equal((await findSongById('2',{client})).is_active,true);
  await db.exec('DROP TRIGGER fixture_moderation_failure ON song_moderation_events;DROP FUNCTION fixture_moderation_failure()');
  for(const role of ['anon','authenticated'])assert.equal((await db.query("SELECT has_function_privilege($1,'public.admin_song_moderate(text,text,text,bigint,text,text)','EXECUTE') allowed",[role])).rows[0].allowed,false);
  assert.equal((await db.query("SELECT has_table_privilege('service_role','public.song_moderation_events','SELECT') allowed")).rows[0].allowed,false);
});
