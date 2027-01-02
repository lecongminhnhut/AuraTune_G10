import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { chromium, firefox, webkit } from 'playwright'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { mediaWave } from './fixtures/agentWorkflowV2.js'
import { PRESET_TAGS } from '../../backend/constants/moodTaxonomy.js'

const primary = { id: '7', name: 'Fixture Artist', is_public: true }
const guest = { id: '11', name: 'Guest Artist', is_public: true }
const unpublished = { id: '2', name: 'HoliznaCC0', is_public: false }
const song = (song_id, title, genre, album_id, artist_credits = [primary]) => ({
  song_id, title, genre, album_id, artist: artist_credits[0]?.name, artist_id: artist_credits[0]?.id,
  artist_credits, duration: 30, is_active: true,
})
const songs = [
  song('1', 'Glad To Be Stuck Inside', 'Jazz', null, [unpublished]),
  song('22', 'Mưa Cuối Hạ', 'Ballad', '12', [primary, guest]),
  song('45', 'Mình Từng Là Bình Yên', 'Ballad', '13'),
  song('46', 'Soundtrack Fixture', 'Soundtrack', '12'),
  song('47', 'Rap Fixture', 'Rap & Hip-hop', '12'),
  song('48', 'Unclassified Fixture', null, null),
  ...Array.from({ length: 55 }, (_, i) => song(String(100 + i), `Track ${i + 1}`, 'Ballad', '55')),
]
const titles = { 12: 'Fixture Compilation', 13: 'AuraTune Original', 14: 'Empty Fixture', 55: '55-track Fixture' }
const wave = Buffer.from(mediaWave(30)).fill(0, 44)
const delay = ms => new Promise(resolve => setTimeout(resolve, ms))

let origin
let vite
const originalCwd = process.cwd()
before(async () => {
  const root = process.env.QA_FRONTEND_BASELINE || fileURLToPath(new URL('../', import.meta.url))
  process.chdir(root)
  vite = await createServer({
    root, configFile: false, plugins: [react()], logLevel: 'error',
    define: Object.fromEntries(Object.entries({ VITE_API_BASE_URL: '/api/v1', VITE_STUDIO_LIFECYCLE_ENABLED: 'true',
      VITE_FIREBASE_API_KEY: 'fixture-key', VITE_FIREBASE_PROJECT_ID: 'auratune-fixture' })
      .map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])),
    server: { host: '127.0.0.1', port: 0, hmr: false },
  })
  await vite.listen()
  origin = `http://127.0.0.1:${vite.httpServer.address().port}`
})
after(async () => { await vite?.close(); process.chdir(originalCwd) })

async function open(t, { browserType = chromium, viewport = { width: 1366, height: 768 }, member = false, apiSession = null } = {}) {
  const browser = await browserType.launch()
  t.after(() => browser.close())
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  page.setDefaultTimeout(6500)
  page.setDefaultNavigationTimeout(25000)
  const state = { songs: structuredClone(songs), member, calls: [], lyrics: new Map(), failCatalog: false, failAlbum: false }
  const token = `test.${Buffer.from(JSON.stringify({ user_id: 'artist-fixture', session_id: 'studio-fixture' })).toString('base64url')}.test`
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url())
    if (apiSession && url.hostname === 'example.invalid') return route.fulfill({ body: wave, contentType: 'audio/wav' })
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith('/api/v1/')) return route.continue()
    const path = url.pathname.slice('/api/v1'.length)
    const method = route.request().method()
    state.calls.push({ path, method })
    const json = (data, status = 200) => route.fulfill({ status, json: { success: status < 400, data, error: status < 400 ? null : { code: status === 404 ? 'NOT_FOUND' : 'SERVICE_UNAVAILABLE' } } })
    if (apiSession) {
      if (path === '/auth/refresh') return route.fulfill({ json: { status: 'success', data: {
        access_token: apiSession.token, user: apiSession.user,
      } } })
      const headers = { ...route.request().headers() }
      delete headers.origin
      const response = await route.fetch({ url: process.env.QA_PLAYLIST_API_BASE + url.pathname + url.search, headers })
      return route.fulfill({ response })
    }
    if (path === '/auth/refresh') return route.fulfill({ json: state.member ? {
      status: 'success', data: { access_token: token, user: { id: 'artist-fixture', email: 'artist-fixture@example.invalid', display_name: 'Artist QA', role: 'artist' } },
    } : { status: 'error' } })
    if (path === '/songs') {
      const result = state.songs.filter((row) => row.is_active).map((row) => ({ ...row }))
      await state.pauseCatalog?.()
      return json(state.failCatalog ? null : result, state.failCatalog ? 503 : 200).catch(() => {})
    }
    if (path === '/albums/new') return json({ items: [{ id: '13', title: titles[13], track_ids: ['45'], artist: primary, cover_url: state.albumCover }] })
    if (/^\/albums\/\d+$/.test(path)) {
      await delay(180)
      const id = path.split('/').at(-1)
      if (!titles[id]) return json(null, 404)
      if (state.failAlbum) return json(null, 503)
      return json({ id, title: titles[id], artist: primary, coverArt: state.albumCover, tracks: state.songs.filter(row => row.album_id === id && row.is_active)
        .map(row => ({ id: row.song_id, title: row.title, duration: row.duration, artist_credits: row.artist_credits })) })
    }
    if (path === '/songs/popular') return json({ items: (state.popularIds ?? []).map(id => state.songs.find(row => row.song_id === id)) })
    if (path === '/artists/featured' || path === '/charts/songs') return json({ items: [] })
    if (state.moodPreview && path === '/recommendations/mood-context/tags') return json({ tags: [...PRESET_TAGS].reverse() })
    if (state.moodPreview && path === '/recommendations/mood-context') {
      const songId = url.searchParams.get('tag') === 'late_night' ? '45' : '22'
      const track = state.songs.find(row => row.song_id === songId)
      return json({ items: [{ id: songId, type: 'song', title: track.title, subtitle: track.artist }], alternative_suggestions: [], is_service_degraded: false })
    }
    if (state.artistProfile && path === '/artists/7') return json({ id: '7', name: primary.name, imageUrl: null, biography: null })
    if (state.artistProfile && path === '/artists/7/songs') return json(state.songs.filter(row => ['22', '46'].includes(row.song_id)).map(row => ({
      id: row.song_id, title: row.title, artist: row.artist, artist_id: row.artist_id, album_id: row.album_id,
      duration: row.duration, artist_credits: row.artist_credits, play_count: '0', is_playable: true,
    })))
    if (state.artistProfile && path === '/artists/7/stats') return json({ followerCount: 0 })
    if (path.startsWith('/songs/')) {
      const [, , id, action] = path.split('/')
      const track = state.songs.find(row => row.song_id === id)
      if (!track) return json(null, 404)
      if (action === 'stream') {
        const start = Number(/^bytes=(\d+)/.exec(route.request().headers().range ?? '')?.[1] ?? 0)
        return route.fulfill({ status: 206, body: wave.subarray(start), contentType: 'audio/wav', headers: {
          'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${wave.length - 1}/${wave.length}`, 'content-length': String(wave.length - start),
        } })
      }
      if (action === 'lyrics') {
        const snapshot = state.lyrics.get(id) ?? { synced: [], plain: null }
        await state.pauseLyrics?.(id)
        return json(track.is_active ? snapshot : null, track.is_active ? 200 : 410).catch(() => {})
      }
      if (action === 'comments') return json([])
      return json({ ...track, id, stream_url: `/api/v1/songs/${id}/stream` })
    }
    if (path === '/search' || path === '/search/lyrics') return route.fulfill({ json: { success: true, data: [], error: null,
      meta: { search_mode: state.semanticMode ?? 'semantic' },
      pagination: { limit: 20, offset: 0, next_offset: null, has_more: false } } })
    if (path === '/studio/me') return json({ ...primary, imageUrl: null, profileVisibility: 'public' })
    if (path === '/studio/me/albums') return json({ artistId: '7', complete: true, albums: [{ id: '12', title: titles[12] }] })
    if (path === '/studio/me/stats') return json({ artistId: '7', totalTracks: '1', activeTracks: '1', historicalPlays: '0' })
    if (path.startsWith('/studio/me/tracks')) {
      const row = state.songs.find(track => track.song_id === '22')
      if (method === 'PUT') {
        const patch = route.request().postDataJSON()
        if (path.endsWith('/visibility')) row.is_active = patch.artistPreference === 'active'
        else Object.assign(row, { title: patch.title, genre: patch.genre })
        return json({})
      }
      return json({ artistId: '7', complete: true, capabilities: { editMetadata: true }, tracks: [{ ...row, id: '22', album: { id: '12', title: titles[12] },
        durationSeconds: 30, totalPlays: '0', adminRestricted: false, artistPreference: row.is_active ? 'active' : 'hidden' }] })
    }
    return json([])
  })
  const goto = path => page.goto(origin + path, { waitUntil: 'domcontentloaded' })
  const route = path => page.evaluate((target) => { history.pushState({}, '', target); dispatchEvent(new PopStateEvent('popstate')) }, path)
  return { page, context, state, goto, route }
}

