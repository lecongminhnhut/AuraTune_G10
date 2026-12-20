import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadArtistSection} from './artistProfileService.js';

test('artist sections distinguish an empty successful result from unavailable and malformed results',async()=>{
  const response=(data,status=200)=>({ok:status===200,json:async()=>data});
  const good=async()=>response({success:true,error:null,data:[]});
  assert.deepEqual(await loadArtistSection('1','albums',{fetchImpl:good}),[]);
  assert.deepEqual(await loadArtistSection('1','playlists',{fetchImpl:async()=>response({success:true,error:null,data:[{id:'official-1',title:'Official',secret:'private'}]})}),[{id:'official-1',title:'Official'}]);
  const bad=async()=>response({success:false,error:{code:'UNAVAILABLE'},data:null},503);
  await assert.rejects(loadArtistSection('1','albums',{fetchImpl:bad}));
  await assert.rejects(loadArtistSection('1','songs',{fetchImpl:async()=>response({success:true,error:null,data:[{id:'1',title:'A'},{id:'1',title:'B'}]})}));
  await assert.rejects(loadArtistSection('1','unknown',{fetchImpl:good}));
});

test('full song catalog retains unavailable singles and excludes audio source fields', async () => {
  const songs = await loadArtistSection('11', 'songs', {
    allSongs: true,
    fetchImpl: async (url) => {
      assert.ok(url.endsWith('/artists/11/songs?all=1'));
      return { ok: true, json: async () => ({ success: true, error: null, data: [
        { id: '68', title: 'Đông Về', is_playable: false, audio_url: null, play_count: '0', duration: null },
        { id: '32', title: 'Sói', is_playable: true, audio_url: 'internal.mp3', play_count: '5', duration: 189, artist_credits: [
          { id: '11', name: 'nhien', is_public: true }, { id: '10', name: 'Yan', is_public: true, is_featured: true },
        ] },
      ] }) };
    },
  });
  assert.deepEqual(songs.map(song => [song.id, song.albumId, song.isPlayable, song.playCount, song.duration]), [
    ['68', null, false, '0', null], ['32', null, true, '5', 189],
  ]);
  assert.deepEqual(songs[1].artistCredits.map(credit => [credit.name, credit.is_featured]), [['nhien', false], ['Yan', true]]);
  assert.ok(songs.every(song => !Object.hasOwn(song, 'audio_url')));
});

test('artist album cards use the stored cover and release date', async () => {
  const albums = await loadArtistSection('10', 'albums', {
    details: true,
    fetchImpl: async (url) => {
      assert.ok(url.endsWith('/artists/10/albums?details=1'));
      return { ok: true, json: async () => ({ success: true, error: null, data: [
        { id: '12', title: 'Thất Hình Đại Tội', cover_url: 'https://example.test/album.jpg', release_date: '2026-12-12' },
      ] }) };
    },
  });
  assert.deepEqual(albums, [{ id: '12', title: 'Thất Hình Đại Tội', coverArt: 'https://example.test/album.jpg', releaseDate: '2026-12-12' }]);
});
