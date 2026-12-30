// PA5 (Group 10): the UC-020 cases of docs/test/pa5/cases/huy.md that are planned as "Dịch vụ thật".
// They need the local stack with --data huy and the AI service, see fixtures/pa5Live.js. The other UC-020 cases are
// in pa5-020-home.spec.js and pa5-020-charts-albums-share.spec.js. Rankings are checked against SQL on the tables.
import assert from 'node:assert/strict'
import { beforeEach, test as nodeTest } from 'node:test'
import { LIVE, T, X, albums, artistName, openApp, titleOf, users } from './fixtures/pa5Listener.js'

const { reset, sql } = LIVE ? await import('./fixtures/pa5Live.js') : {}
const test = (name, run, options = {}) => nodeTest(name, { ...options, skip: LIVE ? false : 'needs PA5_LIVE=1 and the local stack' }, run)
if (LIVE) beforeEach(reset)

const PERSONAL = 'Có thể bạn sẽ thích'
const POPULAR = 'Phổ biến trên AuraTune'
const RECENT = 'Nghe gần đây'
const ALBUMS = 'Album mới phát hành'
const LOVED = 'Đang được yêu thích'
const ARTISTS = 'Nghệ sĩ nổi bật'
const PLAYLISTS = 'Tuyển tập dành cho bạn'
const GENRES = 'Thể loại'
const SHORTCUTS = 'Lối tắt phát nhạc'
const LIKED = 'Bài hát đã thích'
const LONG = 'Tuyển tập Dài' // 51 songs
const [P1, PX, P3] = albums.P.tracks
const [Q1, Q2] = albums.q.tracks
const [R1, R2] = albums.r.tracks
const names = ids => ids.map(titleOf)
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => T(from + i))

const content = page => page.locator('#page-content')
const pathOf = ({ page }) => { const url = new URL(page.url()); return url.pathname + url.search }
const toasts = page => page.locator('.pointer-events-none[aria-live="polite"] > [role="status"]')
const shortcuts = async ({ page }) => (await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link').allInnerTexts()).map(text => text.trim())
const songPlay = (scope, id) => scope.getByRole('button', { name: `Phát ngay bài hát ${titleOf(id)}`, exact: true })
const absent = async (app, title) => assert.equal(await app.section(title).count(), 0, `"${title}" is not on the page`)
const queued = async app => (await app.storedQueue()).ids

/** Open Home and wait until every public section shows its content. */
async function home(app) {
  await app.goto('/')
  await ready(app)
}
async function ready(app) {
  await app.section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).waitFor()
  await app.section(LOVED).getByRole('button', { name: /^Tùy chọn cho / }).first().waitFor()
  await app.section(ARTISTS).getByRole('link', { name: artistName }).first().waitFor()
  await app.section(PLAYLISTS).getByRole('link', { name: /^Xem playlist / }).first().waitFor()
}
/** Titles of the song cards of a section, in the order shown. */
async function cards(app, title) {
  const buttons = app.section(title).getByRole('button', { name: /^(Phát ngay|Tạm dừng) bài hát / })
  await buttons.first().waitFor()
  return buttons.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace(/^.*? bài hát /, '')))
}
async function eventually(read, expected, message) {
  let value
  for (const end = Date.now() + 8000; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 100))) {
    value = await read()
    try { assert.deepEqual(value, expected); return } catch { /* not there yet */ }
  }
  assert.deepEqual(value, expected, message)
}
async function keepsPlaying(app, before) {
  const now = await app.playing(before.id)
  assert.equal(now.src, before.src)
  assert.ok(now.time > before.time, `not restarted: ${before.time} -> ${now.time}`)
  assert.equal(now.players, before.players)
  return now
}
/** Rows of a ranked list as a listener reads them. */
const readRows = scope => scope.locator('div.group').filter({ has: scope.page().getByRole('button', { name: /^Tùy chọn cho / }) })
  .evaluateAll(rows => rows.map(row => ({
    title: row.querySelector('[aria-haspopup="menu"]').getAttribute('aria-label').replace('Tùy chọn cho ', ''),
    plays: Number(row.innerText.match(/([\d.]+) lượt nghe/)?.[1].replaceAll('.', '')),
  })))