const fullPlayer = page => page.locator('#full-screen-player')
const minimize = page => page.getByRole('button', { name: 'Thu nhỏ trình phát' })
// Play on an album or its card keeps the page: the song shows in the bottom player only.
const playsInBottomPlayer = async (page, title) => {
  await page.getByRole('button', { name: `Mở trình phát toàn màn hình: ${title}` }).first().waitFor()
  assert.equal(await minimize(page).isVisible(), false)
}
const titleButton = (page, title) => page.getByRole('button', { name: title, exact: true })

test('visual effects preserve the canvas and scroll through navigation and remain optional', async (t) => {
  const { page, context, state, goto, route } = await open(t, { member: true })
  state.songs.find(song => song.song_id === '22').cover_url = '/fixtures/aura-cover.svg'
  await context.route('**/fixtures/aura-cover.svg', request => request.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32"><rect width="32" height="32" fill="#3355ff"/></svg>',
  }))
  await context.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...options)
    }
  })
  await goto('/explore')
  await titleButton(page, 'Track 22').waitFor()
  const canvas = page.locator('canvas.aura-canvas')
  await canvas.waitFor()
  assert.equal(await canvas.getAttribute('data-engine'), 'fallback')
  const brand = page.locator('[data-brand-variant="standard"]')
  const stillLogo = brand.locator('.aura-logo-still')
  await stillLogo.waitFor()
  await page.waitForFunction(() => document.querySelector('[data-brand-variant="standard"] img').naturalWidth > 0)
  assert.equal(await brand.locator('[data-brand-frame]').count(), 0)
  await canvas.evaluate(element => { element.dataset.instance = 'original' })
  await titleButton(page, 'Mưa Cuối Hạ').click()
  await fullPlayer(page).getByRole('heading', { name: 'Mưa Cuối Hạ' }).waitFor()
  await page.waitForFunction(() => document.querySelector('.aura-shell').style.getPropertyValue('--aura-primary') === '#3355ff')
  assert.equal(await fullPlayer(page).locator('canvas.aura-canvas').getAttribute('data-instance'), 'original')
  assert.equal(await fullPlayer(page).evaluate(node => node.style.getPropertyValue('--aura-primary')), '#3355ff')
  await minimize(page).click()
  assert.equal(await page.locator('.aura-shell canvas.aura-canvas').getAttribute('data-instance'), 'original')
  const scroller = page.locator('#page-content')
  await scroller.evaluate(element => { element.scrollTop = 820 })
  await route('/charts')
  await page.getByRole('heading', { name: 'Top bài hát AuraTune' }).waitFor()
  assert.equal(await canvas.getAttribute('data-instance'), 'original')
  assert.equal(await scroller.evaluate(element => element.scrollTop), 0)
  await page.goBack()
  await titleButton(page, 'Track 22').waitFor()
  await page.waitForFunction(() => document.getElementById('page-content').scrollTop === 820)

  await page.getByRole('button', { name: 'Cài đặt hiệu ứng' }).click()
  await page.getByRole('combobox', { name: 'Hiệu ứng', exact: true }).selectOption('off')
  await canvas.waitFor({ state: 'detached' })
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.locator('[data-aura-quality="off"]').waitFor()
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.getByRole('button', { name: 'Cài đặt hiệu ứng' }).click()
  await page.getByRole('combobox', { name: 'Hiệu ứng', exact: true }).selectOption('high')
  await page.locator('[data-aura-quality="static"]').waitFor()
  assert.equal(await canvas.count(), 0)
  await stillLogo.waitFor()
  assert.equal(await brand.locator('canvas').count(), 0)
  await route('/library')
  await page.locator('main').getByRole('heading', { name: 'Thư viện', exact: true }).waitFor()
  await route('/settings/account')
  const accountPreference = page.locator('#page-content').getByRole('combobox', { name: 'Hiệu ứng', exact: true })
  await accountPreference.selectOption('off')
  await page.locator('[data-aura-quality="off"]').waitFor()
  assert.equal(await accountPreference.inputValue(), 'off')
  assert.equal(await page.locator('#visual-settings-panel select').inputValue(), 'off')
})

