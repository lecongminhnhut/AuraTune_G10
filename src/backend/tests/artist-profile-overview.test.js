import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import express from 'express';
import {createArtistRepository} from '../repositories/artistRepository.js';
import {createArtistRouter} from '../routes/artistRoutes.js';
import {createFollowDatabase} from './fixtures/followDatabase.mjs';
import {postgresArtistClient} from './fixtures/artistDatabase.mjs';
import {postgrestQueryShim} from './fixtures/postgrestQueryShim.mjs';

let db,server,base,failCount=false;
before(async()=>{
  db=await createFollowDatabase();
  await db.exec(`
    INSERT INTO users(user_id,id) VALUES('fan-1','legacy-fan-1'),('fan-2','legacy-fan-2');
    INSERT INTO user_follows_artist(user_id,artist_id,created_at) VALUES('fan-1',9007199254740993,now()),('fan-2',9007199254740993,now()),('fan-1',2,now());
    CREATE TABLE songs (song_id bigint PRIMARY KEY, management_artist_id bigint, featured_artist_id bigint, total_plays bigint, deleted_at timestamptz);
    CREATE TABLE artist_song_credits (artist_id bigint, song_id bigint);
    INSERT INTO songs (song_id, featured_artist_id, total_plays) VALUES (1, 2, 9), (2, NULL, 3);
    INSERT INTO artist_song_credits (artist_id, song_id) VALUES (9007199254740993, 1), (2, 1), (9007199254740993, 2);
  `);
  const client=()=>{const profile=postgresArtistClient(db);const rows=postgrestQueryShim(db);
    return {from:table=>table==='artist_profile_public'?profile.from(table):rows.from(failCount?'missing_table':table)};};
  const app=express();
  app.use('/artists',createArtistRouter(createArtistRepository({getClient:async()=>client()})));
  server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));base=`http://127.0.0.1:${server.address().port}/artists`;
});
after(async()=>{await new Promise(resolve=>server?.close(resolve));await db?.close();});

test('public follower and play totals are aggregates behind the profile visibility gate',async()=>{
  const response=await fetch(base+'/9007199254740993/stats');
  assert.equal(response.status,200);
  assert.deepEqual((await response.json()).data,{followerCount:2,totalPlays:12});
  assert.deepEqual((await (await fetch(base+'/2/stats')).json()).data,{followerCount:1,totalPlays:9});
  for(const hidden of ['3','4','999'])assert.equal((await fetch(`${base}/${hidden}/stats`)).status,404);
  assert.equal((await fetch(base+'/abc/stats')).status,400);
  assert.equal((await fetch(base+'/2/stats?userId=fan-1')).status,400);
  failCount=true;
  try {const failed=await fetch(base+'/2/stats');assert.equal(failed.status,500);assert.equal((await failed.json()).data,null);}
  finally {failCount=false;}
});

function memoryClient({songs=[],albums=[],content={},failFrom=false}) {
  const tables={songs,albums};
  return {
    async rpc(name,args) {
      if(name==='artist_profile_song_candidates')return {data:args.p_offset===0?content.candidates ?? []:[],error:null};
      return {data:content[args.p_section] ?? [],error:null};
    },
    from(table) {
      if(failFrom)throw Error('schema differs');
      const filters=[];
      const builder={select:()=>builder,in:(column,values)=>{filters.push(row=>values.includes(String(row[column])));return builder;},
        is:(column)=>{filters.push(row=>row[column]==null);return builder;},eq:(column,value)=>{filters.push(row=>row[column]===value);return builder;},
        then:resolve=>resolve({data:tables[table].filter(row=>filters.every(filter=>filter(row))).map(row=>({...row,song_key:row.song_id==null?undefined:String(row.song_id),album_key:row.album_id==null?null:String(row.album_id)})),error:null})};
      return builder;
    },
  };
}

test('popular songs carry plays, duration and safe covers; albums carry cover, year and size',async()=>{
  const client=memoryClient({
    content:{candidates:[{song_id:'11',title:'Hit',audio_url:'https://cdn.test/a.mp3'},{song_id:'12',title:'B-side',audio_url:'https://cdn.test/b.mp3'}],
      albums:[{id:'21',title:'Long play'},{id:'22',title:'One song'}]},
    songs:[
      {song_id:11,title:'Hit',total_plays:1200,duration:215,image_url:'javascript:alert(1)',album_id:21,audio_url:'https://cdn.test/a.mp3'},
      {song_id:12,title:'B-side',total_plays:null,duration:-1,image_url:'https://img.test/b.jpg',album_id:23},
      {song_id:13,album_id:21,deleted_at:null,admin_restricted:false},{song_id:14,album_id:22,deleted_at:null,admin_restricted:false},
      {song_id:15,album_id:22,deleted_at:'2026-01-01',admin_restricted:false},{song_id:16,album_id:21,deleted_at:null,admin_restricted:true},
    ].map(row=>({deleted_at:null,admin_restricted:false,...row})),
    albums:[{album_id:21,title:'Long play',image_url:'https://img.test/lp.jpg',release_date:'2024-05-01',artist_profile_public:true},
      {album_id:22,title:'One song',image_url:null,release_date:null,artist_profile_public:true},
      {album_id:23,title:'Unpublished',image_url:'https://img.test/secret.jpg',artist_profile_public:false}],
  });
  const repository=createArtistRepository({getClient:async()=>client});
  const songs=await repository.readContent('9007199254740993','songs');
  assert.deepEqual(songs,[
    {id:'11',title:'Hit',plays:1200,durationSeconds:215,coverUrl:'https://img.test/lp.jpg',album:{id:'21',title:'Long play'}},
    {id:'12',title:'B-side',plays:null,durationSeconds:null,coverUrl:'https://img.test/b.jpg',album:null},
  ]);
  assert.deepEqual(await repository.readContent('9007199254740993','albums'),[
    {id:'21',title:'Long play',coverUrl:'https://img.test/lp.jpg',releaseYear:2024,trackCount:2},
    {id:'22',title:'One song',coverUrl:null,releaseYear:null,trackCount:1},
  ]);
});

test('enrichment failure keeps the verified public id/title list',async()=>{
  const repository=createArtistRepository({getClient:async()=>memoryClient({failFrom:true,content:{albums:[{id:'21',title:'Long play'}]}})});
  assert.deepEqual(await repository.readContent('9007199254740993','albums'),[{id:'21',title:'Long play'}]);
});
