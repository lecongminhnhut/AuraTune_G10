// PA5 (Group 10): listener fixture for the Home, player and queue cases of docs/test/pa5/cases/huy.md.
// The real frontend runs on Vite in a headless browser. Every API answer comes from this file, so a
// passing case says nothing about Supabase, Cloudinary, Gemini or a real sound output.
// Charts, popular songs and new albums are ranked by the backend's own pure functions.
import assert from 'node:assert/strict'
import { after, before } from 'node:test'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { chartGenre, listChartGenres, periodStart, rankSongs, sortNewAlbums, withAlbumTracks } from '../../../backend/services/homeChartService.js'
import { mediaWave } from './agentWorkflowV2.js'

// PA5_LIVE=1 runs the same cases on the local stack with real services (pa5Live.js).
const live = process.env.PA5_LIVE === '1' ? await import('./pa5Live.js') : null
export const LIVE = Boolean(live)

const SECONDS = 120
const wave = Buffer.from(mediaWave(SECONDS)).fill(0, 44)
const artist = { id: '7', name: 'Nghệ sĩ Mẫu', is_public: true }
const feature = { id: '11', name: 'Khách Mời', is_public: true }

// T1..T51 of the case file are the song ids 101..151. X is the hidden song.
export const T = live?.T ?? (n => String(100 + n))
export const X = live?.X ?? '900'
export const titleOf = live?.titleOf ?? (id => id === X ? 'Bài bị ẩn' : id === T(2) ? 'Mưa Cuối Hạ' : `Khúc nhạc ${Number(id) - 100}`)
export const artistName = live?.artistName ?? artist.name
/** The public playlists: long holds T1 to T51, own is the one a case may fill itself. */
export const lists = live?.lists ?? { long: '72', hidden: '74', mixed: '73', own: '71' }
export const OUTSIDE = live?.OUTSIDE ?? T(52)
export const songIds = live?.songIds ?? [...Array.from({ length: 52 }, (_, i) => T(i + 1)), X]
/** Synced lines of T2: the first one at 0 and one at 60 seconds. */
export const lyricLines = live?.lyricLines ?? { start: 'Mưa rơi', minute: 'Phút thứ nhất' }
export const users = live?.users ?? {
  A: { id: 'listener-a', email: 'a@example.invalid', display_name: 'Listener A', role: 'user' },
  B: { id: 'listener-b', email: 'b@example.invalid', display_name: 'Listener B', role: 'user' },
}
export const API = live?.API ?? '/api/v1'
export const [liveComments, livePlaylists, liveLyrics] = [live?.commentTable, live?.playlistServer, live?.lyrics]
const tokenOf = who => `fixture.${Buffer.from(JSON.stringify({ user_id: users[who].id, session_id: `${users[who].id}-session` })).toString('base64url')}.fixture`

const genreOf = n => n <= 25 ? 'Ballad' : n <= 45 ? 'Soul-RnB' : 'Vinahouse'
function catalog() {
  const row = (song_id, n, extra = {}) => ({
    song_id, title: titleOf(song_id), artist: artist.name, artist_id: artist.id, artist_credits: n === 3 ? [artist, feature] : [artist],
    genre: genreOf(n), album_id: null, duration: SECONDS, is_active: true, audio_url: `/api/v1/songs/${song_id}/stream`, ...extra,
  })
  return [...Array.from({ length: 51 }, (_, i) => row(T(i + 1), i + 1)), row(X, 1, { is_active: false })]
}
// Album P keeps the order T3, X, T1. "Dài" holds 51 songs, "Rỗng" only the hidden one.
export const albums = live?.albums ?? {
  P: { album_id: '31', title: 'Album P', release_date: '2026-12-20', tracks: [T(3), X, T(1)] },
  long: { album_id: '32', title: 'Album Dài', release_date: '2026-12-18', tracks: Array.from({ length: 51 }, (_, i) => T(i + 1)) },
  empty: { album_id: '33', title: 'Album Rỗng', release_date: '2026-12-16', tracks: [X] },
  q: { album_id: '34', title: 'Album Q', release_date: '2026-12-14', tracks: [T(4), T(5)] },
  r: { album_id: '35', title: 'Album R', release_date: '2026-12-12', tracks: [T(6)] },
  old: { album_id: '36', title: 'Album Cũ', release_date: '2020-01-01', tracks: [T(7)] },
}
const playlist = (id, title, trackIds, songs) => ({
  id, title, description: '', isPublic: true, owner: 'AuraTune', trackIds, songs: trackIds.map(songId => songs.find(row => row.song_id === songId)),
})

