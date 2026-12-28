// PA5 (Group 10): UC-040-004 shuffle and repeat, UC-040-006 mini player and full player.
// Cases: docs/test/pa5/cases/huy.md. All API answers come from the fixture.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { T, X, openApp, titleOf, users } from './fixtures/pa5Listener.js'

const FIVE = [T(1), T(2), T(3), T(4), T(5)]
const titles = ids => ids.map(titleOf)
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const pressed = (scope, name) => button(scope, name).getAttribute('aria-pressed')
const streams = app => app.state.calls.filter(call => call.path.endsWith('/stream')).length
const near = (actual, wanted, slack, what) => assert.ok(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, expected ${wanted} ± ${slack}`)
const clock = text => { const [minutes, seconds] = text.trim().split(':').map(Number); return minutes * 60 + seconds }

/** The full player's queue tab as the listener reads it: the current title, then the upcoming ones. */
async function shownQueue({ full }) {
  await full.getByRole('tab', { name: 'Danh sách chờ' }).click()
  const panel = full.getByRole('tabpanel', { name: 'Danh sách chờ' })
  const current = await panel.getByText('Đang phát', { exact: true }).locator('xpath=following-sibling::div[1]//p[1]').innerText()
  const upcoming = await panel.locator('ol > li').evaluateAll(rows => rows.map(row => row.querySelector('p').textContent))
  return [current, ...upcoming]
}

/** UC-040-004: the first id plays in the full player, which the bottom Play button opens. */
async function listen(t, ids = FIVE, { path = '/charts', extra, ...options } = {}) {
  const app = await openApp(t, options)
  await app.seedQueue(ids, extra)
  await app.goto(path)
  await app.footer.getByText(titleOf(ids[0]), { exact: true }).waitFor()
  await button(app.footer, 'Phát').click()
  await button(app.full, 'Tạm dừng').waitFor()
  await app.playing(ids[0])
  return app
}

const setRepeat = async ({ full }, mode) => {
  for (const label of ['Bật lặp lại', 'Lặp lại danh sách'].slice(0, { all: 1, one: 2 }[mode])) await button(full, label).click()
  await button(full, { all: 'Lặp lại danh sách', one: 'Lặp lại một bài' }[mode]).waitFor()
}

/** Let the song reach its natural end; resolves after the browser fired `ended`. */
async function finish({ page, nearEnd }) {
  const ended = page.evaluate(() => new Promise(resolve => window.pa5Audio.addEventListener('ended', () => resolve(window.pa5Audio.currentTime), { once: true })))
  await nearEnd()
  assert.ok(await ended > 119, 'the song was heard to its end')
}

/** Without a pin, shuffle then always takes the last candidate, so a wrong pick shows. */
const pickLast = page => page.evaluate(() => { Math.random = () => 0.999 })

/** Mark the audio element and note every event that a listener would hear as an interruption. */
const mark = page => page.evaluate(() => {
  window.marked = { audio: window.pa5Audio, players: window.pa5Audios.length, src: window.pa5Audio.currentSrc, time: window.pa5Audio.currentTime, breaks: [] }
  for (const type of ['pause', 'emptied', 'seeking', 'ended']) window.pa5Audio.addEventListener(type, () => window.marked.breaks.push(type))
})
async function uninterrupted({ page }) {
  const now = await page.evaluate(() => {
    const { audio, players, src, time, breaks } = window.marked
    return { sameElement: audio === window.pa5Audio, newPlayers: window.pa5Audios.length - players, sameSource: audio.currentSrc === src, forward: audio.currentTime > time, paused: audio.paused, breaks }
  })
  assert.deepEqual(now, { sameElement: true, newPlayers: 0, sameSource: true, forward: true, paused: false, breaks: [] })
}

const scrollTop = page => page.locator('#page-content').evaluate(node => Math.round(node.scrollTop))
const focused = page => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.tagName)

/** UC-040-006: a scrolled album page, T1 playing in the bar and T2 next. */
async function onAlbum(t, options = {}) {
  const app = await openApp(t, options)
  await app.seedQueue([T(1), T(2)])
  await app.goto('/album/32')
  await button(app.page, 'Phát album').click()
  await app.playing(T(1))
  await app.page.locator('#page-content').evaluate((node) => { node.scrollTop = 700 })
  await app.page.waitForFunction(() => document.getElementById('page-content').scrollTop === 700)
  await mark(app.page)
  app.url = app.page.url()
  return app
}
async function backOnAlbum(app) {
  await app.minimize.waitFor({ state: 'hidden' })
  assert.equal(app.page.url(), app.url)
  assert.equal(await scrollTop(app.page), 700)
}

// ---------- UC-040-004 ----------

test('PA5-TC-040-004-01 bật shuffle giữ bài và thứ tự, lượt sau chọn bài khác', async (t) => {
  const app = await listen(t)
  const { page, full, footer } = app
  assert.deepEqual(await shownQueue(app), titles(FIVE))
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'false')
  await mark(page)
  const loaded = streams(app)
  await button(full, 'Phát ngẫu nhiên').click()
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'true')
  assert.deepEqual(await shownQueue(app), titles(FIVE))
  await app.playing(T(1))
  await uninterrupted(app)
  assert.equal(streams(app), loaded, 'the song was not loaded again')
  await app.minimize.click()
  assert.equal(await pressed(footer, 'Phát ngẫu nhiên'), 'true')

  // Next, with the real random source: never the song that was playing, always one of the queue.
  let current = T(1)
  for (let turn = 0; turn < 4; turn++) {
    await button(footer, 'Bài tiếp theo').click()
    await page.waitForFunction(id => !window.pa5Audio.currentSrc.includes(`/songs/${id}/`) && window.pa5Audio.currentTime > 0, current)
    const { id } = await app.audio()
    assert.ok(FIVE.includes(id) && id !== current, `${current} -> ${id}`)
    current = id
  }
  // A controlled random value reaches the end of the queue, which queue order would not.
  await pickLast(page)
  if (current === T(5)) { await button(footer, 'Bài tiếp theo').click(); await app.playing(T(4)); current = T(4) }
  await button(footer, 'Bài tiếp theo').click()
  await app.playing(T(5))
  await finish(app)
  await app.playing(T(4)) // a natural end follows shuffle too
})

test('PA5-TC-040-004-02 tắt shuffle rồi Next theo thứ tự', async (t) => {
  const app = await listen(t)
  const { page, full } = app
  await pickLast(page)
  await button(full, 'Phát ngẫu nhiên').click()
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'true')
  await button(full, 'Phát ngẫu nhiên').click()
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'false')
  assert.deepEqual(await shownQueue(app), titles(FIVE))
  await app.playing(T(1))
  await button(full, 'Bài tiếp theo').click()
  await app.playing(T(2))
  assert.deepEqual(await shownQueue(app), titles(FIVE.slice(1)))
  await finish(app)
  await app.playing(T(3))
  assert.deepEqual(await shownQueue(app), titles(FIVE.slice(2)))
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'false')
})

test('PA5-TC-040-004-03 chế độ lặp luân phiên ở hai giao diện', async (t) => {
  const app = await listen(t)
  const { page, full, footer } = app
  await mark(page)
  const control = async (scope) => {
    const repeat = scope.getByRole('button', { name: /lặp lại/i })
    return { label: await repeat.getAttribute('aria-label'), pressed: await repeat.getAttribute('aria-pressed'), icon: await repeat.locator('svg').getAttribute('data-aura-icon') }
  }
  const seen = { full: [], bar: [] }
  // Off -> All -> One -> Off, pressed in turn in the full player and in the bar.
  for (const turn of ['start', 'full', 'bar', 'full']) {
    if (turn === 'bar') await footer.getByRole('button', { name: /lặp lại/i }).click()
    if (!await app.minimize.isVisible()) await button(footer, 'Mở rộng trình phát').click()
    await app.minimize.waitFor()
    if (turn === 'full') await full.getByRole('button', { name: /lặp lại/i }).click()
    seen.full.push(await control(full))
    await app.minimize.click()
    await button(footer, 'Mở rộng trình phát').waitFor()
    seen.bar.push(await control(footer))
  }
  await app.playing(T(1))
  await uninterrupted(app)
  const state = ({ pressed, icon }) => `${icon} ${pressed}`
  const wanted = ['repeat false', 'repeat true', 'repeatOne true', 'repeat false']
  assert.deepEqual(seen.full.map(state), wanted)
  assert.deepEqual(seen.bar.map(state), wanted)
  assert.deepEqual(seen.full.map(row => row.label), ['Bật lặp lại', 'Lặp lại danh sách', 'Lặp lại một bài', 'Bật lặp lại'])
  // All and One are both "pressed", so only the label tells them apart for a screen reader.
  assert.notEqual(seen.bar[1].label, seen.bar[2].label, 'the bar names Repeat All and Repeat One differently')
})

test('PA5-TC-040-004-04 Repeat One phát lại khi bài kết thúc', async (t) => {
  const app = await listen(t)
  await setRepeat(app, 'one')
  for (let turn = 0; turn < 2; turn++) {
    await finish(app)
    assert.ok((await app.playing(T(1))).time < 20, 'the song restarted from the beginning')
  }
  assert.deepEqual(await shownQueue(app), titles(FIVE))
  assert.equal(await pressed(app.full, 'Lặp lại một bài'), 'true')
})

test('PA5-TC-040-004-05 Next thủ công trong Repeat One', async (t) => {
  const app = await listen(t)
  await setRepeat(app, 'one')
  await button(app.full, 'Bài tiếp theo').click()
  await app.playing(T(2))
  assert.deepEqual(await shownQueue(app), titles(FIVE.slice(1)))
  assert.equal(await pressed(app.full, 'Lặp lại một bài'), 'true')
  await finish(app) // the mode still holds: a natural end repeats T2
  assert.ok((await app.playing(T(2))).time < 20)
})

test('PA5-TC-040-004-06 Repeat All quay về bài đầu hợp lệ', async (t) => {
  const app = await listen(t, [T(1), T(2), T(3)])
  const { full, state } = app
  const toLast = async (from) => {
    for (const id of from) { await button(full, 'Bài tiếp theo').click(); await app.playing(id) }
  }
  await setRepeat(app, 'all')
  await toLast([T(2), T(3)])
  assert.deepEqual(await shownQueue(app), titles([T(3)]))
  await finish(app)
  assert.ok((await app.playing(T(1))).time < 20)
  assert.deepEqual(await shownQueue(app), titles([T(1), T(2), T(3)]))
  // "Hợp lệ": T1 is hidden meanwhile, so the next round starts with T2.
  await toLast([T(2), T(3)])
  state.songs.find(row => row.song_id === T(1)).is_active = false
  await finish(app)
  await app.playing(T(2))
})

test('PA5-TC-040-004-07 Repeat One ưu tiên hơn shuffle', async (t) => {
  const app = await listen(t)
  await pickLast(app.page)
  await button(app.full, 'Phát ngẫu nhiên').click()
  await setRepeat(app, 'one')
  await finish(app)
  assert.ok((await app.playing(T(1))).time < 20)
  assert.equal(await pressed(app.full, 'Phát ngẫu nhiên'), 'true')
  assert.equal(await pressed(app.full, 'Lặp lại một bài'), 'true')
  await button(app.full, 'Bài tiếp theo').click()
  await app.playing(T(5)) // shuffle was really on: Next leaves the queue order
})

test('PA5-TC-040-004-08 Play Next được phát trước khi shuffle bật', async (t) => {
  const app = await listen(t, FIVE, { path: '/album/32' })
  const { page, full, footer } = app
  const playNext = async (id) => {
    await page.locator('#page-content').getByText(titleOf(id), { exact: true }).hover()
    await button(page, `Tùy chọn cho ${titleOf(id)}`).click()
    await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).click()
  }
  const order = async () => {
    await button(footer, 'Mở rộng trình phát').click()
    const shown = await shownQueue(app)
    await app.minimize.click()
    return shown
  }
  await pickLast(page)
  await button(full, 'Phát ngẫu nhiên').click()
  await app.minimize.click()
  await playNext(T(3))
  assert.deepEqual(await order(), titles([T(1), T(3), T(2), T(4), T(5)]))
  await button(footer, 'Bài tiếp theo').click()
  await app.playing(T(3))
  await playNext(T(4)) // the same rule when the song ends by itself
  await finish(app)
  await app.playing(T(4))
  await button(footer, 'Bài tiếp theo').click()
  await app.playing(T(5)) // no pin is left, so shuffle picks again
  assert.equal(await pressed(footer, 'Phát ngẫu nhiên'), 'true')
})

test('PA5-TC-040-004-09 hàng chờ một bài với Repeat One', async (t) => {
  const app = await listen(t, [T(1)])
  const { full } = app
  const count = full.getByText('1/50 bài', { exact: true })
  await setRepeat(app, 'one')
  assert.deepEqual(await shownQueue(app), titles([T(1)]))
  await count.waitFor()
  await finish(app)
  assert.ok((await app.playing(T(1))).time < 20)
  assert.deepEqual(await shownQueue(app), titles([T(1)]))
  await count.waitFor()
  assert.deepEqual((await app.storedQueue()).ids, [T(1)])
  // EF-01: with repeat off the single song stops, shuffle or not.
  await button(full, 'Lặp lại một bài').click()
  await button(full, 'Phát ngẫu nhiên').click()
  await finish(app)
  await app.stopped()
  await button(full, 'Phát').waitFor()
})

test('PA5-TC-040-004-10 ghi nhận mode sau khi tải lại', async (t) => {
  const app = await listen(t)
  const { page, full, footer } = app
  await button(full, 'Phát ngẫu nhiên').click()
  await setRepeat(app, 'one')
  await button(full, 'Tạm dừng').click()
  await app.stopped()
  const before = await app.storedQueue()
  assert.deepEqual({ ...before, elapsed: null }, { trackId: T(1), ids: FIVE, shuffle: true, repeatMode: 'one', elapsed: null })
  await page.reload()
  await app.expandButton(T(1)).waitFor()
  // Record of today's behaviour, which matches the edge cases of spec 043: the snapshot held both
  // modes, but only the song, the queue and the position come back. The new snapshot says off too.
  const repeat = footer.getByRole('button', { name: /lặp lại/i })
  assert.equal(await pressed(footer, 'Phát ngẫu nhiên'), 'false')
  assert.equal(await repeat.getAttribute('aria-pressed'), 'false')
  assert.equal(await repeat.locator('svg').getAttribute('data-aura-icon'), 'repeat')
  const { elapsed, ...after } = await app.storedQueue()
  assert.deepEqual(after, { trackId: T(1), ids: FIVE, shuffle: false, repeatMode: 'off' })
  near(elapsed, before.elapsed, 1, 'saved position')
  await app.expandButton(T(1)).click()
  assert.deepEqual(await shownQueue(app), titles(FIVE))
  assert.equal(await pressed(full, 'Phát ngẫu nhiên'), 'false')
  assert.equal(await pressed(full, 'Bật lặp lại'), 'false')
})

// ---------- UC-040-006 ----------

test('PA5-TC-040-006-01 mở trình phát đầy đủ từ thanh dưới', async (t) => {
  const app = await onAlbum(t)
  const { page, full } = app
  await app.expandButton(T(1)).click()
  await full.getByRole('heading', { name: titleOf(T(1)), exact: true }).waitFor()
  assert.equal(await full.evaluate(node => node.matches(':modal')), true)
  await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Thu nhỏ trình phát')
  await app.playing(T(1))
  await uninterrupted(app)
  const seek = full.getByRole('slider', { name: 'Tua bài hát' })
  const [text, audio] = [await seek.getAttribute('aria-valuetext'), await app.audio()]
  near(clock(text.split(' trên ')[0]), audio.time, 1.5, 'shown position')
  near(clock(text.split(' trên ')[1]), audio.duration, 0.5, 'shown length')
  assert.equal(await full.getByRole('slider', { name: 'Âm lượng' }).inputValue(), String(audio.volume))
  for (const name of ['Phát ngẫu nhiên', 'Bài trước', 'Tạm dừng', 'Bài tiếp theo', 'Bật lặp lại', 'Tắt tiếng']) assert.ok(await button(full, name).isVisible(), name)
  assert.equal(page.url(), app.url)
  // The controls act on the same song.
  await button(full, 'Tạm dừng').click()
  const { time } = await app.stopped()
  await button(full, 'Phát').click()
  assert.ok((await app.playing(T(1))).time > time)
  await button(full, 'Bài tiếp theo').click()
  await app.playing(T(2))
  await full.getByRole('heading', { name: titleOf(T(2)), exact: true }).waitFor()
})

test('PA5-TC-040-006-02 thu lại, thanh phát giữ trạng thái', async (t) => {
  const app = await onAlbum(t)
  const { page, full, footer } = app
  await button(footer, 'Mở rộng trình phát').click()
  await app.minimize.waitFor()
  await full.getByRole('slider', { name: 'Âm lượng' }).fill('40')
  await button(full, 'Phát ngẫu nhiên').click()
  await app.minimize.click()
  await backOnAlbum(app)
  await app.expandButton(T(1)).waitFor()
  assert.ok(await button(footer, 'Tạm dừng').isVisible())
  assert.equal(await pressed(footer, 'Phát ngẫu nhiên'), 'true')
  assert.equal(await footer.getByRole('slider', { name: 'Âm lượng' }).inputValue(), '40')
  assert.equal((await app.playing(T(1))).volume, 40)
  await uninterrupted(app)
  await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Mở rộng trình phát')
  await button(footer, 'Tạm dừng').click()
  await app.stopped()
})

test('PA5-TC-040-006-03 đi sang trang khác khi đang nghe', async (t) => {
  const app = await onAlbum(t)
  const { page, footer } = app
  const menu = page.locator('#desktop-sidebar').getByRole('navigation', { name: 'Điều hướng chính' })
  for (const [name, path] of [['Trang chủ', '/'], ['Tìm kiếm', '/search'], ['Khám phá', '/explore'], ['Bảng xếp hạng', '/charts']]) {
    await menu.getByRole('link', { name, exact: true }).click()
    await page.waitForFunction(want => location.pathname === want, path)
    await app.expandButton(T(1)).waitFor()
    assert.ok(await button(footer, 'Tạm dừng').isVisible())
    await app.playing(T(1))
    await uninterrupted(app)
  }
  // 045-FR-001: a sign-in page hides the bar, the sound and the queue carry over.
  await button(page, 'Đăng nhập').click()
  await page.locator('main input[type="email"]').waitFor()
  assert.equal(await footer.count(), 0)
  await app.playing(T(1))
  await page.goBack()
  await app.expandButton(T(1)).waitFor()
  await app.playing(T(1))
  await uninterrupted(app)
  assert.deepEqual((await app.storedQueue()).ids, [T(1), T(2)])
  await button(footer, 'Bài tiếp theo').click()
  await app.playing(T(2))
  await button(footer, 'Tạm dừng').click()
  await app.stopped()
})

test('PA5-TC-040-006-04 mở hàng chờ từ trình phát đầy đủ', async (t) => {
  const app = await onAlbum(t)
  const { page, full } = app
  await app.expandButton(T(1)).click()
  assert.deepEqual(await shownQueue(app), titles([T(1), T(2)]))
  await full.getByText('2/50 bài', { exact: true }).waitFor()
  assert.equal(await full.getByRole('tab', { name: 'Danh sách chờ' }).getAttribute('aria-selected'), 'true')
  assert.equal(page.url(), app.url)
  assert.equal(await app.queuePanel.count(), 0, 'no second queue panel floats over the tab')
  await app.playing(T(1))
  await uninterrupted(app)
  await app.minimize.click()
  await backOnAlbum(app)
})

test('PA5-TC-040-006-05 mở rồi đóng toàn màn hình trên điện thoại', async (t) => {
  const app = await onAlbum(t, { viewport: { width: 390, height: 844 }, context: { hasTouch: true, isMobile: true } })
  const { page, full, compact } = app
  const bar = await compact.boundingBox()
  const nav = await page.getByRole('navigation', { name: 'Điều hướng chính' }).filter({ visible: true }).boundingBox()
  assert.ok(bar.y + bar.height <= nav.y, 'the compact player sits above the navigation')
  /** Each control is inside the screen and receives a tap at its centre. */
  const reachable = async () => {
    for (const name of ['Thu nhỏ trình phát', 'Bài trước', 'Tạm dừng', 'Bài tiếp theo', 'Phát ngẫu nhiên', 'Bật lặp lại']) {
      const hit = await button(full, name).evaluate((node) => {
        const { left, right, top, bottom, width, height } = node.getBoundingClientRect()
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight && width >= 24 && height >= 24 &&
          node.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2))
      })
      assert.ok(hit, `${name} at ${page.viewportSize().width} px`)
    }
  }
  await app.expandButton(T(1)).tap()
  await app.minimize.waitFor()
  await reachable()
  for (const viewport of [{ width: 320, height: 568 }, { width: 820, height: 1180 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport)
    await reachable()
  }
  await app.playing(T(1))
  await uninterrupted(app)
  await app.minimize.tap()
  await backOnAlbum(app)
  await app.expandButton(T(1)).waitFor()
  await app.playing(T(1))
  await uninterrupted(app)
  // Second visit: the touch controls work and the compact player follows.
  await app.expandButton(T(1)).tap()
  await button(full, 'Tạm dừng').tap()
  await app.stopped()
  await button(full, 'Bài tiếp theo').tap()
  await button(full, 'Phát').tap()
  await app.playing(T(2))
  await app.minimize.tap()
  await backOnAlbum(app)
  await app.expandButton(T(2)).waitFor()
  assert.ok(await button(compact, 'Tạm dừng').isVisible())
})

test('PA5-TC-040-006-06 đóng bằng Escape và trả focus', async (t) => {
  const app = await onAlbum(t)
  const { page, full, footer } = app
  for (const opener of [app.expandButton(T(1)), button(footer, 'Mở rộng trình phát')]) {
    const label = await opener.getAttribute('aria-label')
    await opener.focus()
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.activeElement.getAttribute('aria-label') === 'Thu nhỏ trình phát')
    // Focus stays inside the open player in both directions.
    await page.keyboard.press('Shift+Tab')
    assert.equal(await full.evaluate(node => node.contains(document.activeElement)), true)
    await page.keyboard.press('Tab')
    assert.equal(await focused(page), 'Thu nhỏ trình phát')
    await page.keyboard.press('Escape')
    await backOnAlbum(app)
    await page.waitForFunction(want => document.activeElement.getAttribute('aria-label') === want, label)
    assert.equal(await page.evaluate(() => Boolean(document.activeElement.closest('[inert]'))), false)
  }
  await app.playing(T(1))
  await uninterrupted(app)
})

// Open decision: 045-FR-012 restores paused, the app resumes when autoplay is allowed.
// Both branches assert what happens today.
test('PA5-TC-040-006-07 tải lại khi đang phát ở hai chính sách autoplay', async (t) => {
  for (const autoplay of [true, false]) {
    const app = await onAlbum(t, { autoplay })
    const { page, footer } = app
    await page.evaluate(() => { window.pa5Audio.currentTime = 30 })
    await page.waitForFunction(() => window.pa5Audio.currentTime > 30.5)
    // Every Playwright call into the page counts as a user gesture and would lift the block, so
    // the page itself reports how its first play() ended before the test touches it again.
    await page.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play
      HTMLMediaElement.prototype.play = function () {
        const started = play.call(this)
        started.then(() => console.log('pa5-play ok'), error => console.log(`pa5-play ${error.name}`))
        return started
      }
    })
    const attempt = page.waitForEvent('console', { predicate: message => message.text().startsWith('pa5-play'), timeout: 20000 })
    await page.reload()
    assert.equal((await attempt).text(), autoplay ? 'pa5-play ok' : 'pa5-play NotAllowedError')
    await app.expandButton(T(1)).waitFor()
    const resume = page.getByRole('button', { name: 'Nghe tiếp' })
    if (autoplay) {
      near((await app.playing(T(1))).time, 32, 4, 'resumed position')
      assert.ok(await button(footer, 'Tạm dừng').isVisible())
      assert.equal(await resume.count(), 0)
    } else {
      await resume.waitFor()
      assert.ok(await button(footer, 'Phát').isVisible())
      const { time } = await app.stopped()
      near(time, 31, 3, 'restored position')
      await resume.click()
      assert.ok((await app.playing(T(1))).time > time)
      assert.equal(await resume.count(), 0)
    }
    assert.deepEqual((await app.storedQueue()).ids, [T(1), T(2)])
  }
})

test('PA5-TC-040-006-07 sai lệch: khôi phục ở trạng thái tạm dừng', { todo: 'PA5-BUG-040-012: F5 khi đang phát thì tự phát tiếp, 045-FR-012 yêu cầu tạm dừng.' }, async (t) => {
  const app = await onAlbum(t)
  await app.page.reload()
  await app.expandButton(T(1)).waitFor()
  await app.page.waitForTimeout(1500) // time for playback to start by itself
  assert.equal((await app.audio()).paused, true)
  assert.ok(await button(app.footer, 'Phát').isVisible())
})

test('PA5-TC-040-006-08 tải lại khi đang tạm dừng', async (t) => {
  const app = await onAlbum(t)
  const { page, full, footer } = app
  await page.evaluate(() => { window.pa5Audio.currentTime = 42 })
  await page.waitForFunction(() => window.pa5Audio.currentTime > 42.2)
  await button(footer, 'Tạm dừng').click()
  const { time } = await app.stopped()
  await page.reload()
  await app.expandButton(T(1)).waitFor()
  await app.stopped()
  assert.ok(await button(footer, 'Phát').isVisible())
  assert.equal(await page.getByRole('button', { name: 'Nghe tiếp' }).count(), 0)
  assert.equal(page.url(), app.url)
  await app.expandButton(T(1)).click()
  const text = await full.getByRole('slider', { name: 'Tua bài hát' }).getAttribute('aria-valuetext')
  near(clock(text.split(' trên ')[0]), time, 1, 'restored position')
  assert.deepEqual(await shownQueue(app), titles([T(1), T(2)]))
  await button(full, 'Phát').click()
  near((await app.playing(T(1))).time, time + 1, 3, 'continued position')
})

test('PA5-TC-040-006-09 trạng thái đã lưu bị lỗi', async (t) => {
  const app = await openApp(t)
  const { page, footer } = app
  // The page saves its own state while it unloads, so the broken value is written before the app starts.
  await page.addInitScript(() => { const bad = sessionStorage.getItem('pa5-bad'); if (bad !== null) localStorage.setItem('auratune:player', bad) })
  const look = async () => ({ title: await footer.locator('p').first().innerText(), stored: await app.storedQueue(), shuffle: await pressed(footer, 'Phát ngẫu nhiên'), paused: (await app.audio()).paused })
  const settled = () => page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('auratune:player')).queueIds.length > 0 } catch { return false } })
  await app.goto('/charts')
  await settled()
  const fresh = await look() // a first visit, with nothing saved
  const saved = { v: 2, trackId: T(1), queueIds: [T(1), T(2)], queueOccurrences: ['a', 'b'], currentOccurrenceId: 'a', playlistId: null, elapsed: 0, shuffle: false, repeatMode: 'off', pinnedNextIds: [] }
  const reopen = async (value) => {
    await page.evaluate(bad => sessionStorage.setItem('pa5-bad', bad), typeof value === 'string' ? value : JSON.stringify(value))
    await page.reload()
    await footer.getByRole('button', { name: /^Mở trình phát/ }).waitFor()
    await page.waitForFunction(() => { try { return JSON.parse(localStorage.getItem('auratune:player')).queueIds.every(id => /^\d+$/.test(id)) } catch { return false } })
  }
  // Nothing readable: the same start as a first visit.
  for (const value of ['{broken', 'null', { ...saved, v: 99 }, { ...saved, trackId: 42 }, { ...saved, trackId: '99999' }, { ...saved, trackId: X }]) {
    await reopen(value)
    await page.waitForFunction(want => JSON.parse(localStorage.getItem('auratune:player')).trackId === want, fresh.stored.trackId)
    assert.deepEqual(await look(), fresh, JSON.stringify(value))
  }
  // Partly broken: the good songs stay and each bad value is dropped.
  await reopen({ ...saved, trackId: T(2), queueIds: [T(2), null, '99999', X, T(3)], queueOccurrences: 'bad', currentOccurrenceId: {}, elapsed: 'abc', shuffle: 'yes', repeatMode: 'loop', pinnedNextIds: 7 })
  await app.expandButton(T(2)).waitFor()
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('auratune:player')).queueIds.length === 2)
  assert.deepEqual(await app.storedQueue(), { trackId: T(2), ids: [T(2), T(3)], shuffle: false, repeatMode: 'off', elapsed: 0 })
  await app.stopped()
  // The screen still works.
  await button(footer, 'Phát').click()
  await app.playing(T(2))
  await button(app.full, 'Bài tiếp theo').click()
  await app.playing(T(3))
  await app.minimize.click()
  await page.locator('#desktop-sidebar').getByRole('link', { name: 'Khám phá', exact: true }).click()
  await page.waitForFunction(() => location.pathname === '/explore')
})

test('PA5-TC-040-006-10 đăng xuất trong lúc phát', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state, footer } = app
  state.liked.A = [T(1), T(2), T(3)]
  await app.goto('/playlist/liked')
  await app.signedIn('A')
  await button(page, 'Phát playlist').click()
  await page.waitForFunction(() => window.pa5Audio.currentTime > 0)
  const [now, hidden, last] = (await app.storedQueue()).ids // the private liked list, in its own order
  await app.playing(now)
  assert.equal(await pressed(footer, 'Bỏ thích bài hát'), 'true')
  await mark(page)
  await app.logout('A')
  const cut = state.calls.length

  // Screen: no name, library, liked mark or history of A.
  const sidebar = page.locator('#desktop-sidebar')
  await sidebar.getByText('Tạo thư viện của riêng bạn').waitFor()
  assert.equal(await sidebar.getByText('Bài hát đã thích', { exact: true }).count(), 0)
  assert.equal(await page.getByText(users.A.display_name).count(), 0)
  assert.equal(await pressed(footer, 'Thích bài hát'), 'false')
  await app.route('/playlist/liked')
  await page.getByText('Đăng nhập để xem những bài hát bạn đã thích.').waitFor()
  await app.expandButton(now).click()
  assert.deepEqual(await shownQueue(app), [titleOf(now)])
  await app.minimize.click()
  // Record: the public source keeps playing for the guest.
  await app.playing(now)
  await uninterrupted(app)
  // The queue came from the private liked list: only the public song that is playing stays.
  assert.deepEqual((await app.storedQueue()).ids, [now])
  await button(footer, 'Bài tiếp theo').click()
  await button(footer, 'Phát').waitFor()
  await app.stopped()
  const later = state.calls.slice(cut)
  for (const id of [hidden, last]) assert.deepEqual(later.filter(call => call.path === `/songs/${id}/stream`), [])
  assert.deepEqual(later.filter(call => call.who === 'A'), [], 'no request carries the token of A')

  // Browser storage: nothing that belongs to A.
  const left = await page.evaluate(({ id, email, name }) => {
    const all = JSON.stringify({ ...localStorage })
    const player = JSON.parse(localStorage.getItem('auratune:player'))
    return { id: all.includes(id), email: all.includes(email), name: all.includes(name), playlistId: player.playlistId, queue: player.queueIds }
  }, { id: users.A.id, email: users.A.email, name: users.A.display_name })
  t.diagnostic(`left after sign-out: ${JSON.stringify(left)}`)
  assert.deepEqual({ id: left.id, email: left.email, name: left.name, playlistId: left.playlistId }, { id: false, email: false, name: false, playlistId: null })
})
