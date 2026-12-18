import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { workflowSongEvidence } from '../services/catalogValidationService.js';
import { createGetSong } from '../controllers/songController.js';

const song = {
  source: 'database', is_active: true, audio_url: 'https://example.invalid/fixture.mp3',
};

test('workflow evidence on managed songs requires a usable controlled stream', async () => {
  const catalog = { rpc: async () => ({ data: { instrumental: true, indieViet: false } }) };
  const lookup = async () => ({ ...song, song_id: '45', managed: true, audio_url: null });
  const stream = { size: 100, createReadStream() {} };
  const req = { params: { id: '45' }, query: { view: 'workflow' } };
  const res = { json(payload) { this.data = payload.data; } };
  await createGetSong({ lookup, workflowCatalog: catalog, managedMedia: { open: async () => stream } })(req, res);
  assert.equal(res.data.playable, true);
  assert.deepEqual(res.data.filterEvidence, { instrumental: true, indieViet: false });
  await createGetSong({ lookup, workflowCatalog: catalog, managedMedia: { open: async () => null } })(req, res);
  assert.equal(res.data.playable, false);
  assert.equal(res.data.filterEvidence, null);
});

test('workflow metadata uses only the catalog-owner fields for the requested song', async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      CREATE ROLE anon;
      CREATE ROLE authenticated;
      CREATE ROLE service_role BYPASSRLS;
      CREATE TABLE public.songs (song_id bigint PRIMARY KEY, genre text, lyrics text);
      GRANT SELECT ON public.songs TO service_role;
      INSERT INTO public.songs VALUES
        (9007199254740993, 'Study', NULL),
        (9007199254740994, 'Instrumental', 'Vocal sample'),
        (9007199254740995, 'Indie', NULL),
        (9007199254740996, 'Indie Việt', ''),
        (9007199254740997, 'Indie Việt', NULL);
    `);
    const migration = await readFile(
      new URL('../../database/migrations/013_catalog_workflow_filters.sql', import.meta.url), 'utf8',
    );
    await db.exec(migration);
    await db.exec(`
      UPDATE public.songs SET is_instrumental = true WHERE song_id = 9007199254740993;
      UPDATE public.songs SET is_instrumental = false WHERE song_id = 9007199254740994;
      INSERT INTO public.song_catalog_tags (song_id, tag_key, matches) VALUES
        (9007199254740995, 'indie-viet', true),
        (9007199254740997, 'indie-viet', false);
    `);
    await db.exec(migration);
    const { rows: [permissions] } = await db.query(`
      SELECT
        has_table_privilege('authenticated', 'public.song_catalog_tags', 'UPDATE') AS editor,
        has_function_privilege('anon', 'public.song_workflow_filter_evidence(bigint)', 'EXECUTE') AS guest,
        has_function_privilege('service_role', 'public.song_workflow_filter_evidence(bigint)', 'EXECUTE') AS backend
    `);
    assert.deepEqual(permissions, { editor: false, guest: false, backend: true });

    await db.exec('SET ROLE service_role');
    const catalog = {
      async rpc(name, { p_song_id }) {
        assert.equal(name, 'song_workflow_filter_evidence');
        assert.equal(typeof p_song_id, 'string');
        const { rows: [row] } = await db.query(
          'SELECT public.song_workflow_filter_evidence($1::bigint) AS evidence', [p_song_id],
        );
        return { data: row.evidence, error: null };
      },
    };
    for (const [song_id, filterEvidence] of [
      ['9007199254740993', { instrumental: true }],
      ['9007199254740994', { instrumental: false }],
      ['9007199254740995', { indieViet: true }],
      ['9007199254740996', null],
      ['9007199254740997', { indieViet: false }],
      ['9007199254740998', null],
    ]) {
      assert.deepEqual(await workflowSongEvidence({ ...song, song_id }, { catalog }), {
        playable: true, catalogSource: 'database', filterEvidence,
      });
    }
  } finally {
    await db.close();
  }
});

test('workflow metadata leaves both filters unavailable when the approved lookup fails', async () => {
  const record = { ...song, song_id: '85101', genre: 'Indie Việt', lyrics: '', is_instrumental: true };
  const catalog = {
    async rpc() {
      return { data: { instrumental: true, indieViet: true }, error: { code: 'PGRST202' } };
    },
  };
  assert.equal((await workflowSongEvidence(record, { catalog })).filterEvidence, null);
  assert.equal((await workflowSongEvidence(record, {
    catalog: { async rpc() { throw new Error('offline'); } },
  })).filterEvidence, null);
  assert.equal((await workflowSongEvidence(record, {
    catalog: { async rpc() { return { data: { instrumental: 'true', indieViet: null }, error: null }; } },
  })).filterEvidence, null);
  const unread = { rpc() { assert.fail('demo or inactive songs must not query the catalog'); } };
  assert.equal((await workflowSongEvidence({ ...record, source: 'demo' }, { catalog: unread })).filterEvidence, null);
  assert.equal((await workflowSongEvidence({ ...record, is_active: false }, { catalog: unread })).filterEvidence, null);
});
