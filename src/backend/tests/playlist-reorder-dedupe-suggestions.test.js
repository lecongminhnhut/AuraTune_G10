import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

// Keep every storage call local, including deployments without Supabase credentials.
process.env.SUPABASE_URL = 'https://local-test.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'local-test-key';
const { supabase } = await import('../../database/supabaseClient.js');
const { createPlaylistRepository, playlistRepository: repo } = await import('../repositories/playlistRepository.js');
const service = await import('../services/playlistService.js');
const { rankPlaylistSuggestions, parseSuggestionLimit } = await import('../services/playlistSuggestionService.js');

const migration = (name) => readFile(new URL('../../database/migrations/' + name, import.meta.url), 'utf8');

// Replaces repository methods for one test and restores them afterwards.
let originals;
const patchRepo = (methods) => { for (const [name, fn] of Object.entries(methods)) { originals.repo[name] ??= repo[name]; repo[name] = fn; } };
beforeEach(() => {
  originals = { repo: {}, from: supabase.from };
  // getPlaylist reads members and bookmarks straight from Supabase.
  const single = async () => ({ data: null, error: null });
  const filter = () => Object.assign(Promise.resolve({ data: [], error: null }), { eq: filter, maybeSingle: single });
  supabase.from = () => ({ select: () => ({ eq: filter }) });
  service.resetCreateRequestCache();
});
afterEach(() => {
  Object.assign(repo, originals.repo);
  supabase.from = originals.from;
});

const ownedRow = { id: '5', playlist_id: 5, title: 'Mine', name: 'Mine', user_id_creator: 'owner', status: 'Private', is_official: false, is_collaborative: false };

describe('item 13: reordering songs inside a playlist', () => {
  test('keeps hidden members in their slots and applies the visible order', () => {
    // 2 is inactive in the catalog, so the client only sees 1, 3, 4.
    assert.deepEqual(service.mergeVisibleOrder(['1', '2', '3', '4'], ['4', '1', '3']), ['4', '2', '1', '3']);
    assert.deepEqual(service.mergeVisibleOrder(['1', '2'], ['2', '1']), ['2', '1']);
  });

  test('rejects an order that names a song outside the playlist or repeats one', () => {
    assert.equal(service.mergeVisibleOrder(['1', '2'], ['1', '9']), null);
    assert.equal(service.mergeVisibleOrder(['1', '2'], ['1', '1']), null);
  });

  test('persists the full order through the reorder RPC even when a member is hidden', async () => {
    const saved = [];
    patchRepo({
      findById: async () => ownedRow,
      getMemberIds: async () => ['10', '11', '12'],
      reorder: async (_id, ids) => { saved.push(ids); },
      getSongs: async () => saved.at(-1).filter((id) => id !== '11').map((song_id) => ({ song_id, title: 'Song ' + song_id, duration: 60 })),
    });
    const playlist = await service.reorderSongs('5', 'owner', ['12', '10']);
    assert.deepEqual(saved, [['12', '11', '10']]);
    assert.deepEqual(playlist.trackIds, ['12', '10']);
  });

  test('answers 409 for a stale order so the client can roll back and reload', async () => {
    patchRepo({ findById: async () => ownedRow, getMemberIds: async () => ['10', '11'], reorder: async () => assert.fail('must not write') });
    await assert.rejects(service.reorderSongs('5', 'owner', ['10', '99']), { status: 409, code: 'PLAYLIST_CHANGED' });
    await assert.rejects(service.reorderSongs('5', 'owner', ['t1']), { status: 400 });
  });

  test('only the owner or a collaborator can reorder', async () => {
    patchRepo({ findById: async () => ownedRow, isCollaborator: async () => false });
    await assert.rejects(service.reorderSongs('5', 'stranger', ['10']), { status: 403 });
  });
});

