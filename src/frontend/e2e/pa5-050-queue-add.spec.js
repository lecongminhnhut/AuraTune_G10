// PA5 (Group 10): UC-050-001 view the queue, UC-050-002 add to the queue, UC-050-003 Play Next.
// Cases: docs/test/pa5/cases/huy.md. All API answers come from the fixture, or from the real server with PA5_LIVE=1.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { OUTSIDE, T, X, albums, artistName, lists, openApp, titleOf } from './fixtures/pa5Listener.js'

const THREE = [T(1), T(2), T(3)]
const span = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => T(from + i))
const idOf = title => [...span(1, 51), X, OUTSIDE].find(id => titleOf(id) === title) ?? title
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const near = (actual, wanted, slack, what) => assert.ok(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, expected ${wanted} ± ${slack}`)
const UNAVAILABLE = /không khả dụng/

/** Read until the value equals `expected`; the last assertion shows the real difference. */
async function eventually(read, expected, message) {
  let value
  for (const end = Date.now() + 8000; Date.now() < end; await new Promise(resolve => setTimeout(resolve, 100))) {
    value = await read()
    try { assert.deepEqual(value, expected); return } catch { /* not there yet */ }
  }
  assert.deepEqual(value, expected, message)
}

/** What the listener reads in a queue view: the current song, the upcoming ones and both counters. */
const readQueue = async (view) => {
  const { now, next, ...counts } = await view.evaluate((node) => {
    const label = [...node.querySelectorAll('p')].find(p => p.textContent === 'Đang phát')
    return {
      now: label.nextElementSibling.querySelector('p').textContent,
      next: [...node.querySelectorAll('ol > li')].map(row => row.querySelector('p').textContent),
      count: Number(node.textContent.match(/Tiếp theo · (\d+)/)[1]), total: Number(node.textContent.match(/(\d+)\/50 bài/)[1]),
    }
  })
  return { ids: [now, ...next].map(idOf), ...counts }
}
const stored = page => page.evaluate(() => JSON.parse(localStorage.getItem('auratune:player')))
/** The open panel shows exactly `ids` (current first) and the browser stored the same order. */
async function queueIs(app, ids, message, view = app.queuePanel) {
  await eventually(() => readQueue(view), { ids, count: ids.length - 1, total: ids.length }, message)
  await eventually(async () => (await app.storedQueue()).ids, ids, `stored: ${message ?? ''}`)
}
const openQueue = async ({ footer, queuePanel }) => { await button(footer, 'Danh sách chờ').click(); await queuePanel.waitFor() }
const queueTab = async ({ full }) => {
  await full.getByRole('tab', { name: 'Danh sách chờ' }).click()
  return full.getByRole('tabpanel', { name: 'Danh sách chờ' })
}

/** The first id plays in the bottom bar, the queue panel is open next to a page that lists T1..T51. */
async function listen(t, ids = THREE, { path = `/playlist/${lists.long}`, prepare, panel = true, ...options } = {}) {
  const app = await openApp(t, options)
  await prepare?.(app)
  await app.seedQueue(ids)
  await app.goto('/charts')
  await app.expandButton(ids[0]).waitFor()
  await button(app.footer, 'Phát').click()
  await app.minimize.click()
  await app.route(path) // a guest who opens /playlist/:id directly waits ten seconds for its songs
  await app.page.locator('#page-content h1').waitFor()
  await app.playing(ids[0])
  if (panel) { await openQueue(app); await queueIs(app, ids, 'the starting queue') }
  return app
}

const rowMenu = (page, id) => button(page.locator('#page-content'), `Tùy chọn cho ${titleOf(id)}`)
/** Two interactions from a song row: its "…" menu, then the action. */
async function choose({ page }, id, action) {
  await rowMenu(page, id).click()
  await page.getByRole('menu', { name: `Tùy chọn cho ${titleOf(id)}` }).getByRole('menuitem', { name: action, exact: true }).click()
}
const add = (app, id) => choose(app, id, 'Thêm vào danh sách chờ')
const playNext = (app, id) => choose(app, id, 'Phát tiếp theo')
const told = ({ page }, text) => page.getByRole('status').filter({ hasText: text }).first().waitFor()
const next = ({ footer }) => button(footer, 'Bài tiếp theo').click()
const streams = ({ state }, id) => state.calls.filter(call => call.path === `/songs/${id}/stream`).length
const songRow = (state, id) => state.songs.find(row => row.song_id === id)

/** Without a pin, shuffle then always takes the last candidate, so a wrong pick shows. */
const pickLast = page => page.evaluate(() => { Math.random = () => 0.999 })

/** Note every media event that a listener would hear as an interruption. */
const mark = ({ page }) => page.evaluate(() => {
  window.marked = { audio: window.pa5Audio, src: window.pa5Audio.currentSrc, time: window.pa5Audio.currentTime, breaks: [] }
  for (const type of ['pause', 'emptied', 'seeking', 'ended']) window.pa5Audio.addEventListener(type, () => window.marked.breaks.push(type))
})
async function uninterrupted(app, id = T(1)) {
  await app.playing(id)
  assert.deepEqual(await app.page.evaluate(() => {
    const { audio, src, time, breaks } = window.marked
    return { sameElement: audio === window.pa5Audio, sameSource: audio.currentSrc === src, forward: audio.currentTime > time, breaks }
  }), { sameElement: true, sameSource: true, forward: true, breaks: [] })
}

// ---------- UC-050-001 ----------

// 051-FR-008, settled on 30 December: the panel has its own controls and Escape; a click or a tap outside keeps it open.
test('PA5-TC-050-001-01 mở hàng chờ khi đang phát, bấm ngoài vẫn giữ bảng', async (t) => {
  const app = await listen(t, THREE, { panel: false })
  const { page, queuePanel, footer } = app
  const url = page.url()
  await mark(app)
  await openQueue(app)
  await queueIs(app, THREE)
  const now = queuePanel.locator('p', { hasText: /^Đang phát$/ }).locator('xpath=following-sibling::div[1]')
  assert.equal((await now.innerText()).replace(/\s+/g, ' ').trim(), `${titleOf(T(1))} ${artistName}`)
  assert.equal(await button(footer, 'Danh sách chờ').getAttribute('aria-expanded'), 'true')
  assert.equal(page.url(), url)

  // Outside the panel: plain content, then a control that must react.
  await page.locator('#page-content h1').click()
  await rowMenu(page, T(9)).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo' }).waitFor()
  await page.locator('#page-content h1').click()
  await page.getByRole('menu').waitFor({ state: 'detached' })
  await queueIs(app, THREE, 'after clicks outside')
  assert.equal(page.url(), url)
  await button(footer, 'Danh sách chờ').click()
  await queuePanel.waitFor({ state: 'detached' })
  assert.equal(page.url(), url)

  // The queue tab of the full player, then back.
  await app.expandButton(T(1)).click()
  await queueIs(app, THREE, 'the queue tab', await queueTab(app))
  await app.minimize.click()
  await app.minimize.waitFor({ state: 'hidden' })
  assert.equal(page.url(), url)
  // Another page with the panel open.
  await openQueue(app)
  await page.locator('#desktop-sidebar').getByRole('link', { name: 'Khám phá', exact: true }).click()
  await page.waitForFunction(() => location.pathname === '/explore')
  await queueIs(app, THREE, 'on another page')
  await uninterrupted(app)

  // Escape and the close button close it, and the music goes on.
  for (const close of [() => page.keyboard.press('Escape'), () => button(queuePanel, 'Đóng danh sách chờ').click()]) {
    await close()
    await queuePanel.waitFor({ state: 'detached' })
    await uninterrupted(app)
    await openQueue(app)
  }
})

test('PA5-TC-050-001-01 chạm ngoài trên điện thoại vẫn giữ bảng', async (t) => {
  const app = await openApp(t, { viewport: { width: 390, height: 844 }, context: { hasTouch: true, isMobile: true } })
  const { page, compact, queuePanel } = app
  await app.seedQueue(THREE)
  await app.goto('/charts')
  await button(compact, 'Phát').tap()
  await app.playing(T(1))
  await button(compact, 'Danh sách chờ').tap()
  await queueIs(app, THREE)
  const box = await queuePanel.boundingBox()
  assert.ok(box.y > 60, `there is page content above the panel: ${JSON.stringify(box)}`)
  await page.touchscreen.tap(box.x + box.width / 2, box.y / 2)
  await page.waitForTimeout(500)
  await queueIs(app, THREE, 'after a tap outside')
  await button(queuePanel, 'Đóng danh sách chờ').tap()
  await queuePanel.waitFor({ state: 'detached' })
  await app.playing(T(1))
})

test('PA5-TC-050-001-02 chỉ có bài đang phát', async (t) => {
  const app = await listen(t, [T(2), T(1)])
  const { queuePanel, page } = app
  const guide = view => view.getByText('Chưa có bài nào trong hàng chờ. Chọn “Thêm vào danh sách chờ” ở menu “…” của một bài hát.')
  assert.equal(await button(queuePanel, 'Xóa tất cả').count(), 1)
  assert.equal(await guide(queuePanel).count(), 0)
  await next(app) // T1 is now the last song
  await app.playing(T(1))
  await queueIs(app, [T(1)])
  const tabView = async () => { await app.expandButton(T(1)).click(); return queueTab(app) }
  for (const view of [async () => queuePanel, tabView]) {
    const node = await view()
    assert.ok(await guide(node).isVisible())
    assert.equal(await button(node, 'Xóa tất cả').count(), 0)
    assert.equal(await node.locator('ol > li').count(), 0)
  }
  assert.equal(await page.evaluate(() => window.pa5Audio.paused), false)
})

test('PA5-TC-050-001-03 bài chuyển trong lúc bảng mở', async (t) => {
  const app = await listen(t)
  await app.nearEnd()
  await app.playing(T(2))
  await queueIs(app, [T(2), T(3)], 'after a natural end')
  await app.expandButton(T(2)).click()
  const tab = await queueTab(app)
  await queueIs(app, [T(2), T(3)], 'the queue tab', tab)
  await button(app.full, 'Bài tiếp theo').click()
  await app.playing(T(3))
  await queueIs(app, [T(3)], 'the queue tab after Next', tab)
  await app.minimize.click()
  await queueIs(app, [T(3)], 'the panel after Next')
})

test('PA5-TC-050-001-04 chọn một bài sắp tới', async (t) => {
  const app = await listen(t, [...THREE, T(4)])
  const { queuePanel, footer } = app
  await button(queuePanel, `Phát ngay ${titleOf(T(3))}`).click()
  assert.ok((await app.playing(T(3))).time < 20, 'T3 started from its beginning')
  await app.expandButton(T(3)).waitFor()
  await queueIs(app, [T(3), T(4)])
  assert.equal(streams(app, T(2)), 0, 'T2 was not loaded on the way')
  // The same action starts the sound when the player is paused.
  await button(footer, 'Tạm dừng').click()
  await app.stopped()
  await button(queuePanel, `Phát ngay ${titleOf(T(4))}`).click()
  await app.playing(T(4))
  await queueIs(app, [T(4)])
})

test('PA5-TC-050-001-05 hàng chờ dài cuộn được tới cuối', async (t) => {
  const long = `${'Tên bài rất dài '.repeat(20)}hết`
  const app = await listen(t, span(1, 50), { panel: false, prepare: ({ rename }) => rename(T(49), long.trim()) })
  const { page, queuePanel } = app
  await openQueue(app)
  const list = queuePanel.locator('.overflow-y-auto')
  const last = queuePanel.locator('ol > li').last()
  /** The control is on screen, inside the panel, and a click reaches it. */
  const reachable = locator => locator.evaluate((node) => {
    const { left, right, top, bottom } = node.getBoundingClientRect()
    const panel = node.closest('#playback-queue').getBoundingClientRect()
    return left >= panel.left && right <= panel.right && top >= panel.top && bottom <= Math.min(panel.bottom, innerHeight) &&
      node.contains(document.elementFromPoint((left + right) / 2, (top + bottom) / 2))
  })
  for (const viewport of [{ width: 1366, height: 768 }, { width: 820, height: 1180 }, { width: 390, height: 844 }, { width: 320, height: 568 }]) {
    await page.setViewportSize(viewport)
    await list.evaluate((node) => { node.scrollTop = 0 })
    assert.equal(await reachable(button(last, `Phát ngay ${titleOf(T(50))}`)), false, 'the last song starts out of view')
    await list.hover({ position: { x: 40, y: 60 } })
    await page.mouse.wheel(0, 9000)
    await page.waitForFunction(node => node.scrollTop > 0 && node.scrollTop + node.clientHeight >= node.scrollHeight - 1, await list.elementHandle())
    for (const name of [`Phát ngay ${titleOf(T(50))}`, `Xóa ${titleOf(T(50))} khỏi danh sách chờ`]) assert.ok(await reachable(button(last, name)), `${name} at ${viewport.width} px`)
    assert.ok(await reachable(button(queuePanel, `Xóa ${long.trim()} khỏi danh sách chờ`)), `the long title keeps its row together at ${viewport.width} px`)
    assert.ok(await list.evaluate(node => node.scrollWidth <= node.clientWidth), `no sideways scroll at ${viewport.width} px`)
  }
  assert.equal(await queuePanel.locator('ol > li').count(), 49)
  await button(last, `Phát ngay ${titleOf(T(50))}`).click()
  await app.playing(T(50))
})

test('PA5-TC-050-001-06 phát bộ sưu tập trên 50 bài', async (t) => {
  for (const [path, name] of [[`/album/${albums.long.album_id}`, 'Phát album'], [`/playlist/${lists.long}`, 'Phát playlist']]) {
    const app = await openApp(t)
    // The player holds a song from outside the collection, so its Play button starts the collection.
    app.state.songs?.push({ ...songRow(app.state, T(51)), song_id: OUTSIDE, title: titleOf(OUTSIDE) })
    await app.seedQueue([OUTSIDE])
    await app.goto('/charts')
    await app.expandButton(OUTSIDE).waitFor()
    await app.route(path)
    await button(app.page, name).click()
    await told(app, 'tối đa 50 bài')
    await app.playing(T(1))
    await openQueue(app)
    await queueIs(app, span(1, 50), name) // 1 current + 49 upcoming, in the order of the collection
    assert.equal((await stored(app.page)).queueIds.length, 50)
  }
})

test('PA5-TC-050-001-07 tải lại trang', async (t) => {
  const order = [T(2), T(1), T(5), T(3)]
  const app = await listen(t, [T(4), ...order])
  const { page, footer } = app
  await next(app)
  await app.playing(T(2))
  await page.evaluate(() => { window.pa5Audio.currentTime = 42 })
  await page.waitForFunction(() => window.pa5Audio.currentTime > 42.2)
  await button(footer, 'Tạm dừng').click()
  const { time } = await app.stopped()
  await page.reload()
  await app.expandButton(T(2)).waitFor()
  await app.stopped()
  assert.ok(await button(footer, 'Phát').isVisible())
  await openQueue(app)
  await queueIs(app, order, 'after F5')
  await button(footer, 'Phát').click()
  near((await app.playing(T(2))).time, time + 1, 3, 'continued position')
  await app.minimize.click()
  // F5 while a song plays: it goes on by itself (045-FR-012), with the same order.
  const { time: before } = await app.playing(T(2))
  await page.reload()
  await app.expandButton(T(2)).waitFor()
  near((await app.playing(T(2))).time, before + 2, 4, 'resumed position')
  await openQueue(app)
  await queueIs(app, order, 'after F5 during playback')
  await next(app)
  await app.expandButton(T(1)).waitFor()
  await queueIs(app, order.slice(1), 'Next follows the restored order')
})

test('PA5-TC-050-001-08 hàng chờ đã lưu không đọc được', async (t) => {
  const saved = { v: 2, trackId: T(2), queueIds: [T(2), T(3)], queueOccurrences: ['a', 'b'], currentOccurrenceId: 'a', playlistId: null, elapsed: 0, shuffle: false, repeatMode: 'off', pinnedNextIds: [] }
  // null: nothing was saved, which gives the default queue. 'blocked': the browser refuses localStorage.
  const DEFAULT = span(1, 50)
  const variants = [
    [null, DEFAULT], ['{broken', DEFAULT], ['[]', DEFAULT], [{ ...saved, v: 99 }, DEFAULT], [{ ...saved, trackId: '99999', queueIds: ['99999'] }, DEFAULT], ['blocked', DEFAULT],
    [{ ...saved, queueIds: 'bad' }, [T(2)]], [{ ...saved, queueIds: [null, 7, X, T(2), T(3)] }, [T(2), T(3)]], // the readable part stays
  ]
  for (const [value, ids] of variants) {
    const label = JSON.stringify(value)
    const app = await openApp(t)
    await app.page.addInitScript((bad) => {
      if (bad === 'blocked') Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError') } })
      else if (bad !== null) localStorage.setItem('auratune:player', bad)
    }, value === null || typeof value === 'string' ? value : JSON.stringify(value))
    await app.goto('/charts')
    await app.expandButton(ids[0]).waitFor()
    await openQueue(app)
    const readable = value !== 'blocked'
    if (readable) await queueIs(app, ids, label)
    else {
      assert.equal(await app.page.evaluate(() => { try { return Boolean(localStorage) } catch (error) { return error.name } }), 'SecurityError')
      await eventually(() => readQueue(app.queuePanel), { ids, count: 49, total: 50 }, label)
    }
    assert.equal((await app.audio()).paused, true, label)
    // The application stays usable: the current song plays and the next one follows.
    await button(app.footer, 'Phát').click()
    await app.playing(ids[0])
    if (ids.length > 1) {
      await button(app.full, 'Bài tiếp theo').click()
      await app.playing(ids[1])
      if (readable) await eventually(async () => (await app.storedQueue()).ids, ids.slice(1), `${label} was replaced by a readable queue`)
    }
    await app.context.close()
  }
})

test('PA5-TC-050-001-09 bài sắp tới trở thành không khả dụng', async (t) => {
  // T2 is hidden and T3 answers 403 after both were queued: their turn is skipped.
  const app = await listen(t, [...THREE, T(4)])
  songRow(app.state, T(2)).is_active = false
  app.state.override = async ({ path, json }) => path === `/songs/${T(3)}` || path === `/songs/${T(3)}/stream` ? (await json(null, 403), true) : false
  await app.nearEnd()
  await app.playing(T(4))
  assert.deepEqual([streams(app, T(2)), streams(app, T(3))], [0, 0], 'no forbidden source was requested')
  await queueIs(app, [T(4)])
  await app.context.close()

  // Nothing playable is left: the player stops and says why.
  const none = await listen(t, [T(1), T(2)])
  songRow(none.state, T(2)).is_active = false
  await none.nearEnd()
  await none.footer.getByRole('alert').filter({ hasText: UNAVAILABLE }).waitFor()
  await none.stopped()
  assert.equal(streams(none, T(2)), 0)
  // A fresh catalog drops the hidden song from the restored queue.
  await none.page.reload()
  await none.footer.getByRole('button', { name: /^Mở trình phát toàn màn hình: (Khúc|Mưa)/ }).waitFor()
  await openQueue(none)
  assert.equal((await readQueue(none.queuePanel)).ids.includes(T(2)), false)
  await none.context.close()

  // UC-050-001 EF-02 and UC-040-001 EF-01: choosing it is refused with a message and T1 keeps playing.
  const chosen = await listen(t)
  songRow(chosen.state, T(2)).is_active = false
  const checked = chosen.page.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/songs/${T(2)}`)
  const message = chosen.page.getByRole('status').or(chosen.page.getByRole('alert')).filter({ hasText: UNAVAILABLE }).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
  await button(chosen.queuePanel, `Phát ngay ${titleOf(T(2))}`).click()
  await checked
  const informed = await message
  assert.equal(streams(chosen, T(2)), 0)
  assert.deepEqual({ informed, playing: (await chosen.audio()).id, queue: (await readQueue(chosen.queuePanel)).ids[0] }, { informed: true, playing: T(1), queue: T(1) })
})