const playRow = (scope, id) => scope.getByRole('button', { name: `Play ${titleOf(id)}`, exact: true }).first().click()
const playAlbum = (page, title) => page.getByRole('button', { name: `Phát album ${title}`, exact: true }).click()

/** The ranking worked out in SQL: recorded plays of the period, then all recorded plays, then the ID (case 020-004-09). */
async function ranking(hours, { genre = null, limit = 20 } = {}) {
  const rows = await sql(`SELECT song.title, count(play.event_id)::int AS plays
    FROM songs AS song JOIN playable_catalog_songs AS open USING (song_id)
    LEFT JOIN public_play_events AS play ON play.song_id = song.song_id AND play.played_at >= now() - $1 * interval '1 hour'
    LEFT JOIN (SELECT song_id, count(*) AS plays FROM public_play_events GROUP BY song_id) AS ever ON ever.song_id = song.song_id
    WHERE song.management_artist_id IS NULL AND ($2::text IS NULL OR lower(song.genre) = $2)
    GROUP BY song.song_id, ever.plays ORDER BY plays DESC, COALESCE(ever.plays, 0) DESC, song.song_id LIMIT $3`, [hours, genre, limit])
  return rows.map(({ title, plays }) => ({ title, plays }))
}
const DAY = 24, WEEK = 168, MONTH = 720
const chip = (page, role, name) => page.getByRole(role, { name, exact: true })
const chartIs = (page, expected, message) => eventually(() => readRows(content(page)), expected, message)

// ---------- UC-020-001 ----------

test('PA5-TC-020-001-01 Mở trang chủ ở phiên khách', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  await home(app)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).waitFor()
  const shown = (await content(page).locator('h2').allInnerTexts()).filter(text => [PERSONAL, POPULAR, RECENT, ALBUMS, LOVED, ARTISTS, PLAYLISTS, GENRES].includes(text))
  assert.deepEqual(shown, [POPULAR, ALBUMS, LOVED, ARTISTS, PLAYLISTS, GENRES])
  assert.equal((await cards(app, POPULAR)).length, 5)
  assert.equal((await readRows(app.section(LOVED))).length, 5)
  assert.equal(await app.section(ALBUMS).locator('article').count(), 5)
  const text = await content(page).innerText()
  for (const id of [X, PX]) assert.ok(!text.includes(titleOf(id)), `${titleOf(id)} is not shown`)
  assert.deepEqual(state.calls.filter(call => /^\/(users|recommendations)/.test(call.path)).map(call => call.path), [], 'no personal request')
})

test('PA5-TC-020-001-02 Listener có lịch sử đăng nhập', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await absent(app, RECENT)
  await app.login('A')
  await ready(app)
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  assert.ok((await cards(app, PERSONAL)).length > 0)
  assert.equal(await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link', { name: LIKED }).getAttribute('href'), '/playlist/liked')
  // 021-FR-002 and FR-003, open decision: a greeting by name and the shortcuts right after the hero.
  const order = await content(page).locator(`:is(h2, nav[aria-label="${SHORTCUTS}"])`).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label') ?? node.textContent.trim()))
  assert.deepEqual({ greeting: (await content(page).innerText()).includes(users.A.display_name), first: order[0] }, { greeting: true, first: SHORTCUTS })
})

test('PA5-TC-020-001-03 Về trang chủ từ điều hướng chính khi đang phát', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  await playRow(content(page), T(2))
  const before = await app.playing(T(2))
  const queue = await queued(app)
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Trang chủ' }).click()
  await ready(app)
  assert.equal(pathOf(app), '/')
  assert.equal((await keepsPlaying(app, before)).volume, before.volume)
  assert.deepEqual(await queued(app), queue)
})

