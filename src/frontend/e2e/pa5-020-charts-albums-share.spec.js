// PA5 (Group 10): UC-020-004 Charts, UC-020-005 New albums and UC-040-007 Share a song.
// Cases and expected results: docs/test/pa5/cases/huy.md.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIVE, X, T, artistName, openApp, titleOf } from './fixtures/pa5Listener.js'

const POPULAR = 'Đang được yêu thích'
const ALBUMS = 'Album mới phát hành'
const DAY = 24
const WEEK = 7 * DAY
const MONTH = 30 * DAY
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => T(from + i))
const ALL = span(1, 51)
const COVER = '/images/covers/album-1.webp'

/** Read until the value equals `expected`; the last assertion shows the real difference. */
async function eventually(read, expected, message) {
  let value
  for (const end = Date.now() + 8000; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 100))) {
    value = await read()
    try { assert.deepEqual(value, expected); return } catch { /* not there yet */ }
  }
  assert.deepEqual(value, expected, message)
}

/** The ranking worked out from the seeded plays, without the app's or the backend's code. */
function ranking(plays, hours, { ids = ALL, limit = 20 } = {}) {
  const sum = (id, max) => plays.reduce((total, [song, ago, times]) => total + (song === id && ago <= max ? times : 0), 0)
  return ids.map(id => ({ id, plays: sum(id, hours), total: sum(id, Infinity) }))
    .sort((a, b) => b.plays - a.plays || b.total - a.total || a.id - b.id).slice(0, limit)
    .map(({ id, plays }, i) => ({ rank: i + 1, id, plays }))
}
const idOf = title => [...ALL, X].find(id => titleOf(id) === title) ?? title
const byId = rows => rows.map(row => row.id)

/** Song rows as a listener sees them: rank, song and plays. The playing row shows a pause icon in place of its rank. */
const readRows = async scope => (await scope.locator('div.group').filter({ has: scope.page().getByRole('button', { name: /^Tùy chọn cho / }) })
  .evaluateAll(rows => rows.map((row, i) => ({
    rank: row.querySelector('[aria-label^="Pause "]') ? i + 1 : Number(row.innerText.match(/^\s*(\d+)/)?.[1]),
    title: row.querySelector('[aria-haspopup="menu"]').getAttribute('aria-label').replace('Tùy chọn cho ', ''),
    plays: Number(row.innerText.match(/([\d.]+) lượt nghe/)?.[1].replaceAll('.', '')),
  })))).map(({ title, ...row }) => ({ ...row, id: idOf(title) }))

const content = page => page.locator('#page-content')
const rowOf = (scope, id) => scope.locator('div.group').filter({ has: scope.page().getByRole('button', { name: `Tùy chọn cho ${titleOf(id)}`, exact: true }) })
/** The rank button of a row plays in the bottom player and keeps the page. */
const playRow = (scope, id) => rowOf(scope, id).getByRole('button', { name: `Play ${titleOf(id)}`, exact: true }).first().click()
const chip = (page, role, name) => page.getByRole(role, { name, exact: true })
const toasts = page => page.locator('.pointer-events-none[aria-live="polite"] > [role="status"]')
const streams = (state, id) => state.calls.filter(call => call.path === `/songs/${id}/stream`)
const pathOf = page => { const url = new URL(page.url()); return url.pathname + url.search }
const chartIs = (page, expected, message) => eventually(async () => (await readRows(content(page))).map(({ rank, id, plays }) => ({ rank, id, plays })), expected, message)

/* ---------------------------------------------------------------- UC-020-004 */

test('PA5-TC-020-004-01 Mở bảng xếp hạng từ Home', async (t) => {
  const { page, state, goto, section, requests } = await openApp(t)
  // 24 songs with different plays this week, so a full top 20 is ranked by plays and not by id. The hidden song has the most.
  state.plays = [...Array.from({ length: 24 }, (_, i) => [T(i + 1), 40, i + 1]), [X, 1, 99]]
  await goto('/')
  await section(POPULAR).getByText('Khúc nhạc 24', { exact: true }).waitFor()
  assert.deepEqual(await readRows(section(POPULAR)), ranking(state.plays, WEEK, { limit: 5 }), 'Home shows the top 5')
  await section(POPULAR).getByRole('link', { name: 'Bảng xếp hạng' }).click()
  await page.waitForURL('**/charts')
  assert.equal(await chip(page, 'radio', 'Tuần').getAttribute('aria-checked'), 'true')
  const expected = ranking(state.plays, WEEK)
  assert.equal(expected.length, 20)
  await chartIs(page, expected)
  assert.deepEqual(requests('/charts/songs').at(-1).query, { period: 'week', limit: '20' })
})