test('PA5-TC-050-001-10 đóng rồi mở bảng khi đang nghe', async (t) => {
  const app = await listen(t)
  const { page, queuePanel, footer } = app
  await mark(app)
  const toggle = button(footer, 'Danh sách chờ')
  const closers = { 'the close button': () => button(queuePanel, 'Đóng danh sách chờ').click(), 'the queue control': () => toggle.click(), Escape: async () => { await button(queuePanel, 'Đóng danh sách chờ').focus(); await page.keyboard.press('Escape') } }
  for (const [name, close] of Object.entries(closers)) {
    const { time } = await app.audio()
    await close()
    await eventually(() => queuePanel.count(), 0, `${name} closes the panel (051-FR-008)`)
    assert.equal(await toggle.getAttribute('aria-expanded'), 'false')
    await uninterrupted(app)
    await openQueue(app)
    await queueIs(app, THREE, name)
    const later = await app.audio()
    assert.ok(later.time > time && later.time < time + 30, `the position went on from ${time} to ${later.time}`)
  }
  await uninterrupted(app)
})

// ---------- UC-050-002 ----------

test('PA5-TC-050-002-01 thêm một bài khác bài hiện tại', async (t) => {
  const app = await listen(t)
  await mark(app)
  await add(app, T(5))
  await told(app, `Đã thêm “${titleOf(T(5))}” vào danh sách chờ.`)
  await queueIs(app, [...THREE, T(5)])
  await uninterrupted(app)
  // It plays after the songs before it.
  for (const id of [T(2), T(3), T(5)]) { await next(app); await app.playing(id) }
})