test('PA5-TC-020-001-04 Xem tất cả từ từng mục', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await songPlay(app.section(POPULAR), T(1)).click()
  let before = await app.playing(T(1))
  for (const [title, action, url, heading] of [
    [POPULAR, 'Xem tất cả', '/explore', 'Khám phá âm nhạc'], [ALBUMS, 'Khám phá thêm', '/albums/new', ALBUMS],
    [LOVED, 'Bảng xếp hạng', '/charts', 'Top bài hát AuraTune'], [PLAYLISTS, 'Khám phá thêm', '/playlists/for-you', PLAYLISTS],
    [GENRES, 'Tất cả thể loại', '/genres', 'Tất cả thể loại'],
  ]) {
    await app.section(title).getByRole('link', { name: action, exact: true }).click()
    await page.waitForURL(app.origin + url)
    await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor()
    before = await keepsPlaying(app, before)
    await page.goBack()
    await ready(app)
  }
  // The seed has one public artist, so this section shows all of them and offers no further page.
  assert.equal(await app.section(ARTISTS).getByRole('link', { name: 'Xem thêm', exact: true }).count(), 0)
})

test('PA5-TC-020-001-05 Khách bấm lối tắt cá nhân', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.like('A', [T(9)])
  await home(app)
  await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link', { name: LIKED }).click()
  await page.waitForURL(url => url.pathname === '/login' && url.searchParams.get('next') === '/playlist/liked')
  await page.locator('main input[type="email"]').fill(users.A.email)
  await page.locator('main input[type="password"]').fill(users.A.password)
  await page.locator('main button[type="submit"]').click()
  await page.waitForURL(app.origin + '/playlist/liked')
  await content(page).getByRole('button', { name: titleOf(T(9)), exact: true }).waitFor()
})

test('PA5-TC-020-001-06 Bề rộng điện thoại và máy tính bảng', async (t) => {
  for (const [width, height] of [[320, 640], [390, 844], [820, 1180]]) {
    const app = await openApp(t, { viewport: { width, height }, context: { hasTouch: true, isMobile: true } })
    const { page } = app
    await home(app)
    const layout = await page.evaluate(() => {
      const main = document.getElementById('page-content')
      const outside = [...main.querySelectorAll('section h2, article, article button, nav a, section > div > a')]
        .filter((node) => { const box = node.getBoundingClientRect(); return box.width > 0 && (box.left < -1 || box.right > innerWidth + 1) })
      return { page: document.documentElement.scrollWidth, main: main.scrollWidth - main.clientWidth, outside: outside.map(node => node.textContent.trim() || node.getAttribute('aria-label')) }
    })
    assert.deepEqual(layout, { page: width, main: 0, outside: [] }, `no sideways scrolling at ${width}px`)
    await songPlay(app.section(POPULAR), T(1)).tap()
    await app.playing(T(1))
    await page.getByRole('button', { name: 'Phát album Album Q' }).tap()
    await app.playing(Q1)
    await page.getByRole('link', { name: 'Xem album Album P' }).tap()
    await page.waitForURL(app.origin + `/album/${albums.P.album_id}`)
    await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Trang chủ' }).tap()
    await ready(app)
    await app.playing(Q1)
  }
})

// ---------- UC-020-002 ----------

/** Home of A together with the recommendation answer that the page received. */
async function personalHome(t) {
  const app = await openApp(t, { who: 'A' })
  const answer = app.page.waitForResponse(response => response.url().includes('/recommendations/personalized'))
  await home(app)
  const { data } = await (await answer).json()
  assert.equal(data.is_fallback, false, `the AI service answered, reason ${data.fallback_reason}`)
  app.recommended = data.items.map(item => String(item.target_id ?? item.id))
  await cards(app, PERSONAL)
  return app
}

test('PA5-TC-020-002-01 Gợi ý của listener có lịch sử', async (t) => {
  const app = await personalHome(t)
  const open = new Set((await sql('SELECT song_id::text AS id FROM playable_catalog_songs')).map(row => row.id))
  assert.ok(app.recommended.length >= 1 && app.recommended.length <= 5, `${app.recommended.length} songs`)
  assert.deepEqual(app.recommended.filter(id => !open.has(id)), [], 'only available songs')
  assert.deepEqual(await cards(app, PERSONAL), names(app.recommended))
  const [call] = app.requests('/recommendations/personalized')
  assert.deepEqual([call.who, call.query.type, call.query.limit], ['A', 'song', '5'])
  t.diagnostic(`recommended for A: ${app.recommended.join(', ')}`)
})

