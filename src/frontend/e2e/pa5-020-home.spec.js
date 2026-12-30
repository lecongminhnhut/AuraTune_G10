// PA5 (Group 10): UC-020-001..003 of docs/test/pa5/cases/huy.md, one test per case.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { T, X, albums, openApp, titleOf, users } from './fixtures/pa5Listener.js'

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
const names = ids => ids.map(titleOf)
const guestShortcuts = ['Tuyển tập Một', 'Tuyển tập Dài', 'Tuyển tập Lẫn', LIKED]

// What each public section shows when it is ready, empty or failed.
const sources = [
  { path: '/albums/new', title: ALBUMS, empty: 'Chưa có album mới.', error: 'Không tải được album mới.', item: ({ page }) => page.getByRole('link', { name: 'Xem album Album P' }) },
  { path: '/songs/popular', title: LOVED, empty: 'Chưa có bài hát nào để xếp hạng.', error: 'Không tải được bài hát phổ biến.', item: app => app.section(LOVED).getByRole('button', { name: titleOf(T(2)), exact: true }) },
  { path: '/artists/featured', title: ARTISTS, empty: 'Chưa có nghệ sĩ nổi bật.', error: 'Không tải được nghệ sĩ nổi bật.', item: app => app.section(ARTISTS).getByRole('link', { name: /Khách Mời/ }) },
  { path: '/playlists', title: PLAYLISTS, error: 'Không tải được tuyển tập.', item: ({ page }) => page.getByRole('link', { name: 'Xem playlist Tuyển tập Một' }) },
]
const sectionsReady = (app, except) => Promise.all(sources.filter(source => source.path !== except).map(source => source.item(app).waitFor()))
const home = async (app) => { await app.goto('/'); await sectionsReady(app) }

const shortcuts = async ({ page }) => (await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link').allInnerTexts()).map(text => text.trim())
const songPlay = (scope, id) => scope.getByRole('button', { name: `Phát ngay bài hát ${titleOf(id)}`, exact: true })
/** Titles of the song cards of a section, in the order shown. */
async function cards(app, title) {
  const buttons = app.section(title).getByRole('button', { name: /^(Phát ngay|Tạm dừng) bài hát / })
  await buttons.first().waitFor()
  return buttons.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace(/^.*? bài hát /, '')))
}
/** Titles of the ranked rows of "Đang được yêu thích". */
const lovedRows = app => app.section(LOVED).getByRole('button', { name: /^(Thích|Bỏ thích) / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace(/^(Thích|Bỏ thích) /, '')))
const pathOf = ({ page }) => new URL(page.url()).pathname
const absent = async (app, title) => assert.equal(await app.section(title).count(), 0, `"${title}" is not on the page`)
/** Playback started before the action goes on: same song, same source, a later clock, one player. */
async function keepsPlaying(app, before) {
  const now = await app.playing(before.id)
  assert.equal(now.src, before.src)
  assert.ok(now.time > before.time, `not restarted: ${before.time} -> ${now.time}`)
  assert.equal(now.players, before.players)
  return now
}
/** Hold only the requests one listener sends, so that the next account is not slowed down. */
function holdFor(t, state, who, prefix) {
  const gate = Promise.withResolvers()
  const started = Promise.withResolvers()
  const done = Promise.withResolvers()
  t.after(gate.resolve)
  const previous = state.override
  state.override = async (call) => {
    if (call.who !== who || !call.path.startsWith(prefix)) return previous?.(call)
    started.resolve()
    await gate.promise
    done.resolve()
  }
  return { started: started.promise, release: () => { gate.resolve(); return done.promise } }
}

// ---------- UC-020-001 ----------

test('PA5-TC-020-001-01 Mở trang chủ ở phiên khách', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  await home(app)
  await page.getByRole('heading', { level: 1, name: 'Tối nay, nghe gì?' }).waitFor()
  await page.getByTestId('home-hero').getByText('Xin chào!', { exact: true }).waitFor()
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).waitFor()
  const shown = (await page.locator('#page-content h2').allInnerTexts()).filter(text => [PERSONAL, POPULAR, RECENT, ...sources.map(s => s.title), GENRES].includes(text))
  assert.deepEqual(shown, [POPULAR, ALBUMS, LOVED, ARTISTS, PLAYLISTS, GENRES])
  assert.equal((await cards(app, POPULAR)).length, 5)
  assert.equal((await lovedRows(app)).length, 5)
  assert.equal(await app.section(ALBUMS).locator('article').count(), 5)
  assert.equal(await app.section(PLAYLISTS).locator('article').count(), 4)
  assert.equal(await app.section(GENRES).locator('.artwork-genre-tile').count(), 6)
  assert.ok(!(await page.locator('body').innerText()).includes(titleOf(X)), 'the hidden song is not shown')
  assert.deepEqual(state.calls.filter(call => /^\/(users|recommendations)/.test(call.path)).map(call => call.path), [])
})