test('PA5-TC-050-002-02 thêm bài đang chơi', async (t) => {
  const app = await listen(t)
  await mark(app)
  await add(app, T(1))
  await told(app, `“${titleOf(T(1))}” đang được phát.`)
  await uninterrupted(app)
  await queueIs(app, THREE)
  assert.deepEqual((await stored(app.page)).queueIds, THREE)
})

test('PA5-TC-050-002-03 thêm bài đã có trong phần sắp tới', async (t) => {
  const app = await listen(t)
  await mark(app)
  await add(app, T(2))
  await told(app, `“${titleOf(T(2))}” đã có trong danh sách chờ.`)
  await uninterrupted(app)
  await queueIs(app, THREE)
  assert.deepEqual((await stored(app.page)).queueIds, THREE)
})

test('PA5-TC-050-002-04 thêm lại bài đã phát trước đó', async (t) => {
  const app = await listen(t, [T(4), ...THREE])
  await next(app) // T4 has been heard
  await app.playing(T(1))
  await queueIs(app, THREE)
  assert.deepEqual((await stored(app.page)).queueIds, [T(4), ...THREE], 'T4 is still known as a played song')
  await mark(app)
  await add(app, T(4))
  await told(app, `Đã thêm “${titleOf(T(4))}” vào danh sách chờ.`)
  await queueIs(app, [...THREE, T(4)])
  assert.deepEqual((await stored(app.page)).queueIds, [...THREE, T(4)], 'T4 moved and was not copied')
  await uninterrupted(app)
})