test('PA5-TC-020-002-02 Nút Play trên thẻ gợi ý', async (t) => {
  const app = await personalHome(t)
  const { page } = app
  const id = app.recommended[2]
  const play = songPlay(app.section(PERSONAL), id)
  await content(page).evaluate((node) => { node.scrollTop = 260 })
  await play.scrollIntoViewIfNeeded()
  await play.hover()
  const top = await content(page).evaluate(node => node.scrollTop)
  await play.click()
  await app.playing(id)
  assert.equal(pathOf(app), '/')
  assert.equal(await content(page).evaluate(node => node.scrollTop), top)
  await app.expandButton(id).first().waitFor()
  assert.equal(await app.minimize.isVisible(), false, 'the full player stays closed')
  await app.section(PERSONAL).getByRole('button', { name: `Tạm dừng bài hát ${titleOf(id)}` }).click()
  await app.stopped()
})

test('PA5-TC-020-002-03 Ảnh và tiêu đề mở chi tiết, khác nút Play', async (t) => {
  const app = await personalHome(t)
  const { page, state } = app
  for (const open of [page.getByRole('link', { name: `Xem playlist ${LONG}` }), app.section(PLAYLISTS).getByRole('link', { name: LONG, exact: true })]) {
    await open.click({ position: { x: 12, y: 8 } })
    await page.waitForURL('**/playlist/9400011')
    await page.getByRole('heading', { level: 1, name: LONG }).waitFor()
    assert.deepEqual(state.calls.filter(call => call.path.endsWith('/stream')), [], 'opening a card starts no audio')
    await page.goBack()
    await ready(app)
  }
  const [first, second] = app.recommended
  const card = app.section(PERSONAL).locator('article').filter({ hasText: titleOf(first) })
  await card.scrollIntoViewIfNeeded()
  const box = await card.locator('.artwork-card-frame').boundingBox()
  await page.mouse.click(box.x + box.width / 3, box.y + box.height / 3)
  await app.full.getByRole('heading', { name: titleOf(first) }).first().waitFor()
  await app.playing(first)
  await app.minimize.click()
  await app.section(PERSONAL).getByRole('button', { name: titleOf(second), exact: true }).click()
  await app.full.getByRole('heading', { name: titleOf(second) }).first().waitFor()
  await app.playing(second)
})

test('PA5-TC-020-002-04 Khách xem gợi ý', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  const shown = await app.section(PLAYLISTS).getByRole('link', { name: /^Xem playlist / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace('Xem playlist ', '')))
  const open = (await sql("SELECT name FROM playlists WHERE status = 'Public'")).map(row => row.name)
  assert.deepEqual([...shown].sort(), [...open].sort(), 'every public playlist and no other')
  await absent(app, PERSONAL)
  await absent(app, RECENT)
  assert.deepEqual(app.requests('/recommendations/personalized'), [])
  await page.getByRole('button', { name: 'Phát playlist PA5 Public Study Mix' }).click()
  await app.playing(T(1))
  assert.deepEqual(await queued(app), [T(1), T(4)])
  await page.getByRole('link', { name: 'Xem playlist PA5 Public Study Mix' }).click({ position: { x: 12, y: 12 } })
  await page.waitForURL('**/playlist/9400001')
  await content(page).getByRole('button', { name: titleOf(T(4)), exact: true }).waitFor()
})

test('PA5-TC-020-002-05 Chọn Khám phá khi đang phát', async (t) => {
  const app = await personalHome(t)
  const { page } = app
  const [id] = app.recommended
  await songPlay(app.section(PERSONAL), id).click()
  let before = await app.playing(id)
  for (const link of [app.section(PERSONAL).getByRole('link', { name: 'Xem tất cả' }), page.getByTestId('home-hero').getByRole('link', { name: 'Khám phá' })]) {
    await link.click()
    await page.waitForURL('**/explore')
    before = await keepsPlaying(app, before)
    await page.goBack()
    await ready(app)
  }
})

test('PA5-TC-020-002-06 Playlist vượt giới hạn hàng chờ', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await page.getByRole('button', { name: `Phát playlist ${LONG}` }).click()
  await toasts(page).filter({ hasText: 'tối đa 50 bài' }).waitFor()
  await app.playing(T(1))
  assert.deepEqual(await queued(app), span(1, 50))
  await app.footer.getByRole('button', { name: /danh sách chờ/i }).first().click()
  await app.queuePanel.getByText('50/50 bài').waitFor()
  await app.queuePanel.getByText('Tiếp theo · 49').waitFor()
  assert.equal(await app.queuePanel.getByText(titleOf(T(51)), { exact: true }).count(), 0)
})

