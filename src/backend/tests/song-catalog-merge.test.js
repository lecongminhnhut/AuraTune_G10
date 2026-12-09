import {test} from 'node:test';
import assert from 'node:assert/strict';
import {listAllCatalogSongs, listSongsByAlbumIds} from '../repositories/songRepository.js';

test('Home catalog keeps legacy songs and filters managed songs by their artist visibility', async()=>{
  const rows=[
    {song_id:1,album_id:1,audio_url:'legacy.mp3'},
    {song_id:2,album_id:1,management_artist_id:7,artist_preference:'active',audio_url:'private-object'},
    {song_id:3,album_id:1,management_artist_id:8,artist_preference:'active',audio_url:'private-object'},
    {song_id:4,album_id:1,management_artist_id:7,artist_preference:'hidden',audio_url:'private-object'},
  ];
  const client={from(table){
    if(table==='artist_profile_public')return {select(){return this;},async in(){return {data:[{id:'7'}],error:null};}};
    assert.equal(table,'songs');return {select(){return this;},in(){return this;},order(){return this;},async range(){return {data:rows,error:null};}};
  }};
  for(const songs of [await listAllCatalogSongs({client}),await listSongsByAlbumIds(['1'],{client})]) {
    assert.deepEqual(songs.map(song=>song.song_id),['1','2']);
    assert.equal(songs[1].audio_url,null);
  }
});

test('missing public artist view keeps legacy catalog songs and excludes unverified managed songs', async()=>{
  const rows=[
    {song_id:1,album_id:1,audio_url:'legacy.mp3'},
    {song_id:2,album_id:1,management_artist_id:7,artist_preference:'active',audio_url:'private-object'},
  ];
  const client={from(table){
    if(table==='artist_profile_public')return {select(){return this;},async in(){return {data:null,error:{code:'PGRST205'}};}};
    assert.equal(table,'songs');return {select(){return this;},order(){return this;},async range(){return {data:rows,error:null};}};
  }};
  const songs=await listAllCatalogSongs({client});
  assert.deepEqual(songs.map(song=>song.song_id),['1']);
});
