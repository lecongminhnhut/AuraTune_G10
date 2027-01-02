// PA5-11 reproducible migration, seed, readback, role-boundary, and recovery verifier.
// Runs entirely inside fresh in-memory PGlite instances; never touches shared Supabase.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const requireBackend = createRequire(new URL('../../backend/package.json', import.meta.url));
const { PGlite } = await import(
  process.env.PGLITE_MODULE_URL || pathToFileURL(requireBackend.resolve('@electric-sql/pglite')).href
);

const MIGRATIONS_DIR = new URL('../migrations/', import.meta.url);
const SEEDS_DIR = new URL('../seeds/pa5/', import.meta.url);

// Legacy file superseded by 008_playlist_schema_alignment.sql (excluded from fresh install).
export const EXCLUDED_LEGACY_MIGRATIONS = ['003_playlist_management.sql'];

// First 12 steps mirroring src/backend/tests/integration/services/run-local.sh.
export const INITIAL_UPGRADE_STEPS = [
  '001_auth_tables.sql',
  '__BASELINE__',
  '003_artist_visibility.sql',
  '004_artist_profile_read_policy.sql',
  '005_artist_follows.sql',
  '006_artist_studio_reads.sql',
  '007_listening_history.sql',
  '002_listening_history_index.sql',
  '008_playlist_schema_alignment.sql',
  '009_playlist_collaboration_preserve_visibility.sql',
  '009_song_comments.sql',
  '010_listening_history_retention_pagination.sql',
  '011_saved_albums.sql',
];

// Remaining 30 active migrations in strict dependency order (42 SQL migrations total + baseline).
export const UPGRADE_REMAINING_MIGRATIONS = [
  '012_artist_studio_metadata.sql',
  '012_playlist_collaboration_reorder_serialization.sql',
  '012_playlist_workflows.sql',
  '013_artist_studio_lifecycle.sql',
  '013_catalog_workflow_filters.sql',
  '014_artist_profile_content.sql',
  '015_artist_studio_upload.sql',
  '016_playlist_rpc_text_ids.sql',
  '017_admin_user_management.sql',
  '018_admin_content_moderation.sql',
  '019_admin_platform_statistics.sql',
  '019_playable_catalog.sql',
  '020_public_song_credits.sql',
  '021_listening_history_event_idempotency.sql',
  '021_playlist_idempotent_saves.sql',
  '021_song_featured_artist.sql',
  '022_catalog_song_artist_roles.sql',
  '022_public_play_count_events.sql',
  '023_artist_names_and_album_track_order.sql',
  '023_playlist_invitations.sql',
  '024_artist_profile_track_list.sql',
  '024_playlist_invitation_and_history_retry_fixes.sql',
  '025_public_listener_and_follower_counts.sql',
  '025_song_comment_replies.sql',
  '026_song_comment_replies_keep_on_delete.sql',
  '027_chart_song_play_counts.sql',
  '028_chart_artist_listener_counts.sql',
  '029_song_total_plays.sql',
  '030_playlist_save_with_songs.sql',
  '031_playlist_unique_pending_invitation.sql',
];

export const CANONICAL_FRESH_STEPS = [...INITIAL_UPGRADE_STEPS, ...UPGRADE_REMAINING_MIGRATIONS];

const ROLE_BOOTSTRAP_SQL = `
  CREATE ROLE anon;
  CREATE ROLE authenticated;
  CREATE ROLE service_role;
`;

const readSql = async (step) => {
  if (step === '__BASELINE__') {
    return readFile(new URL('pa5-catalog-baseline.sql', SEEDS_DIR), 'utf8');
  }
  return readFile(new URL(step, MIGRATIONS_DIR), 'utf8');
};

async function createDb(t) {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(ROLE_BOOTSTRAP_SQL);
  return db;
}

async function applySteps(db, steps) {
  for (const step of steps) {
    const sql = await readSql(step);
    try {
      await db.exec(sql);
    } catch (error) {
      throw new Error(`Migration step failed at ${step}: ${error.message}`, { cause: error });
    }
  }
}

test('canonical chain covers exactly 42 active migrations and excludes legacy 003_playlist_management.sql', () => {
  const sqlSteps = CANONICAL_FRESH_STEPS.filter((step) => step !== '__BASELINE__');
  assert.equal(sqlSteps.length, 42);
  assert.equal(new Set(sqlSteps).size, 42);
  assert.ok(!sqlSteps.includes('003_playlist_management.sql'));
});

