// PA5 local stack (environment E2): the real frontend, backend and database on one computer, with the
// disposable PA5-11 catalog. Nothing here contacts the shared Supabase project.
//
//   npm --prefix src/database ci && npm --prefix src/backend ci && npm --prefix src/frontend ci
//   node docs/test/pa5/local-stack/start.mjs                  build a new database and start everything
//
//   --data huy       also load data-huy.sql from this folder (each owner can add data-<name>.sql)
//   --data demo      the database of the demo, needed together with --cloudinary (see data-demo.sql)
//   --keep           start again with the data of the last run
//   --check          start, check everything including playback in Chromium, stop
//   --studio         switch on hide, unhide and delete in Studio
//   --cloudinary     keep the CLOUDINARY_* values of the shell or src/.env and switch on Studio upload
//   --supabase FILE  use an empty Supabase CLI stack on this computer instead of the built-in database
//   --sql "SELECT …" run SQL, or a .sql file, on the built-in database of the stack that is running in another window
//
// Windows x64 needs nothing else: PostgreSQL 17 and PostgREST 14.1 are downloaded once to ~/.auratune-pa5.
// Set PA5_STACK_DIR to use another new or empty folder, for example when the user name has Vietnamese letters.
// The script deletes the data in its folder at every start without --keep, and refuses a folder it did not make.
// On macOS and Linux run `supabase init` and `supabase start` in an empty folder, save the output of
// `supabase status -o json` to a file and pass it with --supabase. Reset that stack for a new database.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { claimFolder, loadCatalog, loadData } from './prepare.mjs';

const root = new URL('../../../../', import.meta.url);
const at = (file) => fileURLToPath(new URL(file, root));
const args = process.argv.slice(2);
const has = (flag) => args.includes(flag);
const home = path.resolve(process.env.PA5_STACK_DIR || path.join(homedir(), '.auratune-pa5'));
const PORTS = { frontend: 5173, backend: 5000, rest: 54321, postgrest: 54331, database: 54322, ai: 8000 };
const accountsFile = path.join(home, 'accounts.json');
const POSTGREST = 'https://github.com/PostgREST/postgrest/releases/download/v14.1/postgrest-v14.1-windows-x86-64.zip';
const POSTGREST_SHA256 = '7d34ac6d2c9ba8cb5cb7d169454e24f29be002de913bc12683b1c64f5c789d05';
const JWT = 'pa5-local-stack-only-not-a-real-secret';
const cleanup = [];
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const run = (file, parameters, options = {}) => {
  const result = spawnSync(file, parameters, { stdio: 'pipe', encoding: 'utf8', ...options });
  if (result.status !== 0) throw new Error(`${path.basename(file)} failed\n${result.stderr || result.stdout || result.error || ''}`);
};

let stopping = false;
async function stop(code) {
  if (stopping) return;
  stopping = true;
  // Ctrl+C reaches the other programs too, so some of them may be gone already.
  for (const step of cleanup.reverse()) { try { await step(); } catch { /* already stopped */ } }
  process.exit(code);
}

// Connect instead of listen: a server on :: or ::1 does not stop another one from listening on 127.0.0.1,
// and accounts must never be registered in a backend that this script did not start.
const answers = (port) => Promise.any(['127.0.0.1', '::1'].map((host) => new Promise((resolve, reject) => {
  const socket = net.connect({ host, port, timeout: 1000 }, () => { socket.destroy(); resolve(true); });
  socket.on('error', reject).on('timeout', () => { socket.destroy(); reject(new Error('timeout')); });
}))).catch(() => false);

async function portsFree(ports) {
  for (const port of ports) {
    if (await answers(port)) throw new Error(`Port ${port} is in use. Close that program first, for example the windows of start-all.bat or another local stack.`);
  }
}

// ---- Database -------------------------------------------------------------------------------------