test('cinematic scroll tracks native movement and artwork arrives without gating album navigation', async (t) => {
  const { page, context, state, goto } = await open(t)
  state.albumCover = '/fixtures/album-light.svg'
  await context.route('**/fixtures/album-light.svg', request => request.fulfill({
    contentType: 'image/svg+xml',
    body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><path d="M0 0h20v40H0z" fill="#5278ee"/><path d="M20 0h20v40H20z" fill="#b44932"/></svg>',
  }))
  await context.addInitScript(() => {
    localStorage.setItem('auratune:visual-effects', 'low')
    // Exercise the DOM transition even when an animated WebGL backdrop is unavailable.
    const getContext = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (kind, ...options) {
      return kind === 'webgl2' ? null : getContext.call(this, kind, ...options)
    }
    window.requestedFlights = []
    new MutationObserver(records => {
      for (const { addedNodes } of records) for (const node of addedNodes) {
        if (node.classList?.contains('cinematic-cover-flight')) window.requestedFlights.push(node.firstElementChild.src)
      }
    }).observe(document, { childList: true, subtree: true })
  })
  await goto('/')
  const scroller = page.locator('#page-content')
  const hero = page.getByTestId('home-hero')
  await hero.waitFor()
  await scroller.evaluate(node => { node.scrollTop = 207 })
  await page.waitForFunction(() => {
    const page = document.querySelector('#page-content > div')
    return Number(page.style.getPropertyValue('--cinematic-opening')) > .25
  })
  assert.equal(await scroller.evaluate(node => node.scrollTop), 207)

  const album = page.getByRole('link', { name: 'Xem album AuraTune Original' })
  await album.scrollIntoViewIfNeeded()
  await album.locator('img').evaluate(img => img.decode())
  await album.evaluate(link => link.addEventListener('click', () => {
    window.albumDepartureScroll = document.querySelector('#page-content').scrollTop
  }, { once: true }))
  await album.click()
  const scrollBefore = await page.evaluate(() => window.albumDepartureScroll)
  await page.getByRole('heading', { name: 'AuraTune Original', exact: true }).waitFor()
  await page.waitForFunction(() => window.requestedFlights.length === 1)
  assert.ok(await page.evaluate(() => window.requestedFlights[0].endsWith('/fixtures/album-light.svg')))
  await page.locator('.cinematic-cover-flight').waitFor({ state: 'detached' })
  assert.equal(await page.locator('[data-cinematic-in-flight]').count(), 0)
  await page.goBack()
  await album.waitFor()
  await page.waitForFunction(top => Math.abs(document.querySelector('#page-content').scrollTop - top) <= 1, scrollBefore)

  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.aura-shell[data-aura-quality="static"]').waitFor()
  await album.click()
  await page.getByRole('heading', { name: 'AuraTune Original', exact: true }).waitFor()
  assert.equal(await page.evaluate(() => window.requestedFlights.length), 1)
  assert.equal(await page.locator('canvas.aura-canvas').count(), 0)
})

test('genre artwork tiles fit two columns on a narrow screen', async (t) => {
  const { page, goto } = await open(t, { viewport: { width: 320, height: 568 } })
  await goto('/explore')
  const gallery = page.locator('.artwork-genre-grid')
  await gallery.waitFor()
  const layout = await gallery.evaluate(element => {
    const { left, right } = element.getBoundingClientRect()
    return {
      left, right,
      cards: [...element.querySelectorAll('a')].map(card => {
        const { left, right } = card.getBoundingClientRect()
        return { left, right }
      }),
    }
  })
  assert.equal(layout.cards.length, 6)
  assert.ok(layout.cards.every(card => card.left >= layout.left - 0.5 && card.right <= layout.right + 0.5))
  for (let i = 0; i < layout.cards.length; i += 2) {
    assert.ok(layout.cards[i + 1].left - layout.cards[i].right >= 8)
  }
})

test('the icon gallery exposes sizes, states and distinct artwork on desktop and mobile', async (t) => {
  const { page, goto, context } = await open(t)
  await context.addInitScript(() => localStorage.setItem('auratune:visual-effects', 'off'))
  await goto('/explore')
  await page.getByRole('button', { name: 'Cài đặt hiệu ứng' }).click()
  await page.getByRole('link', { name: 'Icon Gallery' }).click()
  await page.getByRole('heading', { name: 'Icon Gallery' }).waitFor()

  const play = page.getByRole('article', { name: 'Phát', exact: true })
  const sizes = await play.locator('[aria-label="Kích thước"] svg').evaluateAll(nodes => nodes.map(node => node.getAttribute('width')))
  assert.deepEqual(sizes, ['16', '20', '24', '32'])
  assert.equal(await play.getByRole('button', { name: 'Phát bị vô hiệu hóa' }).isDisabled(), true)
  const hover = play.locator('svg[data-icon-state="hover"]')
  assert.notEqual(await hover.evaluate(node => getComputedStyle(node).filter), 'none')

  await page.keyboard.press('Tab')
  const sample = play.getByRole('button', { name: 'Thử Phát' })
  await sample.focus()
  assert.equal(await sample.evaluate(node => node.matches(':focus-visible') && getComputedStyle(node).outlineStyle === 'solid'), true)
  await page.keyboard.press('Enter')
  assert.equal(await sample.getAttribute('aria-pressed'), 'true')
  assert.equal(await sample.locator('svg').getAttribute('aria-hidden'), 'true')

  const art = page.locator('.aura-gallery-category-art')
  const categories = await art.evaluateAll(nodes => nodes.map(node => ({
    id: node.dataset.auraCategory,
    shape: [...node.querySelectorAll('path')].slice(2, -1).map(path => path.getAttribute('d')).join(' '),
  })))
  assert.ok(['vpop', 'indie', 'rnb', 'lofi', 'ballad', 'chill', 'focus', 'late_night'].every(id => categories.some(category => category.id === id)))
  assert.equal(new Set(categories.map(category => category.id)).size, categories.length)
  assert.equal(new Set(categories.map(category => category.shape)).size, categories.length)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Thử artwork Đêm muộn' }).click()
  assert.equal(await page.getByRole('button', { name: 'Thử artwork Đêm muộn' }).getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('#page-content').evaluate(node => node.scrollWidth <= node.clientWidth + 1), true)
})

