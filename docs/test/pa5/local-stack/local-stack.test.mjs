// Checks of the PA5 local stack that need no PostgreSQL download, no ports and no Windows:
//   npm --prefix src/backend ci && node --test docs/test/pa5/local-stack/local-stack.test.mjs
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { claimFolder, FOLDER_MARK, loadCatalog, loadData } from './prepare.mjs';

const here = new URL('./', import.meta.url);

async function temporary(t) {
  const folder = await mkdtemp(path.join(tmpdir(), 'pa5-stack-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  return folder;
}

test('start.mjs refuses a folder it did not make and leaves every file in it', async (t) => {
  const folder = await temporary(t);
  // The names that start.mjs deletes or overwrites in its own folder.
  const files = ['data/keep.txt', 'chroma/keep.txt', 'accounts.json', 'package.json', 'password.txt'];
  for (const file of files) {
    await mkdir(path.dirname(path.join(folder, file)), { recursive: true });
    await writeFile(path.join(folder, file), `mine: ${file}`);
  }
  const before = (await readdir(folder, { recursive: true })).sort();
  for (const flags of [[], ['--keep'], ['--supabase', 'status.json']]) {
    const { status, stderr } = spawnSync(process.execPath, [fileURLToPath(new URL('start.mjs', here)), ...flags],
      { env: { ...process.env, PA5_STACK_DIR: folder }, encoding: 'utf8', timeout: 60000 });
    assert.equal(status, 1);
    // A temporary folder with Vietnamese letters is refused one step earlier, for its name.
    assert.ok(stderr.includes(folder) && /Nothing was changed|without accented letters/.test(stderr), stderr);
  }
  assert.deepEqual((await readdir(folder, { recursive: true })).sort(), before);
  for (const file of files) assert.equal(await readFile(path.join(folder, file), 'utf8'), `mine: ${file}`);
});

test('a new or empty folder is marked once and accepted again with data in it', async (t) => {
  const parent = await temporary(t);
  for (const folder of [parent, path.join(parent, 'new', 'stack')]) {
    if (folder !== parent) await rm(path.join(parent, FOLDER_MARK)); // the parent is no longer needed as a stack folder
    await claimFolder(folder);
    assert.deepEqual(await readdir(folder), [FOLDER_MARK]);
    await mkdir(path.join(folder, 'data'));
    await claimFolder(folder);
    await rm(path.join(folder, 'data'), { recursive: true });
  }
});

test('every data file gives the same state when it is loaded again', async (t) => {
  const requireBackend = createRequire(new URL('../../../../src/backend/package.json', import.meta.url));
  const { PGlite } = await import(pathToFileURL(requireBackend.resolve('@electric-sql/pglite')).href);
  const names = (await readdir(here)).map((file) => file.match(/^data-(.+)\.sql$/)?.[1]).filter(Boolean);
  assert.ok(names.includes('huy'));
  for (const name of names) {
    const pg = new PGlite();
    t.after(() => pg.close());
    const db = { exec: (sql) => pg.exec(sql), rows: async (sql) => (await pg.query(sql)).rows };
    await db.exec('CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;');
    await loadCatalog(db);
    const accounts = [['Listener A', 'user'], ['Listener B', 'user'], ['Artist', 'artist'], ['Admin', 'admin'], ['Lockout', 'user']]
      .map(([person, role]) => ({ name: person, role, id: `test-${person.replace(' ', '-').toLowerCase()}` }));
    for (const { id, role } of accounts) {
      await db.exec(`INSERT INTO public.users (id, user_id, email, display_name, role) VALUES ('${id}', '${id}', '${id}@example.test', '${id}', '${role}')`);
    }
    const totals = () => db.rows(`SELECT song.song_id::text AS id, song.total_plays::int AS plays, seed.total_plays::int AS seed,
      (SELECT count(*)::int FROM public.public_play_events WHERE song_id = song.song_id) AS events
      FROM public.songs AS song LEFT JOIN pa5_local.seed_totals AS seed USING (song_id) ORDER BY 1`);
    await loadData(db, name, accounts); // loads twice and compares the totals and row counts itself
    if (name === 'nhut-h') {
      // Switch profiles without rebuilding the seed. Neither loader may rely on the original history IDs.
      const history = () => db.rows(`SELECT user_id, count(*)::int AS entries,
        sum(duration_listened) FILTER (WHERE played_at >= now() - interval '365 days')::int AS seconds
        FROM public.listening_history WHERE user_id IN ('test-listener-a','test-listener-b')
        GROUP BY user_id ORDER BY user_id`);
      const h = [
        { user_id: 'test-listener-a', entries: 6, seconds: 226 },
        { user_id: 'test-listener-b', entries: 1, seconds: 75 },
      ];
      assert.deepEqual(await history(), h);
      await loadData(db, 'nhut-r', accounts);
      assert.deepEqual(await history(), [
        { user_id: 'test-listener-a', entries: 3, seconds: 135 },
        { user_id: 'test-listener-b', entries: 3, seconds: 135 },
      ]);
      await loadData(db, name, accounts);
      assert.deepEqual(await history(), h);
    }
    if (name !== 'huy') continue;
    const loaded = await totals();
    for (const { id, plays, seed, events } of loaded) assert.equal(plays ?? 0, (seed ?? 0) + events, `total plays of ${id}`);
    assert.deepEqual(loaded.filter(({ id }) => ['9300001', '9300002', '9300003'].includes(id)).map(({ plays, events }) => [plays, events]), [[105, 5], [109, 9], [5020, 20]]);
    // Plays of the tester and a history load in between do not add up either.
    await db.exec(`INSERT INTO public.listening_history (user_id, song_id, played_at, duration_listened, event_id) VALUES ('test-listener-a', 9300001, now(), 60, gen_random_uuid())`);
    await loadData(db, name, accounts);
    assert.deepEqual(await totals(), loaded);
    // LT and KL of UC-040-005.
    assert.deepEqual(await db.rows(`SELECT song_id::text AS id, lyrics ~ '\\[[0-9]+:' AS timed, COALESCE(lyrics, '') <> '' AS text FROM public.songs
      WHERE song_id IN (9300001, 9300003, 9300004) ORDER BY 1`), [{ id: '9300001', timed: true, text: true }, { id: '9300003', timed: false, text: true }, { id: '9300004', timed: null, text: false }]);
  }
});
