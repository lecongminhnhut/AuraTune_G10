// PA5 (Group 10): the cases of docs/test/pa5/cases/huy.md on real services. With PA5_LIVE=1, pa5Listener.js hands
// openApp and the test data over to this file, so a case keeps the same steps and assertions in both modes.
//   node docs/test/pa5/local-stack/start.mjs --data huy        in another window, and keep it running
//   node src/frontend/e2e/pa5-run.mjs HUY-1                    see that file
// The browser talks to the real backend and database of that stack. The sound is the backend's generated tone.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir } from 'node:os'
import path from 'node:path'
import { after } from 'node:test'
import { MessageChannel, Worker, receiveMessageOnPort } from 'node:worker_threads'
import { chromium } from 'playwright'

const home = path.resolve(process.env.PA5_STACK_DIR || path.join(homedir(), '.auratune-pa5'))
export const API = 'http://localhost:5000/api/v1'
export const origin = 'http://localhost:5173'
const { password, accounts } = JSON.parse(readFileSync(path.join(home, 'accounts.json'), 'utf8'))
const { Client } = createRequire(path.join(home, 'package.json'))('pg')
const connectionString = 'postgres://postgres:disposable@127.0.0.1:54322/app'
const db = new Client({ connectionString })
await db.connect()

/** Rows of one query. Values go in as $1, $2, … */
export const sql = async (text, values) => (await db.query(text, values)).rows

// The comment and playlist cases read their table inside an expression, so this one waits for its rows on the spot.
const reader = new Worker(`const { workerData: { pg, connectionString }, parentPort } = require('node:worker_threads')
  const { Client } = require(pg)
  const db = new Client({ connectionString })
  const connected = db.connect()
  parentPort.on('message', async ({ text, values, port, ready }) => {
    let answer
    try { await connected; answer = { rows: (await db.query(text, values)).rows } } catch (error) { answer = { problem: error.message } }
    port.postMessage(answer)
    Atomics.store(ready, 0, 1)
    Atomics.notify(ready, 0)
    port.close()
  })`, { eval: true, workerData: { pg: createRequire(path.join(home, 'package.json')).resolve('pg'), connectionString } })
reader.unref()
/** Keep each reply and wake-up private so a late query cannot answer the next one. */
export function sqlNow(text, values) {
  const ready = new Int32Array(new SharedArrayBuffer(4))
  const { port1, port2 } = new MessageChannel()
  try {
    reader.postMessage({ text, values, port: port2, ready }, [port2])
    assert.notEqual(Atomics.wait(ready, 0, 0, 10000), 'timed-out', `no answer from the database: ${text}`)
    const { rows, problem } = receiveMessageOnPort(port1).message
    assert.equal(problem, undefined, text)
    return rows
  } finally {
    port1.close()
  }
}
const dataFile = new URL('../../../../docs/test/pa5/local-stack/data-huy.sql', import.meta.url)
/** The test data of data-huy.sql again, and no likes of A and B from an earlier case. */
export async function reset() {
  let text = readFileSync(dataFile, 'utf8')
  for (const { name, id } of accounts) text = text.replaceAll(`{{${name}}}`, id)
  await db.query(text)
  await db.query('DELETE FROM user_liked_songs WHERE user_id = ANY($1)', [[users.A.id, users.B.id]])
}

export const T = n => String(9300000 + n)
export const X = '9300053'
const titles = new Map((await sql('SELECT song_id::text AS id, title FROM songs')).map(row => [row.id, row.title]))
export const songIds = [...titles.keys()]
export const titleOf = id => titles.get(id) ?? id
// PA5_LIVE_A lets a second process use its own listener, so that two processes do not change the same rows.
const person = name => { const { id, email } = accounts.find(account => account.name === name); return { id, email, display_name: name, password } }
export const users = { A: person(process.env.PA5_LIVE_A || 'Listener A'), B: person('Listener B'), Artist: person('Artist'), Admin: person('Admin') }
const keyOf = id => Object.keys(users).find(key => users[key].id === id) ?? id
export const albums = {
  P: { album_id: '9200006', title: 'Album P', tracks: ['9300101', '9300102', '9300103'] },
  q: { album_id: '9200007', title: 'Album Q', tracks: ['9300104', '9300105'] },
  r: { album_id: '9200008', title: 'Album R', tracks: ['9300106', '9300107'] },
  long: { album_id: '9200001', title: 'Focus Beats 51', tracks: Array.from({ length: 51 }, (_, i) => T(i + 1)) },
  empty: { album_id: '9200004', title: 'Unavailable Only', tracks: [] },
}
export const lists = { long: '9400011', hidden: '9400012', mixed: '9400013', own: '9400013' }
/** A playable song that is in no list of the cases. */
export const OUTSIDE = '9300101'
export const artistName = 'AuraTune Public Artist'
/** Synced lines of T2: the first one at 0 and one at 60 seconds. */
export const lyricLines = { start: 'Mưa rơi trên mái hiên', minute: 'Phố khuya im tiếng xe' }
/** UC-040-005: T1 has lines at 0, 10 and 25 seconds, LT plain text, KL nothing. */
export const lyrics = {
  timed: ['Đèn phòng vừa bật sáng', 'Trang vở mở ra từ từ', 'Mưa ngoài hiên đã tạnh'],
  LT: T(3), KL: T(4), plain: (await sql('SELECT lyrics FROM songs WHERE song_id = $1', [T(3)]))[0].lyrics,
}