test('PA5-TC-020-004-02 Mở URL Charts trực tiếp', async (t) => {
  const { page, context, state, goto, origin } = await openApp(t)
  await goto('/charts')
  await chartIs(page, ranking(state.plays, WEEK), 'the bare address shows the week')
  await chip(page, 'radio', 'Tháng').click()
  await chip(page, 'tab', 'Ballad').click()
  const expected = ranking(state.plays, MONTH, { ids: span(1, 25) })
  await chartIs(page, expected)
  const address = page.url()
  assert.deepEqual(Object.fromEntries(new URL(address).searchParams), { period: 'month', genre: 'ballad' })

  const direct = await context.newPage()
  await direct.goto(address, { waitUntil: 'domcontentloaded' })
  await chartIs(direct, expected, 'the same address gives the same chart in a new window')
  assert.equal(await chip(direct, 'radio', 'Tháng').getAttribute('aria-checked'), 'true')
  assert.equal(await chip(direct, 'tab', 'Ballad').getAttribute('aria-selected'), 'true')
  assert.equal(new URL(address).origin, origin)
})

test('PA5-TC-020-004-03 Chọn kỳ ngày', async (t) => {
  const { page, state, goto, requests } = await openApp(t)
  // One song just inside and one just outside the last 24 hours.
  state.plays = [[T(1), 2, 3], [T(2), 23.5, 5], [T(3), 24.5, 50], [T(5), 1, 1]]
  await goto('/charts')
  await chartIs(page, ranking(state.plays, WEEK))
  await page.evaluate(() => { window.pa5SamePage = true })
  await chip(page, 'radio', 'Ngày').click()
  await chartIs(page, ranking(state.plays, DAY))
  const shown = await readRows(content(page))
  assert.deepEqual(shown.slice(0, 4).map(row => [row.id, row.plays]), [[T(2), 5], [T(1), 3], [T(5), 1], [T(3), 0]])
  await page.getByText('trong 24 giờ qua.').waitFor()
  assert.equal(pathOf(page), '/charts?period=day')
  assert.equal(requests('/charts/songs').at(-1).query.period, 'day')
  assert.equal(await page.evaluate(() => window.pa5SamePage), true, 'the page was not reloaded')
})

test('PA5-TC-020-004-04 Đổi tuần sang tháng', async (t) => {
  const { page, state, goto } = await openApp(t)
  await goto('/charts')
  const week = ranking(state.plays, WEEK)
  await chartIs(page, week)
  await chip(page, 'radio', 'Tháng').click()
  const month = ranking(state.plays, MONTH)
  assert.notDeepEqual(byId(month), byId(week))
  await chartIs(page, month)
  const shown = await readRows(content(page))
  assert.deepEqual(shown.slice(0, 3).map(row => [row.id, row.plays]), [[T(3), 20], [T(2), 9], [T(1), 5]])
  assert.equal(shown.find(row => row.id === T(4)).plays, 0, 'plays older than 30 days are not in the month')
  await chip(page, 'radio', 'Tuần').click()
  await chartIs(page, week)
})

test('PA5-TC-020-004-05 Lọc theo thể loại có nhãn đối chứng', async (t) => {
  const { page, state, goto } = await openApp(t)
  await goto('/charts')
  // The catalog text is "Soul-RnB"; the chip has the name of the app's genre list.
  await chip(page, 'tab', 'R&B / Soul').click()
  const soul = ranking(state.plays, WEEK, { ids: span(26, 45) })
  await chartIs(page, soul)
  await goto('/charts?genre=Soul-RnB')
  await chartIs(page, soul, 'the catalog spelling in the address means the same genre')
  assert.equal(await chip(page, 'tab', 'R&B / Soul').getAttribute('aria-selected'), 'true')
  await chip(page, 'tab', 'Ballad').click()
  await chartIs(page, ranking(state.plays, WEEK, { ids: span(1, 25) }))
  const credits = rowOf(content(page), T(3)).getByRole('link')
  assert.deepEqual(await credits.allInnerTexts(), ['Nghệ sĩ Mẫu', 'Khách Mời'], 'main artist first, then the featured one')
})

test('PA5-TC-020-004-06 Thể loại không có bài', async (t) => {
  const { page, state, goto, route, playing } = await openApp(t)
  await goto('/charts')
  await playRow(content(page), T(2))
  await playing(T(2))
  await route('/charts?genre=jazz')
  await page.getByText('Chưa có bài hát thuộc jazz.').waitFor()
  assert.deepEqual(await readRows(content(page)), [])
  assert.equal(await page.getByRole('button', { name: 'Phát bảng xếp hạng' }).isDisabled(), true)
  await playing(T(2))
  await chip(page, 'tab', 'Tất cả').click()
  await chartIs(page, ranking(state.plays, WEEK))
})