async function installTools() {
  const marker = path.join(home, 'node_modules/@embedded-postgres/windows-x64');
  if (!existsSync(marker)) {
    await writeFile(path.join(home, 'package.json'), '{"private":true}');
    console.log('Downloading PostgreSQL and PostgREST once ...');
    run('npm install --ignore-scripts --no-audit --no-fund --save-exact @embedded-postgres/windows-x64@17.12.0-beta.19 pg@8.23.1', [], { cwd: home, shell: true });
  }
  if (!existsSync(path.join(home, 'postgrest.exe'))) {
    const archive = Buffer.from(await (await fetch(POSTGREST)).arrayBuffer());
    assert.equal(createHash('sha256').update(archive).digest('hex'), POSTGREST_SHA256, 'PostgREST download does not match its checksum');
    await writeFile(path.join(home, 'postgrest.zip'), archive);
    run(path.join(process.env.SystemRoot, 'System32/tar.exe'), ['-xf', 'postgrest.zip'], { cwd: home });
  }
  return path.join(marker, 'native/bin');
}

// A window that was closed without Ctrl+C leaves this script's own PostgreSQL running.
function stopLeftover() {
  const control = path.join(home, 'node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe');
  if (existsSync(control)) spawnSync(control, ['stop', '-D', path.join(home, 'data'), '-m', 'fast', '-w'], { stdio: 'ignore' });
}

async function connect(Client, connectionString) {
  for (let attempt = 0; ; attempt += 1) {
    const client = new Client({ connectionString });
    try {
      await client.connect();
      client.on('error', () => {}).on('end', () => { if (!stopping && client.watched) { console.error('The database stopped.'); stop(1); } });
      return client;
    } catch (error) {
      if (attempt === 40) throw error;
      await wait(250);
    }
  }
}

// PostgreSQL and PostgREST with the roles and default grants of a Supabase project.
async function ownDatabase(keep) {
  if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('On this system pass --supabase <status.json>. See the top of this file.');
  const bin = await installTools();
  const data = path.join(home, 'data');
  const fresh = !keep || !existsSync(accountsFile);
  if (keep && fresh) console.log('No finished earlier run found, building a new database.');
  const { Client } = createRequire(path.join(home, 'package.json'))('pg');
  const url = (user, database) => `postgres://${user}:disposable@127.0.0.1:${PORTS.database}/${database}`;
  if (fresh) {
    await clearIndex();
    await rm(accountsFile, { force: true });
    await rm(data, { recursive: true, force: true });
    await writeFile(path.join(home, 'password.txt'), 'disposable');
    run(path.join(bin, 'initdb.exe'), ['-D', data, '-U', 'supabase_admin', `--pwfile=${path.join(home, 'password.txt')}`, '-A', 'scram-sha-256', '-E', 'UTF8', '--locale=C']);
  }
  const control = (...parameters) => run(path.join(bin, 'pg_ctl.exe'), [...parameters, '-D', data, '-w'], { stdio: 'ignore' });
  control('start', '-l', path.join(home, 'postgres.log'), '-o', `-p ${PORTS.database} -c listen_addresses=127.0.0.1`);
  cleanup.push(() => control('stop', '-m', 'fast'));
  if (fresh) {
    const admin = await connect(Client, url('supabase_admin', 'postgres'));
    await admin.query(`CREATE ROLE anon NOLOGIN; CREATE ROLE authenticated NOLOGIN; CREATE ROLE service_role NOLOGIN BYPASSRLS;
      CREATE ROLE authenticator LOGIN NOINHERIT PASSWORD 'disposable'; GRANT anon, authenticated, service_role TO authenticator;
      CREATE ROLE postgres LOGIN CREATEDB CREATEROLE REPLICATION BYPASSRLS PASSWORD 'disposable';
      GRANT anon, authenticated, service_role TO postgres WITH ADMIN OPTION;`);
    await admin.query('CREATE DATABASE app OWNER postgres');
    await admin.end();
  }
  const db = await connect(Client, url('postgres', 'app'));
  db.watched = true;
  cleanup.push(() => db.end());
  if (fresh) {
    await db.query(`GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;
      ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;`);
  }
  const startRest = async () => {
    await writeFile(path.join(home, 'postgrest.conf'), [`db-uri = "${url('authenticator', 'app')}"`, 'db-schemas = "public"', 'db-anon-role = "anon"',
      `jwt-secret = "${JWT}"`, 'server-host = "127.0.0.1"', `server-port = ${PORTS.postgrest}`, 'db-max-rows = 1000'].join('\n'));
    const rest = spawn(path.join(home, 'postgrest.exe'), ['postgrest.conf'], { cwd: home, stdio: 'ignore', env: { ...process.env, PATH: `${bin};${process.env.PATH}` } });
    cleanup.push(() => rest.kill());
    // supabase-js calls /rest/v1, PostgREST serves /.
    const gateway = http.createServer((request, response) => {
      const upstream = http.request({ host: '127.0.0.1', port: PORTS.postgrest, method: request.method, path: request.url.replace(/^\/rest\/v1/, '') || '/', headers: request.headers },
        (answer) => { response.writeHead(answer.statusCode, answer.headers); answer.pipe(response); });
      upstream.on('error', () => { response.writeHead(502); response.end(); });
      request.pipe(upstream);
    }).listen(PORTS.rest, '127.0.0.1');
    cleanup.push(() => { gateway.closeAllConnections(); gateway.close(); });
  };
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const claims = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ role: 'service_role', exp: 1999999999 })}`;
  return { db, fresh, startRest, api: `http://127.0.0.1:${PORTS.rest}`, key: `${claims}.${createHmac('sha256', JWT).update(claims).digest('base64url')}` };
}