test('wrapped discovery filters keep late selections and never request results just to expand', async (t) => {
  const { page, state, goto, route } = await open(t, { member: true, viewport: { width: 390, height: 844 } })
  state.moodPreview = true
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await goto('/')
  const tags = page.getByRole('group', { name: 'Danh sách nhãn tâm trạng và ngữ cảnh' })
  const results = page.getByTestId('mood-cards-grid')
  const expand = tags.getByRole('button', { name: 'Xem thêm', exact: true })
  const night = tags.getByRole('button', { name: 'Đêm muộn', exact: true })
  await results.getByText('Mưa Cuối Hạ', { exact: true }).waitFor()
  assert.equal(await tags.locator('[data-chip-option]').count(), 3)
  const requests = () => state.calls.filter(row => row.path === '/recommendations/mood-context').length
  const initial = requests()
  await expand.click()
  await night.waitFor()
  assert.equal(await tags.locator('[data-chip-option]').count(), 8)
  assert.equal(requests(), initial)
  assert.equal(await results.getByText('Mưa Cuối Hạ', { exact: true }).isVisible(), true)
  await night.click()
  await results.getByText('Mình Từng Là Bình Yên', { exact: true }).waitFor()
  const afterSelect = requests()
  await tags.getByRole('button', { name: 'Thu gọn', exact: true }).click()
  assert.equal(await night.getAttribute('aria-pressed'), 'true')
  assert.equal(await tags.locator('[data-chip-option]').count(), 4)
  assert.equal(requests(), afterSelect)
  await night.press('Home')
  assert.equal(await tags.getByRole('button', { name: 'Chill / Thư giãn' }).evaluate(node => node === document.activeElement), true)
  assert.equal(await night.getAttribute('aria-pressed'), 'true')
  assert.equal(await tags.evaluate(node => node.scrollWidth <= node.clientWidth), true)

  await route('/search?q=AuraTune&genre=Ballad&sort=plays')
  const searchFilters = page.getByRole('tablist', { name: 'Loại kết quả tìm kiếm' }).locator('..')
  await searchFilters.getByRole('button', { name: 'Xem thêm' }).click()
  await searchFilters.getByRole('tab', { name: 'AI Lyrics' }).click()
  await searchFilters.getByRole('button', { name: 'Thu gọn' }).click()
  assert.equal(await searchFilters.getByRole('tab', { name: 'AI Lyrics' }).getAttribute('aria-selected'), 'true')
  assert.equal(await searchFilters.evaluate(node => node.scrollWidth <= node.clientWidth), true)

  await route('/library')
  const libraryFilters = page.getByRole('tablist', { name: 'Lọc thư viện' }).locator('..')
  await libraryFilters.getByRole('button', { name: 'Xem thêm' }).click()
  await libraryFilters.getByRole('tab', { name: 'Nghệ sĩ' }).click()
  await libraryFilters.getByRole('button', { name: 'Thu gọn' }).click()
  assert.equal(await libraryFilters.getByRole('tab', { name: 'Nghệ sĩ' }).getAttribute('aria-selected'), 'true')
})

for (const browserType of [chromium, firefox, webkit]) {
  test(`QA-01 album direct navigation and restore on ${browserType.name()}`, { skip: !existsSync(browserType.executablePath()) }, async (t) => {
    const { page, context, state, goto } = await open(t, { browserType })
    await goto('/album/13')
    await page.getByRole('heading', { name: titles[13] }).waitFor()
    assert.ok(await page.getByText('1 bài hát', { exact: true }).isVisible())
    state.member = true
    await page.reload()
    await page.getByRole('heading', { name: titles[13] }).waitFor()
    await page.getByRole('button', { name: 'Tài khoản: Artist QA' }).waitFor()
    const newTab = await context.newPage()
    await newTab.goto(origin + '/album/13', { waitUntil: 'domcontentloaded' })
    await newTab.getByRole('heading', { name: titles[13] }).waitFor()
    await newTab.getByRole('button', { name: 'Tài khoản: Artist QA' }).waitFor()
    await newTab.close()
    await goto('/album/12')
    await page.getByRole('heading', { name: titles[12] }).waitFor()
    assert.ok(await page.getByText('3 bài hát', { exact: true }).isVisible())
    await goto('/album/999')
    await page.getByText('Không tìm thấy album', { exact: true }).waitFor()
    state.failAlbum = true
    await goto('/album/13')
    await page.getByText('Không tải được chi tiết album', { exact: true }).waitFor()
    state.failAlbum = false
    await page.getByRole('button', { name: 'Thử lại' }).click()
    await page.getByRole('heading', { name: titles[13] }).waitFor()
  })
}

test('QA-02/09/10/11/24 Home plays a one-track album, Explore and album render credits and album survives catalog failure', async (t) => {
  const { page, state, goto, route } = await open(t)
  await goto('/')
  await page.getByText('Phát Aura Mix').waitFor()
  await page.getByRole('button', { name: 'Phát album AuraTune Original' }).click()
  await playsInBottomPlayer(page, 'Mình Từng Là Bình Yên')
  await page.getByRole('link', { name: 'Xem album AuraTune Original' }).click()
  await page.locator('main').getByText('Album', { exact: true }).first().waitFor()
  await page.getByRole('button', { name: 'Lưu album' }).waitFor()
  await route('/explore')
  await page.getByText('HoliznaCC0', { exact: true }).waitFor()
  assert.equal(await page.getByRole('link', { name: 'HoliznaCC0' }).count(), 0)
  assert.equal(await page.getByRole('link', { name: 'Guest Artist' }).getAttribute('href'), '/artist/11')
  state.failCatalog = true
  await goto('/album/12')
  await page.getByText('Chưa xác minh được khả năng phát', { exact: true }).waitFor()
  const album = page.locator('main')
  assert.ok(await album.getByText('3 bài hát', { exact: true }).isVisible())
  assert.ok(await album.getByText('1:30', { exact: true }).isVisible())
  assert.equal(await album.getByRole('link', { name: 'Guest Artist' }).getAttribute('href'), '/artist/11')
  assert.equal(await album.getByRole('button', { name: 'Phát album', exact: true }).isEnabled(), false)
  state.failCatalog = false
  await album.getByRole('button', { name: 'Thử lại' }).click()
  await album.getByRole('button', { name: 'Phát album', exact: true }).waitFor()
  await page.waitForFunction(() => !document.querySelector('button[aria-label="Phát album"]').disabled)
  await route('/album/14')
  await page.getByText('Album chưa có bài hát', { exact: true }).waitFor()
})