test('PA5-TC-020-004-07 Phát một bài ở danh sách', async (t) => {
  const { page, state, goto, playing, storedQueue, footer, full } = await openApp(t)
  await goto('/charts?period=month&genre=ballad')
  const chart = byId(ranking(state.plays, MONTH, { ids: span(1, 25) }))
  assert.deepEqual(chart.slice(0, 4), [T(3), T(2), T(1), T(4)])
  await eventually(async () => byId(await readRows(content(page))), chart)
  await playRow(content(page), T(2))
  await playing(T(2))
  await eventually(async () => (await storedQueue()).ids, chart.slice(1), 'the rest of the shown chart follows')
  assert.equal(pathOf(page), '/charts?period=month&genre=ballad')
  await footer.getByRole('button', { name: 'Bài tiếp theo' }).click()
  await playing(T(1))
  await page.getByRole('button', { name: 'Phát bảng xếp hạng' }).click()
  await playing(T(3))
  await eventually(async () => (await storedQueue()).ids, chart, 'the whole chart plays in order')
  assert.equal(await full.isVisible(), true)

  // A first visit: the bar already holds the first catalog song (T1), which nobody has played yet.
  const first = await openApp(t)
  await first.goto('/charts?period=month&genre=ballad')
  await eventually(async () => byId(await readRows(content(first.page))), chart)
  await playRow(content(first.page), T(1))
  await first.playing(T(1))
  await eventually(async () => (await first.storedQueue()).ids, chart.slice(2), 'first visit: the shown chart is the queue, not the catalog')
})

test('PA5-TC-020-004-08 Thích bài bằng tài khoản thử', async (t) => {
  const { page, state, goto, route, signedIn, logout, requests } = await openApp(t, { who: 'A' })
  await goto('/charts')
  await signedIn('A')
  const heart = name => rowOf(content(page), T(2)).getByRole('button', { name: `${name} ${titleOf(T(2))}`, exact: true })
  await heart('Thích').click()
  await heart('Bỏ thích').waitFor()
  await eventually(() => requests(`/songs/${T(2)}/like`, 'PUT').map(call => call.who), ['A'])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await heart('Bỏ thích').waitFor()
  assert.equal(await heart('Bỏ thích').getAttribute('aria-pressed'), 'true')
  await route('/playlist/liked')
  await eventually(async () => byId(await readRows(content(page))), [T(2)], 'Liked Songs holds the song')
  // 024-FR-014: a guest is asked to log in and nothing is saved.
  await logout('A')
  await goto('/charts')
  await heart('Thích').click()
  await page.waitForURL('**/login**')
  assert.equal(requests(`/songs/${T(2)}/like`, 'PUT').length, 1)
  assert.deepEqual(state.liked.A, [T(2)])
})

test('PA5-TC-020-004-09 Hòa điểm và kỳ không có lượt', async (t) => {
  const { page, state, goto, section } = await openApp(t)
  // Four songs with 4 plays this week. T31 has more plays in all; T28, T29 and T30 are equal there too.
  state.plays = [[T(30), 50, 4], [T(29), 50, 4], [T(31), 50, 4], [T(28), 50, 4], [T(31), 24 * 60, 10], [T(9), 50, 1]]
  await goto('/charts')
  await chartIs(page, ranking(state.plays, WEEK))
  assert.deepEqual(byId(await readRows(content(page))).slice(0, 5), [T(31), T(28), T(29), T(30), T(9)])

  // Nothing was played in the last 30 days, but there are older plays.
  state.plays = [[T(6), 24 * 60, 20], [T(3), 24 * 50, 20], [T(4), 24 * 60, 40]]
  const totals = ranking(state.plays, Infinity)
  assert.deepEqual(totals.slice(0, 3).map(row => [row.id, row.plays]), [[T(4), 40], [T(3), 20], [T(6), 20]])
  await page.reload({ waitUntil: 'domcontentloaded' })
  await page.getByText('Chưa có lượt nghe nào trong 7 ngày qua, nên bảng đang xếp theo tổng lượt nghe.').waitFor()
  await chartIs(page, totals)
  // The Home preview is the same week chart (UC-020-004, basic flow step 3).
  await goto('/')
  await section(POPULAR).getByText(titleOf(T(4)), { exact: true }).waitFor()
  assert.deepEqual(await readRows(section(POPULAR)), totals.slice(0, 5), 'Home shows the total plays it ranks by')
  assert.match(await section(POPULAR).innerText(), /tổng lượt nghe/i, 'Home says that the ranking is by total plays')
})