test('PA5-TC-050-002-05 thêm từ trình phát đầy đủ', async (t) => {
  const app = await listen(t, THREE, { panel: false })
  await mark(app)
  await app.expandButton(T(1)).click()
  const tab = await queueTab(app)
  await button(app.full, 'Thêm vào danh sách chờ').click()
  await told(app, `“${titleOf(T(1))}” đang được phát.`)
  await uninterrupted(app)
  await queueIs(app, THREE, 'T1 is not added', tab)
  // The suggestions of the same tab add another song at the end.
  const suggestion = tab.getByRole('button', { name: /^Thêm .+ vào danh sách chờ$/ }).first()
  const suggested = idOf((await suggestion.getAttribute('aria-label')).slice('Thêm '.length, -' vào danh sách chờ'.length))
  assert.equal(THREE.includes(suggested), false)
  await suggestion.click()
  await queueIs(app, [...THREE, suggested], 'a suggestion', tab)
  await uninterrupted(app)
})

test('PA5-TC-050-002-06 thêm một nhóm bài', async (t) => {
  // A playlist in its own order; T2 and T1 are already in the queue.
  const app = await listen(t, THREE, { path: `/playlist/${lists.own}`, prepare: ({ setList }) => setList(lists.own, [T(9), T(2), T(7), T(1), T(5)]) })
  const { page } = app
  await mark(app)
  await button(page, 'Thêm vào danh sách chờ').click()
  await told(app, 'Đã thêm 3 bài vào danh sách chờ.')
  await queueIs(app, [...THREE, T(9), T(7), T(5)])
  await button(page, 'Thêm vào danh sách chờ').click()
  await told(app, 'Các bài này đã có trong danh sách chờ.')
  await queueIs(app, [...THREE, T(9), T(7), T(5)], 'nothing new')
  await uninterrupted(app)

  // An album of 51: only the songs that fit are added, the rest can follow once there is room.
  const rest = [...span(10, 50), T(4), T(6), T(8)].sort()
  const full = [...THREE, T(9), T(7), T(5), ...rest]
  await app.route(`/album/${albums.long.album_id}`)
  await button(page, 'Thêm tất cả vào danh sách chờ').click()
  await told(app, 'Đã thêm 44 bài vào danh sách chờ. 1 bài còn lại không được thêm')
  await queueIs(app, full, 'a long album')
  await button(page, 'Hiện thêm bài hát').click()
  await button(app.queuePanel, `Xóa ${titleOf(T(2))} khỏi danh sách chờ`).click()
  await button(page, 'Thêm 1 bài còn lại vào danh sách chờ').click()
  await queueIs(app, [...full.filter(id => id !== T(2)), T(51)], 'the remaining song')
  await uninterrupted(app)
})

