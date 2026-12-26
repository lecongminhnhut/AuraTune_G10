import {test} from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import {createArtistRouter} from '../routes/artistRoutes.js';
import {createArtistRepository} from '../repositories/artistRepository.js';
test('profile section routes return real repository results and isolate source errors',async()=>{
 const client={from(){return {select(){return this;},eq(){return this;},async maybeSingle(){return {data:{id:'7',name:'Artist',image_url:null,biography:null},error:null};}};},async rpc(_name,args){return args.p_section==='albums'?{error:{code:'XX000'}}:{data:args.p_section==='playlists'?[{id:'official-1',title:'Official',private:'secret'}]:[],error:null};}};
 const app=express();app.use('/artists',createArtistRouter(createArtistRepository({getClient:async()=>client})));const server=app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
 try {const base=`http://127.0.0.1:${server.address().port}/artists/7`;let r=await fetch(base+'/songs');assert.deepEqual((await r.json()).data,[]);r=await fetch(base+'/albums');assert.equal(r.status,500);r=await fetch(base+'/playlists');assert.deepEqual((await r.json()).data,[{id:'official-1',title:'Official'}]);assert.equal((await fetch(base+'/songs?limit=2')).status,400);}finally{await new Promise(resolve=>server.close(resolve));}
});

test('full artist song list includes public singles without a playable source', async () => {
  const tracks = [
    { song_id: '32', title: 'Sói', album_id: null, duration: '189', audio_url: 'fixture.mp3', play_count: '0' },
    { song_id: '68', title: 'Đông Về', album_id: null, management_artist_id: '11', artist_preference: 'active', audio_url: null, play_count: '0' },
  ];
  let failTracks = false;
  const client = {
    from(table) {
      return {
        select() { return this; },
        eq() { return this; },
        in(column, ids) {
          assert.equal(table, 'songs');
          assert.equal(column, 'song_id');
          return Promise.resolve({ data: tracks.filter(track => ids.includes(track.song_id)).map(track => ({ ...track, total_plays: 0 })) });
        },
        async maybeSingle() { return { data: { id: '11', name: 'nhien', image_url: null, biography: null } }; },
      };
    },
    async rpc(name, params) {
      if (name === 'chart_song_play_counts') return { data: [{ song_id: '32', play_count: '5' }] };
      if (name === 'catalog_song_artist_credit_roles') {
        return { data: params.p_song_ids.flatMap(song_id => [
          { song_id, artist_id: '11', name: 'nhien', is_public: true },
          { song_id, artist_id: '10', name: 'Yan', is_public: true, is_featured: true },
        ]) };
      }
      if (name === 'artist_profile_tracks' && failTracks) return { data: null, error: { code: 'PGRST202' } };
      assert.ok(['artist_profile_song_candidates', 'artist_profile_tracks'].includes(name));
      return { data: tracks };
    },
  };
  const app = express();
  app.use('/artists', createArtistRouter(createArtistRepository({ getClient: async () => client })));
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}/artists/11`;
    const [featured, full, invalid] = await Promise.all([fetch(`${base}/songs`), fetch(`${base}/songs?all=1`), fetch(`${base}/albums?all=1`)]);
    assert.deepEqual((await featured.json()).data, [{ id: '32', title: 'Sói' }]);
    const { data } = await full.json();
    assert.deepEqual(data.map(song => [song.id, song.album_id, song.play_count, song.duration, song.is_playable]), [
      ['32', null, '5', 189, true], ['68', null, '0', null, false],
    ]);
    for (const song of data) {
      assert.deepEqual(song.artist_credits.map(credit => [credit.name, Boolean(credit.is_featured)]), [['nhien', false], ['Yan', true]]);
      assert.equal(Object.hasOwn(song, 'audio_url'), false);
    }
    assert.equal(invalid.status, 400);
    failTracks = true;
    const failed = await fetch(`${base}/songs?all=1`);
    assert.equal(failed.status, 500);
    assert.equal((await failed.json()).data, null);
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
