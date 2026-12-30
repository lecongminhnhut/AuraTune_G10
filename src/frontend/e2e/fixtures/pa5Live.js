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
import { chromium } from 'playwright'

const home = path.resolve(process.env.PA5_STACK_DIR || path.join(homedir(), '.auratune-pa5'))
const API = 'http://localhost:5000/api/v1'
export const origin = 'http://localhost:5173'
const { password, accounts } = JSON.parse(readFileSync(path.join(home, 'accounts.json'), 'utf8'))
const { Client } = createRequire(path.join(home, 'package.json'))('pg')
const db = new Client({ connectionString: 'postgres://postgres:disposable@127.0.0.1:54322/app' })
await db.connect()

/** Rows of one query. Values go in as $1, $2, … */
export const sql = async (text, values) => (await db.query(text, values)).rows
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
export const titleOf = id => titles.get(id) ?? id
// PA5_LIVE_A lets a second process use its own listener, so that two processes do not change the same rows.
const person = name => { const { id, email } = accounts.find(account => account.name === name); return { id, email, display_name: name, password } }
export const users = { A: person(process.env.PA5_LIVE_A || 'Listener A'), B: person('Listener B') }
export const albums = {
  P: { album_id: '9200006', title: 'Album P', tracks: ['9300101', '9300102', '9300103'] },
  q: { album_id: '9200007', title: 'Album Q', tracks: ['9300104', '9300105'] },
  r: { album_id: '9200008', title: 'Album R', tracks: ['9300106', '9300107'] },
  long: { album_id: '9200001', title: 'Focus Beats 51', tracks: Array.from({ length: 51 }, (_, i) => T(i + 1)) },
  empty: { album_id: '9200004', title: 'Unavailable Only', tracks: [] },
}
export const artistName = 'AuraTune Public Artist'
/** Synced lines of T2: the first one at 0 and one at 60 seconds. */
export const lyricLines = { start: 'Mưa rơi trên mái hiên', minute: 'Phố khuya im tiếng xe' }

const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
after(async () => { await browser.close(); await db.end() })

const listenerOf = (header) => {
  if (!header?.startsWith('Bearer ')) return null
  const { user_id: id } = JSON.parse(Buffer.from(header.split('.')[1], 'base64url'))
  return Object.keys(users).find(key => users[key].id === id) ?? id
}

/** Same options as the fixture. `state` holds what the browser sent; fixture switches such as `fail` do nothing here. */
export async function openApp(t, { who = null, viewport = { width: 1366, height: 768 }, autoplay = true, context: contextOptions = {} } = {}, helpers) {
  let ownBrowser
  if (!autoplay) ownBrowser = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] })
  const context = await (ownBrowser ?? browser).newContext({ viewport, reducedMotion: 'reduce', ...contextOptions })
  const state = { who, calls: [], answers: [], errors: [], toasts: [] }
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
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.setDefaultNavigationTimeout(30000)
  page.on('pageerror', error => state.errors.push(error.message))
  const restore = []
  t.after(async () => {
    t.diagnostic(`ACTUAL ${JSON.stringify(await observed(page, state))}`)
    await context.close().catch(() => {})
    await ownBrowser?.close()
    for (const undo of restore.reverse()) await undo()
    assert.deepEqual(state.errors, [], 'the page threw no uncaught error')
  })
  return {
    page, context, state, origin, ...helpers(page, state),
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