async function supabaseCli(file) {
  if (!file || !existsSync(file)) throw new Error('Pass the file with the output of `supabase status -o json` after --supabase.');
  const status = JSON.parse(await readFile(file, 'utf8'));
  for (const address of [status.DB_URL, status.API_URL]) {
    assert.ok(['127.0.0.1', 'localhost'].includes(new URL(address).hostname), 'Only a Supabase stack on this computer is allowed');
  }
  const { Client } = createRequire(path.join(home, 'package.json'))('pg');
  const db = await connect(Client, status.DB_URL);
  cleanup.push(() => db.end());
  const { rows } = await db.query("SELECT to_regclass('public.songs') IS NULL AS empty");
  if (rows[0].empty) { await clearIndex(); await rm(accountsFile, { force: true }); }
  else if (!existsSync(accountsFile)) throw new Error('This Supabase stack already has tables. Reset it first.');
  return { db, fresh: rows[0].empty, startRest: () => db.query("NOTIFY pgrst, 'reload schema'"), api: status.API_URL, key: status.SERVICE_ROLE_KEY };
}

// The vector index of the AI service belongs to the old data.
async function clearIndex() {
  try { await rm(path.join(home, 'chroma'), { recursive: true, force: true }); } catch { throw new Error('Close the AI service of the last run first.'); }
}

// Prepare or read rows for a case while the stack runs, for example a lockout time or the rows of one listener.
async function runSql(text) {
  if (!text) throw new Error('Pass the SQL or the name of a .sql file after --sql.');
  if (!existsSync(accountsFile) || !(await answers(PORTS.database))) {
    throw new Error(`No running stack in ${home}. Start it in another window first, and set the same PA5_STACK_DIR here if you use one.`);
  }
  const { Client } = createRequire(path.join(home, 'package.json'))('pg');
  const db = await connect(Client, `postgres://postgres:disposable@127.0.0.1:${PORTS.database}/app`);
  const results = await db.query(text.endsWith('.sql') ? await readFile(text, 'utf8') : text);
  for (const { command, rowCount, rows } of [results].flat()) rows.length ? console.table(rows) : console.log(`${command} ${rowCount ?? ''}`);
  await db.end();
}

// ---- Application ----------------------------------------------------------------------------------

