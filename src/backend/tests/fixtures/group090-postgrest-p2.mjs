import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { createSongRouter } from '../../routes/songRoutes.js';
import { findSongById, listCatalogSongs } from '../../repositories/songRepository.js';
import { createLyricsSearchRepository } from '../../repositories/lyricsSearchRepository.js';
import { createHomeRepository } from '../../repositories/homeRepository.js';
import { createHomeRouter } from '../../routes/homeRoutes.js';
import { createAlbumRouter } from '../../routes/albumRoutes.js';
import { createAlbumRepository } from '../../repositories/albumRepository.js';
import { createArtistRepository } from '../../repositories/artistRepository.js';
import { createLyricsSearchController } from '../../controllers/lyricsSearchController.js';
import { createSearchController } from '../../controllers/searchController.js';
import { createSemanticSearchOrchestrator } from '../../services/semanticSearchOrchestrator.js';
import { createSemanticCatalogRepository } from '../../repositories/semanticCatalogRepository.js';
import { Readable } from 'node:stream';

const endpoint = process.env.GROUP090_POSTGREST_URL;
if (!endpoint) throw new Error('GROUP090_POSTGREST_URL must point to a disposable PostgREST fixture');

// Supabase JS appends /rest/v1 and sends a bearer token. The local fixture serves
// PostgREST at / and uses its anonymous database role without JWT authentication.
const fixtureFetch = (input, init) => {
  const url = new URL(input);
  url.pathname = url.pathname.replace(/^\/rest\/v1/, '');
  const headers = new Headers(init.headers);
  headers.delete('Authorization');
  return fetch(url, { ...init, headers });
};
const client = createClient(endpoint, 'fixture-key', {
  auth: { persistSession: false }, global: { fetch: fixtureFetch },
});

test('PostgREST metadata keeps a bigint song ID exact', async () => {
  const song = await findSongById('9007199254740993', { client });
  assert.equal(song.song_id, '9007199254740993');
  const managed = await findSongById('3000', { client });
  assert.equal(managed.management_artist_id, '9007199254740993');
  assert.equal(managed.is_active, true);
});

