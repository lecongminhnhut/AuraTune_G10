import test from 'node:test'
import assert from 'node:assert/strict'
import { createGetSong } from '../controllers/songController.js'
import { createSearchRepository } from '../repositories/searchRepository.js'
import { findSongById, listCatalogSongs } from '../repositories/songRepository.js'

const BIG_ID = '9007199254740993'

test('catalog, detail and search use song credits for the primary artist and preserve the feat', async () => {
  const rows = [
    { song_id: '32', title: 'Sói', audio_url: 'wolf.mp3', albums: { artists: { artist_id: '10', name: 'Yan' } } },
    { song_id: '67', title: 'Meo', audio_url: 'meo.mp3', albums: null },
  ];
  const credits = [
    { song_id: '32', artist_id: '11', name: 'nhien', is_public: true, is_featured: false },
    { song_id: '32', artist_id: '10', name: 'Yan', is_public: true, is_featured: true },
    { song_id: '67', artist_id: '17', name: 'Euphoria', is_public: false, is_featured: false },
  ];
  const client = {
    from(table) {
      assert.ok(['songs', 'playable_catalog_songs'].includes(table));
      let id;
      return {
        select() { return this; },
        order() { return this; },
        eq(_field, value) { id = value; return this; },
        async range() { return { data: rows, error: null }; },
        async maybeSingle() { return { data: rows.find((row) => row.song_id === id), error: null }; },
      };
    },
    async rpc(name, { p_song_ids }) {
      assert.equal(name, 'catalog_song_artist_credit_roles');
      return { data: credits.filter((credit) => p_song_ids.includes(credit.song_id)), error: null };
    },
  };
  const song = await findSongById('32', { client, includeCredits: true });
  assert.deepEqual([song.artist, song.artist_id], ['nhien', '11']);
  assert.deepEqual(song.artist_credits, [
    { id: '11', name: 'nhien', is_public: true },
    { id: '10', name: 'Yan', is_public: true, is_featured: true },
  ]);
  const { songs } = await listCatalogSongs({ client });
  assert.deepEqual(songs.map(({ artist }) => artist), ['nhien', 'Euphoria']);
  const search = createSearchRepository(client);
  const { data } = await search.search({ q: 'Euphoria', type: 'tracks' });
  assert.deepEqual(data.map(({ id, artist }) => [id, artist]), [['67', 'Euphoria']]);
  const { data: featuredResults } = await search.search({ q: 'Yan', type: 'tracks' });
  assert.deepEqual(featuredResults.map(({ id, artist }) => [id, artist]), [['32', 'nhien']]);
});

test('catalog pages read only their database range plus one lookahead', async () => {
  let queries=0,read=0
  const rows=Array.from({length:4001},(_,i)=>({song_id:String(i+1)}))
  const client={from(table){
    assert.equal(table,'playable_catalog_songs')
    return {select(){return this},is(){return this},order(){return this},async range(start,end){
      queries++;const data=rows.slice(start,end+1);read+=data.length;return {data,error:null}
    }}
  }}
  const ids=[]
  for(let offset=0;;offset+=200){
    const page=await listCatalogSongs({client,limit:200,offset})
    ids.push(...page.songs.map(song=>song.song_id))
    if(!page.hasMore)break
  }
  assert.equal(queries,21);assert.equal(read,4021)
  assert.deepEqual(ids,rows.map(row=>row.song_id))
})

test('metadata lookup requests song_id as text before PostgREST can round a bigint', async () => {
  const selections = []
  const client = { from(table) {
    assert.equal(table, 'songs')
    return { select(columns) { selections.push(columns); return this }, eq() { return this }, async maybeSingle() {
      return { data: { song_id: selections.at(-1).includes('song_id:song_id::text') ? BIG_ID : Number(BIG_ID), title: 'Large ID' }, error: null }
    } }
  } }
  const song = await findSongById(BIG_ID, { client })
  assert.equal(song.song_id, BIG_ID)
  assert.match(selections[0], /song_id:song_id::text/)
})

test('managed artist IDs stay exact on both sides of the public-view lookup', async () => {
  const client = { from(table) {
    if (table === 'artist_profile_public') return {
      select(columns) { assert.match(columns, /id:id::text/); return this },
      async in() { return { data: [{ id: BIG_ID }], error: null } },
    }
    assert.equal(table, 'songs')
    return {
      select(columns) { assert.match(columns, /management_artist_id:management_artist_id::text/); return this },
      eq() { return this },
      async maybeSingle() { return { data: {
        song_id: '3000', management_artist_id: BIG_ID, artist_preference: 'active',
      }, error: null } },
    }
  } }
  const song = await findSongById('3000', { client })
  assert.equal(song.management_artist_id, BIG_ID)
  assert.equal(song.is_active, true)
})

test('catalog and metadata require a configured managed media adapter', async () => {
  const rows = [
    { song_id: '1', title: 'Legacy', audio_url: 'legacy.mp3' },
    { song_id: '2', title: 'Managed', management_artist_id: '7', artist_preference: 'active' },
  ]
  const client = { from(table) {
    if (table === 'artist_profile_public') return { select() { return this }, async in() { return { data: [{ id: '7' }], error: null } } }
    assert.equal(table, 'playable_catalog_songs')
    let legacyOnly=false
    return { is() { legacyOnly=true; return this }, select() { return this }, order() { return this }, async range() { return { data: legacyOnly ? rows.filter(row=>row.management_artist_id==null) : rows, error: null } } }
  } }
  assert.deepEqual((await listCatalogSongs({ client })).songs.map((song) => song.song_id), ['1'])
  assert.deepEqual((await listCatalogSongs({ client, managedMediaReady: true })).songs.map((song) => song.song_id), ['1', '2'])
  const { songs: listed } = await listCatalogSongs({ client, includeUnavailable: true })
  assert.deepEqual(listed.map(({ song_id, album_id, is_playable }) => [song_id, album_id, is_playable]), [
    ['1', null, true], ['2', null, false],
  ])

  const managed = { song_id: '2', title: 'Managed', managed: true, is_active: true }
  const response = () => ({ body: null, json(value) { this.body = value; return this } })
  const unavailable = response()
  await createGetSong({ lookup: async () => managed })({ params: { id: '2' } }, unavailable)
  assert.equal(unavailable.body.data.is_active, false)
  const incomplete = response()
  await createGetSong({ lookup: async () => managed, managedMedia: {} })({ params: { id: '2' } }, incomplete)
  assert.equal(incomplete.body.data.is_active, false)
  const available = response()
  await createGetSong({ lookup: async () => managed, managedMedia: { open() {} } })({ params: { id: '2' } }, available)
  assert.equal(available.body.data.is_active, true)

  const playback = response()
  await createGetSong({
    lookup: async (id, { includeCredits }) => {
      assert.equal(id, '2')
      assert.equal(includeCredits, false)
      return managed
    },
    managedMedia: { open() {} },
  })({ params: { id: '2' }, query: { view: 'playback' } }, playback)
  assert.deepEqual(playback.body.data, { id: '2', is_active: true })
})