test('PA5-TC-050-002-07 bài bị hạn chế hoặc thiếu nguồn', async (t) => {
  const app = await listen(t, THREE, { path: '/playlist/73', prepare: ({ state, setList }) => {
    Object.assign(songRow(state, T(8)), { is_playable: false, audio_url: null }) // the backend marks a song without a source like this
    return setList('73', [X, T(6), T(8), T(7)])
  } })
  const { page, state } = app
  await mark(app)
  for (const id of [X, T(8)]) {
    const row = page.locator('#page-content [aria-disabled="true"]').filter({ hasText: titleOf(id) })
    await row.waitFor()
    assert.equal(await rowMenu(page, id).count(), 0, `${titleOf(id)} offers no queue action`)
  }
  await button(page, 'Thêm vào danh sách chờ').click()
  await told(app, 'Đã thêm 2 bài vào danh sách chờ.')
  await queueIs(app, [...THREE, T(6), T(7)])
  // The album page and a playlist without any playable song.
  state.albums.find(album => album.album_id === '34').tracks = [X, T(8), T(4)]
  await app.route('/album/34')
  await button(page, 'Thêm tất cả vào danh sách chờ').click()
  await queueIs(app, [...THREE, T(6), T(7), T(4)], 'album')
  await app.route('/playlist/74')
  await page.locator('#page-content [aria-disabled="true"]').filter({ hasText: titleOf(X) }).waitFor()
  assert.equal(await button(page.locator('#page-content'), 'Thêm vào danh sách chờ').count(), 0)
  await uninterrupted(app)
  assert.deepEqual([streams(app, X), streams(app, T(8))], [0, 0])
})