test('fresh install applies all 42 migrations in canonical order cleanly', async (t) => {
  const db = await createDb(t);
  await applySteps(db, CANONICAL_FRESH_STEPS);

  const views = await db.query(`
    SELECT table_name FROM information_schema.views
    WHERE table_schema = 'public' AND table_name IN ('artist_profile_public', 'playable_catalog_songs')
    ORDER BY table_name
  `);
  assert.deepEqual(views.rows.map((r) => r.table_name), ['artist_profile_public', 'playable_catalog_songs']);

  const rpcs = await db.query(`
    SELECT proname FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname IN (
      'admin_platform_stats', 'admin_song_list', 'admin_song_moderate',
      'admin_user_list', 'admin_user_set_ban',
      'artist_studio_lifecycle', 'artist_studio_read', 'artist_studio_update_metadata',
      'catalog_song_artist_credit_roles', 'create_playlist_invitation', 'create_playlist_with_songs'
    )
    ORDER BY proname
  `);
  assert.equal(rpcs.rows.length, 11);
});

test('upgrade install from 12-migration baseline through 012..031 succeeds cleanly', async (t) => {
  const db = await createDb(t);
  await applySteps(db, INITIAL_UPGRADE_STEPS);
  await applySteps(db, UPGRADE_REMAINING_MIGRATIONS);

  const cols = await db.query(`
    SELECT table_name, column_name FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'songs' AND column_name IN ('track_number', 'release_date', 'featured_artist_id', 'is_instrumental', 'moderation_reason'))
        OR (table_name = 'playlists' AND column_name IN ('workflow_revision', 'client_request_key'))
        OR (table_name = 'users' AND column_name IN ('ban_reason', 'sessions_revoked_at'))
      )
    ORDER BY table_name, column_name
  `);
  assert.equal(cols.rows.length, 9);
});

test('disposable seed is idempotent and passes catalog, album, 50/51, RPC, trigger, and role checks', async (t) => {
  const db = await createDb(t);
  await applySteps(db, CANONICAL_FRESH_STEPS);
  const seedSql = await readFile(new URL('pa5-catalog-seed.sql', SEEDS_DIR), 'utf8');

  // Apply twice to confirm idempotency.
  await db.exec(seedSql);
  await db.exec(seedSql);

  const counts = await db.query(`
    SELECT
      (SELECT count(*)::int FROM public.songs) AS total_songs,
      (SELECT count(*)::int FROM public.playable_catalog_songs) AS playable_songs,
      (SELECT count(*)::int FROM public.albums) AS total_albums,
      (SELECT count(*)::int FROM public.artists) AS total_artists
  `);
  assert.deepEqual(counts.rows[0], {
    total_songs: 62,
    playable_songs: 56,
    total_albums: 5,
    total_artists: 4,
  });

  // Public artists excludes hidden, NULL-unreviewed, and banned-linked accounts.
  const pubArtists = await db.query('SELECT id FROM public.artist_profile_public ORDER BY id');
  assert.deepEqual(pubArtists.rows, [{ id: '9100001' }]);

  // Album 9200001 has exactly 51 playable tracks (50/51 queue boundary).
  const album51 = await db.query('SELECT count(*)::int AS n FROM public.playable_catalog_songs WHERE album_id = 9200001');
  assert.equal(album51.rows[0].n, 51);

  // Mixed album 9200002 excludes restricted (53), artist-hidden (55), and deleted (56),
  // orders track_number ASC NULLS LAST, then song_id ASC.
  const mixedAlbum = await db.query(`
    SELECT song_id::text, track_number
    FROM public.playable_catalog_songs
    WHERE album_id = 9200002
    ORDER BY track_number ASC NULLS LAST, song_id ASC
  `);
  assert.deepEqual(mixedAlbum.rows, [
    { song_id: '9300052', track_number: 1 },
    { song_id: '9300054', track_number: 3 },
    { song_id: '9300057', track_number: null },
    { song_id: '9300058', track_number: null },
  ]);

  // Empty album 9200003 and unavailable-only album 9200004 yield zero playable songs.
  const emptyCounts = await db.query(`
    SELECT a.album_id::text, count(p.song_id)::int AS playable
    FROM public.albums a
    LEFT JOIN public.playable_catalog_songs p ON p.album_id = a.album_id
    WHERE a.album_id IN (9200003, 9200004)
    GROUP BY a.album_id
    ORDER BY a.album_id
  `);
  assert.deepEqual(emptyCounts.rows, [
    { album_id: '9200003', playable: 0 },
    { album_id: '9200004', playable: 0 },
  ]);

  // Verify 023 ran AFTER 022_catalog_song_artist_roles (uses artists.name, not users.display_name).
  const credits = await db.query('SELECT name, is_public, is_featured FROM public.catalog_song_artist_credit_roles(ARRAY[9300052]::bigint[])');
  assert.deepEqual(credits.rows, [
    { name: 'AuraTune Public Artist', is_public: true, is_featured: false },
  ]);

  // Verify 030 create_playlist_with_songs atomicity + idempotency.
  const created1 = await db.query(`
    SELECT public.create_playlist_with_songs(
      'pa5-listener-a', 'pa5-req-key-0001', 'PA5 Atomic Playlist', 'Desc', NULL, 'aurora', ARRAY[9300001, 9300002]::bigint[]
    ) AS res
  `);
  const created2 = await db.query(`
    SELECT public.create_playlist_with_songs(
      'pa5-listener-a', 'pa5-req-key-0001', 'PA5 Atomic Playlist Renamed', 'Desc', NULL, 'aurora', ARRAY[9300003]::bigint[]
    ) AS res
  `);
  assert.equal(created1.rows[0].res.created, true);
  assert.equal(created2.rows[0].res.created, false);
  assert.equal(created1.rows[0].res.id, created2.rows[0].res.id);

  // Verify 029 trigger increments songs.total_plays exactly once per event_id.
  const beforePlay = await db.query('SELECT total_plays FROM public.songs WHERE song_id = 9300001');
  await db.exec(`
    INSERT INTO public.public_play_events (event_id, song_id, played_at, listener_id)
    VALUES ('00000000-0000-4000-8000-000000000099', 9300001, '2026-12-29T04:00:00Z', 'pa5-listener-a')
    ON CONFLICT (event_id) DO NOTHING;
    INSERT INTO public.public_play_events (event_id, song_id, played_at, listener_id)
    VALUES ('00000000-0000-4000-8000-000000000099', 9300001, '2026-12-29T04:00:00Z', 'pa5-listener-a')
    ON CONFLICT (event_id) DO NOTHING;
  `);
  const afterPlay = await db.query('SELECT total_plays FROM public.songs WHERE song_id = 9300001');
  assert.equal(afterPlay.rows[0].total_plays, beforePlay.rows[0].total_plays + 1);

  // Verify user_saved_albums isolation between Listener A and Listener B.
  const savedA = await db.query("SELECT album_id FROM public.user_saved_albums WHERE user_id = 'pa5-listener-a'");
  const savedB = await db.query("SELECT album_id FROM public.user_saved_albums WHERE user_id = 'pa5-listener-b'");
  assert.deepEqual(savedA.rows, [{ album_id: '9200001' }]);
  assert.deepEqual(savedB.rows, []);

  // Verify anon/authenticated cannot read restricted views or tables directly.
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`SET ROLE ${role}`);
    for (const target of ['public.playable_catalog_songs', 'public.artist_profile_public', 'public.user_saved_albums', 'public.songs']) {
      await assert.rejects(db.query(`SELECT 1 FROM ${target} LIMIT 1`), (err) => err.code === '42501');
    }
    await db.exec('RESET ROLE');
  }

  // Optional export hook for Python _catalog_sha256() manifest computation.
  if (process.env.PA5_EXPORT_CATALOG_JSON) {
    // Re-seed clean state (undo the trigger test increment above) before exporting snapshot.
    await db.exec(seedSql);
    const catalogRows = await db.query(`
      SELECT
        s.song_id::text AS song_id,
        s.title,
        COALESCE(a.name, '') AS artist,
        COALESCE(al.title, '') AS album,
        COALESCE(s.genre, '') AS genre,
        s.lyrics,
        s.total_plays,
        s.duration
      FROM public.playable_catalog_songs s
      LEFT JOIN public.albums al ON al.album_id = s.album_id
      LEFT JOIN public.artists a ON a.artist_id = al.artist_id
      ORDER BY s.song_id ASC
    `);
    await writeFile(process.env.PA5_EXPORT_CATALOG_JSON, JSON.stringify(catalogRows.rows, null, 2), 'utf8');
  }
});