test('PA5-TC-020-004-10 Tải bảng thất bại', async (t) => {
  const { page, state, goto, playing, requests } = await openApp(t)
  await goto('/charts')
  await playRow(content(page), T(2))
  await playing(T(2))
  state.fail.add('/charts/songs')
  await chip(page, 'radio', 'Tháng').click()
  const alert = page.getByRole('alert').filter({ hasText: 'Không tải được bảng xếp hạng.' })
  await alert.waitFor()
  assert.deepEqual(await readRows(content(page)), [], 'the week chart is not shown as the month chart')
  await page.getByRole('link', { name: /Khách Mời/ }).waitFor() // the artist chart still works
  const before = requests('/charts/songs').length
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await eventually(() => requests('/charts/songs').length, before + 1)
  await alert.waitFor()
  await playing(T(2))
  state.fail.clear()
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await chartIs(page, ranking(state.plays, MONTH))
  await alert.waitFor({ state: 'detached' })
})

/* ---------------------------------------------------------------- UC-020-005 */

const albumCards = scope => scope.locator('article').filter({ has: scope.page().getByRole('link', { name: /^Xem album / }) })
const albumTitles = scope => albumCards(scope).getByRole('link', { name: /^Xem album / }).evaluateAll(links => links.map(link => link.getAttribute('aria-label').replace('Xem album ', '')))
const playAlbum = (page, title) => page.getByRole('button', { name: `Phát album ${title}`, exact: true }).click()

test('PA5-TC-020-005-01 Mở mục album mới', async (t) => {
  const { page, state, goto, section } = await openApp(t)
  state.albums = state.albums.map(album => ({ ...album, image_url: COVER })).reverse()
  await goto('/')
  await section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).waitFor()
  const newest = [...state.albums].sort((a, b) => b.release_date.localeCompare(a.release_date)).slice(0, 5).map(album => album.title)
  assert.deepEqual(newest, ['Album P', 'Album Dài', 'Album Rỗng', 'Album Q', 'Album R'])
  assert.deepEqual(await albumTitles(section(ALBUMS)), newest)
  await section(ALBUMS).scrollIntoViewIfNeeded()
  for (const [i, title] of newest.entries()) {
    const card = albumCards(section(ALBUMS)).nth(i)
    assert.deepEqual((await card.innerText()).split('\n').filter(Boolean), [title, '2026 · Nghệ sĩ Mẫu'])
    await eventually(() => card.locator('img').evaluate(img => [new URL(img.src).pathname, img.naturalWidth > 0]), [COVER, true])
  }
})

test('PA5-TC-020-005-02 Mở thẻ album', async (t) => {
  const { page, state, goto, section } = await openApp(t)
  state.albums = state.albums.map(album => album.album_id === '31' ? { ...album, image_url: COVER } : album)
  // The fixture has no cover in the album details; give both answers the same one.
  state.override = async ({ path, json }) => {
    if (path !== '/albums/31') return false
    await json({ id: '31', title: 'Album P', releaseYear: 2026, coverArt: COVER, artist: { id: '7', name: 'Nghệ sĩ Mẫu', is_public: true },
      tracks: [T(3), T(1)].map(id => ({ id, title: titleOf(id), duration: 120, artist_credits: [] })) })
    return true
  }
  await goto('/')
  await section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).click()
  await page.waitForURL('**/album/31')
  await page.getByRole('heading', { level: 1, name: 'Album P', exact: true }).waitFor()
  await eventually(async () => byId(await readRows(content(page))), [T(3), T(1)], 'the songs in album order, without the hidden one')
  await eventually(() => content(page).locator('[data-cinematic-cover] img').evaluate(img => [new URL(img.src).pathname, img.naturalWidth > 0]), [COVER, true])
  await content(page).getByText('2 bài hát', { exact: true }).waitFor()
  await content(page).getByRole('link', { name: 'Nghệ sĩ Mẫu' }).first().waitFor()
})

test('PA5-TC-020-005-03 Chọn khám phá thêm', async (t) => {
  const { page, state, goto, section, requests } = await openApp(t)
  await goto('/')
  await section(ALBUMS).getByRole('link', { name: 'Khám phá thêm' }).click()
  await page.waitForURL('**/albums/new')
  await page.getByRole('heading', { level: 1, name: ALBUMS }).waitFor()
  // Every album, the sixth one included, newest first.
  await eventually(() => albumTitles(content(page)), state.albums.map(album => album.title))
  assert.equal(state.albums.length, 6)
  assert.equal(requests('/albums/new').at(-1).query.limit, '50')
})