/** The comments of T1, T2 and T3 in the database, with the same calls as the table of the fixture. */
export function commentTable() {
  const songs = [T(1), T(2), T(3)]
  const clear = () => sqlNow('DELETE FROM song_comments WHERE song_id = ANY($1)', [songs])
  clear()
  return {
    get rows() {
      return sqlNow(`SELECT comment_id::text AS id, song_id::text AS song, user_id, content, parent_id::text AS parent, created_at AS at, deleted_at IS NOT NULL AS deleted
        FROM song_comments WHERE song_id = ANY($1) ORDER BY comment_id`, [songs]).map(({ user_id: id, ...row }) => ({ ...row, who: keyOf(id) }))
    },
    add(who, song, content, { parent = null, minutes = 0 } = {}) {
      const [{ id }] = sqlNow(`INSERT INTO song_comments (song_id, user_id, content, parent_id, created_at) VALUES ($1, $2, $3, $4, now() - $5 * interval '1 minute')
        RETURNING comment_id::text AS id`, [song, users[who].id, content, parent, minutes])
      return { id, song, who, content, parent, deleted: false }
    },
    find(id) { return this.rows.find(row => row.id === id) },
    replies(id) { return this.rows.filter(row => row.parent === id) },
    remove: id => sqlNow('DELETE FROM song_comments WHERE comment_id = $1', [id]),
    threads(song) { return this.rows.filter(row => row.song === song && !row.parent).map(row => row.id).reverse() },
    songOf(song) { return this.rows.filter(row => row.song === song) },
    /** `admins` get the role in the database for as long as the case needs it. */
    serve(app, { admins = [] } = {}) {
      const role = name => admins.forEach(key => sqlNow('UPDATE users SET role = $2 WHERE id = $1', [users[key].id, name]))
      role('admin')
      if (admins.length) app.undo(() => role('user'))
      app.table = this
      app.api = { admins: { clear: () => role('user') } }
      return app.api
    },
  }
}

/** The playlists of A. Everything A owns is removed first, so use a listener without seed playlists (Lockout). */
export function playlistServer(app) {
  const mine = [users.A.id]
  const clear = () => {
    for (const table of ['playlist_songs', 'playlist_bookmarks', 'playlist_shared_users']) {
      sqlNow(`DELETE FROM ${table} WHERE playlist_id IN (SELECT playlist_id FROM playlists WHERE user_id_creator = $1)`, mine)
    }
    sqlNow('DELETE FROM playlists WHERE user_id_creator = $1', mine)
  }
  assert.equal(users.A.display_name, 'Lockout', 'the playlists of Listener A belong to the seed')
  clear()
  app.undo(clear)
  return {
    get rows() {
      return sqlNow(`SELECT p.playlist_id::text AS id, p.user_id_creator AS "ownerId", p.status, p.name AS title, p.description,
          coalesce((SELECT array_agg(s.song_id::text ORDER BY s.sort_order) FROM playlist_songs s WHERE s.playlist_id = p.playlist_id), '{}') AS "songIds"
        FROM playlists p WHERE p.user_id_creator = $1 ORDER BY p.playlist_id`, mine)
    },
  }
}

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
after(async () => { await browser.close(); await db.end(); await reader.terminate() })

const listenerOf = (header) => {
  if (!header?.startsWith('Bearer ')) return null
  return keyOf(JSON.parse(Buffer.from(header.split('.')[1], 'base64url')).user_id)
}

