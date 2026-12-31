// PA5 (Group 10): UC-050-004 reorder, UC-050-005 remove, UC-050-006 clear, UC-050-007 save the queue.
// Cases: docs/test/pa5/cases/huy.md. All API answers come from the fixture and `playlistServer` below. With PA5_LIVE=1
// they come from the real server, and app.server.rows are the playlists of A in its database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIVE, T, albums, livePlaylists, openApp, titleOf, users } from './fixtures/pa5Listener.js'

const FOUR = [T(1), T(2), T(3), T(4)]
const FIFTY = Array.from({ length: 50 }, (_, i) => T(i + 1))
const EMPTY = 'Chưa có bài nào trong hàng chờ. Chọn “Thêm vào danh sách chờ” ở menu “…” của một bài hát.'
const ALBUM = `/album/${albums.long.album_id}` // T1 to T51
const FULL = 'Danh sách chờ đã đủ 50 bài. Hãy xóa bớt bài rồi thêm lại.'
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const near = (actual, wanted, slack, what) => assert.ok(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, expected ${wanted} ± ${slack}`)

/** Read until the value is the wanted one; the last value read is what gets asserted. */
async function eventually(page, read, wanted, message, timeout = 6000) {
  const end = Date.now() + timeout
  let value = await read()
  while (JSON.stringify(value) !== JSON.stringify(wanted) && Date.now() < end) { await page.waitForTimeout(50); value = await read() }
  assert.deepEqual(value, wanted, message)
}

// ---------- The queue panel ----------

const row = (app, occurrence) => app.queuePanel.locator(`li[data-occurrence-id="${occurrence}"]`)
const up = id => `Đưa ${titleOf(id)} lên trên`
const down = id => `Đưa ${titleOf(id)} xuống dưới`
const remove = id => `Xóa ${titleOf(id)} khỏi danh sách chờ`
const clearButton = app => button(app.queuePanel, 'Xóa tất cả')
const occurrences = app => app.queuePanel.locator('ol > li').evaluateAll(rows => rows.map(node => node.dataset.occurrenceId))
const songPosition = async app => (await app.audio()).time

/** The queue as the listener reads it, and as the browser stored it. `seeds`: occurrence numbers, in order. */
async function queueIs(app, [current, ...upcoming], seeds) {
  const { page, queuePanel } = app
  const shown = () => queuePanel.evaluate(panel => ({
    current: panel.querySelector('p + div p').textContent,
    upcoming: [...panel.querySelectorAll('ol > li')].map(node => node.querySelector('p').textContent),
    counts: panel.innerText.match(/tiếp theo · \d+|\d+\/50 bài/gi).map(text => text.toLowerCase()),
  }))
  await eventually(page, shown, {
    current: titleOf(current), upcoming: upcoming.map(titleOf), counts: [`tiếp theo · ${upcoming.length}`, `${upcoming.length + 1}/50 bài`],
  }, 'the queue panel')
  await eventually(page, async () => { const { trackId, ids } = await app.storedQueue(); return { trackId, ids } }, { trackId: current, ids: [current, ...upcoming] }, 'the stored queue')
  if (seeds) assert.deepEqual(await occurrences(app), seeds.map(n => `seed-${n}`))
}

const openPanel = async (app) => { await button(app.footer, 'Danh sách chờ').click(); await app.queuePanel.waitFor() }

/** Mark the audio element and note every event that a listener would hear as an interruption. */
const mark = page => page.evaluate(() => {
  window.marked = { audio: window.pa5Audio, players: window.pa5Audios.length, src: window.pa5Audio.currentSrc, time: window.pa5Audio.currentTime, breaks: [] }
  for (const type of ['pause', 'emptied', 'seeking', 'ended']) window.pa5Audio.addEventListener(type, () => window.marked.breaks.push(type))
})
/** `id` still plays: same element, same source, no pause and no jump since `mark`. */
async function uninterrupted(app, id = T(1)) {
  await app.playing(id)
  assert.deepEqual(await app.page.evaluate(() => {
    const { audio, players, src, time, breaks } = window.marked
    return { sameElement: audio === window.pa5Audio, newPlayers: window.pa5Audios.length - players, sameSource: audio.currentSrc === src, forward: audio.currentTime > time, breaks }
  }), { sameElement: true, newPlayers: 0, sameSource: true, forward: true, breaks: [] })
}

/** Open the album page (the fixture may show only the songs of `page`) with this queue in the open panel. The first id plays. */
async function listen(t, ids = FOUR, { extra, server, page: listed, ...options } = {}) {
  const app = await openApp(t, options)
  app.queuePanel = app.page.locator('#playback-queue') // by name it is confused with the save dialog
  if (server) app.server = LIVE ? livePlaylists(app) : playlistServer(app)
  if (listed && !LIVE) app.state.albums = app.state.albums.map(album => album.album_id === '32' ? { ...album, tracks: listed } : album)
  await app.seedQueue(ids, extra)
  await app.goto(ALBUM)
  if (options.who) await app.signedIn(options.who)
  await app.expandButton(ids[0]).waitFor()
  await button(app.footer, 'Phát').click() // also opens the full player
  await app.minimize.waitFor()
  await app.playing(ids[0])
  await app.minimize.click()
  await openPanel(app)
  await queueIs(app, ids, ids.slice(1).map((_, i) => i + 1))
  await mark(app.page)
  return app
}

async function reload(app, id = T(1)) {
  await app.page.reload()
  await app.expandButton(id).waitFor()
  await openPanel(app)
}

const next = async (app, id) => { await button(app.footer, 'Bài tiếp theo').click(); return app.playing(id) }

/** Let the song reach its natural end; resolves after the browser fired `ended`. */
async function finish({ page, nearEnd }) {
  const ended = page.evaluate(() => new Promise((resolve) => {
    window.pa5Ended = window.pa5Audio.duration
    window.pa5Audio.addEventListener('ended', () => resolve(window.pa5Audio.currentTime), { once: true })
  }))
  await nearEnd()
  const heard = await ended
  assert.ok(heard > 100 && heard >= await page.evaluate(() => window.pa5Ended) - 1, `the song was heard to its end: ${heard}`)
}

/** Use the "…" menu of a song on the page behind the panel. */
async function fromMenu({ page }, id, item) {
  const menu = button(page.locator('#page-content'), `Tùy chọn cho ${titleOf(id)}`)
  if (!await menu.count()) await button(page, 'Hiện thêm bài hát').click() // the page starts with 50 songs
  await menu.scrollIntoViewIfNeeded()
  await menu.click()
  await page.getByRole('menuitem', { name: item, exact: true }).click()
}

// ---------- Real mouse drags ----------

async function grab(app, occurrence) {
  await row(app, occurrence).getByTitle('Kéo để sắp xếp').hover()
  await app.page.mouse.down()
}
async function dragOver(app, target) {
  const box = await target.boundingBox()
  await app.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 })
  await app.page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 2, { steps: 2 }) // a resting pointer keeps sending dragover
}
/** Which rows look dragged (dimmed) and which look like the drop target (outlined). */
const marksAre = (app, dragged, target) => eventually(app.page, () => app.queuePanel.locator('ol > li').evaluateAll(rows => ({
  dragged: rows.filter(node => Number(getComputedStyle(node).opacity) < 0.9).map(node => node.dataset.occurrenceId),
  target: rows.filter(node => /\b1px\b/.test(getComputedStyle(node).boxShadow)).map(node => node.dataset.occurrenceId),
})), { dragged, target }, 'the drag marks')

// ---------- Playlists ----------

/**
 * POST /playlists, GET /playlists/:id and GET /users/me/playlists as playlistService.js answers them:
 * requestKey replay, private by default, hidden songs filtered on write and on read.
 * `next`: what the coming POSTs meet: 'lost' (stored, but no answer arrives), 'down' (503 before commit) or 'readback' (503 after commit).
 */
function playlistServer({ state }) {
  const server = { rows: [], next: [], readOnly: false }
  const songOf = id => state.songs.find(song => song.song_id === id && song.is_active)
  const view = (item) => {
    const songs = item.songIds.map(songOf).filter(Boolean)
    const owner = Object.values(users).find(user => user.id === item.ownerId)
    return { id: item.id, title: item.title, description: item.description, coverUrl: null, cover: item.cover, status: item.status, ownerId: item.ownerId, owner: owner.display_name,
      isBookmarked: false, isCollaborative: false, collaborators: [], songs, trackIds: songs.map(song => song.song_id), count: songs.length,
      duration: songs.reduce((sum, song) => sum + song.duration, 0), createdAt: item.createdAt, updatedAt: item.createdAt }
  }
  state.override = async ({ path, method, who, body, json, route }) => {
    const me = who && users[who].id
    const refuse = (status, code, message) => json(null, status, { message, error: { code, details: [] } }).then(() => true)
    if (path === '/users/me/playlists' && method === 'GET') {
      if (!me) return refuse(401, 'UNAUTHORIZED', 'Sign in.')
      await json(server.rows.filter(item => item.ownerId === me).map(view))
      return true
    }
    const id = /^\/playlists\/(9\d+)$/.exec(path)?.[1]
    if (id && method === 'GET') {
      const item = server.rows.find(one => one.id === id && one.ownerId === me)
      if (!item) return refuse(404, 'NOT_FOUND', 'Playlist not found.')
      await json({ ...view(item), isOwner: true, canEdit: true })
      return true
    }
    if (path !== '/playlists' || method !== 'POST') return false
    if (!me) return refuse(401, 'UNAUTHORIZED', 'Sign in.')
    if (server.readOnly) return refuse(403, 'FORBIDDEN', 'Phiên này chỉ có quyền đọc.')
    if (!body.title?.trim() || body.title.trim().length > 80 || !/^[A-Za-z0-9:_-]{8,120}$/.test(body.requestKey)) return refuse(400, 'VALIDATION_ERROR', 'Playlist name and description are invalid.')
    const failure = server.next.shift()
    if (failure === 'down') return refuse(503, 'PLAYLIST_NOT_SAVED', 'Có lỗi xảy ra. Vui lòng thử lại.')
    let item = server.rows.find(one => one.ownerId === me && one.key === body.requestKey)
    const deduplicated = Boolean(item)
    if (!item) {
      const songIds = [...new Set(body.songIds ?? [])].filter(songOf)
      if (body.songIds?.length && !songIds.length) return refuse(422, 'SONG_NOT_IN_CATALOG', 'These songs are not in the AuraTune catalog.')
      item = { id: String(901 + server.rows.length), key: body.requestKey, ownerId: me, title: body.title.trim(), description: body.description?.trim() ?? '', cover: body.cover, status: 'Private', songIds, createdAt: new Date().toISOString() }
      server.rows.push(item)
    }
    if (failure === 'readback') return refuse(503, 'PLAYLIST_NOT_SAVED', 'Không đọc được playlist vừa lưu.')
    if (failure === 'lost') await route.abort('connectionreset')
    else await json({ ...view(item), ...(deduplicated ? { deduplicated } : {}) }, 201)
    return true
  }
  return server
}

const MIXED = [T(1), T(3), T(2)]
const dialogOf = app => app.page.getByRole('dialog', { name: 'Lưu danh sách chờ thành playlist' })
const posts = app => app.requests('/playlists', 'POST')
const askToSave = async (app) => { await button(app.queuePanel, 'Lưu thành playlist').click(); await dialogOf(app).waitFor(); return dialogOf(app) }
const nameField = dialog => dialog.getByLabel('Tên playlist')
const confirmSave = dialog => button(dialog, 'Lưu playlist').click()
const defaultName = page => page.evaluate(() => `Danh sách chờ ${new Date().toLocaleDateString('vi-VN')}`)
const stored = ({ server }) => server.rows.map(({ ownerId, status, title, songIds }) => ({ ownerId, status, title, songIds }))

/** The page of the playlist that A saved last: its address, title and songs from top to bottom. */
async function pageShows({ page, server }, title, ids) {
  await page.waitForURL(url => /^\/playlist\/\d+$/.test(url.pathname))
  assert.equal(new URL(page.url()).pathname, `/playlist/${server.rows.at(-1).id}`)
  await page.getByRole('heading', { name: title, exact: true, level: 1 }).waitFor()
  await eventually(page, () => page.locator('#page-content [data-drag-handle]').evaluateAll(nodes => nodes.map(node => node.dataset.dragHandle)), ids, 'songs of the playlist page')
  assert.deepEqual(await page.locator('#page-content [data-drag-handle]').evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace(/^Sắp xếp (.*), vị trí.*$/, '$1'))), ids.map(titleOf))
  await page.getByText(`${ids.length} bài hát`, { exact: true }).first().waitFor()
}

/** Titles of the listener's own playlists in the library, without "Bài hát đã thích". */
async function libraryIs(app, titles) {
  await app.route('/library')
  await app.page.getByRole('heading', { name: 'Thư viện', exact: true, level: 1 }).waitFor()
  await app.page.getByText(titles.length ? titles[0] : 'Bạn chưa tạo playlist nào', { exact: true }).first().waitFor()
  await eventually(app.page, () => app.page.locator('#page-content article a[aria-label^="Xem playlist"]:not([href="/playlist/liked"])')
    .evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').replace('Xem playlist ', ''))), titles, 'playlists of the library')
}
const openFromLibrary = (app, title) => app.page.locator('#page-content').getByRole('link', { name: title, exact: true }).click()

// ---------- UC-050-004 ----------

test('PA5-TC-050-004-01 kéo bài lên đầu phần sắp phát', async (t) => {
  const app = await listen(t)
  await grab(app, 'seed-3')
  await dragOver(app, row(app, 'seed-1'))
  await marksAre(app, ['seed-3'], ['seed-1'])
  await app.page.mouse.up()
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await marksAre(app, [], [])
  await button(app.queuePanel, 'Đóng danh sách chờ').click()
  await app.queuePanel.waitFor({ state: 'hidden' })
  await openPanel(app)
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await uninterrupted(app)
})

test('PA5-TC-050-004-02 nút lên/xuống bằng bàn phím', async (t) => {
  const app = await listen(t)
  const { page, queuePanel } = app
  const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label'))
  const tabTo = async (label, key = 'Tab') => {
    for (let presses = 0; await focused() !== label; presses++) { assert.ok(presses < 30, `${key} reaches ${label}`); await page.keyboard.press(key) }
  }
  await button(queuePanel, 'Đóng danh sách chờ').focus()
  await tabTo(down(T(2)))
  await page.keyboard.press('Enter')
  await queueIs(app, [T(1), T(3), T(2), T(4)], [2, 1, 3])
  await eventually(page, focused, down(T(2)))
  await queuePanel.getByText(`Đã chuyển “${titleOf(T(2))}” tới vị trí 2 trên 3.`).waitFor({ state: 'attached' })
  await page.keyboard.press('Enter')
  await queueIs(app, [T(1), T(3), T(4), T(2)], [2, 3, 1])
  await eventually(page, focused, up(T(2))) // last now, "down" is disabled
  assert.equal(await button(queuePanel, down(T(2))).isDisabled(), true)
  await page.keyboard.press('Space')
  await queueIs(app, [T(1), T(3), T(2), T(4)], [2, 1, 3])
  await eventually(page, focused, up(T(2)))
  await page.keyboard.press('Space')
  await queueIs(app, FOUR, [1, 2, 3])
  await eventually(page, focused, down(T(2))) // first now, "up" is disabled
  await tabTo(up(T(4)))
  await page.keyboard.press('Enter')
  await queueIs(app, [T(1), T(2), T(4), T(3)], [1, 3, 2])
  await eventually(page, focused, up(T(4)))
  await uninterrupted(app)
})

test('PA5-TC-050-004-03 thả vào cùng vị trí', async (t) => {
  const app = await listen(t)
  await grab(app, 'seed-2')
  await dragOver(app, row(app, 'seed-3'))
  await marksAre(app, ['seed-2'], ['seed-3']) // the drag is real
  await dragOver(app, row(app, 'seed-2'))
  await marksAre(app, ['seed-2'], [])
  await app.page.mouse.up()
  await marksAre(app, [], [])
  await queueIs(app, FOUR, [1, 2, 3])
  await uninterrupted(app)
  await queueIs(app, FOUR, [1, 2, 3])
})

test('PA5-TC-050-004-04 hủy kéo', async (t) => {
  const app = await listen(t)
  const { page, queuePanel } = app
  await grab(app, 'seed-3')
  await dragOver(app, row(app, 'seed-1'))
  await marksAre(app, ['seed-3'], ['seed-1'])
  await page.keyboard.press('Escape')
  await marksAre(app, [], [])
  await page.mouse.up()
  await queueIs(app, FOUR, [1, 2, 3])
  // Released outside the list.
  await grab(app, 'seed-3')
  await dragOver(app, row(app, 'seed-1'))
  await marksAre(app, ['seed-3'], ['seed-1'])
  await dragOver(app, queuePanel.getByRole('heading', { name: 'Danh sách chờ' }))
  await page.mouse.up()
  await marksAre(app, [], [])
  await queueIs(app, FOUR, [1, 2, 3])
  await uninterrupted(app)
  // The cancelled drags leave nothing behind: the next one works.
  await grab(app, 'seed-2')
  await dragOver(app, row(app, 'seed-1'))
  await page.mouse.up()
  await queueIs(app, [T(1), T(3), T(2), T(4)], [2, 1, 3])
})

test('PA5-TC-050-004-05 không di chuyển được bài đang phát', async (t) => {
  const app = await listen(t)
  const { page, queuePanel } = app
  const current = queuePanel.locator('p + div').first()
  await current.getByText(titleOf(T(1)), { exact: true }).waitFor()
  assert.equal(await current.getByRole('button').count(), 0)
  assert.equal(await current.getByTitle('Kéo để sắp xếp').count(), 0)
  assert.equal(await current.evaluate(node => Boolean(node.closest('[draggable="true"]') || node.querySelector('[draggable="true"]:not(img)'))), false)
  for (const name of [up(T(1)), down(T(1))]) assert.equal(await button(queuePanel, name).count(), 0)
  const box = await current.boundingBox()
  for (const x of [box.x + 34, box.x + box.width / 2]) { // from its cover, then from its title
    await page.mouse.move(x, box.y + box.height / 2)
    await page.mouse.down()
    await dragOver(app, row(app, 'seed-2'))
    await page.mouse.up()
    await queueIs(app, FOUR, [1, 2, 3])
  }
  // An upcoming song cannot take its place either.
  await grab(app, 'seed-3')
  await dragOver(app, current)
  await page.mouse.up()
  await queueIs(app, FOUR, [1, 2, 3])
  await uninterrupted(app)
})

test('PA5-TC-050-004-06 Next sau khi đổi thứ tự', async (t) => {
  const app = await listen(t)
  await grab(app, 'seed-3')
  await dragOver(app, row(app, 'seed-1'))
  await app.page.mouse.up()
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await next(app, T(4))
  await queueIs(app, [T(4), T(2), T(3)], [1, 2])
  await button(app.queuePanel, down(T(2))).click()
  await queueIs(app, [T(4), T(3), T(2)], [2, 1])
  await finish(app) // a natural end follows the new order too
  await app.playing(T(3))
  await queueIs(app, [T(3), T(2)], [1])
})

test('PA5-TC-050-004-07 hai lần xuất hiện của cùng một bài', async (t) => {
  const app = await listen(t, [T(1), T(2), T(3), T(2)])
  await grab(app, 'seed-3')
  await dragOver(app, row(app, 'seed-2'))
  await marksAre(app, ['seed-3'], ['seed-2'])
  await app.page.mouse.up()
  await queueIs(app, [T(1), T(2), T(2), T(3)], [1, 3, 2])
  // The two neighbours look the same; only the occurrence tells that they swapped.
  await button(row(app, 'seed-1'), down(T(2))).click()
  await queueIs(app, [T(1), T(2), T(2), T(3)], [3, 1, 2])
  await button(row(app, 'seed-1'), down(T(2))).click()
  await queueIs(app, [T(1), T(2), T(3), T(2)], [3, 2, 1])
  await uninterrupted(app)
  await reload(app)
  await queueIs(app, [T(1), T(2), T(3), T(2)], [3, 2, 1])
})

test('PA5-TC-050-004-08 bài hiện tại kết thúc trong lúc kéo', async (t) => {
  // T2 is dragged and becomes current; its second occurrence must not move in its place.
  const app = await listen(t, [T(1), T(2), T(3), T(2), T(4)])
  await grab(app, 'seed-1')
  await dragOver(app, row(app, 'seed-2'))
  await marksAre(app, ['seed-1'], ['seed-2'])
  await finish(app)
  await app.playing(T(2))
  await queueIs(app, [T(2), T(3), T(2), T(4)], [2, 3, 4])
  await dragOver(app, row(app, 'seed-4'))
  await app.page.mouse.up()
  await queueIs(app, [T(2), T(3), T(2), T(4)], [2, 3, 4])
  await app.playing(T(2))
  await marksAre(app, [], [])
  // Another song is dragged while T1 ends: exactly that occurrence moves, in the updated list.
  const other = await listen(t)
  await grab(other, 'seed-3')
  await dragOver(other, row(other, 'seed-2'))
  await marksAre(other, ['seed-3'], ['seed-2'])
  await finish(other)
  await other.playing(T(2))
  await queueIs(other, [T(2), T(3), T(4)], [2, 3])
  await dragOver(other, row(other, 'seed-2'))
  await other.page.mouse.up()
  await queueIs(other, [T(2), T(4), T(3)], [3, 2])
  await other.playing(T(2))
})

test('PA5-TC-050-004-09 nút vượt biên ở đầu và cuối danh sách', async (t) => {
  const app = await listen(t)
  const { page, queuePanel } = app
  const disabled = () => queuePanel.locator('ol [data-step]').evaluateAll(nodes => nodes.filter(node => node.disabled).map(node => node.getAttribute('aria-label')))
  assert.deepEqual(await disabled(), [up(T(2)), down(T(4))])
  for (const name of [up(T(2)), down(T(4))]) {
    const box = await button(queuePanel, name).boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await button(queuePanel, name).evaluate(node => { node.focus(); node.click() })
    await page.keyboard.press('Enter')
    await queueIs(app, FOUR, [1, 2, 3])
  }
  await uninterrupted(app)
  // One upcoming song: both controls are off.
  await button(queuePanel, remove(T(2))).click()
  await button(queuePanel, remove(T(3))).click()
  await queueIs(app, [T(1), T(4)], [3])
  assert.deepEqual(await disabled(), [up(T(4)), down(T(4))])
})

test('PA5-TC-050-004-10 tải lại sau khi đổi thứ tự', async (t) => {
  const app = await listen(t)
  await button(app.queuePanel, up(T(4))).click()
  await button(app.queuePanel, up(T(4))).click()
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await reload(app)
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await reload(app)
  await queueIs(app, [T(1), T(4), T(2), T(3)], [3, 1, 2])
  await app.playing(T(1)) // a reload in the same tab resumes the song
  await next(app, T(4))
  await next(app, T(2))
})

// ---------- UC-050-005 ----------

test('PA5-TC-050-005-01 bỏ một bài ở giữa', async (t) => {
  const app = await listen(t)
  await button(app.queuePanel, remove(T(3))).click()
  await queueIs(app, [T(1), T(2), T(4)], [1, 3])
  await uninterrupted(app)
  await next(app, T(2))
  await next(app, T(4))
})

test('PA5-TC-050-005-02 bỏ bài kế tiếp', async (t) => {
  const app = await listen(t)
  await button(app.queuePanel, remove(T(2))).click()
  await queueIs(app, [T(1), T(3), T(4)], [2, 3])
  await uninterrupted(app)
  await finish(app)
  await app.playing(T(3))
  await queueIs(app, [T(3), T(4)], [3])
  // The next song was chosen with "Phát tiếp theo": its pin goes with it.
  const pinned = await listen(t)
  await fromMenu(pinned, T(2), 'Phát tiếp theo')
  await button(pinned.footer, 'Phát ngẫu nhiên').click()
  await button(pinned.queuePanel, remove(T(2))).click()
  await queueIs(pinned, [T(1), T(3), T(4)], [2, 3])
  await button(pinned.footer, 'Phát ngẫu nhiên').click()
  await next(pinned, T(3))
})

test('PA5-TC-050-005-03 bỏ bài cuối của danh sách sắp phát', async (t) => {
  const app = await listen(t)
  await button(app.queuePanel, remove(T(4))).click()
  await queueIs(app, [T(1), T(2), T(3)], [1, 2])
  await button(app.queuePanel, remove(T(2))).click()
  assert.equal(await app.queuePanel.getByText(EMPTY).count(), 0)
  await button(app.queuePanel, remove(T(3))).click()
  await queueIs(app, [T(1)], [])
  await app.queuePanel.getByText(EMPTY, { exact: true }).waitFor()
  assert.equal(await clearButton(app).count(), 0)
  await uninterrupted(app)
  await finish(app)
  assert.equal((await app.stopped()).id, T(1))
})

test('PA5-TC-050-005-04 không bỏ được bài đang phát', async (t) => {
  const app = await listen(t)
  const names = await app.queuePanel.getByRole('button', { name: /^Xóa .* khỏi danh sách chờ$/ }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label')))
  assert.deepEqual(names, [T(2), T(3), T(4)].map(remove))
  const current = app.queuePanel.locator('p + div').first()
  assert.equal(await current.getByRole('button').count(), 0)
  await current.hover()
  assert.equal(await current.getByRole('button').count(), 0)
  await current.click()
  await app.page.keyboard.press('Delete')
  await queueIs(app, FOUR, [1, 2, 3])
  await uninterrupted(app)
  await queueIs(app, FOUR, [1, 2, 3])
})

test('PA5-TC-050-005-05 bỏ một trong hai mục giống bài', async (t) => {
  for (const [gone, ids, seeds] of [[1, [T(1), T(3), T(2)], [2, 3]], [3, [T(1), T(2), T(3)], [1, 2]]]) {
    const app = await listen(t, [T(1), T(2), T(3), T(2)])
    await button(row(app, `seed-${gone}`), remove(T(2))).click()
    await queueIs(app, ids, seeds)
    await uninterrupted(app)
    await next(app, ids[1])
    await next(app, ids[2])
  }
})

test('PA5-TC-050-005-06 xóa trong lúc đang chuyển bài', async (t) => {
  const app = await listen(t)
  const { state } = app
  const release = state.hold(`/songs/${T(2)}`)
  await finish(app)
  await release.started // T2 is chosen, but its check has not answered yet
  await queueIs(app, [T(2), T(3), T(4)], [2, 3])
  await button(app.queuePanel, remove(T(3))).click()
  await queueIs(app, [T(2), T(4)], [3])
  release()
  await app.playing(T(2))
  await queueIs(app, [T(2), T(4)], [3])
  await finish(app)
  await app.playing(T(4))
  assert.equal(state.calls.some(call => call.path === `/songs/${T(3)}/stream`), false)
  // The next song is removed in the last moment before the end: the updated list decides.
  const late = await listen(t)
  await button(late.queuePanel, remove(T(2))).evaluate((node) => { window.pa5Audio.currentTime = window.pa5Audio.duration - 0.6; node.click() })
  await late.playing(T(3))
  await queueIs(late, [T(3), T(4)], [3])
  assert.equal(late.state.calls.some(call => call.path === `/songs/${T(2)}/stream`), false)
})

test('PA5-TC-050-005-07 tải lại sau khi bỏ', async (t) => {
  const app = await listen(t)
  await button(app.queuePanel, remove(T(3))).click()
  await queueIs(app, [T(1), T(2), T(4)], [1, 3])
  for (let turn = 0; turn < 2; turn++) {
    await reload(app)
    await queueIs(app, [T(1), T(2), T(4)], [1, 3])
  }
  await app.playing(T(1))
  await next(app, T(2))
  await next(app, T(4))
})

test('PA5-TC-050-005-08 bấm bỏ một mục đã biến mất', async (t) => {
  const app = await listen(t)
  // A second press reaches the same button before the list is drawn again.
  await button(app.queuePanel, remove(T(3))).evaluate(node => { node.click(); node.click() })
  await queueIs(app, [T(1), T(2), T(4)], [1, 3])
  await uninterrupted(app)
  // The entry left the upcoming list because it has just become the current song.
  await button(app.queuePanel, remove(T(2))).evaluate((node) => {
    document.querySelector('footer[aria-label="Trình phát nhạc"] [aria-label="Bài tiếp theo"]').click()
    node.click()
  })
  await app.playing(T(2))
  await queueIs(app, [T(2), T(4)], [3])
  await next(app, T(4))
})

test('PA5-TC-050-005-09 bỏ mục khi bật shuffle', async (t) => {
  const app = await listen(t, [T(1), T(2), T(3), T(4), T(5)])
  const { page, footer, state } = app
  const shuffle = button(footer, 'Phát ngẫu nhiên')
  await shuffle.click()
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
  await button(app.queuePanel, remove(T(3))).click()
  await queueIs(app, [T(1), T(2), T(4), T(5)], [1, 3, 4])
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
  await uninterrupted(app)
  // Walk through every candidate that shuffle has.
  const heard = new Set()
  for (const roll of [0, 0.34, 0.67, 0.999, 0, 0.34, 0.67, 0.999]) {
    await page.evaluate((value) => { Math.random = () => value }, roll)
    const { src } = await app.audio()
    await button(footer, 'Bài tiếp theo').click()
    await page.waitForFunction(old => window.pa5Audio.currentSrc !== old && !window.pa5Audio.paused, src)
    heard.add((await app.audio()).id)
    assert.equal((await app.queuePanel.locator('ol').allInnerTexts()).join().includes(titleOf(T(3))), false)
  }
  assert.deepEqual([...heard].sort(), [T(1), T(2), T(4), T(5)])
  assert.equal(state.calls.some(call => call.path === `/songs/${T(3)}/stream`), false)
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
})

test('PA5-TC-050-005-10 bỏ một mục khi hàng chờ đầy rồi thêm lại', async (t) => {
  const app = await listen(t, FIFTY, { page: [T(20), T(51)] })
  await fromMenu(app, T(51), 'Thêm vào danh sách chờ')
  await app.toast(FULL).waitFor()
  await queueIs(app, FIFTY)
  await button(app.queuePanel, remove(T(20))).click()
  const kept = FIFTY.filter(id => id !== T(20))
  await queueIs(app, kept)
  await fromMenu(app, T(51), 'Thêm vào danh sách chờ')
  await queueIs(app, [...kept, T(51)])
  await fromMenu(app, T(20), 'Thêm vào danh sách chờ')
  await uninterrupted(app)
  await queueIs(app, [...kept, T(51)])
})

// ---------- UC-050-006 ----------

const THREE = [T(1), T(2), T(3)]
const at10 = { extra: { elapsed: 10 } }
/** Only the current song is left, with the guidance and without the clear action. */
async function cleared(app) {
  await queueIs(app, [T(1)], [])
  await app.queuePanel.getByText(EMPTY, { exact: true }).waitFor()
  assert.equal(await clearButton(app).count(), 0)
}

test('PA5-TC-050-006-01 dọn hàng chờ đang có nhiều bài', async (t) => {
  const app = await listen(t, THREE, at10)
  const before = await songPosition(app)
  assert.ok(before >= 10, `T1 plays from its saved position: ${before}`)
  await clearButton(app).click()
  await cleared(app)
  await uninterrupted(app)
  assert.ok(await songPosition(app) > before)
  await app.expandButton(T(1)).waitFor()
})

test('PA5-TC-050-006-02 dọn khi chỉ có một bài sắp tới', async (t) => {
  const app = await listen(t, [T(1), T(2)], at10)
  assert.equal(await app.queuePanel.getByText(EMPTY).count(), 0)
  await clearButton(app).click()
  await cleared(app)
  await uninterrupted(app)
})

test('PA5-TC-050-006-03 dọn ở danh sách đã rỗng', async (t) => {
  const app = await listen(t, [T(1)], at10)
  await cleared(app)
  await button(app.queuePanel, 'Đóng danh sách chờ').click()
  await openPanel(app)
  await cleared(app)
  await uninterrupted(app)
  assert.ok(await songPosition(app) > 10)
})

test('PA5-TC-050-006-04 đồng hồ tiếp tục khi dọn trong lúc phát', async (t) => {
  const app = await listen(t, THREE, at10)
  const sample = () => app.page.evaluate(() => ({ time: window.pa5Audio.currentTime, at: performance.now() }))
  const shownClock = async () => {
    const [minutes, seconds] = (await app.footer.getByRole('slider', { name: 'Tiến trình bài hát' }).getAttribute('aria-valuetext')).split(' trên ')[0].split(':').map(Number)
    return minutes * 60 + seconds
  }
  const before = await sample()
  const shown = await shownClock()
  await clearButton(app).click()
  await cleared(app)
  await uninterrupted(app)
  await app.page.waitForFunction(from => window.pa5Audio.currentTime > from + 3, before.time)
  const after = await sample()
  near(after.time - before.time, (after.at - before.at) / 1000, 0.6, 'the song advanced by the time that passed')
  assert.ok(await shownClock() >= shown + 2, 'the clock on screen moves too')
  near(await shownClock(), await songPosition(app), 1.5, 'the clock on screen')
})

test('PA5-TC-050-006-05 dọn khi bài hiện tại đang dừng', async (t) => {
  const app = await listen(t, THREE, at10)
  await button(app.footer, 'Tạm dừng').click()
  const { time } = await app.stopped()
  assert.ok(time >= 10)
  await clearButton(app).click()
  await cleared(app)
  assert.equal((await app.stopped()).time, time)
  await button(app.footer, 'Phát').click()
  await app.minimize.click()
  assert.ok((await app.playing(T(1))).time > time, 'T1 goes on from where it was paused')
})

test('PA5-TC-050-006-06 thêm bài mới sau khi dọn', async (t) => {
  const app = await listen(t, THREE, at10)
  await clearButton(app).click()
  await cleared(app)
  await fromMenu(app, T(6), 'Thêm vào danh sách chờ')
  await queueIs(app, [T(1), T(6)])
  await fromMenu(app, T(2), 'Thêm vào danh sách chờ') // a song that was cleared may come back
  await fromMenu(app, T(7), 'Phát tiếp theo')
  await queueIs(app, [T(1), T(7), T(6), T(2)])
  assert.equal(await clearButton(app).count(), 1)
  await uninterrupted(app)
  await finish(app)
  await app.playing(T(7))
  await next(app, T(6))
})

test('PA5-TC-050-006-07 tải lại sau khi dọn', async (t) => {
  const app = await listen(t, THREE, at10)
  await clearButton(app).click()
  await cleared(app)
  const time = await songPosition(app)
  for (let turn = 0; turn < 2; turn++) {
    await reload(app)
    await cleared(app)
  }
  assert.ok((await app.playing(T(1))).time >= time - 1, 'T1 keeps its position')
})

test('PA5-TC-050-006-08 dọn lúc bật shuffle', async (t) => {
  const app = await listen(t, THREE, at10)
  const shuffle = button(app.footer, 'Phát ngẫu nhiên')
  await shuffle.click()
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
  await clearButton(app).click()
  await cleared(app)
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
  await uninterrupted(app)
  await finish(app) // shuffle has nothing left to pick
  assert.equal((await app.stopped()).id, T(1))
  assert.equal(await shuffle.getAttribute('aria-pressed'), 'true')
})

test('PA5-TC-050-006-09 bấm dọn liên tiếp', async (t) => {
  const app = await listen(t, THREE, at10)
  await clearButton(app).evaluate(node => { node.click(); node.click(); node.click() })
  await cleared(app)
  await uninterrupted(app)
  // A real double click on the button, after two songs were added again.
  await fromMenu(app, T(6), 'Thêm vào danh sách chờ')
  await fromMenu(app, T(7), 'Thêm vào danh sách chờ')
  await queueIs(app, [T(1), T(6), T(7)])
  const box = await clearButton(app).boundingBox()
  await app.page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
  await cleared(app)
  await uninterrupted(app)
  await cleared(app)
})

test('PA5-TC-050-006-10 kết thúc bài hiện tại sau khi dọn', async (t) => {
  const off = await listen(t, THREE, at10)
  await clearButton(off).click()
  await cleared(off)
  await finish(off)
  const end = await off.stopped()
  assert.equal(end.id, T(1))
  near(end.time, end.duration, 0.5, 'T1 stands at its end')
  await cleared(off)
  const one = await listen(t, THREE, at10)
  await button(one.footer, 'Bật lặp lại').click()
  await button(one.footer, 'Lặp lại danh sách').click()
  await one.footer.locator('[data-aura-icon="repeatOne"]').waitFor()
  await clearButton(one).click()
  await cleared(one)
  for (let turn = 0; turn < 2; turn++) {
    await finish(one)
    assert.ok((await one.playing(T(1))).time < 20, 'T1 restarted')
    await cleared(one)
  }
  for (const app of [off, one]) assert.equal(app.state.calls.some(call => [T(2), T(3)].some(id => call.path === `/songs/${id}/stream`)), false)
})

// ---------- UC-050-007 ----------

const asA = { who: 'A', server: true }

test('PA5-TC-050-007-01 lưu bài đang phát và hai bài tiếp theo', async (t) => {
  const app = await listen(t, MIXED, asA)
  const { page } = app
  const title = await defaultName(page)
  const dialog = await askToSave(app)
  assert.equal(await nameField(dialog).inputValue(), title)
  await dialog.getByText('3 bài đang phát và tiếp theo sẽ được thêm theo đúng thứ tự trong danh sách chờ.', { exact: true }).waitFor()
  assert.equal(posts(app).length, 0)
  await confirmSave(dialog)
  await pageShows(app, title, MIXED)
  await app.toast(`Đã lưu 3 bài từ danh sách chờ vào “${title}”.`).waitFor()
  assert.deepEqual(stored(app), [{ ownerId: users.A.id, status: 'Private', title, songIds: MIXED }])
  assert.equal(posts(app).length, 1)
  assert.equal(posts(app)[0].who, 'A')
  await queueIs(app, MIXED, [1, 2])
  await uninterrupted(app)
  await libraryIs(app, [title])
  await openFromLibrary(app, title)
  await page.reload()
  await pageShows(app, title, MIXED)
})

test('PA5-TC-050-007-02 đổi thứ tự rồi lưu với tên PA5 Huy', async (t) => {
  const app = await listen(t, MIXED, asA)
  await button(app.queuePanel, up(T(2))).click()
  await queueIs(app, THREE, [2, 1])
  const dialog = await askToSave(app)
  await nameField(dialog).fill('PA5 Huy')
  await confirmSave(dialog)
  await pageShows(app, 'PA5 Huy', THREE)
  await uninterrupted(app)
  await libraryIs(app, ['PA5 Huy'])
  await app.page.reload()
  await app.signedIn('A')
  await libraryIs(app, ['PA5 Huy'])
  await openFromLibrary(app, 'PA5 Huy')
  await pageShows(app, 'PA5 Huy', THREE)
  assert.deepEqual(stored(app), [{ ownerId: users.A.id, status: 'Private', title: 'PA5 Huy', songIds: THREE }])
})

test('PA5-TC-050-007-03 hủy hộp thoại lưu', async (t) => {
  const app = await listen(t, MIXED, asA)
  const { page } = app
  const url = page.url()
  for (const cancel of [dialog => button(dialog, 'Hủy').click(), dialog => button(dialog, 'Đóng').click(), () => page.keyboard.press('Escape')]) {
    const dialog = await askToSave(app)
    await nameField(dialog).fill('Không lưu')
    await cancel(dialog)
    await dialog.waitFor({ state: 'detached' })
    await queueIs(app, MIXED, [1, 2])
    assert.equal(await page.evaluate(() => document.activeElement.textContent.trim()), 'Lưu thành playlist')
  }
  assert.equal(page.url(), url)
  await uninterrupted(app)
  await libraryIs(app, [])
  assert.equal(posts(app).length, 0)
  assert.deepEqual(app.server.rows, [])
})

test('PA5-TC-050-007-04 khách mở lưu, trở về rồi đăng nhập', async (t) => {
  const app = await listen(t, MIXED, { server: true })
  const { page } = app
  const url = page.url()
  // Dismissed: the listener goes back without signing in.
  await button(app.queuePanel, 'Lưu thành playlist').click()
  await page.waitForURL('**/login?next=*')
  await app.queuePanel.waitFor({ state: 'hidden' })
  await page.goBack()
  await page.waitForURL(url)
  await app.queuePanel.waitFor() // the panel is open again
  await queueIs(app, MIXED, [1, 2])
  await uninterrupted(app)
  assert.equal(await dialogOf(app).count(), 0)
  assert.equal(posts(app).length, 0)
  await app.toast('Đăng nhập để lưu danh sách chờ thành playlist.').waitFor({ state: 'detached' })
  // Signed in the second time.
  await button(app.queuePanel, 'Lưu thành playlist').click()
  await page.waitForURL(`**/login?next=${encodeURIComponent(ALBUM)}`)
  await app.toast('Đăng nhập để lưu danh sách chờ thành playlist.').waitFor()
  await page.locator('main input[type="email"]').fill(users.A.email)
  await page.locator('main input[type="password"]').fill(users.A.password ?? 'Fixture-Only-1!')
  await page.locator('main button[type="submit"]').click()
  await app.signedIn('A')
  await page.waitForURL(url)
  await app.queuePanel.waitFor()
  await queueIs(app, MIXED, [1, 2])
  await uninterrupted(app)
  // Nothing is saved until the listener confirms.
  assert.equal(posts(app).length, 0)
  const title = await defaultName(page)
  const dialog = await askToSave(app)
  assert.equal(posts(app).length, 0)
  await confirmSave(dialog)
  await pageShows(app, title, MIXED)
  assert.deepEqual(stored(app), [{ ownerId: users.A.id, status: 'Private', title, songIds: MIXED }])
})

test('PA5-TC-050-007-05 máy chủ từ chối quyền lưu', async (t) => {
  const app = await listen(t, MIXED, asA)
  app.server.readOnly = true
  const dialog = await askToSave(app)
  await nameField(dialog).fill('Chỉ đọc')
  await confirmSave(dialog)
  assert.equal(await dialog.getByRole('alert').innerText(), 'Phiên này chỉ có quyền đọc.')
  assert.equal(await nameField(dialog).inputValue(), 'Chỉ đọc')
  assert.equal(posts(app).length, 1, 'a refusal is not sent again by itself')
  await button(dialog, 'Hủy').click()
  await queueIs(app, MIXED, [1, 2])
  await uninterrupted(app)
  await libraryIs(app, [])
  assert.deepEqual(app.server.rows, [])
})

test('PA5-TC-050-007-06 tên playlist không hợp lệ', async (t) => {
  const app = await listen(t, MIXED, asA)
  const dialog = await askToSave(app)
  const about = dialog.getByLabel(/^Mô tả/)
  await about.fill('Nghe buổi tối')
  for (const name of ['     ', '']) {
    await nameField(dialog).fill(name)
    await confirmSave(dialog)
    assert.equal(await dialog.getByRole('alert').innerText(), 'Vui lòng đặt tên cho playlist.')
    assert.equal(await nameField(dialog).getAttribute('aria-invalid'), 'true')
    assert.equal(await nameField(dialog).inputValue(), name)
    assert.equal(await about.inputValue(), 'Nghe buổi tối')
  }
  await uninterrupted(app)
  assert.equal(posts(app).length, 0)
  assert.deepEqual(app.server.rows, [])
  // The same dialog saves once the name is corrected.
  await nameField(dialog).fill('Tên đã sửa')
  assert.equal(await dialog.getByRole('alert').count(), 0)
  await confirmSave(dialog)
  await pageShows(app, 'Tên đã sửa', MIXED)
  assert.equal(app.server.rows[0].description, 'Nghe buổi tối')
  assert.equal(app.server.rows.length, 1)
})

test('PA5-TC-050-007-07 lưu hàng chờ 50 bài', async (t) => {
  const app = await listen(t, FIFTY, { ...asA, page: [T(51)] })
  await fromMenu(app, T(51), 'Thêm vào danh sách chờ')
  await app.toast(FULL).waitFor()
  await queueIs(app, FIFTY)
  const dialog = await askToSave(app)
  await dialog.getByText(/^50 bài đang phát và tiếp theo/).waitFor()
  await nameField(dialog).fill('Năm mươi bài')
  await confirmSave(dialog)
  await pageShows(app, 'Năm mươi bài', FIFTY)
  await uninterrupted(app)
  await app.page.reload()
  await pageShows(app, 'Năm mươi bài', FIFTY)
  assert.deepEqual(stored(app), [{ ownerId: users.A.id, status: 'Private', title: 'Năm mươi bài', songIds: FIFTY }])
  assert.deepEqual((await app.storedQueue()).ids, FIFTY)
})

test('PA5-TC-050-007-08 bài bị ẩn trước lúc lưu', async (t) => {
  const app = await listen(t, MIXED, asA)
  app.state.songs.find(song => song.song_id === T(3)).is_active = false
  const dialog = await askToSave(app)
  await nameField(dialog).fill('Có bài ẩn')
  await confirmSave(dialog)
  await pageShows(app, 'Có bài ẩn', [T(1), T(2)])
  assert.deepEqual(posts(app)[0].body.songIds, MIXED)
  assert.deepEqual(app.server.rows[0].songIds, [T(1), T(2)])
  await app.toast('Đã lưu 2 bài từ danh sách chờ vào “Có bài ẩn”. 1 bài không còn khả dụng nên không được lưu.').waitFor()
  await uninterrupted(app)
})

test('PA5-TC-050-007-09 mất phản hồi khi lưu rồi thử lại', async (t) => {
  for (const failure of ['lost', 'down', 'readback']) {
    const app = await listen(t, MIXED, asA)
    const name = `Thử lại ${failure}`
    app.server.next = [failure, failure] // the first try and the automatic second one
    const dialog = await askToSave(app)
    await nameField(dialog).fill(name)
    await confirmSave(dialog)
    await dialog.getByRole('alert').waitFor()
    assert.match(await dialog.getByRole('alert').innerText(), /^Chưa xác nhận được playlist đã lưu đủ bài hát\./)
    assert.equal(await nameField(dialog).inputValue(), name)
    assert.equal(app.server.rows.length, failure === 'down' ? 0 : 1)
    if (failure === 'readback') assert.deepEqual(app.server.rows[0].songIds, MIXED)
    await queueIs(app, MIXED, [1, 2])
    const answer = app.page.waitForResponse(response => response.url().endsWith('/playlists') && response.request().method() === 'POST')
    await confirmSave(dialog)
    // Only a save that had been stored comes back as a repeated one (contract 061).
    assert.equal((await (await answer).json()).data.deduplicated, failure === 'down' ? undefined : true)
    await pageShows(app, name, MIXED)
    assert.equal(posts(app).length, 3)
    assert.equal(new Set(posts(app).map(call => call.body.requestKey)).size, 1, 'every try is the same request')
    assert.deepEqual(stored(app), [{ ownerId: users.A.id, status: 'Private', title: name, songIds: MIXED }])
    await uninterrupted(app)
    await libraryIs(app, [name])
    await app.page.reload()
    await app.signedIn('A')
    await libraryIs(app, [name])
  }
})

test('PA5-TC-050-007-10 B không đọc được playlist riêng của A', async (t) => {
  const app = await listen(t, MIXED, asA)
  const { page } = app
  const dialog = await askToSave(app)
  await nameField(dialog).fill('Riêng của A')
  await confirmSave(dialog)
  await pageShows(app, 'Riêng của A', MIXED)
  await app.toast(/^Đã lưu 3 bài/).waitFor({ state: 'detached' }) // the message to A names the playlist for 3 s
  await app.logout('A')
  await app.login('B')
  await libraryIs(app, LIVE ? ['PA5 Shared Collab'] : []) // the seed shares this one with B
  const [{ id }] = app.server.rows
  const seen = app.requests(`/playlists/${id}`).length
  await app.route(`/playlist/${id}`)
  await page.getByText('Không tìm thấy playlist', { exact: true }).waitFor()
  assert.ok(app.requests(`/playlists/${id}`).slice(seen).some(call => call.who === 'B'), 'B asked the server')
  assert.equal(await page.getByText('Riêng của A').count(), 0)
  assert.equal(await page.locator('#page-content [data-drag-handle]').count(), 0)
  await app.logout('B')
  await app.login('A')
  await libraryIs(app, ['Riêng của A'])
  await openFromLibrary(app, 'Riêng của A')
  await pageShows(app, 'Riêng của A', MIXED)
  await button(page, 'Phát playlist').click()
  await app.playing(T(1))
  await next(app, T(3))
  await finish(app)
  await app.playing(T(2))
  assert.deepEqual((await app.storedQueue()).ids, [T(2)])
  assert.equal(app.server.rows.length, 1)
})