test('QA-03/08/19 Studio edits, hide and restore update the same tab and Explore retries the selected genre', async (t) => {
  const { page, state, goto, route } = await open(t, { member: true })
  await goto('/explore?genre=Ballad')
  await titleButton(page, 'Mưa Cuối Hạ').waitFor()
  await page.reload()
  await titleButton(page, 'Mưa Cuối Hạ').waitFor()
  await page.getByRole('link', { name: 'Tất cả', exact: true }).click()
  for (const name of ['Soundtrack', 'Jazz', 'Rap & Hip-hop', 'Chưa phân loại']) {
    await page.getByRole('link', { name, exact: true }).waitFor()
  }
  await page.getByRole('link', { name: 'Rap & Hip-hop' }).click()
  await titleButton(page, 'Rap Fixture').waitFor()
  assert.equal(await titleButton(page, 'Mưa Cuối Hạ').count(), 0)
  const oldCatalog = Promise.withResolvers()
  const oldCatalogStarted = Promise.withResolvers()
  state.pauseCatalog = () => { oldCatalogStarted.resolve(); return oldCatalog.promise }
  await page.reload()
  await oldCatalogStarted.promise
  await page.getByText('Đang tải kho nhạc…', { exact: true }).waitFor()
  await route('/studio')
  await page.getByRole('button', { name: 'Chỉnh sửa' }).click()
  await page.getByLabel('Tên bài hát').fill('Mưa đã sửa')
  await page.getByLabel('Thể loại').fill('indie')
  state.pauseCatalog = null
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await page.getByText('Đã cập nhật bài hát.', { exact: true }).waitFor()
  await route('/explore?genre=indie')
  await titleButton(page, 'Mưa đã sửa').waitFor()
  oldCatalog.resolve()
  assert.equal(await titleButton(page, 'Mưa Cuối Hạ').count(), 0)
  await route('/studio')
  await page.getByRole('button', { name: 'Ẩn', exact: true }).click()
  await page.getByRole('button', { name: 'Khôi phục' }).waitFor()
  const hidden = await page.evaluate(() => fetch('/api/v1/songs/22/lyrics').then(response => response.status))
  assert.equal(hidden, 410)
  await route('/explore?genre=indie')
  await page.getByText('Chưa có bài hát thuộc Indie Việt', { exact: true }).waitFor()
  await route('/studio')
  await page.getByRole('button', { name: 'Khôi phục' }).click()
  await page.getByRole('button', { name: 'Ẩn', exact: true }).waitFor()
  await route('/explore?genre=indie')
  await titleButton(page, 'Mưa đã sửa').waitFor()
  state.failCatalog = true
  await goto('/explore?genre=ballad')
  await page.getByText('Không tải được kho nhạc', { exact: true }).waitFor()
  state.failCatalog = false
  await page.getByRole('button', { name: 'Thử lại' }).click()
  await titleButton(page, 'Mình Từng Là Bình Yên').waitFor()
  assert.equal(await titleButton(page, 'Mưa đã sửa').count(), 0)
})

for (const viewport of [{ width: 320, height: 568 }, { width: 1366, height: 768 }]) {
  test(`QA-04/17/21/23 authentication and player focus at ${viewport.width}x${viewport.height}`, async (t) => {
    const { page, state, goto, route } = await open(t, { viewport })
    await page.addInitScript(() => {
      const BrowserAudio = window.Audio
      window.Audio = class extends BrowserAudio { constructor() { super(); window.qaAudio = this } }
    })
    await goto('/login')
    const email = page.locator('main input[type="email"]')
    await email.waitFor()
    await page.reload()
    await email.waitFor()
    const height = await page.locator('main').evaluate(el => el.getBoundingClientRect().height)
    for (const path of ['/register', '/forgot-password', '/reset-password', '/auth/callback?error=fixture']) {
      await route(path)
      assert.equal(await page.getByRole('region', { name: 'Trình phát thu gọn' }).count(), 0)
      assert.equal(await page.locator('footer[aria-label="Trình phát nhạc"]').count(), 0)
    }
    assert.equal(state.calls.filter(row => row.path === '/songs').length, 0)
    await route('/explore')
    const openSong = titleButton(page, 'Glad To Be Stuck Inside')
    await openSong.focus()
    await openSong.press('Enter')
    await minimize(page).waitFor()
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Thu nhỏ trình phát')
    // The fullscreen dialog keeps focus on its own controls at every breakpoint.
    await page.keyboard.press('Shift+Tab')
    const lastTab = fullPlayer(page).getByRole('tab', { name: 'Danh sách chờ' })
    assert.ok(await lastTab.evaluate(el => el === document.activeElement))
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('#full-screen-player'))), true)
    await page.keyboard.press('Tab')
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute('aria-label')), 'Thu nhỏ trình phát')
    await page.keyboard.press('Escape')
    await page.waitForFunction(() => document.activeElement?.textContent === 'Glad To Be Stuck Inside')
    await openSong.press('Enter')
    await page.waitForFunction(() => window.qaAudio?.currentTime > 0.2)
    const beforeLogin = await page.evaluate(() => ({ url: window.qaAudio.currentSrc, time: window.qaAudio.currentTime }))
    await fullPlayer(page).getByRole('button', { name: 'Thích bài đang phát' }).click()
    await email.waitFor()
    assert.equal(new URL(page.url()).searchParams.get('next'), '/explore')
    assert.equal(await email.evaluate(el => el === document.activeElement && !el.closest('[inert]')), true)
    await page.keyboard.type('qa@example.invalid')
    assert.equal(await email.inputValue(), 'qa@example.invalid')
    await page.waitForFunction(({ url, time }) => window.qaAudio.currentSrc === url && window.qaAudio.currentTime >= time, beforeLogin)
    await page.goBack()
    const footer = viewport.width < 768 ? page.getByRole('region', { name: 'Trình phát thu gọn' }) : page.locator('footer[aria-label="Trình phát nhạc"]')
    await footer.getByText('Glad To Be Stuck Inside', { exact: true }).waitFor()
    const listeningHeight = await page.locator('main').evaluate(el => el.getBoundingClientRect().height)
    assert.ok(height - listeningHeight >= 56)
  })
}

test('queue stays open across page interactions and song detail toggles', async (t) => {
  const { page, goto } = await open(t, { member: true })
  await goto('/album/55')
  const queue = page.getByRole('dialog', { name: 'Danh sách chờ' })
  const toggle = page.getByRole('button', { name: 'Danh sách chờ', exact: true })
  const detailTab = fullPlayer(page).getByRole('tab', { name: 'Danh sách chờ' })
  const url = page.url()
  await toggle.click()
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await playsInBottomPlayer(page, 'Track 1')
  assert.ok(await queue.isVisible())
  await page.getByRole('button', { name: 'Mở rộng trình phát' }).click()
  await minimize(page).waitFor()
  assert.ok(await queue.isVisible())
  assert.equal(await fullPlayer(page).getByRole('dialog', { name: 'Danh sách chờ' }).count(), 1)
  await queue.getByRole('button', { name: 'Đóng danh sách chờ' }).click()
  await queue.waitFor({ state: 'hidden' })
  await detailTab.click()
  const embedded = fullPlayer(page).getByRole('tabpanel', { name: 'Danh sách chờ' })
  await embedded.getByText('50/50 bài', { exact: true }).waitFor()
  assert.equal(await detailTab.getAttribute('aria-selected'), 'true')
  assert.equal(page.url(), url)
  await embedded.getByRole('button', { name: 'Lưu thành playlist' }).click()
  const save = fullPlayer(page).getByRole('dialog', { name: 'Lưu danh sách chờ thành playlist' })
  await save.waitFor()
  await page.keyboard.press('Escape')
  await save.waitFor({ state: 'hidden' })
  await embedded.waitFor()
  assert.ok(await minimize(page).isVisible())
  assert.equal(page.url(), url)
  await minimize(page).click()
  assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
  await toggle.click()
  await page.getByRole('button', { name: 'Mở rộng trình phát' }).click()
  await fullPlayer(page).getByRole('dialog', { name: 'Danh sách chờ' }).waitFor()
  await minimize(page).click()
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole('button', { name: 'Hiện thêm bài hát' }).click()
  assert.ok(await queue.isVisible())
  await toggle.click()
  assert.equal(await queue.isVisible(), false)
})