test('catalog and HTTP metadata agree with disabled managed playback', async () => {
  const app = express();
  app.use('/songs', createSongRouter({
    lookup: (id) => findSongById(id, { client }),
    listCatalog: (options) => listCatalogSongs({ ...options, client }),
  }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const [big, managed, stream, catalog] = await Promise.all([
      fetch(`${base}/songs/9007199254740993`),
      fetch(`${base}/songs/2000`),
      fetch(`${base}/songs/2000/stream`),
      fetch(`${base}/songs?limit=20`),
    ]);
    assert.equal(big.status, 200);
    assert.equal((await big.json()).data.id, '9007199254740993');
    assert.equal(managed.status, 200);
    assert.equal((await managed.json()).data.is_active, false);
    assert.equal(stream.status, 503);
    assert.equal((await catalog.json()).data.some((song) => song.song_id === '2000'), false);
    assert.equal((await listCatalogSongs({ client, managedMediaReady: true })).songs
      .some((song) => song.song_id === '2000'), true);
    assert.equal((await listCatalogSongs({ client, managedMediaReady: true })).songs
      .some((song) => song.song_id === '3000'), true);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('lyrics fallback and AI mapping use the full public PostgREST catalog', async () => {
  const repository = createLyricsSearchRepository(client);
  const fallback = await repository.searchFallback({ query: 'đúng lời', limit: 20 });
  const fallbackIds = fallback.data.map((song) => song.id);
  assert.equal(fallbackIds.includes('1'), false);
  assert.equal(fallbackIds.includes('1001'), true);
  assert.equal(fallbackIds.includes('2001'), false);
  assert.equal(fallbackIds.includes('2000'), false);
  const mapped = await repository.mapAiResults([{ id: '1' }, { id: '1001' }, { id: '2001' }]);
  assert.deepEqual(mapped.data.map((song) => song.id), ['1001']);
  assert.equal((await createLyricsSearchRepository(client, { managedMediaReady: true })
    .searchFallback({ query: 'đúng lời' })).data.some((song) => song.id === '2000'), true);
});

test('QA-02/07/09/10/16/25 PostgREST catalog, album, charts, credits and reviewed filter evidence agree', async () => {
  const managedMedia = { open: async () => ({ size: 32, contentType: 'audio/mpeg',
    createReadStream: ({ start, end }) => Readable.from([Buffer.alloc(end - start + 1)]) }) };
  const app = express();
  app.use(createHomeRouter(createHomeRepository({ client }), { managedMedia, now: () => new Date('2026-12-02T18:00:00Z') }));
  app.use(createAlbumRouter(createAlbumRepository(client)));
  app.use('/songs', createSongRouter({
    lookup: (id, options) => findSongById(id, { ...options, client }),
    listCatalog: (options) => listCatalogSongs({ ...options, client }),
    workflowCatalog: client,
    managedMedia,
  }));
  const api = app.listen(0, '127.0.0.1');
  await new Promise(resolve => api.once('listening', resolve));
  try {
    const url = `http://127.0.0.1:${api.address().port}`;
    const read = async path => {
      const response = await fetch(url + path);
      const body = await response.json();
      assert.equal(response.status, 200, JSON.stringify(body));
      return body.data;
    };
    const newAlbums = await read('/albums/new');
    assert.deepEqual(newAlbums.items[0].track_ids, ['45', '22', '2002']);
    const detail = await read('/albums/13');
    assert.deepEqual(detail.tracks.map(track => track.id), newAlbums.items[0].track_ids);
    const credits = [{ id: '7', name: 'Public artist', is_public: true },
      { id: '8', name: 'Private artist', is_public: false }, { id: '11', name: 'Guest performer', is_public: true }];
    assert.deepEqual(detail.tracks[1].artist_credits, credits);
    assert.deepEqual((await read('/songs/22')).artist_credits, credits);
    assert.deepEqual((await read('/songs?limit=200')).find(song => song.song_id === '22').artist_credits, credits);
    for (const [period, expected] of [['day', [['22',1], ['45',0]]], ['week', [['22',1], ['45',1]]], ['month', [['45',2], ['22',1]]]]) {
      const chart = await read(`/charts/songs?period=${period}&genre=ballad&limit=2`);
      assert.deepEqual(chart.items.map(song => [song.song_id, song.play_count]), expected);
      assert.equal(chart.total, 2);
    }
    const stream = await fetch(url + '/songs/22/stream', { headers: { Range: 'bytes=0-9' } });
    assert.equal(stream.status, 206);
    assert.equal((await stream.arrayBuffer()).byteLength, 10);
    assert.deepEqual((await read('/songs/22?view=workflow')).filterEvidence, { instrumental: false, indieViet: true });
    assert.deepEqual((await read('/songs/45?view=workflow')).filterEvidence, { instrumental: true, indieViet: false });
    assert.equal((await read('/songs/2002?view=workflow')).filterEvidence, null);
    const artists = createArtistRepository({ getClient: async () => client, managedMediaReady: true });
    assert.deepEqual((await artists.readContent('7', 'songs')).map(row => row.id), ['22', '45']);
    assert.deepEqual((await artists.readContent('11', 'songs')).map(row => row.id), ['22']);
  } finally { await new Promise(resolve => api.close(resolve)); }
});

const liveAi = process.env.QA_FIXTURE_AI_ENABLED === 'true';
test('QA-05/15 Express uses the real FastAPI lyric and vector search against disposable PostgREST', { skip: !liveAi }, async () => {
  const previousCloud = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = 'fixture-media';
  const app = express();
  app.get('/lyrics', createLyricsSearchController({ repository: createLyricsSearchRepository(client) }));
  const search = createSemanticSearchOrchestrator({ catalog: createSemanticCatalogRepository(client) });
  app.get('/search', createSearchController(undefined, search));
  const api = app.listen(0, '127.0.0.1');
  await new Promise(resolve => api.once('listening', resolve));
  const aiUrl = process.env.AI_SERVICE_URL;
  try {
    const base = `http://127.0.0.1:${api.address().port}`;
    const lyricsUrl = base + '/lyrics?' + new URLSearchParams({ q: 'đèn nhỏ bên hiên đợi mưa' });
    const lyric = await (await fetch(lyricsUrl)).json();
    assert.equal(lyric.meta?.search_mode, 'ai', JSON.stringify(lyric));
    assert.equal(lyric.data[0].id, '22');
    const searchUrl = base + '/search?' + new URLSearchParams({ mode: 'semantic', q: 'nhạc nhẹ nhàng để học vào đêm mưa', limit: '5' });
    const vector = await (await fetch(searchUrl)).json();
    assert.equal(vector.meta?.search_mode, 'semantic', JSON.stringify(vector));
    assert.ok(vector.data.some(song => song.id === '2004'), JSON.stringify(vector.data.map(song => song.id)));
    process.env.AI_SERVICE_URL = 'http://127.0.0.1:1';
    const fallback = await (await fetch(lyricsUrl)).json();
    assert.equal(fallback.meta.search_mode, 'keyword_fallback');
    assert.equal(fallback.data[0].id, '22');
    assert.equal((await (await fetch(searchUrl)).json()).meta.search_mode, 'keyword_fallback');
  } finally {
    process.env.AI_SERVICE_URL = aiUrl;
    if (previousCloud === undefined) delete process.env.CLOUDINARY_CLOUD_NAME;
    else process.env.CLOUDINARY_CLOUD_NAME = previousCloud;
    await new Promise(resolve => api.close(resolve));
  }
});