test('PA5-TC-020-001-02 Listener có lịch sử đăng nhập', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await absent(app, RECENT)
  await app.login('A')
  await sectionsReady(app)
  assert.equal(pathOf(app), '/')
  assert.deepEqual(await cards(app, PERSONAL), names([T(10), T(11), T(12), T(13), T(14)]))
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  assert.equal(await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link', { name: LIKED }).getAttribute('href'), '/playlist/liked')
  await page.getByTestId('home-hero').getByText(`Chào ${users.A.display_name}!`, { exact: true }).waitFor()
  await absent(app, POPULAR)
})

test('PA5-TC-020-001-02 lời chào theo tên và vị trí lối tắt khi mở lại trang', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await home(app)
  await app.signedIn('A')
  await cards(app, RECENT)
  // 021-FR-002 and FR-003 are compared together so that one deviation does not hide the other.
  const order = await page.locator(`#page-content :is(h1, h2, nav[aria-label="${SHORTCUTS}"])`).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label') ?? node.textContent.trim()))
  const hero = 'Tối nay, nghe gì?'
  const expected = [hero, SHORTCUTS, PERSONAL, ALBUMS, LOVED, ARTISTS, PLAYLISTS, GENRES]
  assert.deepEqual({
    greetsByName: await page.getByTestId('home-hero').getByText(`Chào ${users.A.display_name}!`, { exact: true }).isVisible(),
    order: order.filter(text => expected.includes(text)),
  }, { greetsByName: true, order: expected })
})

test('PA5-TC-020-001-03 Về trang chủ từ điều hướng chính khi đang phát', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await app.goto('/charts')
  await page.locator('#page-content').getByRole('button', { name: `Play ${titleOf(T(2))}` }).first().click()
  const before = await app.playing(T(2))
  const queue = (await app.storedQueue()).ids
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Trang chủ' }).click()
  await sectionsReady(app)
  assert.equal(pathOf(app), '/')
  const onHome = await keepsPlaying(app, before)
  assert.equal(onHome.volume, before.volume)
  assert.deepEqual((await app.storedQueue()).ids, queue)
  await app.expandButton(T(2)).first().waitFor()
})

test('PA5-TC-020-001-04 Xem tất cả từ từng mục', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  // More artists than the preview shows, so that the section offers its full destination (021-FR-005).
  state.override = async ({ path, json }) => {
    if (path !== '/artists/featured') return false
    await json({ total: 9, items: Array.from({ length: 5 }, (_, i) => ({ id: String(20 + i), name: i ? `Nghệ sĩ ${i}` : 'Khách Mời', is_public: true, play_count: 9 - i })) })
    return true
  }
  await home(app)
  await songPlay(app.section(POPULAR), T(1)).click()
  let before = await app.playing(T(1))
  for (const [title, action, url, heading] of [
    [POPULAR, 'Xem tất cả', '/explore', 'Khám phá âm nhạc'],
    [ALBUMS, 'Khám phá thêm', '/albums/new', ALBUMS],
    [LOVED, 'Bảng xếp hạng', '/charts', 'Top bài hát AuraTune'],
    [PLAYLISTS, 'Khám phá thêm', '/playlists/for-you', PLAYLISTS],
    [GENRES, 'Tất cả thể loại', '/genres', 'Tất cả thể loại'],
  ]) {
    await app.section(title).getByRole('link', { name: action, exact: true }).click()
    await page.waitForURL(app.origin + url)
    await page.getByRole('heading', { level: 1, name: heading, exact: true }).waitFor()
    before = await keepsPlaying(app, before)
    await page.goBack()
    await sectionsReady(app)
  }
  // Checked by content, not by address: the destination must list artists.
  await app.section(ARTISTS).getByRole('link', { name: 'Xem thêm', exact: true }).click()
  await page.waitForURL(url => url.pathname !== '/')
  await keepsPlaying(app, before)
  await page.locator('#page-content a[href^="/artist/"]').first().waitFor()
  await page.waitForFunction(() => {
    const heading = [...document.querySelectorAll('#page-content h2')].find(node => node.textContent === 'Top nghệ sĩ AuraTune')
    const box = document.getElementById('page-content').getBoundingClientRect()
    const { top, bottom } = heading.getBoundingClientRect()
    return top >= box.top && bottom <= box.bottom // the list is short here, so it cannot reach the top
  })
})