test('PA5-TC-020-005-04 Phát album hợp lệ từ thẻ', async (t) => {
  const { page, goto, section, playing, storedQueue, footer, full, queuePanel } = await openApp(t)
  await goto('/')
  await playAlbum(page, 'Album Q')
  await playing(T(4))
  await eventually(async () => (await storedQueue()).ids, [T(4), T(5)])
  assert.equal(pathOf(page), '/')
  assert.equal(await full.isVisible(), false)
  await footer.getByRole('button', { name: 'Danh sách chờ' }).click()
  assert.deepEqual(await queuePanel.getByRole('button', { name: /^Phát ngay / }).evaluateAll(all => all.map(button => button.getAttribute('aria-label'))), [`Phát ngay ${titleOf(T(5))}`])

  // Switching to a completely different album keeps the remaining song from Q.
  await playAlbum(page, 'Album P')
  await playing(T(3))
  await eventually(async () => (await storedQueue()).ids, [T(3), T(1), T(5)])

  // The same card while a list that already holds a song of the album (T4) is playing.
  await playRow(section(POPULAR), T(2))
  await playing(T(2))
  await eventually(async () => (await storedQueue()).ids, [T(2), T(1), T(30), T(31), T(4)])
  await playAlbum(page, 'Album Q')
  await playing(T(4))
  await eventually(async () => (await storedQueue()).ids.slice(0, 2), [T(4), T(5)], 'the album plays through before any other song')
  await footer.getByRole('button', { name: 'Bài tiếp theo' }).click()
  await playing(T(5))
})

test('PA5-TC-020-005-05 Album có bài chưa khả dụng', async (t) => {
  const { page, state, goto, playing, storedQueue, nearEnd } = await openApp(t)
  await goto('/')
  await playAlbum(page, 'Album P')
  await playing(T(3))
  await eventually(async () => (await storedQueue()).ids, [T(3), T(1)])
  await nearEnd()
  await playing(T(1))
  assert.deepEqual(streams(state, X), [])
})

test('PA5-TC-020-005-06 Album dài hơn 50 bài', async (t) => {
  const { page, state, goto, playing, storedQueue, footer, queuePanel } = await openApp(t)
  state.albums.push({ album_id: '37', title: 'Album Ngắn', release_date: '2026-12-27', tracks: [T(51), T(1)] })
  await goto('/')
  await playAlbum(page, 'Album Dài')
  const told = toasts(page).filter({ hasText: /50/ }).first().waitFor().then(() => true, () => false)
  await playing(T(1))
  await eventually(async () => (await storedQueue()).ids, span(1, 50), 'the first 50 songs, starting with the first one')
  await footer.getByRole('button', { name: 'Danh sách chờ' }).click()
  await queuePanel.getByText('50/50 bài').waitFor()
  assert.equal(await queuePanel.getByRole('button', { name: `Phát ngay ${titleOf(T(51))}` }).count(), 0)
  // UC-020-005 AF-04 step 2 and 051-FR-013.
  assert.equal(await told, true, 'a message says that only 50 songs were taken')

  // A short album while 49 songs wait: it keeps its places and the last waiting song leaves.
  await playAlbum(page, 'Album Ngắn')
  await toasts(page).filter({ hasText: 'Danh sách chờ giữ tối đa 50 bài, nên 1 bài chờ ở cuối đã được bỏ ra.' }).waitFor()
  await playing(T(51))
  await eventually(async () => (await storedQueue()).ids, [T(51), ...span(1, 49)])
})

test('PA5-TC-020-005-07 Album không còn bài khả dụng', async (t) => {
  const { page, state, goto, section, playing, storedQueue } = await openApp(t)
  await goto('/')
  await playRow(section(POPULAR), T(2))
  const { time } = await playing(T(2))
  const queue = await storedQueue()
  await playAlbum(page, 'Album Rỗng')
  await toasts(page).filter({ hasText: 'Album “Album Rỗng” chưa có bài nào phát được.' }).waitFor()
  assert.ok((await playing(T(2))).time > time, 'T2 was not restarted')
  assert.deepEqual((await storedQueue()).ids, queue.ids)
  assert.deepEqual(streams(state, X), [])
  await section(ALBUMS).getByRole('link', { name: 'Xem album Album Rỗng' }).click()
  await page.getByRole('heading', { level: 1, name: 'Album Rỗng' }).waitFor()
  await playing(T(2))
})

test('PA5-TC-020-005-08 Catalog không có album mới', async (t) => {
  const { page, state, goto, section, playing } = await openApp(t)
  state.albums = []
  await goto('/')
  await section(ALBUMS).getByText('Chưa có album mới.').waitFor()
  assert.deepEqual(await albumTitles(section(ALBUMS)), [])
  assert.equal(await page.getByRole('alert').count(), 0)
  await section('Tuyển tập dành cho bạn').getByRole('link', { name: 'Tuyển tập Một' }).first().waitFor()
  await playRow(section(POPULAR), T(2))
  await playing(T(2))
})

