import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import { createClient } from '@supabase/supabase-js';
import { createSongRouter } from '../../routes/songRoutes.js';
import { findSongById, listCatalogSongs } from '../../repositories/songRepository.js';
import { createLyricsSearchRepository } from '../../repositories/lyricsSearchRepository.js';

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