// ---------- UC-020-003 ----------

const guestShortcuts = async () => [...(await sql("SELECT name FROM playlists WHERE status = 'Public'")).map(row => row.name)]
async function showsSuggestions(app) {
  const shown = await shortcuts(app)
  const open = await guestShortcuts()
  assert.equal(shown.at(-1), LIKED)
  assert.equal(shown.length, 4)
  assert.ok(shown.slice(0, 3).every(name => open.includes(name)), `suggested playlists: ${shown}`)
}

test('PA5-TC-020-003-01 Bốn bài gần đây khác nhau', async (t) => {
  const app = await openApp(t, { who: 'A' })
  await home(app)
  const ledger = (await sql('SELECT song_id::text AS id FROM listening_history WHERE user_id = $1 ORDER BY played_at DESC', [users.A.id])).map(row => row.id)
  assert.deepEqual(ledger, [T(2), T(1), T(2), X, T(3), T(4), T(5)], 'the history in the database')
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  assert.ok(app.requests('/users/me/history').every(call => call.who === 'A'))
  assert.deepEqual(await shortcuts(app), [LIKED])
})

test('PA5-TC-020-003-02 Phát một bài gần đây', async (t) => {
  const app = await openApp(t, { who: 'A' })
  await home(app)
  await songPlay(app.section(RECENT), T(3)).click()
  await app.playing(T(3))
  assert.equal(pathOf(app), '/')
  assert.deepEqual(await queued(app), [T(3), T(4)])
  await app.nearEnd()
  await app.playing(T(4))
  await app.section(RECENT).getByRole('button', { name: titleOf(T(2)), exact: true }).click()
  await app.playing(T(2))
  assert.deepEqual(await queued(app), [T(2), T(1), T(3), T(4)])
})

test('PA5-TC-020-003-03 Khách không thấy lịch sử của A', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { state } = app
  await home(app)
  await cards(app, RECENT)
  await app.logout('A')
  for (const reload of [false, true]) {
    const sent = state.calls.length
    if (reload) await home(app)
    await absent(app, RECENT)
    await absent(app, PERSONAL)
    await showsSuggestions(app)
    assert.deepEqual(state.calls.slice(sent).filter(call => call.path.startsWith('/users/me/history')), [])
  }
})

test('PA5-TC-020-003-04 Listener chưa có lịch sử', async (t) => {
  const app = await openApp(t, { who: 'A' })
  await home(app)
  await cards(app, RECENT)
  await app.logout('A')
  await app.login('B')
  for (const reload of [false, true]) {
    if (reload) await home(app)
    await app.signedIn('B')
    await ready(app)
    await absent(app, RECENT)
    await showsSuggestions(app)
  }
  assert.ok(app.requests('/users/me/history').some(call => call.who === 'B'))
})

test('PA5-TC-020-003-05 Xem lịch sử đầy đủ', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await home(app)
  await app.section(RECENT).getByRole('link', { name: 'Xem lịch sử' }).click()
  await page.waitForURL('**/history')
  await page.getByRole('heading', { level: 1, name: 'Lịch sử nghe & Thống kê' }).waitFor()
  const rows = page.getByRole('button', { name: /^Xóa lượt nghe / })
  await rows.first().waitFor()
  const shown = await rows.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').slice('Xóa lượt nghe '.length)))
  assert.deepEqual(shown.filter(title => title !== titleOf(X)), names([T(2), T(1), T(2), T(3), T(4), T(5)]))
})