test('negative checks: missing prerequisites fail explicitly and clean rebuild recovers', async (t) => {
  // Case 1: 029 without 022 raises explicit prerequisite exception.
  const db1 = await createDb(t);
  await applySteps(db1, INITIAL_UPGRADE_STEPS);
  await assert.rejects(
    db1.exec(await readSql('029_song_total_plays.sql')),
    /Apply 022_public_play_count_events\.sql before 029_song_total_plays\.sql/
  );
  await db1.exec('ROLLBACK');

  // Case 2: 019 run before 014 causes 020 to fail with missing s.release_date.
  const db2 = await createDb(t);
  await applySteps(db2, [
    '001_auth_tables.sql',
    '__BASELINE__',
    '003_artist_visibility.sql',
    '004_artist_profile_read_policy.sql',
    '005_artist_follows.sql',
    '006_artist_studio_reads.sql',
    '008_playlist_schema_alignment.sql',
    '019_playable_catalog.sql',
    '014_artist_profile_content.sql',
  ]);
  await assert.rejects(
    db2.exec(await readSql('020_public_song_credits.sql')),
    /release_date/
  );
  await db2.exec('ROLLBACK');

  // Recovery: a fresh DB rebuilt in canonical order passes completely.
  const dbRecovered = await createDb(t);
  await applySteps(dbRecovered, CANONICAL_FRESH_STEPS);
  const ok = await dbRecovered.query("SELECT to_regclass('public.playable_catalog_songs') AS v");
  assert.equal(ok.rows[0].v, 'playable_catalog_songs');
});