let origin
let vite
let browser
const cwd = process.cwd()
if (!live) before(async () => {
  const root = fileURLToPath(new URL('../../', import.meta.url))
  process.chdir(root)
  vite = await createServer({
    root, configFile: false, plugins: [react()], logLevel: 'error',
    cacheDir: 'node_modules/.vite-pa5', // the other browser suites may run at the same time with another configuration
    define: Object.fromEntries(Object.entries({ VITE_API_BASE_URL: '/api/v1', VITE_FIREBASE_API_KEY: 'fixture-key', VITE_FIREBASE_PROJECT_ID: 'auratune-fixture' })
      .map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    server: { host: '127.0.0.1', port: 0, hmr: false },
  })
  await vite.listen()
  origin = `http://127.0.0.1:${vite.httpServer.address().port}`
  // Vite compiles the app on the first visit. Do it here so that no case waits for it.
  browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  const page = await browser.newPage()
  await page.goto(origin, { waitUntil: 'load', timeout: 60000 })
  await page.getByTestId('home-hero').waitFor({ timeout: 60000 })
  await page.close()
})
after(async () => { await browser?.close(); await vite?.close(); process.chdir(cwd) })

/**
 * Open the app. Options: who ('A' | 'B' | null for a guest), viewport, autoplay (false = the browser
 * blocks sound that no user gesture started), context (extra Playwright context options).
 * `state` may be edited at any time:
 *   songs, playlists, history.A / history.B, liked.A / liked.B, recommended, plays, comments, lyrics
 *   fail: Set of path prefixes that answer 503 ('/users/me/history', '/songs/popular', …) or 'stream:<song id>'
 *   hold(prefix): the next matching requests wait until the returned function is called
 *   calls: [{ method, path, query, who, body, headers }]
 */
export async function openApp(t, options) {
  return live ? live.openApp(t, options, helpers) : openFixture(t, options)
}
async function openFixture(t, { who = null, viewport = { width: 1366, height: 768 }, autoplay = true, context: contextOptions = {} } = {}) {
  let ownBrowser
  if (!autoplay) { ownBrowser = await chromium.launch({ args: ['--autoplay-policy=document-user-activation-required'] }); t.after(() => ownBrowser.close()) }
  const context = await (ownBrowser ?? browser).newContext({ viewport, reducedMotion: 'reduce', ...contextOptions })
  t.after(() => context.close().catch(() => {}))
  const songs = catalog()
  const now = Date.now()
  const hours = n => new Date(now - n * 3_600_000).toISOString()
  const state = {
    who, songs, fail: new Set(), holds: [], calls: [], errors: [],
    // Plays: [song id, hours ago, how many]. Day: T1. Week: T2. Month: T3. Older than a month: T4.
    plays: [[T(1), 2, 5], [T(2), 48, 9], [T(30), 50, 4], [T(31), 50, 4], [T(3), 24 * 20, 20], [T(4), 24 * 60, 40]],
    // Newest first: T2, T1, T2, X, T3, T4, T5 as in UC-020-003.
    history: { A: [T(2), T(1), T(2), X, T(3), T(4), T(5)].map((song_id, i) => ({ id: String(500 + i), song_id, played_at: hours(i + 1), listened_duration: 60 })), B: [] },
    liked: { A: [], B: [] },
    recommended: { A: [T(10), T(11), T(12), T(13), T(14), T(15)], B: [T(20), T(21)] },
    playlists: [playlist('71', 'Tuyển tập Một', [T(8), T(9)], songs), playlist('72', 'Tuyển tập Dài', Array.from({ length: 51 }, (_, i) => T(i + 1)), songs),
      playlist('73', 'Tuyển tập Lẫn', [X, T(6), T(7)], songs), playlist('74', 'Tuyển tập Ẩn', [X], songs)],
    albums: Object.values(albums),
    lyrics: new Map([[T(1), { synced: [{ time: 0, text: 'Dòng mở đầu' }, { time: 10, text: 'Dòng thứ hai' }, { time: 25, text: 'Dòng cuối' }], plain: null }],
      [T(2), { synced: [{ time: 0, text: 'Mưa rơi' }, { time: 60, text: 'Phút thứ nhất' }], plain: null }]]),
    comments: new Map(),
    override: null, // async ({ path, method, query, who, body, json, route }) => true when it answered
    hold(prefix) {
      const gate = Promise.withResolvers()
      const started = Promise.withResolvers()
      const entry = { prefix, promise: gate.promise, started }
      state.holds.push(entry)
      const release = () => { state.holds = state.holds.filter(item => item !== entry); gate.resolve() }
      release.started = started.promise
      return release
    },
  }
  t.after(() => state.holds.forEach(entry => entry.started.resolve()))
  const songById = id => state.songs.find(row => row.song_id === String(id))
  const count = since => {
    const plays = new Map()
    for (const [id, ago, times] of state.plays) if (!since || now - ago * 3_600_000 >= since.getTime()) plays.set(id, (plays.get(id) ?? 0) + times)
    return plays
  }
  const chart = (period, genre, limit) => ({
    period, genre: genre ? chartGenre(genre)?.id ?? genre : null, genres: listChartGenres(state.songs),
    ...rankSongs(state.songs, count(periodStart(period, new Date(now))), { genre, limit, totalPlays: count(null) }),
  })
  const newAlbums = limit => {
    const { items, total } = sortNewAlbums(state.albums.map(album => ({ ...album, artist_id: artist.id, artists: { artist_id: artist.id, name: artist.name } })), { limit })
    const tracks = state.albums.flatMap(album => album.tracks.map((id, index) => ({ ...songById(id), album_id: album.album_id, track_number: index + 1 })))
    return { total, items: withAlbumTracks(items, tracks) }
  }
  const session = person => ({ access_token: tokenOf(person), expires_in: 900 })

  await context.route('**/*', async (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith('/api/v1/')) return route.continue()
    const path = url.pathname.slice('/api/v1'.length)
    const method = request.method()
    const query = Object.fromEntries(url.searchParams)
    const headers = request.headers()
    const bearer = Object.keys(users).find(key => headers.authorization === `Bearer ${tokenOf(key)}`) ?? null
    let body = null
    try { body = request.postDataJSON() } catch { /* no JSON body */ }
    state.calls.push({ method, path, query, who: bearer, body, headers })
    const json = (data, status = 200, extra = {}) => route.fulfill({
      status, json: { success: status < 400, data, error: status < 400 ? null : { code: 'FIXTURE_ERROR' }, ...(status < 400 ? {} : { message: 'Dịch vụ thử đang lỗi.' }), ...extra },
    }).catch(() => {}) // the page may have left before a held answer arrives
    const streamId = /^\/songs\/([^/]+)\/stream$/.exec(path)?.[1]
    for (const entry of state.holds.filter(item => path.startsWith(item.prefix))) { entry.started.resolve(); await entry.promise }
    if (await state.override?.({ path, method, query, who: bearer, body, json, route })) return
    if ([...state.fail].some(prefix => path.startsWith(prefix)) || state.fail.has(`stream:${streamId}`)) return json(null, 503)

    if (path === '/auth/refresh') return route.fulfill({ json: state.who
      ? { status: 'success', data: { ...session(state.who), user: users[state.who] } } : { status: 'error' } }).catch(() => {})
    if (path === '/auth/login') {
      const person = Object.keys(users).find(key => users[key].email === body.email)
      if (!person) return json(null, 401)
      state.who = person
      return json({ user: users[person], session: session(person) })
    }
    if (path === '/auth/logout') { state.who = null; return json({}) }
    if (path === '/songs') return json(state.songs.map(row => ({ ...row })), 200, { pagination: { has_more: false } })
    if (path === '/songs/popular') return json(chart('week', '', Number(query.limit ?? 5)))
    if (path === '/charts/songs') return json(chart(query.period ?? 'week', query.genre ?? '', Number(query.limit ?? 20)))
    if (path === '/charts/artists') return json({ period: query.period ?? 'week', total: 2, items: [{ ...artist, play_count: 12 }, { ...feature, play_count: 3 }] })
    if (path === '/artists/featured') return json({ total: 2, items: [{ ...artist, play_count: 60 }, { ...feature, play_count: 20 }] })
    if (path === '/albums/new') return json(newAlbums(Number(query.limit ?? 5)))
    const album = state.albums.find(item => path === `/albums/${item.album_id}`)
    if (album) return json({ id: album.album_id, title: album.title, releaseDate: album.release_date, artist, coverArt: null,
      tracks: album.tracks.map(songById).filter(row => row.is_active).map(row => ({ id: row.song_id, title: row.title, duration: row.duration, artist_credits: row.artist_credits })) })
    if (path === '/playlists') return json(state.playlists)
    const list = state.playlists.find(item => path === `/playlists/${item.id}`)
    if (list) return json(list)
    if (path === '/recommendations/personalized') {
      if (!bearer) return json(null, 401)
      return json({ user_id: users[bearer].id, is_fallback: false, fallback_reason: null, items: state.recommended[bearer].map(songById).filter(row => row?.is_active).slice(0, Number(query.limit ?? 20))
        .map(row => ({ id: row.song_id, target_id: row.song_id, type: 'song', title: row.title, subtitle: row.artist, image_url: null })) })
    }
    if (path === '/recommendations/mood-context/tags') return json({ tags: [{ id: 'chill', label: 'Chill' }] })
    if (path === '/recommendations/mood-context') return json({ items: [], alternative_suggestions: [], is_service_degraded: false })
    if (path === '/users/me/playlists') return json([])
    if (path === '/users/me/liked-songs') return bearer ? json([...state.liked[bearer]]) : json(null, 401)
    if (path.startsWith('/users/me/history')) {
      if (!bearer) return json(null, 401)
      const rows = state.history[bearer]
      const id = path.split('/')[4]
      if (method === 'POST') {
        const saved = { id: String(1000 + state.calls.length), song_id: body.songId, played_at: new Date().toISOString(), listened_duration: body.listenedSeconds }
        rows.unshift(saved)
        return json(saved, 201)
      }
      if (method === 'PATCH') { const row = rows.find(item => item.id === id); if (row) row.listened_duration = body.listenedSeconds; return row ? json(row) : json(null, 404) }
      if (method === 'DELETE') { state.history[bearer] = id ? rows.filter(item => item.id !== id) : []; return json({}) }
      return json(rows.slice(0, Number(query.limit ?? 50)).map(row => ({ ...row, song: songById(row.song_id) })), 200, { nextCursor: null })
    }
    const song = /^\/songs\/([^/]+)(?:\/(stream|like|lyrics|comments))?$/.exec(path)
    if (song) {
      const row = songById(song[1])
      const action = song[2]
      if (!row) return json(null, 404)
      if (action === 'like') {
        if (!bearer) return json(null, 401)
        state.liked[bearer] = [...state.liked[bearer].filter(id => id !== row.song_id), ...(method === 'PUT' ? [row.song_id] : [])]
        return json(state.liked[bearer])
      }
      if (action === 'comments') return json(state.comments.get(row.song_id) ?? [])
      if (!row.is_active && action) return json(null, 410)
      if (action === 'lyrics') return json(state.lyrics.get(row.song_id) ?? { synced: [], plain: null })
      if (action === 'stream') {
        const [, from, to] = /^bytes=(\d+)-(\d*)/.exec(headers.range ?? '') ?? [null, 0, '']
        const end = to ? Math.min(Number(to), wave.length - 1) : wave.length - 1
        return route.fulfill({ status: 206, body: wave.subarray(Number(from), end + 1), contentType: 'audio/wav', headers: {
          'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${end}/${wave.length}`,
        } }).catch(() => {})
      }
      return json({ ...row, id: row.song_id })
    }
    if (path === '/search' || path === '/search/lyrics') {
      const wanted = (query.q ?? '').normalize('NFC').toLowerCase()
      const rows = state.songs.filter(row => row.is_active && row.title.toLowerCase().includes(wanted))
      return json(query.type === 'playlists' ? [] : rows, 200, { meta: { search_mode: 'metadata' }, pagination: { limit: 20, offset: 0, next_offset: null, has_more: false } })
    }
    return json([])
  })

  // The player's <audio> element is created in memory; keep a handle to it for the assertions.
  await context.addInitScript(() => {
    const BrowserAudio = window.Audio
    window.pa5Audios = []
    window.Audio = class extends BrowserAudio { constructor() { super(); window.pa5Audios.push(this); window.pa5Audio = this } }
  })
  const page = await context.newPage()
  page.setDefaultTimeout(8000)
  page.setDefaultNavigationTimeout(30000)
  page.on('pageerror', error => state.errors.push(error.message))
  t.after(() => assert.deepEqual(state.errors, [], 'the page threw no uncaught error'))
  return {
    page, context, state, origin, ...helpers(page, state),
    /** Listeners lose this song as if an admin had just restricted it. The live mode has the same functions. */
    hide: async (id) => { songById(id).is_active = false },
    rename: async (id, title) => { songById(id).title = title },
    setList: async (id, trackIds) => { Object.assign(state.playlists.find(list => list.id === id), { trackIds, songs: trackIds.map(songById) }) },
    like: async (key, ids) => { state.liked[key] = [...ids] },
  }
}