test('PA5-TC-020-003-06 Nghe bài mới rồi quay lại, sau đó xóa lịch sử', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  const rows = () => sql('SELECT song_id::text AS id, duration_listened::int AS seconds FROM listening_history WHERE user_id = $1 ORDER BY played_at DESC', [users.A.id])
  await home(app)
  const saved = page.waitForResponse(response => response.url().endsWith('/users/me/history') && response.request().method() === 'POST', { timeout: 60_000 })
  await playRow(app.section(LOVED), T(30))
  await page.waitForFunction(() => window.pa5Audio.currentTime > 27, null, { timeout: 45_000 })
  assert.equal((await rows()).length, 7, 'nothing is recorded before 30 seconds')
  assert.equal((await saved).status(), 201)
  const [latest, ...older] = await rows()
  assert.equal(latest.id, T(30))
  assert.ok(latest.seconds >= 30, `${latest.seconds} s`)
  assert.equal(older.length, 7)
  await app.route('/charts')
  await page.getByRole('heading', { name: 'Top bài hát AuraTune' }).waitFor()
  await app.route('/')
  await ready(app)
  assert.deepEqual(await cards(app, RECENT), names([T(30), T(2), T(1), T(3)]))
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(30), T(2), T(1), T(3)]))

  // T039: after the history is cleared, Home goes back to its empty state.
  await app.section(RECENT).getByRole('link', { name: 'Xem lịch sử' }).click()
  await page.getByRole('button', { name: 'Xóa lịch sử' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await eventually(rows, [])
  await home(app)
  await absent(app, RECENT)
  await showsSuggestions(app)
}, { timeout: 120_000 })

test('PA5-TC-020-003-10 Đổi từ A sang B', async (t) => {
  for (const [song, hours] of [[T(21), 1], [T(20), 2], [T(21), 3]]) {
    await sql(`INSERT INTO listening_history (user_id, song_id, played_at, duration_listened, event_id) VALUES ($1, $2, now() - $3 * interval '1 hour', 60, gen_random_uuid())`, [users.B.id, song, hours])
  }
  const app = await openApp(t, { who: 'A' })
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  await app.logout('A')
  await app.login('B')
  await ready(app)
  assert.deepEqual(await cards(app, RECENT), names([T(21), T(20)]))
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(21), T(20)]))
  assert.ok(!(await app.page.locator('body').innerText()).includes(users.A.display_name))
})

// ---------- UC-020-004 ----------

test('PA5-TC-020-004-01 Mở bảng xếp hạng từ Home', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await eventually(() => readRows(app.section(LOVED)), await ranking(WEEK, { limit: 5 }), 'Home shows the top 5 of the week')
  await app.section(LOVED).getByRole('link', { name: 'Bảng xếp hạng' }).click()
  await page.waitForURL('**/charts')
  assert.equal(await chip(page, 'radio', 'Tuần').getAttribute('aria-checked'), 'true')
  const expected = await ranking(WEEK)
  assert.equal(expected.length, 20)
  await chartIs(page, expected)
})

test('PA5-TC-020-004-02 Mở URL Charts trực tiếp', async (t) => {
  const app = await openApp(t)
  const { page, context } = app
  await app.goto('/charts')
  await chartIs(page, await ranking(WEEK), 'the bare address shows the week')
  await chip(page, 'radio', 'Tháng').click()
  await chip(page, 'tab', 'Ballad').click()
  const expected = await ranking(MONTH, { genre: 'ballad' })
  await chartIs(page, expected)
  const address = page.url()
  assert.deepEqual(Object.fromEntries(new URL(address).searchParams), { period: 'month', genre: 'ballad' })
  const direct = await context.newPage()
  await direct.goto(address, { waitUntil: 'domcontentloaded' })
  await chartIs(direct, expected, 'the same address gives the same chart in a new window')
  assert.equal(await chip(direct, 'radio', 'Tháng').getAttribute('aria-checked'), 'true')
  assert.equal(await chip(direct, 'tab', 'Ballad').getAttribute('aria-selected'), 'true')
})

test('PA5-TC-020-004-03 Chọn kỳ ngày', async (t) => {
  // One song just inside and one just outside the last 24 hours.
  await sql(`INSERT INTO public_play_events (event_id, song_id, played_at, listener_id) SELECT gen_random_uuid(), song, now() - hours * interval '1 hour', $1
    FROM (VALUES (9300006, 23.5, 8), (9300007, 24.5, 30)) AS play (song, hours, times), generate_series(1, times)`, [users.B.id])
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  await chartIs(page, await ranking(WEEK))
  await chip(page, 'radio', 'Ngày').click()
  const day = await ranking(DAY)
  await chartIs(page, day)
  assert.deepEqual(day.slice(0, 2), [{ title: titleOf(T(6)), plays: 8 }, { title: titleOf(T(1)), plays: 5 }])
  assert.equal(day.find(row => row.title === titleOf(T(7)))?.plays ?? 0, 0, 'plays older than 24 hours do not count')
  await page.getByText('trong 24 giờ qua.').waitFor()
  assert.equal(pathOf(app), '/charts?period=day')
})