test('fullscreen owns the viewport and keeps one playback surface while resizing, switching tracks and returning to the page', async (t) => {
  const { page, state, goto, route } = await open(t, { viewport: { width: 1920, height: 1080 } })
  page.setDefaultTimeout(20000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  state.popularIds = ['22', '45']
  state.artistProfile = true
  state.lyrics.set('22', { synced: [{ time: 0, text: 'Dòng kiểm thử đầu' }, { time: 10, text: 'Dòng kiểm thử tiếp theo' }], plain: null })
  await page.addInitScript(() => {
    const BrowserAudio = window.Audio
    window.Audio = class extends BrowserAudio { constructor() { super(); this.volume = 0; window.qaAudio = this } }
  })
  await goto('/')
  const home = page.locator('#page-content')
  const trending = home.locator('section').filter({ has: page.getByRole('heading', { name: 'Đang được yêu thích', exact: true }) })
  const homeSong = trending.getByRole('button', { name: 'Mưa Cuối Hạ', exact: true })
  await homeSong.scrollIntoViewIfNeeded()
  await homeSong.focus()
  const originalScrollTop = await home.evaluate(node => node.scrollTop)
  await homeSong.press('Enter')
  const player = fullPlayer(page)
  await player.getByRole('heading', { name: 'Mưa Cuối Hạ' }).waitFor()
  await player.locator('[data-lyric-line][aria-current="true"]').waitFor()
  const previous = () => player.getByRole('button', { name: 'Bài trước', exact: true })
  await player.getByRole('button', { name: 'Bài tiếp theo', exact: true }).click()
  await player.getByRole('heading', { name: 'Mình Từng Là Bình Yên' }).waitFor()
  await previous().click()
  await player.getByRole('heading', { name: 'Mưa Cuối Hạ' }).waitFor()
  await player.getByRole('button', { name: 'Phát ngẫu nhiên', exact: true }).click()
  assert.equal(await player.getByRole('button', { name: 'Phát ngẫu nhiên', exact: true }).getAttribute('aria-pressed'), 'true')
  await player.getByRole('button', { name: 'Bật lặp lại' }).click()
  await player.getByRole('button', { name: 'Lặp lại danh sách' }).click()
  assert.equal(await player.getByRole('button', { name: 'Lặp lại một bài' }).getAttribute('aria-pressed'), 'true')
  await player.getByRole('tab', { name: 'Bình luận' }).click()
  assert.equal(await player.locator('[data-lyric-line]').count(), 0)
  await player.getByRole('tab', { name: 'Lời bài hát' }).click()
  await player.locator('[data-lyric-line][aria-current="true"]').waitFor()

  const verifyViewport = async () => {
    const geometry = await player.evaluate(dialog => {
      const rect = dialog.getBoundingClientRect()
      const lyrics = dialog.querySelector('#now-playing-panel').getBoundingClientRect()
      const controls = dialog.querySelector('.now-playing-controls').getBoundingClientRect()
      const edgePoints = [[1, 1], [innerWidth - 2, 1], [1, innerHeight - 2], [innerWidth - 2, innerHeight - 2]]
      return {
        modal: dialog.parentElement === document.body && dialog.matches(':modal'),
        coversViewport: rect.left === 0 && rect.top === 0 && rect.width === innerWidth && rect.height === innerHeight,
        opaque: getComputedStyle(dialog).backgroundColor === 'rgb(14, 10, 27)',
        hitsPlayer: edgePoints.every(([x, y]) => dialog.contains(document.elementFromPoint(x, y))),
        separated: lyrics.width > 0 && lyrics.height > 0 && controls.width > 0 && controls.height > 0 &&
          (lyrics.bottom <= controls.top || controls.bottom <= lyrics.top ||
           lyrics.right <= controls.left || controls.right <= lyrics.left),
        controlsFit: controls.bottom <= innerHeight && controls.right <= innerWidth,
      }
    })
    assert.deepEqual(geometry, { modal: true, coversViewport: true, opaque: true, hitsPlayer: true, separated: true, controlsFit: true })
    assert.equal(await page.locator('.aura-topbar:visible').count(), 0)
    assert.equal(await page.locator('.app-sidebar').isVisible(), false)
    assert.equal(await page.locator('.aura-player-bar:visible').count(), 0)
  }
  for (const viewport of [{ width: 1920, height: 1080 }, { width: 1366, height: 768 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await verifyViewport()
  }
  await page.setViewportSize({ width: 1920, height: 1080 })
  await player.getByRole('button', { name: 'Tạm dừng', exact: true }).click()
  assert.equal(await page.evaluate(() => window.qaAudio.paused), true)
  await player.getByRole('button', { name: 'Phát', exact: true }).click()
  await page.waitForFunction(() => !window.qaAudio.paused && window.qaAudio.currentTime > 0.2)
  const beforeClose = await page.evaluate(() => {
    window.fullscreenAudio = window.qaAudio
    return window.qaAudio.currentTime
  })
  const beforeWheel = await home.evaluate(node => node.scrollTop)
  await page.mouse.move(2, 2)
  await page.mouse.wheel(0, 160)
  assert.equal(await home.evaluate(node => node.scrollTop), beforeWheel)
  await minimize(page).click()
  await page.waitForFunction(top => document.getElementById('page-content').scrollTop === top, originalScrollTop)
  await page.waitForFunction(time => window.qaAudio === window.fullscreenAudio && !window.qaAudio.paused && window.qaAudio.currentTime >= time, beforeClose)
  assert.equal(await page.locator('.aura-player-bar:visible').count(), 1)

  await route('/artist/7')
  await page.getByRole('heading', { name: primary.name, exact: true }).waitFor()
  await titleButton(page, 'Soundtrack Fixture').click()
  await player.getByRole('heading', { name: 'Soundtrack Fixture' }).waitFor()
  await verifyViewport()
})

test('QA-12/13 album queue caps at 50, adds the remaining page and preserves unrelated tracks on replay', async (t) => {
  const { page, goto, route } = await open(t)
  await goto('/album/55')
  // The button of the album that is playing may read "Tạm dừng album".
  const playAlbum = page.getByRole('button', { name: /^(Phát|Tạm dừng) album$/ })
  await playAlbum.click()
  await playsInBottomPlayer(page, 'Track 1')
  await page.getByRole('button', { name: 'Hiện thêm bài hát' }).click()
  await titleButton(page, 'Track 55').waitFor()
  const addRemaining = page.getByRole('button', { name: /5 bài còn lại/ })
  await addRemaining.waitFor()
  const openQueue = () => page.getByRole('button', { name: 'Danh sách chờ', exact: true }).click()
  const queue = page.getByRole('dialog', { name: 'Danh sách chờ' })
  await openQueue()
  assert.ok(await queue.getByText('50/50 bài', { exact: true }).isVisible())
  for (let n = 46; n <= 50; n++) await queue.getByRole('button', { name: `Xóa Track ${n} khỏi danh sách chờ` }).click()
  await queue.getByRole('button', { name: 'Đóng danh sách chờ' }).click()
  await addRemaining.click()
  await addRemaining.waitFor({ state: 'hidden' })
  await openQueue()
  await queue.getByText('50/50 bài', { exact: true }).waitFor()
  assert.equal(await queue.getByRole('listitem').count(), 49)
  assert.deepEqual((await queue.getByRole('listitem').allTextContents()).slice(-5).map(text => text.match(/Track \d+/)?.[0]),
    ['Track 51', 'Track 52', 'Track 53', 'Track 54', 'Track 55'])
  await queue.getByRole('button', { name: 'Đóng danh sách chờ' }).click()

  // PA4-D03: another album takes its places in the full queue and the waiting songs follow it.
  const names = () => queue.getByRole('button', { name: /^Phát ngay/ }).evaluateAll(buttons => buttons.map(button => button.getAttribute('aria-label').replace('Phát ngay ', '')))
  await route('/album/12')
  await playAlbum.click()
  await playsInBottomPlayer(page, 'Mưa Cuối Hạ')
  await page.getByText('Danh sách chờ giữ tối đa 50 bài, nên 2 bài chờ ở cuối đã được bỏ ra.').waitFor()
  await openQueue()
  await queue.getByText('50/50 bài', { exact: true }).waitFor()
  const waiting = Array.from({ length: 44 }, (_, index) => `Track ${index + 2}`)
  assert.deepEqual(await names(), ['Soundtrack Fixture', 'Rap Fixture', ...waiting, 'Track 51', 'Track 52', 'Track 53'])
  for (const n of [52, 53]) await queue.getByRole('button', { name: `Xóa Track ${n} khỏi danh sách chờ` }).click()
  await queue.getByRole('button', { name: 'Đóng danh sách chờ' }).click()
  await route('/explore')
  await page.getByRole('button', { name: 'Tùy chọn cho Glad To Be Stuck Inside' }).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).click()
  await page.getByRole('link', { name: 'Chưa phân loại', exact: true }).click()
  await page.getByRole('button', { name: 'Tùy chọn cho Unclassified Fixture' }).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).click()
  await route('/album/12')
  for (let n = 0; n < 2; n++) await playAlbum.click()
  await openQueue()
  assert.deepEqual(await names(), ['Unclassified Fixture', 'Glad To Be Stuck Inside', 'Soundtrack Fixture', 'Rap Fixture', ...waiting, 'Track 51'])
})

test('a Play Next song in front of a long album leaves the last song of the page to be added later', async (t) => {
  const { page, goto, route } = await open(t)
  await goto('/album/12')
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await playsInBottomPlayer(page, 'Mưa Cuối Hạ')
  await route('/explore')
  await page.getByRole('button', { name: 'Tùy chọn cho Glad To Be Stuck Inside' }).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).click()
  await route('/album/55')
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await playsInBottomPlayer(page, 'Track 1')
  await page.getByText('Danh sách chờ giữ tối đa 50 bài, nên chỉ 49 bài đầu của album được đưa vào').waitFor()
  await page.getByRole('button', { name: /1 bài còn lại/ }).waitFor()
  await page.getByRole('button', { name: 'Hiện thêm bài hát' }).click()
  await page.getByRole('button', { name: /6 bài còn lại/ }).waitFor()
})