test('PA5-TC-020-001-05 Khách bấm lối tắt cá nhân', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  state.liked.A = [T(9)]
  await home(app)
  await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link', { name: LIKED }).click()
  await page.waitForURL(url => url.pathname === '/login' && url.searchParams.get('next') === '/playlist/liked')
  await page.locator('main input[type="email"]').fill(users.A.email)
  await page.locator('main input[type="password"]').fill('Fixture-Only-1!')
  await page.locator('main button[type="submit"]').click()
  await page.waitForURL(app.origin + '/playlist/liked')
  await page.getByRole('heading', { level: 1, name: LIKED }).waitFor()
  await page.locator('#page-content').getByRole('button', { name: titleOf(T(9)), exact: true }).waitFor()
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
      return { page: document.documentElement.scrollWidth, main: main.scrollWidth - main.clientWidth, width: innerWidth, outside: outside.map(node => node.textContent.trim() || node.getAttribute('aria-label')) }
    })
    assert.deepEqual(layout, { page: width, main: 0, width, outside: [] }, `no sideways scrolling at ${width}px`)

    await songPlay(app.section(POPULAR), T(1)).tap()
    await app.playing(T(1))
    const albumPlay = page.getByRole('button', { name: 'Phát album Album Q' })
    assert.equal(await albumPlay.evaluate(node => getComputedStyle(node).opacity), '1', 'a touch screen shows the play button without hover')
    await albumPlay.tap()
    await app.playing(T(4))
    await page.getByRole('button', { name: 'Phát playlist Tuyển tập Một' }).tap()
    await app.playing(T(8))
    assert.equal(pathOf(app), '/')
    await page.getByRole('link', { name: 'Xem album Album P' }).tap()
    await page.waitForURL(app.origin + `/album/${albums.P.album_id}`)
    await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Trang chủ' }).tap()
    await sectionsReady(app)
    await app.playing(T(8))
    await page.context().close()
  }
})

test('PA5-TC-020-001-07 Một nguồn dữ liệu rỗng', async (t) => {
  const app = await openApp(t)
  for (const { path, title, empty } of sources.filter(source => source.empty)) {
    app.state.override = async (call) => { if (call.path !== path) return false; await call.json({ total: 0, items: [] }); return true }
    await app.goto('/')
    await app.section(title).getByText(empty, { exact: true }).waitFor()
    await sectionsReady(app, path)
    assert.equal(await app.section(title).getByRole('alert').count(), 0, 'an empty source is not an error')
    assert.equal(await app.page.locator('#page-content').getByText(/^Chưa có/).count(), 1, 'only this section is empty')
  }
  // Without public playlists the last section offers mixes from the catalog instead of a blank block.
  app.state.override = null
  app.state.playlists = []
  await app.goto('/')
  await sectionsReady(app, '/playlists')
  const mixes = app.section(PLAYLISTS).locator('article')
  await mixes.first().waitFor()
  assert.equal(await mixes.count(), 5)
})

test('PA5-TC-020-001-08 Một mục tải lỗi', async (t) => {
  const app = await openApp(t)
  const { state } = app
  for (const source of sources) {
    let failing = true
    state.override = async (call) => { if (!failing || call.path !== source.path) return false; await call.json(null, 503); return true }
    await app.goto('/')
    const section = app.section(source.title)
    await section.getByRole('alert').getByText(source.error, { exact: true }).waitFor()
    await sectionsReady(app, source.path)
    assert.equal(await app.page.locator('#page-content').getByRole('alert').count(), 1, 'the failure stays in its own section')
    assert.equal(await source.item(app).count(), 0)

    failing = false
    const sent = state.calls.length
    await section.getByRole('button', { name: 'Thử lại' }).click()
    await source.item(app).waitFor()
    assert.equal(await section.getByRole('alert').count(), 0)
    assert.deepEqual(state.calls.slice(sent).map(call => call.path), [source.path], 'only the failed section loads again')
  }
})