function application(api, key) {
  const internalKey = randomBytes(24).toString('hex');
  const node = (name, script, cwd, extra) => {
    const child = spawn(process.execPath, script, { cwd: at(cwd), stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...extra } });
    let log = '';
    for (const stream of [child.stdout, child.stderr]) stream.on('data', (chunk) => { log += chunk; });
    child.on('exit', (code) => { if (stopping) return; console.error(`${name} stopped with code ${code}\n${log.slice(-1500)}`); stop(1); });
    cleanup.push(() => child.kill());
  };
  const on = (flag, ...names) => (has(flag) ? Object.fromEntries(names.map((name) => [name, 'true'])) : {});
  const ai = `http://localhost:${PORTS.ai}`;
  // Set here because the services also read src/.env, which may point to the shared project.
  // Empty values switch off e-mail and Cloudinary.
  node('Backend', ['server.js'], 'src/backend', {
    PORT: String(PORTS.backend), NODE_ENV: 'development', JWT_SECRET: randomBytes(24).toString('hex'), INTERNAL_API_KEY: internalKey,
    SUPABASE_URL: api, SUPABASE_SERVICE_ROLE_KEY: key, MEDIA_DIR: '', DEMO_AUDIO: 'true',
    AI_SERVICE_URL: ai, AI_AGENT_SERVICE_URL: ai, AI_INTENT_SERVICE_URL: ai, RESEND_API_KEY: '',
    ...(has('--cloudinary') ? {} : { CLOUDINARY_CLOUD_NAME: '', CLOUDINARY_API_KEY: '', CLOUDINARY_API_SECRET: '' }),
    ...on('--studio', 'STUDIO_LIFECYCLE_ENABLED'), ...on('--cloudinary', 'STUDIO_MANAGED_LOCAL_ENABLED'),
  });
  // Without a Firebase key the page stays blank. Google and Facebook sign-in do not work with this one.
  node('Frontend', ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', String(PORTS.frontend), '--strictPort'], 'src/frontend', {
    VITE_API_BASE_URL: `http://localhost:${PORTS.backend}/api/v1`, VITE_FIREBASE_API_KEY: 'fixture-key', VITE_FIREBASE_PROJECT_ID: 'auratune-fixture',
    ...on('--studio', 'VITE_STUDIO_LIFECYCLE_ENABLED'), ...on('--cloudinary', 'VITE_STUDIO_UPLOAD_ENABLED'),
  });
  return internalKey;
}

async function until(url) {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try { if ((await fetch(url)).ok) return; } catch { /* still starting */ }
    await wait(500);
  }
  throw new Error(`${url} did not answer`);
}

// Real accounts take over the seed rows of their alias, so A has her playlists, saved album and history.
const PEOPLE = [['pa5-listener-a', 'Listener A', 'user'], ['pa5-listener-b', 'Listener B', 'user'],
  ['pa5-artist-public', 'Artist', 'artist'], ['pa5-admin-demo', 'Admin', 'admin'], ['pa5-lockout-demo', 'Lockout', 'user']];

async function createAccounts(db) {
  const password = `${randomBytes(9).toString('base64url')}aA1!`;
  const { rows: columns } = await db.query(`SELECT c.table_name, c.column_name FROM information_schema.columns c
    JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE' AND c.table_name <> 'users' AND (c.column_name LIKE '%user_id%' OR c.column_name = 'listener_id')`);
  const accounts = [];
  for (const [alias, name, role] of PEOPLE) {
    const email = `${alias}@example.test`;
    const response = await fetch(`http://localhost:${PORTS.backend}/api/v1/auth/register`, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, display_name: name, terms_accepted: true }) });
    assert.equal(response.status, 201, `register ${email}: ${await response.clone().text()}`);
    const { id } = (await response.json()).data.user;
    await db.query('UPDATE public.users SET role = $2 WHERE id = $1', [id, role]);
    for (const { table_name: table, column_name: column } of columns) {
      await db.query(`UPDATE public."${table}" SET "${column}" = $2 WHERE "${column}"::text = $1`, [alias, id]);
    }
    accounts.push({ name, role, email, id });
  }
  await writeFile(accountsFile, JSON.stringify({ password, accounts }, null, 2));
}

// ---- Read-back ------------------------------------------------------------------------------------