test('PA5-TC-050-002-08 từ 49 lên 50 mục', async (t) => {
  const app = await listen(t, span(1, 49))
  await mark(app)
  await add(app, T(50))
  await told(app, `Đã thêm “${titleOf(T(50))}” vào danh sách chờ.`)
  await queueIs(app, span(1, 50))
  assert.ok(await app.queuePanel.getByText('50/50 bài', { exact: true }).isVisible())
  await uninterrupted(app)
})

test('PA5-TC-050-002-09 thêm khi đã đủ 50 mục', async (t) => {
  const app = await listen(t, span(1, 50))
  await mark(app)
  await add(app, T(51))
  await told(app, 'Danh sách chờ đã đủ 50 bài. Hãy xóa bớt bài rồi thêm lại.')
  await uninterrupted(app)
  await queueIs(app, span(1, 50))
  // The message is right: with one song removed there is room.
  await button(app.queuePanel, `Xóa ${titleOf(T(2))} khỏi danh sách chờ`).click()
  await add(app, T(51))
  await queueIs(app, [T(1), ...span(3, 51)], 'after making room')
  await uninterrupted(app)
})

test('PA5-TC-050-002-10 tải lại sau khi thêm', async (t) => {
  const app = await listen(t)
  await add(app, T(5))
  await add(app, T(4))
  const order = [...THREE, T(5), T(4)]
  await queueIs(app, order)
  await app.page.reload()
  await app.expandButton(T(1)).waitFor()
  await openQueue(app)
  await queueIs(app, order, 'after F5')
  await button(app.queuePanel, `Phát ngay ${titleOf(T(5))}`).click()
  await app.playing(T(5))
  await queueIs(app, [T(5), T(4)], 'the restored songs play')
})