test('PA5-TC-020-001-09 Tất cả nguồn tải lỗi', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  let failing = true
  const all = ['/songs', ...sources.map(source => source.path)]
  state.override = async (call) => { if (!failing || !all.includes(call.path)) return false; await call.json(null, 503); return true }
  await app.goto('/')
  const alert = page.locator('#page-content').getByRole('alert')
  await alert.getByText('Không tải được nội dung trang chủ. Kiểm tra kết nối rồi thử lại.').waitFor()
  assert.equal(await alert.count(), 1, 'one message for the whole page')

  // Still down: the message comes back and offers another try.
  const sent = state.calls.length
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  while (new Set(state.calls.slice(sent).map(call => call.path)).size < all.length) await page.waitForTimeout(50)
  await alert.getByText('Không tải được nội dung trang chủ').waitFor()

  failing = false
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await sectionsReady(app)
  await alert.waitFor({ state: 'detached' })
  await songPlay(app.section(POPULAR), T(2)).click()
  await app.playing(T(2))
})

test('PA5-TC-020-001-10 Đổi tài khoản trong lúc tải', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  const history = holdFor(t, state, 'A', '/users/me/history')
  const recommended = holdFor(t, state, 'A', '/recommendations/personalized')
  await app.goto('/')
  await app.signedIn('A')
  await Promise.all([history.started, recommended.started])
  await app.logout('A')
  await app.login('B')
  assert.deepEqual(await cards(app, PERSONAL), names([T(20), T(21)]))

  const late = page.waitForResponse(response => response.url().includes('/users/me/history'))
  await Promise.all([history.release(), recommended.release(), late])
  await page.waitForTimeout(700) // a late answer must have no effect, so there is nothing to wait for
  await absent(app, RECENT)
  assert.deepEqual(await cards(app, PERSONAL), names([T(20), T(21)]))
  assert.deepEqual(await shortcuts(app), guestShortcuts)
  assert.ok(!(await page.locator('body').innerText()).includes(users.A.display_name))
})

// ---------- UC-020-002 ----------

test('PA5-TC-020-002-01 Gợi ý của listener có lịch sử', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { state } = app
  state.recommended.A = [T(14), X, T(10), T(12), T(11), T(15), T(13)]
  await home(app)
  assert.deepEqual(await cards(app, PERSONAL), names([T(14), T(10), T(12), T(11), T(15)]))
  const [call] = app.requests('/recommendations/personalized')
  assert.equal(call.who, 'A')
  assert.deepEqual(call.query, { type: 'song', limit: '5' })
  assert.ok(!(await app.page.locator('#page-content').innerText()).includes(titleOf(X)))
})

test('PA5-TC-020-002-02 Nút Play trên thẻ gợi ý', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await home(app)
  const play = songPlay(app.section(PERSONAL), T(12))
  const scroller = page.locator('#page-content')
  await scroller.evaluate((node) => { node.scrollTop = 260 })
  await play.scrollIntoViewIfNeeded()
  await play.hover()
  const top = await scroller.evaluate(node => node.scrollTop)
  assert.ok(top > 0)
  await play.click()
  await app.playing(T(12))
  assert.equal(page.url(), app.origin + '/')
  assert.equal(await scroller.evaluate(node => node.scrollTop), top)
  await app.expandButton(T(12)).first().waitFor()
  assert.equal(await app.minimize.isVisible(), false, 'the full-screen player stays closed')

  await app.section(PERSONAL).getByRole('button', { name: `Tạm dừng bài hát ${titleOf(T(12))}` }).click()
  await app.stopped()
})

test('PA5-TC-020-002-03 Ảnh và tiêu đề mở chi tiết, khác nút Play', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  await home(app)
  for (const open of [page.getByRole('link', { name: 'Xem playlist Tuyển tập Một' }), app.section(PLAYLISTS).getByRole('link', { name: 'Tuyển tập Một', exact: true })]) {
    await open.click({ position: { x: 12, y: 8 } })
    await page.waitForURL(app.origin + '/playlist/71')
    await page.getByRole('heading', { level: 1, name: 'Tuyển tập Một' }).waitFor()
    assert.deepEqual(state.calls.filter(call => call.path.endsWith('/stream')), [], 'opening a card starts no audio')
    await page.goBack()
    await sectionsReady(app)
  }
  // A song has no page of its own: its details are the full-screen player.
  const card = app.section(PERSONAL).locator('article').filter({ hasText: titleOf(T(11)) })
  await card.scrollIntoViewIfNeeded()
  const box = await card.locator('.artwork-card-frame').boundingBox()
  await page.mouse.click(box.x + box.width / 3, box.y + box.height / 3)
  await app.full.getByRole('heading', { name: titleOf(T(11)) }).first().waitFor()
  await app.playing(T(11))
  await app.minimize.click()
  await app.section(PERSONAL).getByRole('button', { name: titleOf(T(13)), exact: true }).click()
  await app.full.getByRole('heading', { name: titleOf(T(13)) }).first().waitFor()
  await app.playing(T(13))
})