function helpers(page, state) {
  const footer = page.locator('footer[aria-label="Trình phát nhạc"]')
  const compact = page.getByRole('region', { name: 'Trình phát thu gọn' })
  const full = page.locator('#full-screen-player')
  const audio = () => page.evaluate(() => {
    const el = window.pa5Audio
    return { paused: el.paused, time: el.currentTime, duration: el.duration, volume: Math.round(el.volume * 100), muted: el.muted, src: el.currentSrc, id: /songs\/([^/]+)\/stream/.exec(el.currentSrc)?.[1] ?? null, players: window.pa5Audios.length }
  })
  const h = {
    footer, compact, full, audio,
    goto: path => page.goto((live?.origin ?? origin) + path, { waitUntil: 'domcontentloaded' }),
    /** In-app navigation: the page is not reloaded, so playback must survive. */
    route: path => page.evaluate((target) => { history.pushState({}, '', target); dispatchEvent(new PopStateEvent('popstate')) }, path),
    /** A Home or Charts <section> by its heading. */
    section: title => page.locator('#page-content section').filter({ has: page.getByRole('heading', { name: title, exact: true }) }),
    expandButton: id => page.getByRole('button', { name: `Mở trình phát toàn màn hình: ${titleOf(id)}`, exact: true }).filter({ visible: true }),
    minimize: page.getByRole('button', { name: 'Thu nhỏ trình phát' }),
    queuePanel: page.getByRole('dialog', { name: 'Danh sách chờ' }),
    toast: text => page.getByText(text).first(),
    /** Two samples one second apart: the song is `id`, it is not paused and its clock moves. */
    async playing(id) {
      await page.waitForFunction(want => window.pa5Audio?.currentSrc.includes(`/songs/${want}/stream`) && !window.pa5Audio.paused && window.pa5Audio.currentTime > 0, id)
      const before = await audio()
      await page.waitForTimeout(1000)
      const later = await audio()
      assert.equal(later.id, id)
      assert.equal(later.paused, false)
      assert.ok(later.time > before.time + 0.5, `the clock moves: ${before.time} -> ${later.time}`)
      return later
    },
    /** Two samples one second apart: the clock stands still. */
    async stopped() {
      await page.waitForFunction(() => window.pa5Audio.paused)
      const before = await audio()
      await page.waitForTimeout(1000)
      const later = await audio()
      assert.equal(later.paused, true)
      assert.equal(later.time, before.time)
      return later
    },
    /** Ids of the queue as the player stored it (current song first, then upcoming). */
    storedQueue: () => page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('auratune:player'))
      const at = saved.queueOccurrences.indexOf(saved.currentOccurrenceId)
      return { trackId: saved.trackId, ids: saved.queueIds.slice(Math.max(0, at)), elapsed: saved.elapsed }
    }),
    /** Start the app with a paused player that already holds this queue. The first id is current. */
    seedQueue: (ids, extra = {}) => page.addInitScript(({ ids, extra }) => {
      if (sessionStorage.getItem('pa5-seeded')) return
      sessionStorage.setItem('pa5-seeded', '1')
      localStorage.setItem('auratune:player', JSON.stringify({ v: 2, trackId: ids[0], queueIds: ids, queueOccurrences: ids.map((_, i) => `seed-${i}`),
        currentOccurrenceId: 'seed-0', playlistId: null, elapsed: 0, pinnedNextIds: [], ...extra }))
    }, { ids, extra }),
    /** Move the audio clock near the end so the browser fires a real `ended`. */
    async nearEnd() {
      await page.waitForFunction(() => window.pa5Audio.readyState > 1 && !window.pa5Audio.paused)
      await page.evaluate(() => { window.pa5Audio.currentTime = window.pa5Audio.duration - 0.6 })
    },
    signedIn: who => page.getByRole('button', { name: `Tài khoản: ${users[who].display_name}` }).waitFor(),
    async logout(who) {
      await page.getByRole('button', { name: `Tài khoản: ${users[who].display_name}` }).click()
      await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
      await page.getByRole('button', { name: `Tài khoản: ${users[who].display_name}` }).waitFor({ state: 'detached' })
    },
    async login(who) {
      await h.route('/login')
      await page.locator('main input[type="email"]').fill(users[who].email)
      await page.locator('main input[type="password"]').fill(users[who].password ?? 'Fixture-Only-1!')
      await page.locator('main button[type="submit"]').click()
      await h.signedIn(who)
    },
    requests: (path, method = 'GET') => state.calls.filter(call => call.path === path && call.method === method),
  }
  return h
}