// ---------- UC-050-003 ----------

test('PA5-TC-050-003-01 Play Next cho bài mới', async (t) => {
  const app = await listen(t)
  await mark(app)
  await rowMenu(app.page, T(4)).click()
  const first = app.page.getByRole('menuitem').first()
  assert.equal((await first.innerText()).trim(), 'Phát tiếp theo')
  await first.click()
  await told(app, `“${titleOf(T(4))}” sẽ phát tiếp theo.`)
  await queueIs(app, [T(1), T(4), T(2), T(3)])
  await uninterrupted(app)
  for (const id of [T(4), T(2)]) { await next(app); await app.playing(id) }
})

test('PA5-TC-050-003-02 Play Next cho bài đã có trong hàng', async (t) => {
  const app = await listen(t)
  await mark(app)
  await playNext(app, T(3))
  await told(app, `“${titleOf(T(3))}” sẽ phát tiếp theo.`)
  await queueIs(app, [T(1), T(3), T(2)])
  assert.deepEqual((await stored(app.page)).queueIds, [T(1), T(3), T(2)], 'no copy')
  await uninterrupted(app)
  await next(app)
  await app.playing(T(3))
  await queueIs(app, [T(3), T(2)])
})

test('PA5-TC-050-003-03 Play Next cho bài đang phát', async (t) => {
  const app = await listen(t)
  await mark(app)
  await playNext(app, T(1))
  await told(app, 'Bài hát này đang được phát.')
  await uninterrupted(app)
  await queueIs(app, THREE)
  const { queueIds, pinnedNextIds } = await stored(app.page)
  assert.deepEqual({ queueIds, pinnedNextIds }, { queueIds: THREE, pinnedNextIds: [] })
  await next(app)
  await app.playing(T(2))
})

test('PA5-TC-050-003-04 Play Next liên tiếp cho hai bài', async (t) => {
  const app = await listen(t)
  await mark(app)
  await playNext(app, T(4))
  await queueIs(app, [T(1), T(4), T(2), T(3)])
  await playNext(app, T(5))
  await queueIs(app, [T(1), T(5), T(4), T(2), T(3)])
  await uninterrupted(app)
  for (const id of [T(5), T(4), T(2)]) { await next(app); await app.playing(id) }
})

test('PA5-TC-050-003-05 Play Next khi phần sắp phát rỗng', async (t) => {
  const app = await listen(t, [T(1)])
  await mark(app)
  await playNext(app, T(4))
  await queueIs(app, [T(1), T(4)])
  await uninterrupted(app)
  await next(app)
  await app.playing(T(4))
  await queueIs(app, [T(4)])
})

test('PA5-TC-050-003-06 Play Next cho bài không khả dụng', async (t) => {
  const app = await listen(t, THREE, { path: '/playlist/73', prepare: ({ setList }) => setList('73', [X, T(4), T(5)]) })
  const { page, state } = app
  await page.locator('#page-content [aria-disabled="true"]').filter({ hasText: titleOf(X) }).waitFor()
  assert.equal(await rowMenu(page, X).count(), 0, 'a song known as hidden offers no Play Next')
  await mark(app)

  // T4 is hidden while its row is still on screen: the menu closes, the server is asked, the queue does not move.
  songRow(state, T(4)).is_active = false
  const release = state.hold(`/songs/${T(4)}`)
  await playNext(app, T(4))
  await release.started
  assert.equal(await page.getByRole('menu').count(), 0, 'the menu closes at once')
  await queueIs(app, THREE, 'while the server is asked')
  release()
  await told(app, `“${titleOf(T(4))}” hiện không khả dụng.`)
  await queueIs(app, THREE, 'after the refusal')

  // A song that is hidden after it was queued is still skipped, with a message, when its turn comes.
  await playNext(app, T(5))
  await queueIs(app, [T(1), T(5), T(2), T(3)])
  await uninterrupted(app)
  songRow(state, T(5)).is_active = false
  await next(app)
  await told(app, `“${titleOf(T(5))}” hiện không khả dụng.`)
  await app.playing(T(2))
  for (const id of [T(4), T(5)]) assert.equal(streams(app, id), 0, 'a hidden source is never requested')
})