test('PA5-TC-020-002-04 Khách xem gợi ý', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  await home(app)
  const shown = await app.section(PLAYLISTS).getByRole('link', { name: /^Xem playlist / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
  assert.deepEqual(shown, ['Một', 'Dài', 'Lẫn', 'Ẩn'].map(name => `Xem playlist Tuyển tập ${name}`))
  await absent(app, PERSONAL)
  await absent(app, RECENT)
  assert.deepEqual(app.requests('/recommendations/personalized'), [])
  await page.getByRole('button', { name: 'Phát playlist Tuyển tập Một' }).click()
  await app.playing(T(8))
  assert.deepEqual((await app.storedQueue()).ids, [T(8), T(9)])
  await page.getByRole('link', { name: 'Xem playlist Tuyển tập Một' }).click({ position: { x: 12, y: 12 } })
  await page.getByRole('heading', { level: 1, name: 'Tuyển tập Một' }).waitFor()
  await page.locator('#page-content').getByRole('button', { name: titleOf(T(9)), exact: true }).waitFor()
  assert.equal(state.who, null)
  assert.equal(pathOf(app), '/playlist/71')
})

test('PA5-TC-020-002-05 Chọn Khám phá khi đang phát', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await home(app)
  await songPlay(app.section(PERSONAL), T(10)).click()
  let before = await app.playing(T(10))
  for (const link of [app.section(PERSONAL).getByRole('link', { name: 'Xem tất cả' }), page.getByTestId('home-hero').getByRole('link', { name: 'Khám phá' })]) {
    await link.click()
    await page.waitForURL(app.origin + '/explore')
    await page.getByRole('heading', { level: 1, name: 'Khám phá âm nhạc' }).waitFor()
    before = await keepsPlaying(app, before)
    await page.goBack()
    await sectionsReady(app)
  }
})

test('PA5-TC-020-002-06 Playlist vượt giới hạn hàng chờ', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  // The hidden song comes first: the limit counts available songs only.
  const long = state.playlists[1]
  long.trackIds = [X, ...long.trackIds]
  long.songs = [state.songs.find(song => song.song_id === X), ...long.songs]
  await home(app)
  await page.getByRole('button', { name: 'Phát playlist Tuyển tập Dài' }).click()
  await page.getByRole('status').filter({ hasText: 'tối đa 50 bài' }).waitFor()
  await app.playing(T(1))
  assert.deepEqual((await app.storedQueue()).ids, Array.from({ length: 50 }, (_, i) => T(i + 1)))
  await app.footer.getByRole('button', { name: /danh sách chờ/i }).first().click()
  await app.queuePanel.getByText('50/50 bài').waitFor()
  await app.queuePanel.getByText('Tiếp theo · 49').waitFor()
  assert.equal(await app.queuePanel.getByText(titleOf(T(50)), { exact: true }).count(), 1)
  assert.equal(await app.queuePanel.getByText(titleOf(T(51)), { exact: true }).count(), 0)
})

test('PA5-TC-020-002-07 Playlist có bài bị ẩn', async (t) => {
  const app = await openApp(t)
  await home(app)
  await app.page.getByRole('button', { name: 'Phát playlist Tuyển tập Lẫn' }).click()
  await app.playing(T(6))
  assert.deepEqual((await app.storedQueue()).ids, [T(6), T(7)])
  await app.nearEnd()
  await app.playing(T(7))
  assert.deepEqual(app.requests(`/songs/${X}/stream`), [], 'the hidden song is never requested')
})