test('PA5-TC-020-004-04 Đổi tuần sang tháng', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  const [week, month] = [await ranking(WEEK), await ranking(MONTH)]
  await chartIs(page, week)
  await chip(page, 'radio', 'Tháng').click()
  await chartIs(page, month)
  assert.deepEqual([week[0], month[0]], [{ title: titleOf(T(2)), plays: 9 }, { title: titleOf(T(3)), plays: 20 }])
  assert.equal(month.find(row => row.title === titleOf(T(4)))?.plays ?? 0, 0, 'plays older than 30 days are not in the month')
  await chip(page, 'radio', 'Tuần').click()
  await chartIs(page, week)
})

test('PA5-TC-020-004-05 Lọc theo thể loại có nhãn đối chứng', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  for (const [name, genre] of [['Ballad', 'ballad'], ['Lofi', 'lofi']]) {
    await chip(page, 'tab', name).click()
    const expected = await ranking(WEEK, { genre })
    assert.ok(expected.length > 1)
    await chartIs(page, expected)
  }
})

test('PA5-TC-020-004-06 Thể loại không có bài', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  await playRow(content(page), T(2))
  await app.playing(T(2))
  await app.route('/charts?genre=jazz')
  await page.getByText('Chưa có bài hát thuộc jazz.').waitFor()
  assert.deepEqual(await readRows(content(page)), [])
  assert.equal(await page.getByRole('button', { name: 'Phát bảng xếp hạng' }).isDisabled(), true)
  await app.playing(T(2))
  await chip(page, 'tab', 'Tất cả').click()
  await chartIs(page, await ranking(WEEK))
})

test('PA5-TC-020-004-07 Phát một bài ở danh sách', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts?period=month')
  const chart = (await ranking(MONTH)).map(row => row.title)
  await eventually(async () => (await readRows(content(page))).map(row => row.title), chart)
  await playRow(content(page), T(2)) // second of the month
  await app.playing(T(2))
  await eventually(async () => names(await queued(app)), chart.slice(1), 'the rest of the shown chart follows')
  assert.equal(pathOf(app), '/charts?period=month')
  await page.getByRole('button', { name: 'Phát bảng xếp hạng' }).click()
  await app.playing(T(3))
  await eventually(async () => names(await queued(app)), chart, 'the whole chart plays in order')
})

test('PA5-TC-020-004-08 Thích bài bằng tài khoản thử', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  const saved = async () => (await sql('SELECT song_id::text AS id FROM user_liked_songs WHERE user_id = $1', [users.A.id])).map(row => row.id)
  await app.goto('/charts')
  await app.signedIn('A')
  const heart = name => content(page).getByRole('button', { name: `${name} ${titleOf(T(2))}`, exact: true })
  await heart('Thích').click()
  await heart('Bỏ thích').waitFor()
  await eventually(saved, [T(2)])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await heart('Bỏ thích').waitFor()
  await app.route('/playlist/liked')
  await content(page).getByRole('button', { name: titleOf(T(2)), exact: true }).waitFor()
  await app.logout('A')
  await app.goto('/charts')
  await heart('Thích').click()
  await page.waitForURL('**/login**')
  assert.deepEqual(await saved(), [T(2)], 'a guest saves nothing')
})

// ---------- UC-020-005 ----------

const albumTitles = scope => scope.getByRole('link', { name: /^Xem album / }).evaluateAll(links => links.map(link => link.getAttribute('aria-label').replace('Xem album ', '')))
/** Newest albums that have songs. The seed also has an album without any song, which the section leaves out. */
const newest = async limit => (await sql('SELECT title FROM albums WHERE EXISTS (SELECT 1 FROM songs WHERE songs.album_id = albums.album_id) ORDER BY release_date DESC, album_id DESC LIMIT $1', [limit])).map(row => row.title)

