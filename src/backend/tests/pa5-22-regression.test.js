import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createManagedMediaAdapter } from '../services/managedMediaAdapter.js';
import { createStudioUploadService } from '../services/studioUploadService.js';
import { createAdminSongRepository } from '../repositories/adminSongRepository.js';

const fakeCloud = {
  config: () => ({ cloud_name: 'fixture' }),
  url: () => 'https://res.cloudinary.com/fixture/video/authenticated/s--fixture--/track.mp3',
};
async function streamFixture(payload, range = 'bytes 1-3/5', status = 206) {
  const adapter = createManagedMediaAdapter({
    resolveObject: async () => 'fixture/track',
    cloudinary: fakeCloud,
    fetchImpl: async (_url, options) => options.method === 'HEAD'
      ? new Response(null, { headers: { 'content-length': '5' } })
      : new Response(payload, { status, headers: { 'content-range': range } }),
  });
  const source = await adapter.open('1');
  const chunks = [];
  for await (const chunk of source.createReadStream({ start: 1, end: 3 })) chunks.push(chunk);
  return Buffer.concat(chunks).toString();
}
test('managed media returns exactly the requested bytes', async () => {
  assert.equal(await streamFixture('bcd'), 'bcd');
});
test('managed media rejects a truncated 206 body despite a matching header', async () => {
  await assert.rejects(streamFixture('bc'), /Media unavailable/);
});
test('managed media rejects an oversized 206 body despite a matching header', async () => {
  await assert.rejects(streamFixture('bcde'), /Media unavailable/);
});
test('managed media rejects extra bytes in a later upstream chunk', async () => {
  const payload = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from('bcd'));
      controller.enqueue(Buffer.from('e'));
      controller.close();
    },
  });
  await assert.rejects(streamFixture(payload), /Media unavailable/);
});
test('managed media accepts an exact chunked response', async () => {
  const payload = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from('b'));
      controller.enqueue(Buffer.from('cd'));
      controller.close();
    },
  });
  assert.equal(await streamFixture(payload), 'bcd');
});
test('managed media still rejects a mismatched Content-Range', async () => {
  await assert.rejects(streamFixture('bcd', 'bytes 0-2/5'), /Media unavailable/);
});

test('managed media cancels rejected upstream status and mismatched range bodies', async () => {
  for (const [status, range] of [[200, 'bytes 1-3/5'], [206, 'bytes 0-2/5']]) {
    let cancelled = false;
    const body = new ReadableStream({ cancel() { cancelled = true; } });
    await assert.rejects(streamFixture(body, range, status), /Media unavailable/);
    assert.equal(cancelled, true);
  }
});
test('managed media withholds the terminal byte until exact upstream EOF', async () => {
  let finish;
  const payload = new ReadableStream({
    start(controller) {
      controller.enqueue(Buffer.from('bcd'));
      finish = () => controller.close();
    },
  });
  const adapter = createManagedMediaAdapter({
    resolveObject: async () => 'fixture/track', cloudinary: fakeCloud,
    fetchImpl: async (_url, options) => options.method === 'HEAD'
      ? new Response(null, { headers: { 'content-length': '5' } })
      : new Response(payload, { status: 206, headers: { 'content-range': 'bytes 1-3/5' } }),
  });
  const source = await adapter.open('1');
  const iterator = source.createReadStream({ start: 1, end: 3 })[Symbol.asyncIterator]();
  try {
    const first = await iterator.next();
    assert.equal(first.value.toString(), 'bc');
    finish();
    finish = null;
    assert.equal((await iterator.next()).value.toString(), 'd');
    assert.equal((await iterator.next()).done, true);
  } finally {
    finish?.();
    await iterator.return();
  }
});
test('managed media correctly handles a one-byte range', async () => {
  for (const [payload, valid] of [['b', true], ['be', false], ['', false]]) {
    const adapter = createManagedMediaAdapter({
      resolveObject: async () => 'fixture/track', cloudinary: fakeCloud,
      fetchImpl: async (_url, options) => options.method === 'HEAD'
        ? new Response(null, { headers: { 'content-length': '5' } })
        : new Response(payload, { status: 206, headers: { 'content-range': 'bytes 1-1/5' } }),
    });
    const source = await adapter.open('1');
    const read = async () => {
      const chunks = [];
      for await (const chunk of source.createReadStream({ start: 1, end: 1 })) chunks.push(chunk);
      return Buffer.concat(chunks).toString();
    };
    if (valid) assert.equal(await read(), 'b');
    else await assert.rejects(read(), /Media unavailable/);
  }
});

const uploadInput = {
  actor: { userId: 'fixture-artist', sessionId: 'fixture-session' },
  operationId: '11111111-1111-4111-8111-111111111111',
  metadata: { title: 'Fixture', genre: 'indie', duration: '0:01', rights: {
    confirmed: true, type: 'self_owned', attributionRequired: false,
  } },
  audio: Buffer.from('synthetic fixture'),
};
function uploadFixture(lookup) {
  return createStudioUploadService({
    repository: {
      reserve: async () => ({ status: 'acquired', objectId: 'fixture/track', token: 'fixture' }),
      finalize: async () => { throw Error('commit not acknowledged'); },
      lookup: async () => lookup,
    },
    provider: { upload: async () => {} },
    validateAudio: async () => {},
  });
}
test('upload reconciliation accepts a confirmed committed song ID', async () => {
  assert.deepEqual(await uploadFixture({ status: 'committed', songId: '42' }).upload(uploadInput),
    { songId: '42', replayed: true });
});
test('upload reconciliation rejects a committed status without a valid song ID', async () => {
  for (const songId of malformedSongIds) {
    await assert.rejects(uploadFixture({ status: 'committed', songId }).upload(uploadInput), /commit not acknowledged/);
  }
});
test('upload reconciliation never treats an operation still pending as success', async () => {
  await assert.rejects(uploadFixture({ status: 'pending', songId: null }).upload(uploadInput), /commit not acknowledged/);
});