async function readBack(db, fresh) {
  const { password, accounts } = JSON.parse(await readFile(accountsFile, 'utf8'));
  const call = async (route, { token, ...options } = {}) => fetch(`http://localhost:${PORTS.backend}/api${route}`,
    { ...options, headers: { 'Content-Type': 'application/json', ...options.headers, ...(token && { Authorization: `Bearer ${token}` }) } });
  const status = async (...request) => { const response = await call(...request); await response.arrayBuffer(); return response.status; };
  const equal = (label, actual, expected) => { assert.deepEqual(actual, expected, label); console.log(`ok  ${label}: ${Array.isArray(actual) ? actual.join(', ') : actual}`); };

  equal('GET /api/health', await status('/health'), 200);
  const range = { headers: { Range: 'bytes=0-15' } };
  equal('stream of 9300001 with Range', await status('/v1/songs/9300001/stream', range), 206);
  if (!fresh) return; // the tester may have changed everything else
  const { rows: [count] } = await db.query('SELECT (SELECT count(*)::int FROM songs) AS songs, (SELECT count(*)::int FROM playable_catalog_songs) AS playable');
  equal('songs and playable songs in the database', [count.songs, count.playable], [62, 56]);
  // With --cloudinary the application also lists the two managed songs of the seed, 9300052 and 9300054.
  equal('songs listed by the application', (await (await call('/v1/songs')).json()).data.length, has('--cloudinary') ? 56 : 54);
  equal('streams of 9300052, 9300053, 9300054 (managed, restricted, managed)',
    [await status('/v1/songs/9300052/stream', range), await status('/v1/songs/9300053/stream', range), await status('/v1/songs/9300054/stream', range)], [503, 410, 503]);

  const token = {};
  for (const { name, email, role, id } of accounts) {
    const session = (await (await call('/v1/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })).json()).data;
    token[name] = session.session.access_token;
    const me = (await (await call('/v1/auth/me', { token: token[name] })).json()).data;
    equal(`${name} signs in as`, [(me.user ?? me).id === id, (me.user ?? me).role], [true, role]);
  }
  const { rows: owned } = await db.query('SELECT playlist_id::text AS id FROM playlists WHERE user_id_creator = $1 ORDER BY 1', [accounts[0].id]);
  equal('playlists of Listener A', owned.map((row) => row.id), ['9400002', '9400003']);
  equal('private playlist 9400002 for A and B', [await status('/v1/playlists/9400002', { token: token['Listener A'] }), await status('/v1/playlists/9400002', { token: token['Listener B'] })].map((code) => code === 200), [true, false]);
  equal('Studio for Artist and Listener A', [await status('/v1/studio/me', { token: token.Artist }), await status('/v1/studio/me', { token: token['Listener A'] })], [200, 403]);
  equal('Admin statistics for Admin and Listener A', [await status('/v1/admin/stats', { token: token.Admin }), await status('/v1/admin/stats', { token: token['Listener A'] })], [200, 403]);
  const { rows: [plays] } = await db.query(`SELECT array_agg(total_plays::int) AS totals,
    (SELECT count(*)::int FROM public_play_events WHERE listener_id LIKE 'pa5-%') AS alias FROM songs WHERE song_id IN (9300001, 9300002)`);
  equal('plays of 9300001 and 9300002, plays left with an alias', [...plays.totals, plays.alias], [100, 100, 0]);
}

async function playInBrowser() {
  const { password, accounts } = JSON.parse(await readFile(accountsFile, 'utf8'));
  const load = createRequire(at('src/frontend/package.json'));
  const { chromium } = await import(pathToFileURL(load.resolve('playwright')).href).then((module) => module.default ?? module);
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage();
    await page.addInitScript(() => { const Native = window.Audio; window.Audio = function Audio(...source) { window.player = new Native(...source); return window.player; }; window.Audio.prototype = Native.prototype; });
    await page.goto(`http://localhost:${PORTS.frontend}/login`);
    await page.fill('input[type=email]', accounts[0].email);
    await page.fill('input[type=password]', password);
    await page.locator('form button[type=submit]').click();
    await page.waitForURL((url) => url.pathname !== '/login');
    await page.goto(`http://localhost:${PORTS.frontend}/album/9200001`);
    await page.getByRole('button', { name: 'Phát album', exact: true }).first().click();
    await page.waitForFunction(() => window.player?.currentTime > 1, null, { timeout: 30000 });
    const played = await page.evaluate(() => [new URL(window.player.currentSrc).pathname, Math.round(window.player.duration), window.player.error]);
    assert.deepEqual(played, ['/api/v1/songs/9300001/stream', 155, null]);
    console.log(`ok  Chromium, Listener A plays album 9200001: ${played[0]}, ${played[1]} seconds long, clock running`);
  } finally { await browser.close(); }
}

// ---------------------------------------------------------------------------------------------------

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
try {
  const value = (flag) => (has(flag) ? args[args.indexOf(flag) + 1] : undefined);
  const external = has('--supabase');
  if (/[^\x20-\x7e]/.test(home)) throw new Error(`PostgreSQL cannot use the folder ${home}. Set PA5_STACK_DIR to a path without accented letters, such as C:\\auratune-pa5.`);
  if (has('--sql')) { await runSql(value('--sql')); process.exit(0); }
  await claimFolder(home); // before anything in the folder is stopped, written or deleted
  for (const folder of ['src/database', 'src/backend', 'src/frontend']) {
    if (!existsSync(at(`${folder}/node_modules`))) throw new Error(`Run: npm --prefix ${folder} ci`);
  }
  if (has('--data') && !existsSync(at(`docs/test/pa5/local-stack/data-${value('--data')}.sql`))) throw new Error(`docs/test/pa5/local-stack/data-${value('--data')}.sql does not exist.`);
  await portsFree([PORTS.frontend, PORTS.backend, PORTS.ai, ...(external ? [] : [PORTS.rest, PORTS.postgrest])]);
  if (!external) { stopLeftover(); await portsFree([PORTS.database]); }
  if (external && !existsSync(path.join(home, 'node_modules/pg'))) {
    await writeFile(path.join(home, 'package.json'), '{"private":true}');
    run('npm install --ignore-scripts --no-audit --no-fund --save-exact pg@8.23.1', [], { cwd: home, shell: true });
  }
  const { db, fresh, startRest, api, key } = external ? await supabaseCli(value('--supabase')) : await ownDatabase(has('--keep'));
  const sql = { exec: (text) => db.query(text), rows: async (text) => (await db.query(text)).rows };
  if (fresh) await loadCatalog(sql);
  await startRest();
  const internalKey = application(api, key);
  await until(`http://localhost:${PORTS.backend}/api/v1/songs`);
  await until(`http://localhost:${PORTS.frontend}/`);
  // One more guard before anything is written through the backend: it must serve this database.
  const { data: served } = await (await fetch(`http://localhost:${PORTS.backend}/api/v1/songs`)).json();
  assert.ok(served.some((song) => song.song_id === '9300001'), 'The backend does not use the local database');
  if (fresh) await createAccounts(db);
  await readBack(db, fresh);
  if (has('--data')) {
    await loadData(sql, value('--data'), JSON.parse(await readFile(accountsFile, 'utf8')).accounts);
    console.log(`ok  data-${value('--data')}.sql loaded, and a second load gave the same play totals and row counts`);
  }
  if (has('--check')) { await playInBrowser(); await stop(0); }
  const { password, accounts } = JSON.parse(await readFile(accountsFile, 'utf8'));
  console.log(`\nOpen http://localhost:${PORTS.frontend}. Press Ctrl+C to stop.\nAccounts on this computer only, password ${password}`);
  for (const { name, email } of accounts) console.log(`  ${name.padEnd(11)} ${email}`);
  console.log(`\nAI service: run "python -m uvicorn main:app --port ${PORTS.ai}" in src/ai-service with these values. Restart it after every start of this script.\n  SUPABASE_URL=${api}\n  SUPABASE_SERVICE_ROLE_KEY=${key}\n  INTERNAL_API_KEY=${internalKey}\n  CHROMA_PATH=${path.join(home, 'chroma')}`);
} catch (error) {
  if (!stopping) console.error(error.message);
  await stop(1);
}
