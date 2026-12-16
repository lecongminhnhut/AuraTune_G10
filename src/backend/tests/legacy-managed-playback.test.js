import assert from 'node:assert/strict';
import { once } from 'node:events';
import { after, before, test } from 'node:test';
import express from 'express';
import { normalizeSong } from '../repositories/songRepository.js';
import { createSongRouter } from '../routes/songRoutes.js';
import { openLegacyManagedSource } from '../services/managedMediaAdapter.js';

const storageOrigin = 'https://auratune-fixture.supabase.co';
const audioPath = '/storage/v1/object/public/music/track.mp3';
const trustedUrl = storageOrigin + audioPath;
const originalEnvironment = new Map();
const cloudinaryVariables = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
  'CLOUDINARY_URL',
];

before(() => {
  for (const key of ['SUPABASE_URL', ...cloudinaryVariables]) {
    originalEnvironment.set(key, process.env[key]);
    delete process.env[key];
  }
  process.env.SUPABASE_URL = storageOrigin;
});

after(() => {
  for (const [key, value] of originalEnvironment) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

async function startFixture(t, getUpstream, audioUrl = trustedUrl) {
  const song = normalizeSong({
    song_id: '1',
    management_artist_id: '7',
    artist_preference: 'active',
    manager_public: true,
    audio_url: audioUrl,
  });
  const app = express();
  app.use('/songs', createSongRouter({
    lookup: async () => song,
    openLegacyManaged: url => openLegacyManagedSource(url, {
      lookupImpl: async () => [{ address: '1.1.1.1', family: 4 }],
      fetchImpl: async (url, options) => {
        assert.equal(url.href, trustedUrl);
        if (options.method === 'HEAD') {
          return new Response(null, {
            headers: { 'content-length': '8', 'content-type': 'audio/mpeg' },
          });
        }
        assert.equal(options.method, 'GET');
        assert.equal(options.headers.Range, 'bytes=2-4');
        return getUpstream(options.signal);
      },
    }),
  }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => {
    server.close(resolve);
    server.closeAllConnections();
  }));
  const base = `http://127.0.0.1:${server.address().port}/songs/1`;
  return {
    metadata: () => fetch(base, { signal: AbortSignal.timeout(3000) }),
    stream: () => fetch(base + '/stream', {
      headers: { Range: 'bytes=2-4' },
      signal: AbortSignal.timeout(3000),
    }),
  };
}

test('trusted Supabase legacy audio serves a 206 range without Cloudinary credentials', async t => {
  const fixture = await startFixture(t, () => new Response('cde', {
    status: 206,
    headers: { 'content-range': 'bytes 2-4/8' },
  }));
  const metadata = await fixture.metadata();
  assert.equal((await metadata.json()).data.is_active, true);
  const response = await fixture.stream();
  assert.equal(response.status, 206);
  assert.equal(response.headers.get('content-range'), 'bytes 2-4/8');
  assert.equal(await response.text(), 'cde');
});

test('legacy media from an untrusted origin is unavailable and never fetched', async t => {
  const untrustedUrl = 'https://untrusted.example.test' + audioPath;
  const fixture = await startFixture(t, () => assert.fail('unexpected upstream request'), untrustedUrl);
  const metadata = await fixture.metadata();
  assert.equal((await metadata.json()).data.is_active, false);
  const response = await fixture.stream();
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'media_unavailable');
  await assert.rejects(openLegacyManagedSource(untrustedUrl, {
    lookupImpl: () => assert.fail('unexpected DNS lookup'),
  }), /Media unavailable/);
});

test('a source that ignores Range is cancelled as soon as all requested bytes are read', async t => {
  const chunks = [Buffer.from('ab'), Buffer.from('cde'), Buffer.from('fgh')];
  let pulls = 0;
  let upstreamSignal;
  const fixture = await startFixture(t, signal => {
    upstreamSignal = signal;
    const body = new ReadableStream({
      pull(controller) { controller.enqueue(chunks[pulls++]); },
    }, { highWaterMark: 0 });
    return new Response(body);
  });
  const response = await fixture.stream();
  assert.equal(response.status, 206);
  assert.equal(await response.text(), 'cde');
  assert.equal(pulls, 2);
  assert.equal(upstreamSignal.aborted, true);
});

test('an upstream GET aborted before headers terminates with a JSON 503', async t => {
  let getStarted = false;
  const fixture = await startFixture(t, () => {
    getStarted = true;
    throw new DOMException('Fixture GET timed out', 'AbortError');
  });
  const response = await fixture.stream();
  assert.equal(getStarted, true);
  assert.equal(response.status, 503);
  assert.equal(response.headers.get('content-range'), null);
  assert.match(response.headers.get('content-type'), /^application\/json\b/);
  assert.equal((await response.json()).error, 'media_unavailable');
});

test('an upstream abort after bytes reach the client closes the response', async t => {
  let upstream;
  const fixture = await startFixture(t, () => new Response(new ReadableStream({
    start(controller) {
      upstream = controller;
      upstream.enqueue(Buffer.from('c'));
    },
  }), { status: 206, headers: { 'content-range': 'bytes 2-4/8' } }));

  const response = await fixture.stream();
  assert.equal(response.status, 206);
  const reader = response.body.getReader();
  const first = await reader.read();
  assert.equal(Buffer.from(first.value).toString(), 'c');
  upstream.error(new DOMException('Fixture GET timed out', 'AbortError'));
  await assert.rejects(reader.read(), { name: 'TypeError' });
});