const malformedSongIds = [undefined, null, '', 'abc', 42, 42n, '0', '-1', '01', ' 1', '1.0', '1\n', '1\r', '1\r\n', '1\t', '9223372036854775808'];
function acknowledgementFixture({ reservation, finalized, lookup }) {
  let uploads = 0;
  let lookups = 0;
  let cleanups = 0;
  const service = createStudioUploadService({
    repository: {
      reserve: async () => reservation ?? { status: 'acquired', objectId: 'fixture/track', token: 'fixture' },
      finalize: async () => finalized,
      lookup: async () => { lookups++; return lookup; },
    },
    provider: {
      upload: async () => { uploads++; },
      remove: async () => { cleanups++; },
    },
    validateAudio: async () => {},
  });
  return { service, counts: () => ({ uploads, lookups, cleanups }) };
}
test('upload accepts only a canonical committed reservation ID and never uploads on replay', async () => {
  for (const songId of malformedSongIds) {
    const fixture = acknowledgementFixture({ reservation: { status: 'committed', songId } });
    await assert.rejects(fixture.service.upload(uploadInput),
      error => error.status === 500 && error.code === 'INTERNAL_ERROR');
    assert.deepEqual(fixture.counts(), { uploads: 0, lookups: 0, cleanups: 0 });
  }
  for (const songId of ['1', '9223372036854775807']) {
    const fixture = acknowledgementFixture({ reservation: { status: 'committed', songId } });
    assert.deepEqual(await fixture.service.upload(uploadInput), { songId, replayed: true });
    assert.deepEqual(fixture.counts(), { uploads: 0, lookups: 0, cleanups: 0 });
  }
});
test('upload rejects malformed finalize acknowledgements unless lookup proves a valid commit', async () => {
  for (const finalized of malformedSongIds) {
    const fixture = acknowledgementFixture({ finalized, lookup: { status: 'committed', songId: '01' } });
    await assert.rejects(fixture.service.upload(uploadInput),
      error => error.status === 500 && error.code === 'INTERNAL_ERROR');
    assert.deepEqual(fixture.counts(), { uploads: 1, lookups: 1, cleanups: 0 });
  }
  const recovered = acknowledgementFixture({ finalized: null, lookup: { status: 'committed', songId: '42' } });
  assert.deepEqual(await recovered.service.upload(uploadInput), { songId: '42', replayed: true });
  assert.deepEqual(recovered.counts(), { uploads: 1, lookups: 1, cleanups: 0 });
});
test('upload returns valid finalize IDs without reconciliation or precision loss', async () => {
  for (const songId of ['1', '9223372036854775807']) {
    const fixture = acknowledgementFixture({ finalized: songId });
    assert.deepEqual(await fixture.service.upload(uploadInput), { songId, replayed: false });
    assert.deepEqual(fixture.counts(), { uploads: 1, lookups: 0, cleanups: 0 });
  }
});

const actor = { userId: 'fixture-admin', sessionId: 'fixture-session' };
function moderationFixture(data, error = null) {
  return createAdminSongRepository({ getClient: async () => ({
    rpc: async () => ({ data, error }),
  }) });
}
const restriction = { id: '42', changed: true, adminRestricted: true, moderationReason: 'Fixture', artistPreference: 'active' };
test('admin moderation accepts a matching persisted restriction and duplicate response', async () => {
  assert.deepEqual(await moderationFixture(restriction).moderate(actor, '42', 'restrict', 'Fixture'), restriction);
  const duplicate = { ...restriction, changed: false, moderationReason: 'Original' };
  assert.deepEqual(await moderationFixture(duplicate).moderate(actor, '42', 'restrict', 'Fixture'), duplicate);
  const legacy = { ...duplicate, moderationReason: null };
  assert.deepEqual(await moderationFixture(legacy).moderate(actor, '42', 'restrict', 'Fixture'), legacy);
});
test('admin moderation rejects malformed, foreign, or contradictory mutation acknowledgements', async () => {
  for (const data of [{}, { ...restriction, id: '43' }, { ...restriction, changed: 'true' },
    { ...restriction, adminRestricted: false }, { ...restriction, artistPreference: 'public' },
    { ...restriction, moderationReason: null }]) {
    await assert.rejects(moderationFixture(data).moderate(actor, '42', 'restrict', 'Fixture'),
      error => error.status === 500 && error.code === 'INTERNAL_ERROR');
  }
});
test('admin restore requires a cleared restriction and reason, independent of artist visibility', async () => {
  const restored = { ...restriction, adminRestricted: false, moderationReason: null, artistPreference: 'hidden' };
  assert.deepEqual(await moderationFixture(restored).moderate(actor, '42', 'restore'), restored);
  await assert.rejects(moderationFixture({ ...restored, moderationReason: 'Old' }).moderate(actor, '42', 'restore'),
    error => error.status === 500 && error.code === 'INTERNAL_ERROR');
});
test('admin authorization error is preserved and terminal delete cannot claim success', async () => {
  await assert.rejects(moderationFixture(null, { code: 'P0405' }).moderate(actor, '42', 'delete'),
    error => error.status === 403 && error.code === 'FORBIDDEN');
  await assert.rejects(moderationFixture(restriction).moderate(actor, '42', 'delete'),
    error => error.status === 500 && error.code === 'INTERNAL_ERROR');
});