test('PA5-TC-020-005-09 Đổi album khi phản hồi cũ đến sau', async (t) => {
  const { page, state, goto, route, section, playing, storedQueue, audio } = await openApp(t)
  await goto('/')
  const oldPage = state.hold('/albums/31')
  await section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).click()
  await oldPage.started
  await route('/album/34')
  const heading = page.getByRole('heading', { level: 1 })
  await page.getByRole('heading', { level: 1, name: 'Album Q', exact: true }).waitFor()
  const late = page.waitForResponse(response => response.url().endsWith('/albums/31'))
  oldPage()
  await (await late).finished()
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await playing(T(4))
  assert.equal(await heading.innerText(), 'Album Q')
  assert.deepEqual(byId(await readRows(content(page))), [T(4), T(5)])
  await eventually(async () => (await storedQueue()).ids, [T(4), T(5)])

  // From the cards: the sound of the first album arrives after the second album was chosen.
  await route('/')
  const oldSound = state.hold(`/songs/${T(3)}/stream`)
  await playAlbum(page, 'Album P')
  await oldSound.started
  await playAlbum(page, 'Album R')
  await playing(T(6))
  oldSound()
  await playing(T(6))
  assert.equal((await audio()).id, T(6))
  assert.equal(await page.evaluate(() => window.pa5Audios.filter(audio => !audio.paused).length), 1, 'one song sounds')
  assert.equal((await storedQueue()).trackId, T(6))
})

test('PA5-TC-020-005-10 Tải mục album lỗi', async (t) => {
  const { page, state, goto, section, playing } = await openApp(t)
  state.fail.add('/albums/new')
  await goto('/')
  const alert = section(ALBUMS).getByRole('alert')
  await alert.filter({ hasText: 'Không tải được album mới.' }).waitFor()
  assert.equal(await page.getByRole('alert').count(), 1, 'only this section failed')
  await playRow(section(POPULAR), T(2))
  await playing(T(2))
  state.fail.clear()
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await section(ALBUMS).getByRole('link', { name: 'Xem album Album P' }).waitFor()
  assert.equal((await albumTitles(section(ALBUMS))).length, 5)
  assert.equal(await alert.count(), 0)
  await playing(T(2))
})

/* ---------------------------------------------------------------- UC-040-007 */

const COPIED = 'Đã sao chép liên kết vào bộ nhớ tạm.'
const FAILED = 'Không thể chia sẻ lúc này. Hãy thử sao chép liên kết từ thanh địa chỉ.'

/** The share sheet and the clipboard answer 'ok' or a DOMException name. share: null means no share sheet. */
const devices = (page, share = null, clipboard = 'ok') => page.addInitScript((modes) => {
  const log = window.pa5Share = { ...modes, shared: [], copied: [] }
  const answer = how => how === 'ok' ? Promise.resolve() : Promise.reject(new DOMException('fixture', how))
  Object.defineProperty(navigator, 'share', { configurable: true, value: modes.share ? (data) => { log.shared.push(data); return answer(log.share) } : undefined })
  navigator.clipboard.writeText = (text) => { log.copied.push(text); return answer(log.clipboard) }
}, { share, clipboard })
const shareLog = page => page.evaluate(() => window.pa5Share)

/** The fixture's /search rows have no `type`; answer in the shape of the backend's searchRepository. */
function searchable(app) {
  if (LIVE) return app
  app.state.override = async ({ path, query, json }) => {
    if (path !== '/search') return false
    const rows = app.state.songs.filter(row => row.is_active && row.title.toLowerCase().includes(query.q.toLowerCase()))
    await json(rows.map(row => ({ id: row.song_id, type: 'track', title: row.title, artist: row.artist, artist_id: row.artist_id, artist_credits: row.artist_credits,
      album: null, album_id: null, genre: row.genre, release_date: null, duration_seconds: row.duration, play_count: 0, cover_url: null })),
    200, { pagination: { limit: 20, offset: 0, next_offset: null, has_more: false } })
    return true
  }
  return app
}

/** T1 plays in the full player; T2 and T3 follow. */
async function listening(t, { share, clipboard, who } = {}) {
  const app = searchable(await openApp(t, { who }))
  await devices(app.page, share, clipboard)
  await app.seedQueue([T(1), T(2), T(3)])
  await app.goto('/')
  await app.footer.getByText(titleOf(T(1)), { exact: true }).waitFor()
  await app.footer.getByRole('button', { name: 'Phát', exact: true }).click()
  await app.playing(T(1))
  await app.full.waitFor()
  app.share = () => app.full.getByRole('button', { name: 'Chia sẻ bài hát' }).click()
  app.shareFromMenu = async (id) => {
    await rowOf(content(app.page), id).first().getByRole('button', { name: `Tùy chọn cho ${titleOf(id)}`, exact: true }).click()
    await app.page.getByRole('menuitem', { name: 'Chia sẻ' }).click()
  }
  return app
}
const stillListening = async (app, id = T(1), ids = [T(1), T(2), T(3)]) => {
  await app.playing(id)
  await eventually(async () => (await app.storedQueue()).ids, ids, 'the queue did not change')
}