/** Same options as the fixture. `state` holds what the browser sent; `hold` works here too, `fail` and `override` do not exist. */
export async function openApp(t, { who = null, viewport = { width: 1366, height: 768 }, autoplay = true, context: contextOptions = {} } = {}, helpers) {
  let ownBrowser
  if (!autoplay) ownBrowser = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] })
  const context = await (ownBrowser ?? browser).newContext({ viewport, reducedMotion: 'reduce', ...contextOptions })
  const state = {
    who, calls: [], answers: [], errors: [], toasts: [],
    /** The next requests of this address wait in the browser until the returned function is called. The server then answers them. */
    hold(prefix) {
      const [gate, started] = [Promise.withResolvers(), Promise.withResolvers()]
      const address = url => url.href.startsWith(API + prefix)
      const opened = context.route(address, async (route) => { started.resolve(); await gate.promise; await route.continue().catch(() => {}) })
      const release = () => { gate.resolve(); context.unroute(address).catch(() => {}) }
      release.started = opened.then(() => started.promise)
      restore.push(() => { started.resolve(); release() })
      return release
    },
  }
  context.on('request', (request) => {
    if (!request.url().startsWith(API)) return
    const url = new URL(request.url())
    const headers = request.headers()
    let body = null
    try { body = request.postDataJSON() } catch { /* no JSON body */ }
    state.calls.push({ method: request.method(), path: url.pathname.slice('/api/v1'.length), query: Object.fromEntries(url.searchParams), who: listenerOf(headers.authorization), body, headers })
  })
  context.on('response', (response) => {
    if (response.url().startsWith(API)) state.answers.push({ method: response.request().method(), path: new URL(response.url()).pathname.slice('/api/v1'.length), status: response.status(), range: response.headers()['content-range'] ?? null })
  })
  if (who) {
    const login = await context.request.post(`${API}/auth/login`, { data: { email: users[who].email, password } })
    assert.equal(login.status(), 200, `sign in as ${users[who].display_name}`)
  }
  await context.addInitScript(() => {
    const BrowserAudio = window.Audio
    window.pa5Audios = []
    window.Audio = class extends BrowserAudio { constructor() { super(); window.pa5Audios.push(this); window.pa5Audio = this } }
  })
  const restore = []
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.setDefaultNavigationTimeout(30000)
  page.on('pageerror', error => state.errors.push(error.message))
  t.after(async () => {
    t.diagnostic(`ACTUAL ${JSON.stringify(await observed(page, state))}`)
    await context.close().catch(() => {})
    await ownBrowser?.close()
    for (const undo of restore.reverse()) await undo()
    assert.deepEqual(state.errors, [], 'the page threw no uncaught error')
  })
  return {
    page, context, state, origin, ...helpers(page, state),
    /** Runs when the case is over. */
    undo: step => restore.push(step),
    /** This playlist holds these songs until the case is over. */
    async setList(id, songs) {
      const fill = async (rows) => {
        await sql('DELETE FROM playlist_songs WHERE playlist_id = $1', [id])
        await sql(`INSERT INTO playlist_songs (playlist_id, song_id, sort_order, added_by_user_id)
          SELECT $1, song, n - 1, (SELECT user_id_creator FROM playlists WHERE playlist_id = $1) FROM unnest($2::bigint[]) WITH ORDINALITY AS list (song, n)`, [id, rows])
      }
      const before = (await sql('SELECT song_id::text AS id FROM playlist_songs WHERE playlist_id = $1 ORDER BY sort_order', [id])).map(row => row.id)
      restore.push(() => fill(before))
      await fill(songs)
    },
    /** Listeners lose this song as if an admin had just restricted it. */
    async hide(id) {
      await sql('UPDATE songs SET admin_restricted = true WHERE song_id = $1', [id])
      restore.push(() => sql('UPDATE songs SET admin_restricted = false WHERE song_id = $1', [id]))
    },
    async rename(id, title) {
      await sql('UPDATE songs SET title = $2 WHERE song_id = $1', [id, title])
      restore.push(() => sql('UPDATE songs SET title = $2 WHERE song_id = $1', [id, titleOf(id)]))
    },
    async like(key, ids) {
      const owner = users[key].id
      await sql('DELETE FROM user_liked_songs WHERE user_id = $1', [owner])
      for (const [i, id] of ids.entries()) await sql(`INSERT INTO user_liked_songs (user_id, song_id, liked_at) VALUES ($1, $2, now() - $3 * interval '1 minute')`, [owner, id, i])
      restore.push(() => sql('DELETE FROM user_liked_songs WHERE user_id = $1', [owner]))
    },
  }
}

/** What the listener and the server saw at the end of a case, for the run record. */
async function observed(page, state) {
  const now = await page.evaluate(() => {
    const el = window.pa5Audio
    const saved = JSON.parse(localStorage.getItem('auratune:player') ?? 'null')
    return {
      url: location.pathname + location.search,
      song: /songs\/([^/]+)\/stream/.exec(el?.currentSrc ?? '')?.[1] ?? null, playing: Boolean(el && !el.paused), second: Math.round(el?.currentTime ?? 0),
      volume: el ? Math.round(el.volume * 100) : null, muted: Boolean(el?.muted),
      queue: saved ? saved.queueIds.slice(Math.max(0, saved.queueOccurrences.indexOf(saved.currentOccurrenceId))) : [],
      messages: [...document.querySelectorAll('[role="status"], [role="alert"]')].map(node => node.textContent.trim()).filter(Boolean).slice(0, 3),
    }
  }).catch(() => null)
  const answers = {}
  for (const { method, path: route, status } of state.answers) {
    const key = `${method} ${route.replace(/\/(\d{5,}|u-[\w-]+)/g, '/:id')} ${status}`
    answers[key] = (answers[key] ?? 0) + 1
  }
  return { ...now, answers }
}