test('PA5-TC-020-002-08 Playlist không có bài phát được', async (t) => {
  const app = await openApp(t)
  const { page } = app
  await home(app)
  await page.getByRole('button', { name: 'Phát playlist Tuyển tập Một' }).click()
  const before = await app.playing(T(8))
  await page.getByRole('button', { name: 'Phát playlist Tuyển tập Ẩn' }).click()
  await page.getByRole('status').filter({ hasText: 'Playlist “Tuyển tập Ẩn” chưa có bài nào phát được.' }).waitFor()
  await keepsPlaying(app, before)
  assert.deepEqual((await app.storedQueue()).ids, [T(8), T(9)])
  assert.deepEqual(app.requests(`/songs/${X}/stream`), [])
})

test('PA5-TC-020-002-09 Dịch vụ gợi ý lỗi', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  const popular = [T(2), T(1), T(30), T(31)]
  const outages = {
    // What the backend answers when only the AI service is down (recommendationService.js).
    degraded: ({ json }) => json({ user_id: users.A.id, is_fallback: true, fallback_reason: 'AI_SERVICE_UNAVAILABLE', message: 'Hiển thị nội dung thịnh hành do hệ thống gợi ý đang bảo trì',
      items: popular.map(id => ({ id, target_id: id, type: 'song', title: titleOf(id), subtitle: 'Nghệ sĩ Mẫu', image_url: null })) }),
    status503: ({ json }) => json(null, 503),
    network: ({ route }) => route.abort(),
  }
  const seen = {}
  for (const [kind, answer] of Object.entries(outages)) {
    state.override = async (call) => { if (call.path !== '/recommendations/personalized') return false; await answer(call); return true }
    await home(app)
    await app.signedIn('A')
    const feed = page.getByTestId('recommendation-feed')
    await feed.waitFor()
    await page.waitForTimeout(500) // time for a notice that comes after the cards
    const section = page.locator('#page-content section').filter({ has: feed })
    seen[kind] = {
      title: await section.getByRole('heading').first().innerText(),
      popularSongs: (await feed.getByRole('button', { name: /^Phát ngay bài hát / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').slice('Phát ngay bài hát '.length)))).slice(0, 4),
      notice: await section.getByRole('status').count() > 0,
    }
  }
  // EF-01: popular content plays. A song starts itself; a playlist starts its first song and becomes the queue.
  await songPlay(page.getByTestId('recommendation-feed'), T(1)).click()
  await app.playing(T(1))
  await page.getByRole('button', { name: 'Phát playlist Tuyển tập Một' }).click()
  await app.playing(T(8))
  assert.deepEqual((await app.storedQueue()).ids, [T(8), T(9)])
  // Once the service is back, a reload brings the recommendations back.
  state.override = null
  await home(app)
  assert.deepEqual(await cards(app, PERSONAL), names([T(10), T(11), T(12), T(13), T(14)]))

  const expected = { title: POPULAR, popularSongs: names(popular), notice: true }
  assert.deepEqual(seen, { degraded: expected, status503: expected, network: expected })
})

test('PA5-TC-020-002-10 Phản hồi gợi ý đến chậm', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  const release = state.hold('/recommendations/personalized')
  await home(app)
  await release.started
  const loading = app.section(PERSONAL).getByTestId('recommendation-feed-loading')
  await loading.waitFor()
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  await page.getByRole('button', { name: 'Phát album Album Q' }).click()
  const before = await app.playing(T(4))
  await app.section(ALBUMS).getByRole('link', { name: 'Khám phá thêm' }).click()
  await page.waitForURL(app.origin + '/albums/new')
  await page.goBack()
  await sectionsReady(app)
  await loading.waitFor()
  release()
  assert.deepEqual(await cards(app, PERSONAL), names([T(10), T(11), T(12), T(13), T(14)]))
  assert.equal(await loading.count(), 0)
  await keepsPlaying(app, before)
})

// ---------- UC-020-003 ----------

test('PA5-TC-020-003-01 Bốn bài gần đây khác nhau', async (t) => {
  const app = await openApp(t, { who: 'A' })
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  assert.ok(app.requests('/users/me/history').every(call => call.who === 'A'))
  assert.deepEqual(await shortcuts(app), [LIKED], 'recent songs replace the playlist shortcuts')
})

test('PA5-TC-020-003-02 Phát một bài gần đây', async (t) => {
  const app = await openApp(t, { who: 'A' })
  await home(app)
  await songPlay(app.section(RECENT), T(3)).click()
  await app.playing(T(3))
  assert.equal(pathOf(app), '/')
  assert.deepEqual((await app.storedQueue()).ids, [T(3), T(4)])
  await app.nearEnd()
  await app.playing(T(4))
  // The title starts the song in one step as well, with the whole recent list as its queue.
  await app.section(RECENT).getByRole('button', { name: titleOf(T(2)), exact: true }).click()
  await app.playing(T(2))
  assert.deepEqual((await app.storedQueue()).ids, [T(2), T(1), T(3), T(4)])

  // A first visit: T1 is already in the idle player because it is the first song of the catalog.
  const fresh = await openApp(t, { who: 'A' })
  await home(fresh)
  await songPlay(fresh.section(RECENT), T(1)).click()
  await fresh.playing(T(1))
  assert.deepEqual((await fresh.storedQueue()).ids, [T(1), T(3), T(4)], 'the recent list is the queue')
})

test('PA5-TC-020-003-03 Khách không thấy lịch sử của A', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  await home(app)
  await cards(app, RECENT)
  await app.logout('A')
  for (const reload of [false, true]) { // in the same tab, then in a new guest load
    const sent = state.calls.length
    if (reload) await home(app)
    await absent(app, RECENT)
    await absent(app, PERSONAL)
    assert.deepEqual(await shortcuts(app), guestShortcuts)
    assert.deepEqual(state.calls.slice(sent).filter(call => call.path.startsWith('/users/me/history')), [])
  }
  await page.getByRole('navigation', { name: SHORTCUTS }).getByRole('link', { name: 'Tuyển tập Một' }).click()
  await page.waitForURL(app.origin + '/playlist/71')
  await page.getByRole('heading', { level: 1, name: 'Tuyển tập Một' }).waitFor()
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
    assert.deepEqual(await cards(app, PERSONAL), names([T(20), T(21)]))
    await absent(app, RECENT)
    assert.deepEqual(await shortcuts(app), guestShortcuts)
  }
  assert.ok(app.requests('/users/me/history').some(call => call.who === 'B'))
})

