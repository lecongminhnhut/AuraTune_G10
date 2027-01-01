// Parts of the PA5 local stack that delete files or write test data. start.mjs uses them on PostgreSQL and
// local-stack.test.mjs checks them on PGlite, so both run the same steps.
import assert from 'node:assert/strict';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = new URL('../../../../', import.meta.url);
const read = (file) => readFile(new URL(file, root), 'utf8');

/** File that shows that this script made the folder. */
export const FOLDER_MARK = '.pa5-local-stack';

// The script deletes data in its folder, so it works only in a folder that it made itself.
export async function claimFolder(folder) {
  const names = await readdir(folder).catch((error) => { if (error.code === 'ENOENT') return []; throw error; });
  if (names.includes(FOLDER_MARK)) return;
  if (names.length) {
    throw new Error(`${folder} is not empty and has no ${FOLDER_MARK} file, so this script did not make it. Nothing was changed.\n`
      + 'Set PA5_STACK_DIR to a new or empty folder. If the folder is from the version of 29 December, delete it yourself and start again.');
  }
  await mkdir(folder, { recursive: true });
  await writeFile(path.join(folder, FOLDER_MARK), 'Made by docs/test/pa5/local-stack/start.mjs, which deletes and rebuilds the data in this folder.\n');
}

/** Migrations, baseline and seed of PA5-11, then the test audio. `db.exec(sql)` runs a file with many statements. */
export async function loadCatalog(db) {
  // The order comes from the PA5-11 suite, so there is one ledger.
  const suite = await read('src/database/tests/pa5MigrationCatalog.test.mjs');
  const listed = (name) => {
    const body = suite.slice(suite.indexOf(`export const ${name} = [`));
    return [...body.slice(0, body.indexOf('];')).matchAll(/'([^']+)'/g)].map((match) => match[1]);
  };
  const steps = [...listed('INITIAL_UPGRADE_STEPS'), ...listed('UPGRADE_REMAINING_MIGRATIONS')];
  assert.equal(steps.length, 42, '41 migrations and the baseline');
  for (const step of steps) {
    try {
      await db.exec(await read(step === '__BASELINE__' ? 'src/database/seeds/pa5/pa5-catalog-baseline.sql' : `src/database/migrations/${step}`));
    } catch (error) { throw new Error(`${step}: ${error.message}`); }
  }
  const seed = await read('src/database/seeds/pa5/pa5-catalog-seed.sql');
  await db.exec(seed);
  await db.exec(seed); // the first run counts its own history rows as plays, the second resets the totals
  await db.exec(await read('docs/test/pa5/local-stack/test-audio.sql'));
}

/** Play total of every song and row count of every table. `db.rows(sql)` returns the rows of one query. */
async function dataState(db) {
  const tables = await db.rows(`SELECT table_name AS name FROM information_schema.tables
    WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY 1`);
  const state = {};
  for (const { name } of tables) state[name] = (await db.rows(`SELECT count(*)::int AS count FROM public."${name}"`))[0].count;
  for (const { id, plays } of await db.rows('SELECT song_id::text AS id, total_plays::int AS plays FROM public.songs ORDER BY 1')) state[`plays of ${id}`] = plays;
  return state;
}

/** data-<name>.sql, where {{Listener A}} stands for the ID of that account. */
export async function loadData(db, name, accounts) {
  let sql = await read(`docs/test/pa5/local-stack/data-${name}.sql`);
  for (const { name: person, id } of accounts) sql = sql.replaceAll(`{{${person}}}`, id);
  await db.exec(sql);
  const first = await dataState(db);
  // Testers load the file again every day, so a second load has to give the same state.
  await db.exec(sql);
  assert.deepEqual(await dataState(db), first, `data-${name}.sql gives another state when it is loaded again`);
}