test('QA-06/20 lyrics revalidate, follow playback and handle seeks', async (t) => {
  const { page, state, goto } = await open(t)
  state.lyrics.set('22', { synced: [], plain: 'Lời fixture phiên bản một' })
  await goto('/explore')
  await titleButton(page, 'Mưa Cuối Hạ').click()
  const player = fullPlayer(page)
  await player.getByText('Lời fixture phiên bản một').waitFor()
  state.lyrics.set('22', { synced: [{ time: 0, text: 'Dòng đầu' }, { time: 3, text: 'Dòng kế' }, { time: 12, text: 'Dòng cuối' }], plain: null })
  await player.getByRole('tab', { name: 'Bình luận' }).click()
  await player.getByRole('tab', { name: 'Lời bài hát' }).click()
  await player.locator('[aria-current="true"]').getByText('Dòng đầu').waitFor()
  await player.locator('[aria-current="true"]').getByText('Dòng kế').waitFor()
  await player.getByRole('button', { name: 'Dòng cuối' }).click()
  await player.locator('[aria-current="true"]').getByText('Dòng cuối').waitFor()
  await player.getByRole('button', { name: 'Dòng kế' }).click()
  await player.locator('[aria-current="true"]').getByText('Dòng kế').waitFor()
  const delayedLyrics = Promise.withResolvers()
  const lyricsStarted = Promise.withResolvers()
  state.lyrics.set('22', { synced: [], plain: 'Lời đến muộn' })
  state.pauseLyrics = (id) => {
    if (id === '22') { lyricsStarted.resolve(); return delayedLyrics.promise }
  }
  await player.getByRole('tab', { name: 'Bình luận' }).click()
  await player.getByRole('tab', { name: 'Lời bài hát' }).click()
  await lyricsStarted.promise
  await minimize(page).click()
  await titleButton(page, 'Mình Từng Là Bình Yên').click()
  await player.getByText('Bài hát này chưa có lời.').waitFor()
  delayedLyrics.resolve()
  assert.equal(await player.getByText('Lời đến muộn').count(), 0)
  state.lyrics.set('45', { synced: [], plain: 'Lời mới cho bài từng bỏ trống' })
  await minimize(page).click()
  await page.locator('footer').getByRole('button', { name: 'Mở trình phát toàn màn hình: Mình Từng Là Bình Yên' }).click()
  await player.getByText('Lời mới cho bài từng bỏ trống').waitFor()
})

test('QA-18 history is keyboard reachable and leaves Search tabs clickable; QA-22 album sharing uses the single Share button', async (t) => {
  const { page, goto } = await open(t)
  await goto('/search')
  const query = page.getByRole('searchbox', { name: 'Search query' })
  await query.fill('Mua Cuoi Ha')
  await query.press('Enter')
  await page.getByRole('tab', { name: 'Tracks', exact: true }).click()
  await page.getByRole('tab', { name: 'AI Lyrics' }).click()
  assert.equal(await page.getByRole('tab', { name: 'AI Lyrics' }).getAttribute('aria-selected'), 'true')
  await query.fill('Mua Cuoi H')
  const historyPanel = page.getByRole('group', { name: 'Search history' })
  await historyPanel.waitFor()
  await query.press('Tab')
  await page.keyboard.press('Tab')
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Mua Cuoi Ha')
  await page.keyboard.press('Escape')
  await historyPanel.waitFor({ state: 'hidden' })
  await goto('/album/13')
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'share', { configurable: true, value: undefined })
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async url => { window.qaCopied = url } } })
  })
  for (const provider of ['Facebook', 'X', 'Zalo', 'Instagram']) assert.equal(await page.getByRole('link', { name: `Chia sẻ album qua ${provider}` }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'Sao chép liên kết', exact: true }).count(), 0)
  await page.getByRole('button', { name: 'Chia sẻ album', exact: true }).click()
  await page.getByText('Đã sao chép liên kết vào bộ nhớ tạm.').waitFor()
  assert.equal(await page.evaluate(() => window.qaCopied), `${origin}/album/13`)
})