/** Open a link in a guest's own window. The link must lead to `id`: the song is listed and that id plays. */
async function guestOpens(t, link, id) {
  const guest = searchable(await openApp(t))
  await guest.page.goto(link, { waitUntil: 'domcontentloaded' })
  await rowOf(content(guest.page), id).waitFor()
  assert.equal((await guest.audio()).paused, true, 'opening a link does not start the music')
  await playRow(content(guest.page), id)
  await guest.playing(id)
  assert.deepEqual([...new Set(guest.state.calls.map(call => call.who))], [null])
  return guest
}

test('PA5-TC-040-007-01 Chia sẻ từ trình phát đầy đủ', async (t) => {
  const app = await listening(t)
  await app.share()
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  const { copied } = await shareLog(app.page)
  assert.equal(copied.length, 1)
  assert.equal(new URL(copied[0]).origin, app.origin)
  assert.equal(new URL(copied[0]).searchParams.get('q'), titleOf(T(1)))
  await stillListening(app)
  await guestOpens(t, copied[0], T(1))
})

test('PA5-TC-040-007-02 Chia sẻ từ menu của bài chưa phát', async (t) => {
  const app = await listening(t)
  await app.minimize.click()
  await app.shareFromMenu(T(2))
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  const { copied } = await shareLog(app.page)
  assert.deepEqual(copied.map(link => new URL(link).searchParams.get('q')), [titleOf(T(2))])
  await stillListening(app)
  assert.equal((await app.audio()).id, T(1))
  await guestOpens(t, copied[0], T(2))
})

test('PA5-TC-040-007-03 Mở liên kết ở phiên khách', async (t) => {
  const app = await listening(t, { who: 'A' })
  await app.minimize.click()
  await app.shareFromMenu(T(2))
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  const [link] = (await shareLog(app.page)).copied
  assert.doesNotMatch(decodeURIComponent(link), /listener|token|example\.invalid/i, 'no personal data in the link')
  const guest = await guestOpens(t, link, T(2))
  assert.equal(guest.page.url(), link)
  await guest.page.getByRole('heading', { level: 1, name: `Results for “${titleOf(T(2))}”` }).waitFor()
  assert.deepEqual(byId(await readRows(content(guest.page))), [T(2)])
  await rowOf(content(guest.page), T(2)).getByRole('link', { name: artistName }).first().waitFor()
})

test('PA5-TC-040-007-04 Tiêu đề có dấu và khoảng trắng', async (t) => {
  const app = await listening(t)
  await app.minimize.click()
  await app.route(`/search?q=${encodeURIComponent(titleOf(T(2)))}`)
  await app.shareFromMenu(T(2))
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  const [link] = (await shareLog(app.page)).copied
  assert.match(link, /^[\x21-\x7e]+$/, 'no raw space or accent in the address')
  assert.equal(decodeURIComponent(new URL(link).search), `?q=${titleOf(T(2))}`)
  await guestOpens(t, link, T(2))

  // Signs that have a meaning inside an address.
  const title = 'Đêm & Ngày #1 = 50% + em?'
  const second = searchable(await openApp(t))
  await second.rename(T(44), title)
  await devices(second.page)
  await second.goto(`/search?q=${encodeURIComponent(title)}`)
  await second.page.getByRole('button', { name: `Tùy chọn cho ${title}` }).click()
  await second.page.getByRole('menuitem', { name: 'Chia sẻ' }).click()
  await toasts(second.page).filter({ hasText: COPIED }).waitFor()
  const guest = searchable(await openApp(t))
  await guest.rename(T(44), title)
  await guest.page.goto((await shareLog(second.page)).copied[0], { waitUntil: 'domcontentloaded' })
  await content(guest.page).getByRole('button', { name: `Play ${title}` }).first().click()
  await guest.playing(T(44))
})

test('PA5-TC-040-007-05 Thiết bị có Share Sheet', async (t) => {
  const app = await listening(t, { share: 'ok' })
  await app.share()
  await toasts(app.page).filter({ hasText: 'Đã mở hộp thoại chia sẻ.' }).waitFor()
  await app.minimize.click()
  await app.shareFromMenu(T(2))
  await eventually(async () => (await shareLog(app.page)).shared, [T(1), T(2)].map(id => (
    { title: `${titleOf(id)} · ${artistName}`, url: `${app.origin}/search?q=${encodeURIComponent(titleOf(id))}` })))
  assert.deepEqual((await shareLog(app.page)).copied, [], 'the clipboard is left alone')
  await stillListening(app)
})

