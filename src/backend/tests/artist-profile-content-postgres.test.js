import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import express from 'express';
import {createArtistRouter} from '../routes/artistRoutes.js';
import {createArtistRepository} from '../repositories/artistRepository.js';
const container=process.env.ARTIST_PROFILE_PG_CONTAINER;
if(container && !/^auratune-091-profile-[a-z0-9-]+$/.test(container))throw Error('Disposable container required');
function sql(input){const p=spawnSync('docker',['exec','-i',container,'psql','-X','-q','-A','-t','-v','ON_ERROR_STOP=1','-U','postgres','-d','fixture'],{input,encoding:'utf8'});assert.equal(p.status,0,p.stderr);return p.stdout.trim();}
test('profile content uses explicit credits, public albums and official playlists on PostgreSQL',{skip:!container},async()=>{
 const source=await readFile(new URL('./foundation-compatibility.test.js',import.meta.url),'utf8');let setup=source.match(/await db\.exec\(`([\s\S]*?)`\);/)[1];
 for(const f of ['003_artist_visibility.sql','004_artist_profile_read_policy.sql','005_artist_follows.sql','006_artist_studio_reads.sql'])setup+='\n'+await readFile(new URL('../../database/migrations/'+f,import.meta.url),'utf8');
 setup+=`\nALTER TABLE albums ADD COLUMN release_date date; CREATE TABLE playlists(playlist_id bigint PRIMARY KEY,name text NOT NULL,status text NOT NULL,is_official boolean NOT NULL,updated_at timestamptz NOT NULL); CREATE TABLE playlist_songs(playlist_id bigint REFERENCES playlists(playlist_id),song_id bigint REFERENCES songs(song_id),PRIMARY KEY(playlist_id,song_id));\n`;
 setup+=await readFile(new URL('../../database/migrations/014_artist_profile_content.sql',import.meta.url),'utf8');
 setup+=`\nUPDATE artists SET artist_visibility='public' WHERE artist_id=7; UPDATE albums SET release_date='2020-01-01' WHERE album_id=9;
 INSERT INTO albums(album_id,artist_id,title,release_date,artist_profile_public) VALUES(10,7,'New album','2024-01-01',true),(11,7,'Private album','2025-01-01',false); UPDATE albums SET artist_profile_public=true WHERE album_id=9;
 INSERT INTO songs(song_id,title,audio_url,total_plays,management_artist_id,artist_preference) VALUES(20,'First','fixture',20,NULL,'hidden'),(21,'Second','fixture',20,7,'active'),(22,'Hidden','fixture',999,7,'hidden'),(23,'Restricted','fixture',999,7,'active'),(24,'Other','fixture',100,NULL,'hidden'),(25,'Deleted','fixture',100,7,'active');
 UPDATE songs SET admin_restricted=true WHERE song_id=23; UPDATE songs SET deleted_at=now() WHERE song_id=25;
 INSERT INTO artist_song_credits VALUES(7,20),(7,21),(7,22),(7,23),(7,25);
 UPDATE songs SET release_date=CASE WHEN song_id=20 THEN '2023-01-01'::date ELSE '2024-01-01'::date END WHERE song_id BETWEEN 20 AND 25;
 INSERT INTO playlists VALUES(1,'Official','Public',true,'2024-01-01'),(2,'Private','Private',true,'2025-01-01'),(3,'Unofficial','Public',false,'2025-01-01');
 INSERT INTO artist_official_playlists VALUES(7,1),(7,2),(7,3); INSERT INTO playlist_songs VALUES(1,20),(2,20),(3,20);`;
 sql(setup);
 const read=section=>JSON.parse(sql(`SELECT artist_profile_content(7,'${section}');`));
 assert.deepEqual(read('songs'),[{id:'20',title:'First'}]);
 sql("ALTER DATABASE fixture SET app.managed_playback_ready='on'");
 assert.deepEqual(read('songs'),[{id:'21',title:'Second'},{id:'20',title:'First'}]);
 assert.deepEqual(read('albums'),[{id:'10',title:'New album'},{id:'9',title:'Synthetic album'}]);
 assert.deepEqual(read('playlists'),[{id:'1',title:'Official'}]);
 sql(`
   ALTER TABLE songs ADD COLUMN is_active boolean, ADD COLUMN status text;
   INSERT INTO songs(song_id,title,audio_url,total_plays,is_active,status) VALUES
     (26,'Turned off','fixture',1000,false,'active'),
     (27,'Inactive','fixture',1001,true,'InAcTiVe'),
     (28,'Hidden by status','fixture',1002,NULL,'hidden'),
     (29,'Deleted by status','fixture',1003,NULL,'deleted');
   INSERT INTO artist_song_credits VALUES(7,26),(7,27),(7,28),(7,29);
   INSERT INTO playlists VALUES
     (4,'Turned off only','Public',true,'2026-01-01'),
     (5,'Inactive only','Public',true,'2026-01-02');
   INSERT INTO artist_official_playlists VALUES(7,4),(7,5);
   INSERT INTO playlist_songs VALUES(1,26),(4,26),(5,27);
 `);
 assert.deepEqual(read('songs').map(song=>song.id),['21','20']);
 assert.deepEqual(read('playlists'),[{id:'1',title:'Official'}]);

 sql('UPDATE songs SET total_plays=NULL WHERE song_id=26');
 assert.deepEqual(read('songs').map(song=>song.id),['21','20']);

 sql("INSERT INTO albums(album_id,artist_id,title,release_date,artist_profile_public) VALUES(13,7,'Unknown release',NULL,true); UPDATE songs SET release_date=NULL WHERE song_id=20;");
 assert.deepEqual(read('albums').map(x=>x.id),['10','9','13']);
 assert.deepEqual(read('songs').map(x=>x.id),['21','20']);
 sql(`INSERT INTO artists(artist_id,name,artist_visibility) VALUES(8,'Coartist','public');
 INSERT INTO artist_song_credits VALUES(8,20);
 INSERT INTO songs(song_id,title,audio_url,total_plays) SELECT i,'Rank '||i,'fixture',100+i FROM generate_series(30,35) i;
 INSERT INTO artist_song_credits SELECT 7,i FROM generate_series(30,35) i;
 UPDATE songs SET release_date='2024-01-01' WHERE song_id BETWEEN 30 AND 35;`);
 assert.deepEqual(read('songs').map(x=>x.id),['35','34','33','32','31']);
 assert.deepEqual(JSON.parse(sql("SELECT artist_profile_content(8,'songs');")),[{id:'20',title:'First'}]);
 assert.deepEqual(read('playlists'),[{id:'1',title:'Official'}]);
 for (const name of ['019_playable_catalog.sql', '020_public_song_credits.sql']) {
  sql(await readFile(new URL('../../database/migrations/' + name, import.meta.url), 'utf8'));
 }
 sql("UPDATE songs SET album_id=9, audio_url='', total_plays=1000 WHERE song_id=21; UPDATE songs SET album_id=9 WHERE song_id=24;");
 const creditRows = JSON.parse(sql("SELECT jsonb_agg(x) FROM catalog_song_artist_credits(ARRAY[20]::bigint[]) x;"));
 assert.deepEqual(creditRows.map(credit => [credit.artist_id, credit.is_public]), [['7', true], ['8', true]]);
 assert.equal(sql("SELECT has_function_privilege('anon', 'catalog_song_artist_credits(bigint[])', 'execute');"), 'f');
 const client={from(){return {select(){return this;},eq(){return this;},async maybeSingle(){return {data:{id:'7',name:'Synthetic',image_url:null,biography:null},error:null};}};},async rpc(name,args){
  if (name === 'artist_profile_song_candidates') {
   const candidates = JSON.parse(sql(`SELECT COALESCE(jsonb_agg(x),'[]'::jsonb) FROM artist_profile_song_candidates(7,${args.p_offset},${args.p_limit}) x;`));
   return { data: candidates, error: null };
  }
  return {data:read(args.p_section),error:null};
 }};
 const app=express();app.use('/api/v1/artists',createArtistRouter(createArtistRepository({getClient:async()=>client, managedMediaReady:true})));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try {
  const base = `http://127.0.0.1:${server.address().port}/api/v1/artists/7`;
  const songsResponse = await fetch(base + '/songs');
  assert.equal(songsResponse.status, 200);
  assert.deepEqual((await songsResponse.json()).data.map(song => song.id), ['21', '35', '34', '33', '32']);
  for (const section of ['albums', 'playlists']) {
   const response = await fetch(base + '/' + section);
   assert.equal(response.status,200);
   assert.deepEqual((await response.json()).data,read(section));
  }
 } finally { await new Promise(resolve=>server.close(resolve)); }
 sql("UPDATE artists SET artist_visibility='hidden' WHERE artist_id=7");
 const denied=spawnSync('docker',['exec','-i',container,'psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d','fixture'],{input:"SELECT artist_profile_content(7,'songs');",encoding:'utf8'});assert.notEqual(denied.status,0);
});