test('QA-15 the search UI identifies keyword fallback even when there are no matches', async (t) => {
  const { page, state, goto } = await open(t)
  state.semanticMode = 'keyword_fallback'
  await goto('/search?' + new URLSearchParams({ mode: 'semantic', q: 'nhạc nhẹ nhàng để học vào đêm mưa' }))
  await page.getByText('Semantic search is temporarily unavailable. Showing keyword results.').waitFor()
  await page.getByText('No matching songs', { exact: true }).waitFor()
})

test('QA-26 two sessions edit through the real playlist API until the owner revokes access', {
  skip: !process.env.QA_PLAYLIST_API_BASE || !process.env.QA_PLAYLIST_TOKEN_A || !process.env.QA_PLAYLIST_TOKEN_B,
}, async (t) => {
  assert.equal(new URL(process.env.QA_PLAYLIST_API_BASE).hostname, '127.0.0.1')
  const owner = await open(t, { apiSession: { token: process.env.QA_PLAYLIST_TOKEN_A, user: {
    id: 'qa-owner', email: 'owner-qa@example.invalid', display_name: 'Playlist Owner', role: 'artist',
  } } })
  const member = await open(t, { apiSession: { token: process.env.QA_PLAYLIST_TOKEN_B, user: {
    id: 'qa-member', email: 'member-qa@example.invalid', display_name: 'Playlist Member', role: 'user',
  } } })
  await member.page.addInitScript(() => {
    const BrowserAudio = window.Audio
    window.Audio = class extends BrowserAudio { constructor() { super(); this.volume = 0; window.qaAudio = this } }
  })
  await owner.goto('/playlist/26')
  const manage = owner.page.getByRole('button', { name: 'Quản lý cộng tác' })
  await manage.click()
  const dialog = owner.page.getByRole('dialog', { name: 'Cộng tác playlist' })
  const [enabled] = await Promise.all([
    owner.page.waitForResponse(response => response.url().endsWith('/playlists/26/collaboration') && response.request().method() === 'PUT'),
    dialog.getByLabel('Cho phép cộng tác').check(),
  ])
  assert.equal(enabled.status(), 200)
  await dialog.getByLabel('Email người được mời').fill('member-qa@example.invalid')
  const [invited] = await Promise.all([owner.page.waitForResponse(response => response.url().endsWith('/playlists/26/collaborators')),
    dialog.getByRole('button', { name: 'Mời', exact: true }).click()])
  assert.equal(invited.status(), 201)
  await member.goto('/playlist-invitations')
  await member.page.getByRole('link', { name: /Lời mời cộng tác: Collaboration Fixture/ }).click()
  await member.page.getByRole('button', { name: 'Chấp nhận' }).click()
  await member.page.waitForURL('**/playlist/26')
  await member.page.getByRole('heading', { name: 'Collaboration Fixture' }).waitFor()
  await owner.page.reload()
  await manage.click()
  await dialog.getByText('member-qa@example.invalid', { exact: true }).waitFor()

  await member.goto('/library')
  await member.page.locator('main a[href="/playlist/26"]').first().click()
  await member.page.getByRole('heading', { name: 'Collaboration Fixture' }).waitFor()
  const addSong = member.page.getByRole('button', { name: 'Thêm bài hát', exact: true })
  await addSong.click()
  const picker = member.page.getByRole('dialog', { name: 'Thêm bài hát' })
  await picker.getByRole('textbox', { name: 'Tìm bài hát để thêm' }).fill('Playlist Guest Track')
  await picker.getByRole('button', { name: 'Thêm', exact: true }).click()
  await picker.getByRole('button', { name: 'Đã thêm' }).waitFor()
  await member.page.keyboard.press('Escape')
  const [reordered] = await Promise.all([member.page.waitForResponse(response => response.url().endsWith('/playlists/26/songs/order')),
    member.page.getByRole('button', { name: /Sắp xếp Playlist Guest Track/ }).press('ArrowUp')])
  assert.equal(reordered.status(), 200)
  const readPlaylist = (page, token) => page.evaluate(async (token) => {
    const response = await fetch('/api/v1/playlists/26', { headers: { Authorization: 'Bearer ' + token }, cache: 'no-store' })
    return (await response.json()).data
  }, token)
  const readAsMember = () => readPlaylist(member.page, process.env.QA_PLAYLIST_TOKEN_B)
  const readAsOwner = () => readPlaylist(owner.page, process.env.QA_PLAYLIST_TOKEN_A)
  const edited = await readAsMember()
  assert.deepEqual(edited.trackIds, ['91', '90'])
  assert.deepEqual((await readAsOwner()).trackIds, edited.trackIds)
  assert.equal(edited.canEdit, true)
  assert.equal(edited.isOwner, false)
  assert.equal(Object.hasOwn(edited.collaborators[0], 'email'), false)
  await member.page.getByRole('button', { name: 'Tùy chọn cho Playlist Opening Track' }).click()
  await member.page.getByRole('menuitem', { name: 'Xóa khỏi playlist' }).click()
  await titleButton(member.page, 'Playlist Opening Track').waitFor({ state: 'hidden' })
  assert.deepEqual((await readAsMember()).trackIds, ['91'])

  await dialog.getByRole('button', { name: 'Gỡ Playlist Member' }).click()
  await dialog.getByText('Chưa có cộng tác viên.').waitFor()
  const forbidden = await member.page.evaluate(async token => (await fetch('/api/v1/playlists/26/songs', {
    method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify({ songIds: ['90'] }),
  })).status, process.env.QA_PLAYLIST_TOKEN_B)
  assert.equal(forbidden, 403)
  assert.deepEqual((await readAsOwner()).trackIds, ['91'])
  await member.page.reload()
  await member.page.getByRole('heading', { name: 'Collaboration Fixture' }).waitFor()
  assert.equal(await addSong.count(), 0)
  assert.equal((await readAsMember()).canEdit, false)
  await member.page.getByRole('button', { name: 'Phát playlist', exact: true }).click()
  await playsInBottomPlayer(member.page, 'Playlist Guest Track')
  await member.page.waitForFunction(() => window.qaAudio?.currentTime > 0.2 && !window.qaAudio.paused)
  assert.equal(new URL(member.page.url()).pathname, '/playlist/26')
})