describe('item 15: saving to a playlist several times', () => {
  test('a double submit with one request key creates a single playlist', async () => {
    let creates = 0;
    patchRepo({
      create: async (userId, input) => { creates += 1; await new Promise((resolve) => setTimeout(resolve, 10)); return { ...ownedRow, id: '42', name: input.title, title: input.title, user_id_creator: userId }; },
      findById: async () => ({ ...ownedRow, id: '42' }),
      getSongs: async () => [],
    });
    const input = { title: 'Chill', requestKey: 'create-abc12345' };
    const [first, second] = await Promise.all([service.createPlaylist('owner', input), service.createPlaylist('owner', input)]);
    const third = await service.createPlaylist('owner', input);
    assert.equal(creates, 1);
    assert.equal(first.id, '42');
    assert.equal(second.id, '42');
    assert.equal(third.id, '42');
    assert.equal(third.deduplicated, true);
  });

  test('different keys, or no key, still create separate playlists', async () => {
    let next = 0;
    patchRepo({ create: async () => ({ ...ownedRow, id: String(++next) }) });
    assert.equal((await service.createPlaylist('owner', { title: 'A', requestKey: 'key-one-0001' })).id, '1');
    assert.equal((await service.createPlaylist('owner', { title: 'A', requestKey: 'key-two-0002' })).id, '2');
    assert.equal((await service.createPlaylist('owner', { title: 'A' })).id, '3');
    await assert.rejects(service.createPlaylist('owner', { title: 'A', requestKey: 'bad key!' }), { status: 400 });
  });

  test('a failed create releases the key so the user can retry', async () => {
    let calls = 0;
    patchRepo({ create: async () => { calls += 1; if (calls === 1) throw new Error('network'); return { ...ownedRow, id: '7' }; } });
    await assert.rejects(service.createPlaylist('owner', { title: 'A', requestKey: 'retry-key-01' }));
    assert.equal((await service.createPlaylist('owner', { title: 'A', requestKey: 'retry-key-01' })).id, '7');
  });

  test('the repository returns the stored playlist when the request key is already used', async () => {
    const inserts = [];
    const client = {
      from: () => ({
        insert: (row) => { inserts.push(row); return { select: () => ({ single: async () => ({ data: null, error: { code: '23505', message: 'duplicate key' } }) }) }; },
        select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { playlist_id: 8, id: '8', name: 'Chill' }, error: null }) }) }) }),
      }),
    };
    const row = await createPlaylistRepository(client).create('owner', { title: 'Chill', requestKey: 'create-abc12345' });
    assert.equal(row.id, '8');
    assert.equal(row.deduplicated, true);
    assert.equal(inserts.length, 1);
    assert.equal(inserts[0].client_request_key, 'create-abc12345');
  });

  test('before migration 021 the repository still creates the playlist without the key column', async () => {
    const inserts = [];
    const client = {
      from: () => ({
        insert: (row) => {
          inserts.push(row);
          const error = 'client_request_key' in row ? { code: 'PGRST204', message: "Could not find the 'client_request_key' column of 'playlists'" } : null;
          return { select: () => ({ single: async () => ({ data: error ? null : { playlist_id: 9, id: '9', name: row.name }, error }) }) };
        },
      }),
    };
    const row = await createPlaylistRepository(client).create('owner', { title: 'Chill', requestKey: 'create-abc12345' });
    assert.equal(row.id, '9');
    assert.equal(inserts.length, 2);
    assert.equal('client_request_key' in inserts[1], false);
  });

  test('adding a song that is already in the playlist reports it instead of failing', async () => {
    patchRepo({ findById: async () => ownedRow, addSongs: async () => ({ added: 0, invalid: 0, songIds: [], duplicateIds: ['10'] }) });
    assert.deepEqual(await service.addSongs('5', 'owner', ['10']), { id: '5', added: 0, songIds: [], duplicates: 1, duplicateIds: ['10'] });
  });

  test('migration 021 removes duplicate memberships and makes saves idempotent in Postgres', async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE TABLE playlists (playlist_id bigint GENERATED BY DEFAULT AS IDENTITY (START WITH 100) PRIMARY KEY, user_id_creator text, name text NOT NULL);
        CREATE TABLE playlist_songs (playlist_id bigint, song_id bigint, sort_order integer NOT NULL DEFAULT 0, added_at timestamptz NOT NULL DEFAULT now());
        INSERT INTO playlists (playlist_id, user_id_creator, name) VALUES (1, 'a', 'One');
        INSERT INTO playlist_songs (playlist_id, song_id, sort_order, added_at) VALUES
          (1, 5, 0, '2026-01-01'), (1, 5, 1, '2026-01-02'), (1, 6, 2, '2026-01-03'), (1, 5, 3, '2026-01-01');
      `);
      const sql = await migration('021_playlist_idempotent_saves.sql');
      await db.exec(sql);
      await db.exec(sql); // re-runnable
      const rows = (await db.query('SELECT song_id::int AS song_id, sort_order FROM playlist_songs ORDER BY song_id')).rows;
      assert.deepEqual(rows.map((row) => row.song_id), [5, 6]);
      await assert.rejects(db.exec("INSERT INTO playlist_songs (playlist_id, song_id) VALUES (1, 6)"), (error) => error.code === '23505');
      await db.exec("INSERT INTO playlists (user_id_creator, name, client_request_key) VALUES ('a', 'Chill', 'create-abc12345')");
      await assert.rejects(db.exec("INSERT INTO playlists (user_id_creator, name, client_request_key) VALUES ('a', 'Chill', 'create-abc12345')"), (error) => error.code === '23505');
      await db.exec("INSERT INTO playlists (user_id_creator, name, client_request_key) VALUES ('b', 'Chill', 'create-abc12345')");
      await db.exec("INSERT INTO playlists (user_id_creator, name) VALUES ('a', 'No key'), ('a', 'No key')");
      await assert.rejects(db.exec("INSERT INTO playlists (user_id_creator, name, client_request_key) VALUES ('a', 'x', 'bad key!')"), (error) => error.code === '23514');
    } finally {
      await db.close();
    }
  });

  test('migration 021 adds no second index when the ER primary key already exists', async () => {
    const db = new PGlite();
    try {
      await db.exec(`
        CREATE TABLE playlists (playlist_id bigint PRIMARY KEY, user_id_creator text, name text NOT NULL);
        CREATE TABLE playlist_songs (playlist_id bigint, song_id bigint, added_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (playlist_id, song_id));
      `);
      await db.exec(await migration('021_playlist_idempotent_saves.sql'));
      const indexes = (await db.query("SELECT indexname FROM pg_indexes WHERE tablename = 'playlist_songs'")).rows.map((row) => row.indexname);
      assert.deepEqual(indexes, ['playlist_songs_pkey']);
    } finally {
      await db.close();
    }
  });
});

describe('review #117: creating a playlist with songs is one idempotent operation', () => {
  // A fake store: the playlist row and its members survive a lost HTTP response.
  const setup = ({ failAppendTimes = 0 } = {}) => {
    const state = { creates: 0, appends: 0, deletes: 0, members: [], failAppend: failAppendTimes };
    patchRepo({
      validateSongs: async (ids) => ({ valid: ids.map(String).filter((id) => /^\d+$/.test(id)), invalid: ids.filter((id) => !/^\d+$/.test(String(id))).length }),
      create: async () => { state.creates += 1; return { ...ownedRow, id: '42' }; },
      findById: async () => ({ ...ownedRow, id: '42' }),
      appendSongs: async (_id, _user, ids) => {
        state.appends += 1;
        if (state.failAppend > 0) { state.failAppend -= 1; throw Object.assign(new Error('upstream timeout'), { code: '57014' }); }
        const added = ids.filter((id) => !state.members.includes(id));
        state.members.push(...added);
        return { added: added.length, songIds: added, duplicateIds: ids.filter((id) => !added.includes(id)) };
      },
      getSongs: async () => state.members.map((song_id) => ({ song_id, title: 'Song ' + song_id, duration: 60 })),
      delete: async () => { state.deletes += 1; },
    });
    return state;
  };
  const input = { title: 'Queue', requestKey: 'create-queue-0001', songIds: ['10', '11'] };

  test('the playlist and its songs are saved by one request', async () => {
    const state = setup();
    const playlist = await service.createPlaylist('owner', input);
    assert.equal(state.creates, 1);
    assert.deepEqual(playlist.trackIds, ['10', '11']);
  });

  test('sending the same request again after a lost response keeps one playlist with each song once', async () => {
    const state = setup();
    await service.createPlaylist('owner', input); // saved, but the browser never saw the answer
    const again = await service.createPlaylist('owner', input);
    assert.equal(state.creates, 1);
    assert.equal(again.id, '42');
    assert.equal(again.deduplicated, true);
    assert.deepEqual(state.members, ['10', '11']);
    assert.equal(state.deletes, 0);
  });

  test('a failed append is reported without deleting anything, and a retry completes the save', async () => {
    const state = setup({ failAppendTimes: 1 });
    await assert.rejects(service.createPlaylist('owner', input), { status: 503, code: 'PLAYLIST_SONGS_PENDING' });
    assert.equal(state.deletes, 0);
    const retried = await service.createPlaylist('owner', input);
    assert.equal(state.creates, 1);
    assert.deepEqual(retried.trackIds, ['10', '11']);
  });

  test('songs outside the catalog are rejected before any playlist is written', async () => {
    const state = setup();
    await assert.rejects(service.createPlaylist('owner', { ...input, songIds: ['t1'] }), { status: 422 });
    assert.equal(state.creates, 0);
    await assert.rejects(service.createPlaylist('owner', { ...input, songIds: 'x' }), { status: 400 });
  });

  test('the If-Match reorder also keeps hidden members in their slots', async () => {
    const calls = [];
    patchRepo({ getMemberIds: async () => ['1', '2', '3'], workflowAccess: async (...args) => { calls.push(args); return { id: '5' }; } });
    const principal = { id: 'owner', session_id: 's', device: 'd' };
    await service.mutateWorkflowPlaylist(principal, '5', 'reorder', '"playlist-4"', { songIds: ['3', '1'] });
    assert.deepEqual(calls[0][4], { songIds: ['3', '2', '1'] });
    // An order that does not fit is left for the RPC, which checks access first.
    await service.mutateWorkflowPlaylist(principal, '5', 'reorder', '"playlist-4"', { songIds: ['9'] });
    assert.deepEqual(calls[1][4], { songIds: ['9'] });
  });
});

describe('item 18: suggestions for this playlist', () => {
  const song = (song_id, artist_id, genre, extra = {}) => ({ song_id, title: 'Song ' + song_id, artist: 'Artist ' + artist_id, artist_id, genre, audio_url: 'https://cdn.example/' + song_id + '.mp3', is_active: true, source: 'database', ...extra });
  const catalog = [
    song('1', 'a', 'Pop'), song('2', 'a', 'Rock'), song('3', 'b', 'pop'), song('4', 'c', 'Jazz'),
    song('5', 'd', 'Jazz'), song('6', 'a', 'Pop'), song('7', 'e', 'Indie'), song('8', 'f', 'Pop', { audio_url: null }),
  ];

  test('ranks same-artist songs first, then same-genre songs, then popular songs', () => {
    const items = rankPlaylistSuggestions([song('1', 'a', 'Pop')], catalog, new Map([['4', 9], ['5', 3], ['7', 20]]), { limit: 10 });
    assert.deepEqual(items.map((item) => item.song_id), ['6', '2', '3', '7', '4', '5']);
    assert.deepEqual(items.map((item) => item.reason), ['artist', 'artist', 'genre', 'popular', 'popular', 'popular']);
    assert.equal('audio_url' in items[0], false);
  });

  test('never suggests a song already in the playlist, including hidden members', () => {
    const items = rankPlaylistSuggestions([song('1', 'a', 'Pop')], catalog, new Map(), { memberIds: ['1', '6'] });
    assert.equal(items.some((item) => ['1', '6'].includes(item.song_id)), false);
  });

  test('falls back to popular songs for an empty playlist and respects the limit', () => {
    const items = rankPlaylistSuggestions([], catalog, new Map([['5', 7], ['3', 2]]), { limit: 3 });
    assert.deepEqual(items.map((item) => item.song_id), ['5', '3', '1']);
    assert.ok(items.every((item) => item.reason === 'popular'));
  });

  test('limit accepts 1 to 20 and defaults to 10', () => {
    assert.equal(parseSuggestionLimit(undefined), 10);
    assert.equal(parseSuggestionLimit('5'), 5);
    assert.equal(parseSuggestionLimit('0'), null);
    assert.equal(parseSuggestionLimit('21'), null);
  });

  test('the service serves the owner only and excludes the playlist songs', async () => {
    patchRepo({ findById: async () => ownedRow, getSongs: async () => [song('1', 'a', 'Pop')], getMemberIds: async () => ['1'] });
    const fakeCatalog = { listSongs: async () => catalog, listPlayRows: async () => [{ song_id: 7 }, { song_id: 7 }] };
    const result = await service.getSuggestions('5', 'owner', '4', { catalog: fakeCatalog });
    assert.deepEqual(result.items.map((item) => item.song_id), ['6', '2', '3', '7']);
    await assert.rejects(service.getSuggestions('5', 'stranger', undefined, { catalog: fakeCatalog }), { status: 403 });
    await assert.rejects(service.getSuggestions('5', 'owner', '50', { catalog: fakeCatalog }), { status: 400 });
  });
});