test('PA5-TC-050-003-06 máy chủ lỗi hoặc không trả lời trong 2 giây', async (t) => {
  const app = await listen(t)
  const { page, state } = app
  await mark(app)
  const refused = page.getByRole('status').or(page.getByRole('alert')).filter({ hasText: `Chưa kiểm tra được “${titleOf(T(4))}”` })
  state.fail.add(`/songs/${T(4)}`)
  await playNext(app, T(4))
  await refused.first().waitFor()
  await queueIs(app, THREE, 'after a failed check')
  await refused.first().waitFor({ state: 'detached' })
  state.fail.clear()

  const release = state.hold(`/songs/${T(4)}`)
  const asked = Date.now()
  await playNext(app, T(4))
  await release.started
  await refused.first().waitFor()
  const waited = Date.now() - asked
  assert.ok(waited > 1800 && waited < 3500, `the listener is told after about 2 seconds: ${waited} ms`)
  release()
  await page.waitForTimeout(300)
  await queueIs(app, THREE, 'a late answer changes nothing')
  await playNext(app, T(4))
  await queueIs(app, [T(1), T(4), T(2), T(3)], 'the same choice works when the server answers')
  await uninterrupted(app)
})

test('PA5-TC-050-003-07 Play Next khi hàng chờ đã đầy', async (t) => {
  const app = await listen(t, span(1, 50))
  await mark(app)
  await playNext(app, T(51))
  await told(app, 'Danh sách chờ đã đủ 50 bài.')
  await uninterrupted(app)
  await queueIs(app, span(1, 50), 'a new song is refused')
  await playNext(app, T(50))
  await told(app, `“${titleOf(T(50))}” sẽ phát tiếp theo.`)
  await queueIs(app, [T(1), T(50), ...span(2, 49)], 'a queued song still moves')
  await uninterrupted(app)
  await next(app)
  await app.playing(T(50))
})

test('PA5-TC-050-003-08 Play Next khi shuffle đang bật', async (t) => {
  const app = await listen(t)
  const { page, footer } = app
  await pickLast(page)
  await button(footer, 'Phát ngẫu nhiên').click()
  assert.equal(await button(footer, 'Phát ngẫu nhiên').getAttribute('aria-pressed'), 'true')
  await playNext(app, T(4))
  await queueIs(app, [T(1), T(4), T(2), T(3)])
  await next(app)
  await app.playing(T(4))
  // Two choices: the latest first, then the earlier one, also at a natural end.
  await playNext(app, T(5))
  await playNext(app, T(6))
  await queueIs(app, [T(4), T(6), T(5), T(2), T(3)])
  await app.nearEnd()
  await app.playing(T(6))
  await next(app)
  await app.playing(T(5))
  await next(app)
  await app.playing(T(3)) // no choice left: the controlled shuffle takes the last song, not T2
})

test('PA5-TC-050-003-09 đến cuối bài hiện tại', async (t) => {
  const app = await listen(t)
  await playNext(app, T(4))
  await queueIs(app, [T(1), T(4), T(2), T(3)])
  await app.nearEnd()
  assert.ok((await app.playing(T(4))).time < 20, 'T4 started from its beginning')
  await queueIs(app, [T(4), T(2), T(3)])
  await app.nearEnd()
  await app.playing(T(2))
})

test('PA5-TC-050-003-10 tải lại trước lúc chuyển bài', async (t) => {
  const app = await listen(t)
  const order = [T(1), T(4), T(2), T(3)]
  await playNext(app, T(4))
  await queueIs(app, order)
  await app.page.reload()
  await app.expandButton(T(1)).waitFor()
  await openQueue(app)
  await queueIs(app, order, 'after F5')
  await next(app)
  await app.expandButton(T(4)).waitFor()
  await queueIs(app, order.slice(1), 'Next plays the confirmed song')
  // The choice also holds when shuffle is switched on after the reload (UC-050-003 postcondition, 054-FR-009).
  const again = await listen(t)
  await playNext(again, T(4))
  await queueIs(again, order)
  await again.page.reload()
  await again.expandButton(T(1)).waitFor()
  await pickLast(again.page)
  await button(again.footer, 'Phát ngẫu nhiên').click()
  await next(again)
  await eventually(async () => idOf(await again.footer.locator('p').first().innerText()), T(4), 'the chosen song is still next with shuffle on')
})