test('PA5-TC-020-003-05 Xem lịch sử đầy đủ', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await home(app)
  await app.section(RECENT).getByRole('link', { name: 'Xem lịch sử' }).click()
  await page.waitForURL(app.origin + '/history')
  await page.getByRole('heading', { level: 1, name: 'Lịch sử nghe & Thống kê' }).waitFor()
  const rows = page.getByRole('button', { name: /^Xóa lượt nghe / })
  await rows.first().waitFor()
  const shown = await rows.evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').slice('Xóa lượt nghe '.length)))
  // T5 and the repeated T2 are in the full history but not in the preview.
  assert.deepEqual(shown.filter(title => title !== titleOf(X)), names([T(2), T(1), T(2), T(3), T(4), T(5)]))
})

test('PA5-TC-020-003-06 Nghe bài mới rồi quay lại, sau đó xóa lịch sử', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  await home(app)
  const saved = page.waitForResponse(response => response.url().endsWith('/users/me/history') && response.request().method() === 'POST', { timeout: 60_000 })
  await app.section(LOVED).getByRole('button', { name: `Play ${titleOf(T(30))}` }).last().click()
  await app.minimize.click()
  await page.waitForFunction(() => window.pa5Audio.currentTime > 20, null, { timeout: 40_000 })
  assert.deepEqual(app.requests('/users/me/history', 'POST'), [], 'a listen shorter than 30 seconds is not recorded')
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  await saved
  const [record, ...more] = app.requests('/users/me/history', 'POST')
  assert.equal(record.body.songId, T(30))
  assert.ok(record.body.listenedSeconds >= 30, `${record.body.listenedSeconds} s`)
  assert.deepEqual(more, [])
  await app.route('/charts')
  await page.getByRole('heading', { name: 'Top bài hát AuraTune' }).waitFor()
  await app.route('/')
  await sectionsReady(app)
  assert.deepEqual(await cards(app, RECENT), names([T(30), T(2), T(1), T(3)]))
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(30), T(2), T(1), T(3)]))

  // T039: after the history is cleared, Home goes back to its empty state.
  await app.section(RECENT).getByRole('link', { name: 'Xem lịch sử' }).click()
  await page.getByRole('button', { name: 'Xóa lịch sử' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa', exact: true }).click()
  await page.getByText('Chưa có đủ dữ liệu để phân tích').waitFor()
  assert.deepEqual(state.history.A, [])
  await app.route('/')
  for (const reload of [false, true]) {
    if (reload) await home(app)
    await sectionsReady(app)
    await cards(app, PERSONAL)
    await absent(app, RECENT)
    assert.deepEqual(await shortcuts(app), guestShortcuts)
  }
})