test('PA5-TC-020-005-01 Mở mục album mới', async (t) => {
  const app = await openApp(t)
  await home(app)
  const section = app.section(ALBUMS)
  assert.deepEqual(await albumTitles(section), await newest(5))
  await section.scrollIntoViewIfNeeded()
  for (const title of await newest(3)) {
    const card = section.locator('article').filter({ hasText: title })
    assert.deepEqual((await card.innerText()).split('\n').filter(Boolean), [title, `2026 · ${artistName}`])
    await eventually(() => card.locator('img').first().evaluate(img => img.naturalWidth > 0), true, `cover of ${title}`)
  }
})

test('PA5-TC-020-005-02 Mở thẻ album', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await app.section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).click()
  await page.waitForURL(`**/album/${albums.P.album_id}`)
  await page.getByRole('heading', { level: 1, name: 'Album P', exact: true }).waitFor()
  await eventually(async () => (await readRows(content(page))).map(row => row.title), names([P1, P3]), 'the songs in album order, without the hidden one')
  await eventually(() => content(page).locator('[data-cinematic-cover] img').evaluate(img => img.naturalWidth > 0), true)
  await content(page).getByText('2 bài hát', { exact: true }).waitFor()
  await content(page).getByRole('link', { name: artistName }).first().waitFor()
})

test('PA5-TC-020-005-03 Chọn khám phá thêm', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await app.section(ALBUMS).getByRole('link', { name: 'Khám phá thêm' }).click()
  await page.waitForURL('**/albums/new')
  await page.getByRole('heading', { level: 1, name: ALBUMS }).waitFor()
  const all = await newest(50)
  assert.ok(all.length > 5)
  await eventually(() => albumTitles(content(page)), all)
})

test('PA5-TC-020-005-04 Phát album hợp lệ từ thẻ', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await playAlbum(page, 'Album Q')
  await app.playing(Q1)
  await eventually(() => queued(app), [Q1, Q2], 'nothing was heard yet: the queue is the album')
  assert.equal(pathOf(app), '/')
  assert.equal(await app.full.isVisible(), false)
  await playAlbum(page, 'Album P')
  await app.playing(P1)
  await eventually(() => queued(app), [P1, P3, Q2], 'the waiting song follows the new album')
  // A Play Next choice stays right behind the first song.
  await app.section(LOVED).getByRole('button', { name: `Tùy chọn cho ${titleOf(T(30))}` }).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).click()
  await eventually(() => queued(app), [P1, T(30), P3, Q2])
  await playAlbum(page, 'Album R')
  await app.playing(R1)
  await eventually(() => queued(app), [R1, T(30), R2, P3, Q2])
})

test('PA5-TC-020-005-05 Album có bài chưa khả dụng', async (t) => {
  const app = await openApp(t)
  await home(app)
  await playAlbum(app.page, 'Album P')
  await app.playing(P1)
  await eventually(() => queued(app), [P1, P3])
  await app.nearEnd()
  await app.playing(P3)
  assert.deepEqual(app.requests(`/songs/${PX}/stream`), [])
})

test('PA5-TC-020-005-06 Album dài hơn 50 bài', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/albums/new') // the album with 51 songs is not among the five on Home
  await playAlbum(page, albums.long.title)
  await toasts(page).filter({ hasText: /50 bài/ }).first().waitFor()
  await app.playing(T(1))
  await eventually(() => queued(app), span(1, 50))
  // A short album while 49 songs wait: it keeps its places and the last waiting song leaves.
  await playAlbum(page, 'Album Q')
  await toasts(page).filter({ hasText: 'nên 1 bài chờ ở cuối đã được bỏ ra.' }).waitFor()
  await app.playing(Q1)
  await eventually(() => queued(app), [Q1, Q2, ...span(2, 49)])
})

test('PA5-TC-020-005-07 Album không còn bài khả dụng', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await playRow(app.section(LOVED), T(2))
  const before = await app.playing(T(2))
  const queue = await queued(app)
  await playAlbum(page, albums.empty.title)
  await toasts(page).filter({ hasText: `Album “${albums.empty.title}” chưa có bài nào phát được.` }).waitFor()
  await keepsPlaying(app, before)
  assert.deepEqual(await queued(app), queue)
})