test('PA5-TC-040-007-06 Hủy Share Sheet', async (t) => {
  const app = await listening(t, { share: 'AbortError' })
  const { time } = await app.audio()
  await app.share()
  await eventually(async () => (await shareLog(app.page)).shared.length, 1)
  await stillListening(app)
  assert.ok((await app.audio()).time > time)
  assert.deepEqual(await toasts(app.page).allInnerTexts(), [], 'no message after a cancel')
  assert.deepEqual((await shareLog(app.page)).copied, [])
  // Control: the same button does show a message once the sheet is completed.
  await app.page.evaluate(() => { window.pa5Share.share = 'ok' })
  await app.share()
  await toasts(app.page).filter({ hasText: 'Đã mở hộp thoại chia sẻ.' }).waitFor()
})

test('PA5-TC-040-007-07 Trình duyệt thiếu Share Sheet', async (t) => {
  const app = await listening(t)
  assert.equal(await app.page.evaluate(() => navigator.share), undefined)
  await app.share()
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  assert.deepEqual((await shareLog(app.page)).copied, [`${app.origin}/search?q=${encodeURIComponent(titleOf(T(1)))}`])
  await stillListening(app)
})

test('PA5-TC-040-007-08 Clipboard bị từ chối', async (t) => {
  // The share sheet and the Clipboard API both refuse. readText() shows what the browser's clipboard really holds.
  const app = await listening(t, { share: 'NotAllowedError', clipboard: 'NotAllowedError' })
  await app.context.grantPermissions(['clipboard-read'])
  const clipboard = () => app.page.evaluate(() => navigator.clipboard.readText())
  const linkTo = id => `${app.origin}/search?q=${encodeURIComponent(titleOf(id))}`
  const quiet = () => eventually(() => toasts(app.page).count(), 0)
  await app.minimize.click()
  await app.shareFromMenu(T(2))
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  assert.equal(await clipboard(), linkTo(T(2)), 'the second way of copying works from a menu')

  // No way of copying is left: a clear message, and the button can be used again.
  await app.expandButton(T(1)).first().click()
  await quiet()
  await app.page.evaluate(() => { document.execCommand = () => false })
  await app.share()
  await toasts(app.page).filter({ hasText: FAILED }).waitFor()
  assert.equal(await toasts(app.page).filter({ hasText: COPIED }).count(), 0)
  assert.equal(await app.full.getByRole('button', { name: 'Chia sẻ bài hát' }).isEnabled(), true)
  await stillListening(app)

  // The second way of copying from the full player: a success message must be true.
  await quiet()
  await app.page.evaluate(() => { delete document.execCommand })
  await app.share()
  await toasts(app.page).first().waitFor()
  const [message] = await toasts(app.page).allInnerTexts()
  assert.deepEqual({ message, clipboard: await clipboard() }, message === FAILED
    ? { message: FAILED, clipboard: linkTo(T(2)) } : { message: COPIED, clipboard: linkTo(T(1)) }, 'the message matches what was copied')
})

test('PA5-TC-040-007-09 Bài không còn công khai khi mở liên kết', async (t) => {
  const app = await listening(t)
  await app.minimize.click()
  await app.shareFromMenu(T(2))
  await toasts(app.page).filter({ hasText: COPIED }).waitFor()
  const [link] = (await shareLog(app.page)).copied
  const guest = searchable(await openApp(t))
  await guest.page.goto(link, { waitUntil: 'domcontentloaded' })
  await rowOf(content(guest.page), T(2)).waitFor() // control: public at first
  guest.state.songs.find(row => row.song_id === T(2)).is_active = false
  await guest.page.reload({ waitUntil: 'domcontentloaded' })
  await content(guest.page).getByText(`No results for “${titleOf(T(2))}”`).waitFor()
  assert.deepEqual(await readRows(content(guest.page)), [])
  assert.equal((await guest.audio()).paused, true)
  assert.deepEqual(streams(guest.state, T(2)), [])
  assert.doesNotMatch(await guest.page.content(), new RegExp(`/songs/${T(2)}/stream`))
})

test('PA5-TC-040-007-10 Chuyển bài rồi chia sẻ', async (t) => {
  const app = await listening(t)
  const lastLink = async () => new URL((await shareLog(app.page)).copied.at(-1)).searchParams.get('q')
  await app.share()
  await eventually(lastLink, titleOf(T(1)))
  await app.full.getByRole('button', { name: 'Bài tiếp theo' }).click()
  await app.playing(T(2))
  await app.share()
  await eventually(lastLink, titleOf(T(2)))
  await app.nearEnd() // the next song starts by itself
  await app.playing(T(3))
  await app.share()
  await eventually(lastLink, titleOf(T(3)))
  const { copied } = await shareLog(app.page)
  assert.equal(copied.length, 3)
  await stillListening(app, T(3), [T(3)])
  await guestOpens(t, copied[2], T(3))
})