test('PA5-TC-020-003-07 Bài trong lịch sử bị ẩn', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { state } = app
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  // Now T2 is hidden as well: T5 takes the free place.
  state.songs.find(song => song.song_id === T(2)).is_active = false
  await app.goto('/')
  assert.deepEqual(await cards(app, RECENT), names([T(1), T(3), T(4), T(5)]))
  // Nothing is left to take the place of T1.
  state.songs.find(song => song.song_id === T(1)).is_active = false
  await app.goto('/')
  assert.deepEqual(await cards(app, RECENT), names([T(3), T(4), T(5)]))
})

test('PA5-TC-020-003-08 API lịch sử lỗi', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  state.fail.add('/users/me/history')
  await home(app)
  // The short notice leaves after 3.2 s; the section keeps saying so and offers a retry.
  await page.getByRole('status').filter({ hasText: 'Dịch vụ thử đang lỗi.' }).first().waitFor()
  await page.getByText('Dịch vụ thử đang lỗi.').first().waitFor({ state: 'detached' })
  const recent = app.section(RECENT)
  const failed = recent.getByRole('alert').filter({ hasText: 'Không tải được lịch sử nghe gần đây.' })
  await failed.waitFor()
  assert.deepEqual(await shortcuts(app), guestShortcuts)
  assert.deepEqual(await cards(app, PERSONAL), names([T(10), T(11), T(12), T(13), T(14)]))
  await page.getByRole('button', { name: 'Phát album Album Q' }).click()
  await app.playing(T(4))

  const retry = failed.getByRole('button', { name: 'Thử lại' })
  const reads = () => app.requests('/users/me/history').length
  const before = reads()
  await retry.click()
  await page.waitForFunction(() => document.body.innerText.includes('Dịch vụ thử đang lỗi.'))
  assert.equal(reads(), before + 1)
  await failed.waitFor()
  state.fail.delete('/users/me/history')
  await retry.click()
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  assert.equal(await failed.count(), 0)
  assert.deepEqual(await shortcuts(app), [LIKED], 'the suggested playlists leave when the history is back')
  await app.playing(T(4))

  // The error belongs to A: a guest does not see it.
  state.fail.add('/users/me/history')
  await page.reload()
  await failed.waitFor()
  await app.logout('A')
  await absent(app, RECENT)
})

test('PA5-TC-020-003-09 Phiên hết hạn trong lúc tải', async (t) => {
  for (const pending of ['/users/me/history', '/recommendations/personalized']) {
    const app = await openApp(t, { who: 'A' })
    const { page, state } = app
    let expired = false
    state.override = async ({ path, who, json, route }) => {
      if (!expired || !(who || path === '/auth/refresh')) return false
      await (path === '/auth/refresh' ? route.fulfill({ json: { status: 'error' } }) : json(null, 401))
      return true
    }
    const release = state.hold(pending)
    await home(app)
    await app.signedIn('A')
    await release.started
    if (pending !== '/users/me/history') await cards(app, RECENT) // private data is already on the page
    expired = true
    release()
    await page.getByRole('button', { name: 'Đăng nhập', exact: true }).waitFor()
    await page.waitForTimeout(500)
    await absent(app, RECENT)
    await absent(app, PERSONAL)
    await app.section(POPULAR).waitFor()
    assert.deepEqual(await shortcuts(app), guestShortcuts)
    const text = await page.locator('body').innerText()
    for (const secret of [users.A.display_name, users.A.email, titleOf(T(10)), titleOf(T(5))]) assert.equal(text.split('\n').includes(secret), false, `${secret} is gone`)
    assert.equal(pathOf(app), '/')
  }
})

test('PA5-TC-020-003-10 Đổi từ A sang B', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { state } = app
  state.history.B = [T(21), T(20), T(21)].map((song_id, i) => ({ id: String(700 + i), song_id, played_at: new Date(Date.now() - (i + 1) * 3_600_000).toISOString(), listened_duration: 60 }))
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(2), T(1), T(3), T(4)]))
  await app.logout('A')
  await app.login('B')
  assert.deepEqual(await cards(app, RECENT), names([T(21), T(20)]))
  await home(app)
  assert.deepEqual(await cards(app, RECENT), names([T(21), T(20)]))
  await songPlay(app.section(RECENT), T(21)).click()
  await app.playing(T(21))
  assert.deepEqual((await app.storedQueue()).ids, [T(21), T(20)])
})
