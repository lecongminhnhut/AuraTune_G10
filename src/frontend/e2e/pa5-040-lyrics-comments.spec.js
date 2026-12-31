// PA5 (Group 10): UC-040-005 synchronized lyrics, UC-040-008/009/010 read, post and delete comments.
// Cases: docs/test/pa5/cases/huy.md. All API answers come from the fixture and from the comment table
// below, so a passing permission case proves how the UI reacts, not the rule of the real server.
// With PA5_LIVE=1 the live cases run on the real server, and the table is the one of its database.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isDeepStrictEqual } from 'node:util'
import { API, LIVE, T, liveComments, liveLyrics, openApp, titleOf, users } from './fixtures/pa5Listener.js'

const [T1, T2, T3] = [T(1), T(2), T(3)]
const button = (scope, name) => scope.getByRole('button', { name, exact: true })
const tab = (app, name) => app.full.getByRole('tab', { name, exact: true })
const panelOf = app => app.full.locator('#now-playing-panel')
const near = (actual, wanted, slack, what) => assert.ok(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, expected ${wanted} ± ${slack}`)
const inside = (value, from, to, what) => assert.ok(value >= from && value < to, `${what}: ${value}, expected [${from}, ${to})`)
/** Read until the value is the wanted one; the last value read is what a failure reports. */
async function until(read, wanted, what, ms = 8000) {
  const end = Date.now() + ms
  let got = await read()
  while (!isDeepStrictEqual(got, wanted) && Date.now() < end) { await new Promise(done => setTimeout(done, 50)); got = await read() }
  assert.deepEqual(got, wanted, what)
}
/** Time for a late answer to do its damage before the state is read again. */
const settle = app => app.page.waitForTimeout(700)

async function nowPlaying(app, id) {
  await until(() => app.full.locator('#now-playing-title').innerText(), titleOf(id), 'song title of the full player')
}
async function change(app, name, id) {
  await button(app.full, name).click()
  await nowPlaying(app, id)
}
/** Play the first song from the bottom bar, which opens the full player. */
async function listen(app, ids) {
  await app.seedQueue(ids)
  await app.goto('/charts')
  if (app.state.who) await app.signedIn(app.state.who)
  await app.footer.getByText(titleOf(ids[0]), { exact: true }).waitFor()
  await button(app.footer, 'Phát').click()
  await nowPlaying(app, ids[0])
  await app.playing(ids[0])
  return app
}

// ---------- UC-040-005 ----------

const [FIRST, SECOND, LAST] = liveLyrics?.timed ?? ['Dòng mở đầu', 'Dòng thứ hai', 'Dòng cuối'] // 0, 10 and 25 seconds
const [LT, KL] = [liveLyrics?.LT ?? T2, liveLyrics?.KL ?? T3] // plain text, no lyrics
const PLAIN = liveLyrics?.plain ?? 'Lời thường câu một\nLời thường câu hai\n\nLời thường đoạn sau'
const NO_LYRICS = 'Bài hát này chưa có lời.'
const linesOf = app => app.full.locator('[data-lyric-line]')
const line = (app, text) => linesOf(app).filter({ hasText: text })
const current = app => app.full.locator('[data-lyric-line][aria-current="true"]').allInnerTexts()
const slider = app => app.full.getByRole('slider', { name: 'Tua bài hát' })
const lyricsApp = async (t, ids = [T1, LT, KL], setup) => {
  const app = await openApp(t)
  if (!LIVE) app.state.lyrics.set(LT, { synced: [], plain: PLAIN })
  await setup?.(app)
  return listen(app, ids)
}
/** Note every change of the emphasized line with the media clock of that frame. */
const watchLines = page => page.evaluate(() => {
  window.pa5Lines = []
  const look = () => {
    const text = [...document.querySelectorAll('#full-screen-player [aria-current="true"][data-lyric-line]')].map(node => node.textContent).join(' + ')
    if (text && window.pa5Lines.at(-1)?.text !== text) window.pa5Lines.push({ text, time: window.pa5Audio.currentTime })
    window.pa5Frame = requestAnimationFrame(look)
  }
  cancelAnimationFrame(window.pa5Frame)
  look()
})
// Two frames later: the page notes a change on the frame after the one that shows it.
const seenLines = page => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done(window.pa5Lines)))))

test('PA5-TC-040-005-01 dòng lời đổi đúng ở giây 10 và 25', async (t) => {
  const app = await lyricsApp(t)
  await until(() => linesOf(app).allInnerTexts(), [FIRST, SECOND, LAST])
  assert.deepEqual(await current(app), [FIRST])
  for (const [from, at, before, next] of [[6, 10, FIRST, SECOND], [21, 25, SECOND, LAST]]) {
    await slider(app).fill(String(from))
    await until(() => current(app), [before])
    await watchLines(app.page)
    await app.page.waitForFunction(text => window.pa5Lines.some(entry => entry.text === text), next)
    const seen = await seenLines(app.page)
    assert.deepEqual(seen.map(entry => entry.text), [before, next], 'one line at a time, straight to the next one')
    inside(seen[1].time, at, at + 1, `clock when "${next}" lights up`)
  }
  // Just before, at and after each mark, with the clock standing still.
  await button(app.full, 'Tạm dừng').click()
  await app.stopped()
  for (const [second, text] of [[9, FIRST], [10, SECOND], [11, SECOND], [24, SECOND], [25, LAST], [26, LAST], [0, FIRST]]) {
    await slider(app).fill(String(second))
    await until(() => current(app), [text], `line at second ${second}`)
    near((await app.audio()).time, second, 0.05, 'media clock')
  }
  const size = text => line(app, text).evaluate(node => parseFloat(getComputedStyle(node).fontSize))
  await app.page.waitForFunction(() => document.querySelector('[data-lyric-line][data-state="current"]').getAnimations().length === 0)
  assert.ok(await size(FIRST) > await size(SECOND), 'the current line stands out')
})

test('PA5-TC-040-005-02 mở lời khi bài đang ở giữa', async (t) => {
  const app = await lyricsApp(t)
  await slider(app).fill('13')
  await app.minimize.click()
  await app.minimize.waitFor({ state: 'hidden' })
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 14 && !window.pa5Audio.paused)
  await watchLines(app.page)
  await button(app.footer, 'Xem lời bài hát').click()
  await until(() => current(app), [SECOND])
  const media = await app.playing(T1)
  inside(media.time, 14, 25, 'media clock')
  const seen = await seenLines(app.page)
  assert.deepEqual(seen.map(entry => entry.text), [SECOND], 'no other line flashed while the panel opened')
  await app.page.waitForFunction(text => window.pa5Lines.at(-1).text === text, LAST, { timeout: 20000 })
  inside((await seenLines(app.page)).at(-1).time, 25, 26, 'the panel keeps following the song')
})

test('PA5-TC-040-005-03 chọn một dòng để nhảy tới', async (t) => {
  const app = await lyricsApp(t)
  await line(app, LAST).click()
  await until(() => current(app), [LAST])
  const jumped = await app.playing(T1)
  inside(jumped.time, 25, 32, 'clock after choosing the line of second 25')
  await button(app.full, 'Tạm dừng').click()
  await app.stopped()
  // 044-FR-012: choosing a line continues playback, also from a pause and from the keyboard.
  await line(app, SECOND).focus()
  await app.page.keyboard.press('Enter')
  await until(() => current(app), [SECOND])
  inside((await app.playing(T1)).time, 10, 17, 'clock after choosing the line of second 10')
  await button(app.full, 'Tạm dừng').waitFor()
})

test('PA5-TC-040-005-04 tua bằng thanh tiến độ', async (t) => {
  const app = await lyricsApp(t)
  const box = await slider(app).boundingBox()
  const { duration } = await app.audio()
  for (const [second, text] of [[60, LAST], [16, SECOND], [3, FIRST]]) {
    await app.page.mouse.click(box.x + box.width * second / duration, box.y + box.height / 2)
    await until(() => current(app), [text], `line after seeking to ${second}`)
    near((await app.audio()).time, second, 4, 'media clock')
  }
  inside((await app.playing(T1)).time, 1, 10, 'the song plays on from there')
  assert.deepEqual(await current(app), [FIRST])
})

test('PA5-TC-040-005-05 tạm dừng giữ nguyên dòng lời', async (t) => {
  const app = await lyricsApp(t)
  await slider(app).fill('6')
  await until(() => current(app), [FIRST])
  await button(app.full, 'Tạm dừng').click()
  const paused = await app.stopped()
  inside(paused.time, 6, 10, 'paused before the second line')
  await watchLines(app.page)
  await app.page.waitForTimeout(5000) // longer than the time left to second 10
  assert.deepEqual((await seenLines(app.page)).map(entry => entry.text), [FIRST])
  assert.equal((await app.audio()).time, paused.time)
  await button(app.full, 'Phát').click()
  await until(() => current(app), [SECOND], 'the line moves again after resuming')
  inside((await seenLines(app.page)).at(-1).time, 10, 11, 'clock of the change')
})

test('PA5-TC-040-005-06 lời thường không gán thời gian', async (t) => {
  const app = await lyricsApp(t, [LT, T1])
  const plain = panelOf(app).getByText(PLAIN.split('\n')[0])
  await until(() => plain.innerText(), PLAIN)
  assert.equal(await linesOf(app).count(), 0)
  assert.equal(await panelOf(app).locator('[aria-current], [title^="Phát từ"], button').count(), 0)
  await slider(app).fill('30')
  await app.playing(LT)
  assert.equal((await panelOf(app).innerText()).trim(), PLAIN, 'text only: no clock, nothing emphasized')
  await plain.click()
  inside((await app.playing(LT)).time, 30, 40, 'plain text does not seek')
})

test('PA5-TC-040-005-07 bài không có lời', async (t) => {
  const app = await lyricsApp(t, [T1, KL])
  await until(() => current(app), [FIRST])
  await change(app, 'Bài tiếp theo', KL)
  await panelOf(app).getByText(NO_LYRICS).waitFor()
  assert.equal(await linesOf(app).count(), 0)
  assert.equal(await panelOf(app).getByText(FIRST).count(), 0)
  await app.playing(KL)
  assert.equal(await panelOf(app).getByText(NO_LYRICS).isVisible(), true)
})

test('PA5-TC-040-005-08 đổi bài khi đang xem lời', async (t) => {
  let release
  const app = await lyricsApp(t, undefined, ({ state }) => { release = state.hold(`/songs/${T1}/lyrics`) })
  await release.started
  await panelOf(app).getByText('Đang tải lời bài hát…').waitFor()
  await change(app, 'Bài tiếp theo', LT)
  await until(() => panelOf(app).innerText(), PLAIN)
  release()
  await settle(app)
  assert.equal(await panelOf(app).innerText(), PLAIN, 'the late lyrics of T1 are dropped')
  assert.equal(await linesOf(app).count(), 0)
  // The other way round: the lines of T1 are on screen and the next song answers slowly.
  await slider(app).fill('0')
  await change(app, 'Bài trước', T1)
  await until(() => linesOf(app).allInnerTexts(), [FIRST, SECOND, LAST])
  const slow = app.state.hold(`/songs/${LT}/lyrics`)
  await change(app, 'Bài tiếp theo', LT)
  await slow.started
  await until(() => linesOf(app).count(), 0, 'no line of T1 under the title of the next song')
  slow()
  await until(() => panelOf(app).innerText(), PLAIN)
  await app.playing(LT)
})

test('PA5-TC-040-005-09 qua tab bình luận rồi trở lại', async (t) => {
  const app = await lyricsApp(t)
  await line(app, SECOND).click()
  await tab(app, 'Bình luận').click()
  await panelOf(app).getByLabel(`Bình luận về ${titleOf(T1)}`).waitFor()
  assert.equal(await linesOf(app).count(), 0)
  await tab(app, 'Lời bài hát').click()
  await until(() => current(app), [SECOND])
  inside((await app.playing(T1)).time, 10, 25, 'media clock')
  await tab(app, 'Bình luận').click()
  await change(app, 'Bài tiếp theo', LT)
  await tab(app, 'Lời bài hát').click()
  await until(() => panelOf(app).innerText(), PLAIN)
  assert.equal(await linesOf(app).count(), 0)
  await app.playing(LT)
})

test('PA5-TC-040-005-10 tải lời lỗi vẫn nghe được và thử lại được', async (t) => {
  const path = `/songs/${T1}/lyrics`
  const app = await lyricsApp(t, undefined, ({ state }) => state.fail.add(path))
  const alert = panelOf(app).getByRole('alert')
  await alert.getByText('Không tải được lời bài hát.').waitFor()
  assert.equal(await panelOf(app).getByText(NO_LYRICS).count(), 0, 'an error is not "no lyrics"')
  const { src } = await app.playing(T1)
  const asked = app.requests(path).length
  await button(alert, 'Thử lại').click()
  await until(() => app.requests(path).length, asked + 1)
  await alert.waitFor()
  app.state.fail.clear()
  await button(alert, 'Thử lại').click()
  await until(() => linesOf(app).allInnerTexts(), [FIRST, SECOND, LAST])
  assert.equal(await alert.count(), 0)
  assert.equal((await app.playing(T1)).src, src, 'the song was never reloaded')
})

// ---------- Comments: a table that answers like commentController.js ----------

const PAGE = 50
const PREVIEW = 3 // REPLY_PREVIEW_COUNT of commentRepository.js
const EMPTY = 'Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận!'
const OFFLINE = 'Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.'
const MAYBE_STORED = 'Bình luận này có thể đã được lưu: bạn đã có một bình luận giống hệt ở đây. Nếu vẫn muốn đăng thêm, hãy bấm gửi lần nữa.'
const tokenOf = who => `fixture.${Buffer.from(JSON.stringify({ user_id: users[who].id, session_id: `${users[who].id}-session` })).toString('base64url')}.fixture`

function commentTable() {
  if (LIVE) return liveComments()
  const table = {
    rows: [],
    nextId: 1,
    add(who, song, content, { parent = null, minutes = 0 } = {}) {
      const row = { id: String(table.nextId++), song, who, content, parent, at: new Date(Date.now() - minutes * 60_000).toISOString(), deleted: false }
      table.rows.push(row)
      return row
    },
    find: id => table.rows.find(row => row.id === id),
    replies: id => table.rows.filter(row => row.parent === id),
    /** Delete as the controller does. */
    remove(id) {
      const row = table.find(id)
      if (!row.parent && table.replies(id).length) { Object.assign(row, { deleted: true, content: '' }); return { id, soft_deleted: true, removed_parent_id: null } }
      table.rows = table.rows.filter(item => item !== row)
      const parent = row.parent && table.find(row.parent)
      const orphan = parent?.deleted && !table.replies(parent.id).length
      if (orphan) table.rows = table.rows.filter(item => item !== parent)
      return { id, soft_deleted: false, removed_parent_id: orphan ? parent.id : null }
    },
    /** Ids of the top-level comments of a song, newest first, as every visitor should read them. */
    threads: song => table.rows.filter(row => row.song === song && !row.parent).map(row => row.id).reverse(),
    songOf: song => table.rows.filter(row => row.song === song).map(row => ({ ...row })),
    /** Let an app use this table. The result may be edited: admins, expired, before (a case's own answer). */
    serve(app, { admins = [] } = {}) {
      const api = { admins: new Set(admins), expired: false, before: null }
      app.api = api
      app.table = table
      app.state.override = async (request) => {
        const { path, method, query, who, body, json, route } = request
        if (path === '/auth/login') api.expired = false
        if (path === '/auth/refresh' && api.admins.has(app.state.who)) {
          const person = app.state.who
          await route.fulfill({ json: { status: 'success', data: { access_token: tokenOf(person), expires_in: 900, user: { ...users[person], role: 'admin' } } } }).catch(() => {})
          return true
        }
        const [, song, comment, replies] = /^(?:\/songs\/([^/]+)\/comments|\/comments\/([^/]+?)(\/replies)?)$/.exec(path) ?? []
        if (!song && !comment) return false
        const ok = (data, status = 200, extra = {}) => json(data, status, extra).then(() => true)
        const no = (status, error, message) => json(null, status, { error, message }).then(() => true)
        const view = row => ({ id: row.id, song_id: row.song, parent_id: row.parent, content: row.content, created_at: row.at, deleted: row.deleted,
          author: row.deleted ? null : { id: users[row.who].id, name: users[row.who].display_name, avatar_url: null },
          can_delete: !row.deleted && Boolean(who) && (row.who === who || api.admins.has(who)) })
        if ((method === 'GET' ? who && api.expired : !who || api.expired)) return no(401, { code: 'UNAUTHORIZED', details: [] }, 'Authentication is required.')
        if (await api.before?.({ ...request, no })) return true
        const limit = Number(query.limit ?? PAGE)
        const page = (rows, shape) => ok(rows.slice(0, limit).map(shape), 200, { pagination: { limit, has_more: rows.length > limit, ...(song && { next_before: rows.length > limit ? rows[limit - 1].id : null }) } })
        if (method === 'GET' && song) {
          if (!(limit >= 1 && limit <= 100)) return no(400, 'invalid_limit', 'limit phải là số nguyên từ 1 đến 100.')
          return page(table.threads(song).filter(id => !query.before || Number(id) < Number(query.before)).map(table.find), row => ({ ...view(row), replies: table.replies(row.id).slice(0, PREVIEW).map(view), reply_count: table.replies(row.id).length }))
        }
        if (method === 'GET' && replies) return table.find(comment) ? page(table.replies(comment).filter(row => Number(row.id) > Number(query.after ?? 0)), view) : no(404, 'comment_not_found', 'Không tìm thấy bình luận.')
        if (method === 'POST' && song) {
          const content = typeof body?.content === 'string' ? body.content.trim() : ''
          if (!content || [...content].length > 300) return no(400, 'invalid_comment', 'Bình luận phải có từ 1 đến 300 ký tự.')
          const parent = body.parent_id == null ? null : table.find(String(body.parent_id))
          if (parent === undefined) return no(404, 'parent_not_found', 'Bình luận bạn trả lời không còn tồn tại.')
          const row = table.add(who, song, content, { parent: parent && (parent.parent ?? parent.id) })
          return ok(row.parent ? view(row) : { ...view(row), replies: [], reply_count: 0 }, 201)
        }
        const row = table.find(comment)
        if (!row || row.deleted) return no(404, 'comment_not_found', 'Không tìm thấy bình luận.')
        if (row.who !== who && !api.admins.has(who)) return no(403, 'forbidden', 'Bạn chỉ có thể xóa bình luận của mình.')
        return ok(table.remove(comment))
      }
      return api
    },
  }
  return table
}

/** T1 has two pages of comments by A and B (or `count` of them), T2 none, T3 two. */
function seeded(count = PAGE + 5) {
  const table = commentTable()
  table.add('B', T3, 'Ý kiến của B về bài ba', { minutes: 90 })
  table.add('A', T3, 'Ý kiến của A về bài ba', { minutes: 80 })
  const ages = [0, 5, 180, 2880, 60 * 24 * 40] // newest first, then one minute apart
  for (let i = count; i >= 1; i--) table.add(i % 2 ? 'A' : 'B', T1, `Cảm nhận bài một, mục ${i}.`, { minutes: ages[i - 1] ?? ages.at(-1) + i })
  return table
}

const listOf = app => panelOf(app).getByLabel(/^Bình luận về /)
/** Comments as a visitor reads them; `replies: false` keeps the first one of each thread. */
const read = (app, { replies = true } = {}) => listOf(app).locator(':scope > div').evaluateAll((threads, all) => threads.flatMap(thread =>
  [...thread.querySelectorAll('time')].slice(0, all ? undefined : 1).map((time) => {
    const head = time.closest('p')
    return { author: head.querySelector('span').textContent, time: time.textContent, text: head.nextElementSibling.textContent }
  })), replies)
/** The same as ids: every text of the table is unique. */
const idsOf = async (app, options) => {
  const [shown, { rows }] = [await read(app, options), app.table]
  return shown.map(item => rows.find(row => row.content === item.text)?.id ?? `? ${item.text}`)
}
const shows = (app, ids, what) => until(() => idsOf(app), ids, what)
const input = app => panelOf(app).getByRole('textbox', { name: 'Viết bình luận' })
const send = app => button(panelOf(app), 'Gửi bình luận')
const item = (app, text) => listOf(app).getByText(text, { exact: true }).locator('xpath=../..')
const trash = (app, text) => button(item(app, text), 'Xóa bình luận')
const signIn = app => panelOf(app).getByRole('link', { name: 'Đăng nhập', exact: true })
const posts = app => app.state.calls.filter(call => call.method === 'POST' && call.path.endsWith('/comments'))
const deletes = app => app.state.calls.filter(call => call.method === 'DELETE')

async function commentsApp(t, table, { who = 'A', ids = [T1, T3], admins, setup } = {}) {
  const app = await openApp(t, { who })
  table.serve(app, { admins })
  await setup?.(app)
  await listen(app, ids)
  await tab(app, 'Bình luận').click()
  await listOf(app).waitFor()
  return app
}
async function openPanel(app, id) {
  await app.expandButton(id).click()
  await nowPlaying(app, id)
  await tab(app, 'Bình luận').click()
  await listOf(app).waitFor()
}
async function reload(app, id) {
  await app.page.reload({ waitUntil: 'domcontentloaded' })
  await openPanel(app, id)
}
/** The sign-in prompt of the panel, the login form, and back to the comments. */
async function signInFromPanel(app, who, id) {
  await signIn(app).click()
  await app.page.waitForURL(/\/login\?next=%2Fcharts$/)
  await app.page.locator('main input[type="email"]').fill(users[who].email)
  await app.page.locator('main input[type="password"]').fill(users[who].password ?? 'Fixture-Only-1!')
  await app.page.locator('main button[type="submit"]').click()
  await app.signedIn(who)
  await app.page.waitForURL(/\/charts$/)
  await openPanel(app, id)
}
/** Call the API without the interface, as `who` or as a guest. */
const direct = (app, method, path, who, body) => app.page.evaluate(async ({ api, method, path, authorization, body }) => {
  const response = await fetch(api + path, { method, headers: { 'Content-Type': 'application/json', ...(authorization ? { Authorization: authorization } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) })
  return { status: response.status, ...await response.json() }
}, { api: API, method, path, body, authorization: who && (LIVE ? app.state.calls.findLast(call => call.who === who).headers.authorization : `Bearer ${tokenOf(who)}`) })

// ---------- UC-040-008 ----------

test('PA5-TC-040-008-01 mở tab bình luận của bài có dữ liệu', async (t) => {
  const table = seeded()
  const app = await commentsApp(t, table)
  const wanted = table.threads(T1).slice(0, PAGE)
  await until(async () => (await idsOf(app)).slice(0, PAGE), wanted, 'comments of T1, newest first')
  const shown = await read(app)
  shown.slice(0, PAGE).forEach((entry, i) => assert.equal(entry.author, users[table.find(wanted[i]).who].display_name))
  assert.deepEqual(shown.slice(0, 4).map(entry => entry.time), ['Vừa xong', '5 phút trước', '3 giờ trước', '2 ngày trước'])
  assert.match(shown[4].time, /^\d{2}\/\d{2}\/\d{4}$/)
  await listOf(app).and(app.page.getByLabel(`Bình luận về ${titleOf(T1)}`)).waitFor()
  assert.equal(app.requests(`/songs/${T3}/comments`).length, 0)
  await app.playing(T1)
})

test('PA5-TC-040-008-02 khách đọc bình luận', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table, { who: null })
  await shows(app, table.threads(T1))
  assert.deepEqual((await read(app)).slice(0, 2).map(({ author, text }) => [author, text]), [[users.A.display_name, 'Cảm nhận bài một, mục 1.'], [users.B.display_name, 'Cảm nhận bài một, mục 2.']])
  await signIn(app).waitFor()
  assert.match(await panelOf(app).innerText(), /Đăng nhập để bình luận\.$/)
  assert.equal(await panelOf(app).getByRole('textbox').count(), 0)
  assert.equal(await panelOf(app).getByRole('button').count(), 0, 'no send, reply or delete control')
  assert.ok(app.requests(`/songs/${T1}/comments`).every(call => !call.headers.authorization))
})

test('PA5-TC-040-008-03 bài chưa có bình luận', async (t) => {
  const app = await commentsApp(t, seeded(), { ids: [T2, T1] })
  await listOf(app).getByText(EMPTY).waitFor()
  assert.deepEqual(await read(app), [])
  assert.equal((await listOf(app).innerText()).trim(), EMPTY)
  await input(app).waitFor()
  assert.deepEqual([...new Set(app.state.calls.map(call => call.path).filter(path => path.endsWith('/comments')))], [`/songs/${T2}/comments`])
})

test('PA5-TC-040-008-04 đổi bài khi tab bình luận đang mở', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  await panelOf(app).getByLabel(`Bình luận về ${titleOf(T3)}`).waitFor()
  assert.equal(await tab(app, 'Bình luận').getAttribute('aria-selected'), 'true')
  assert.equal(app.requests(`/songs/${T3}/comments`).length, 1)
  await app.playing(T3)
  await slider(app).fill('0')
  await change(app, 'Bài trước', T1)
  await shows(app, table.threads(T1))
})

test('PA5-TC-040-008-05 phản hồi của bài trước đến sau', async (t) => {
  const table = seeded(6)
  let release
  const app = await commentsApp(t, table, { setup: ({ state }) => { release = state.hold(`/songs/${T1}/comments`) } })
  await release.started
  await listOf(app).getByText('Đang tải bình luận…').waitFor()
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  release()
  await settle(app)
  assert.deepEqual(await idsOf(app), table.threads(T3), 'nothing of T1 is mixed in')
  await panelOf(app).getByLabel(`Bình luận về ${titleOf(T3)}`).waitFor()
})

test('PA5-TC-040-008-06 mở trình soạn từ mục bình luận', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table)
  const other = table.songOf(T1)
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  await input(app).click()
  assert.equal(await input(app).evaluate(node => node === document.activeElement), true)
  await app.page.keyboard.insertText('Soạn từ mục bình luận của bài ba')
  await send(app).click()
  await until(() => table.threads(T3).length, 3)
  await shows(app, table.threads(T3))
  assert.equal(table.rows.at(-1).content, 'Soạn từ mục bình luận của bài ba')
  assert.deepEqual(posts(app).map(call => call.path), [`/songs/${T3}/comments`])
  assert.deepEqual(table.songOf(T1), other)
})

test('PA5-TC-040-008-07 tải lại sau khi người khác bình luận', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  const added = table.add('B', T1, 'Bình luận mới của B, chưa ai đọc')
  await reload(app, T1)
  await shows(app, table.threads(T1))
  const mine = (await read(app)).filter(entry => entry.text === added.content)
  assert.deepEqual(mine, [{ author: 'Listener B', time: 'Vừa xong', text: added.content }], 'exactly once')
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
})

test('PA5-TC-040-008-08 đọc hết bài có nhiều bình luận', async (t) => {
  const table = seeded()
  const [newest] = table.threads(T1)
  const replies = Array.from({ length: 56 }, (_, i) => table.add(i % 2 ? 'A' : 'B', T1, `Phản hồi thứ ${i + 1} trong chuỗi`, { parent: newest }).id)
  const app = await commentsApp(t, table)
  await until(async () => (await idsOf(app, { replies: false })).slice(0, PAGE), table.threads(T1).slice(0, PAGE))
  // The replies of one comment: 3 in the preview, then pages of 50.
  const replyIds = async () => (await idsOf(app)).filter(id => table.find(id)?.parent === newest)
  assert.deepEqual(await replyIds(), replies.slice(0, 2))
  await button(listOf(app), 'Xem thêm phản hồi (54)').click()
  await until(replyIds, replies.slice(0, 53), 'after the first page of replies')
  await button(listOf(app), 'Xem thêm phản hồi (3)').click()
  await until(replyIds, replies, 'all replies, oldest first, none lost or repeated')
  // The comments: 50 on the first page and 5 more behind it (UC-040-008: "sees all comments").
  assert.equal((await direct(app, 'GET', `/songs/${T1}/comments?limit=50`, 'A')).pagination.has_more, true)
  const more = button(listOf(app), 'Xem bình luận cũ hơn')
  await more.click()
  await until(async () => (await idsOf(app, { replies: false })).length, table.threads(T1).length)
  assert.equal(await more.count(), 0)
  const last = await idsOf(app, { replies: false })
  assert.deepEqual(last, table.threads(T1), `the listener reads ${last.length} of ${table.threads(T1).length} comments`)
})

test('PA5-TC-040-008-09 bình luận đã xóa không còn hiện', async (t) => {
  const table = seeded(4)
  const answered = table.add('A', T1, 'Câu này sẽ bị xóa nhưng đã có người trả lời')
  const reply = table.add('B', T1, 'Phản hồi của B được giữ lại', { parent: answered.id })
  const single = table.add('A', T1, 'Câu này sẽ bị xóa hẳn')
  const texts = [answered.content, single.content]
  const app = await commentsApp(t, table, { who: null })
  await until(async () => (await read(app)).map(entry => entry.text).slice(0, 3), [single.content, answered.content, reply.content])
  table.remove(answered.id)
  table.remove(single.id)
  await reload(app, T1)
  await shows(app, [reply.id, ...table.threads(T1).filter(id => id !== answered.id)])
  const text = await app.full.innerText()
  for (const gone of texts) assert.ok(!text.includes(gone), gone)
  const placeholder = listOf(app).getByText('Bình luận đã bị xóa')
  assert.equal(await placeholder.count(), 1)
  assert.equal(await placeholder.locator('xpath=..').innerText(), 'Bình luận đã bị xóa', 'the placeholder names no author')
})

test('PA5-TC-040-008-10 tải danh sách lỗi', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table, { setup: ({ api }) => { api.before = ({ no }) => no(503, 'comments_unavailable', 'Bình luận tạm thời không khả dụng.') } })
  const alert = listOf(app).getByRole('alert')
  await alert.getByText('Bình luận tạm thời không khả dụng.').waitFor()
  assert.equal(await listOf(app).getByText(EMPTY).count(), 0, 'an error is not "no comments"')
  const { src } = await app.playing(T1)
  app.api.before = ({ route }) => route.abort('internetdisconnected').then(() => true)
  await button(alert, 'Thử lại').click()
  await alert.getByText(OFFLINE).waitFor()
  app.api.before = null
  await button(alert, 'Thử lại').click()
  await shows(app, table.threads(T1))
  assert.equal(await alert.count(), 0)
  assert.equal((await app.playing(T1)).src, src)
})

// ---------- UC-040-009 ----------

test('PA5-TC-040-009-01 đăng bình luận hợp lệ', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  const before = table.threads(T1)
  assert.equal(await send(app).isDisabled(), true)
  await input(app).fill('Giai điệu này hợp với buổi tối')
  await send(app).click()
  await until(() => table.threads(T1).length, before.length + 1)
  const [id, ...rest] = table.threads(T1)
  assert.deepEqual(rest, before)
  assert.deepEqual([table.find(id).who, table.find(id).song, table.find(id).content], ['A', T1, 'Giai điệu này hợp với buổi tối'])
  await shows(app, [id, ...before])
  assert.deepEqual((await read(app))[0], { author: users.A.display_name, time: 'Vừa xong', text: 'Giai điệu này hợp với buổi tối' })
  await until(() => input(app).inputValue(), '')
  assert.deepEqual(posts(app).map(({ path, who, body }) => ({ path, who, body })), [{ path: `/songs/${T1}/comments`, who: 'A', body: { content: 'Giai điệu này hợp với buổi tối' } }])
  const other = await commentsApp(t, table, { who: 'B' })
  await shows(other, [id, ...before], 'B reads the same thread')
  assert.equal((await read(other))[0].author, users.A.display_name)
})

test('PA5-TC-040-009-02 bình luận còn sau khi tải lại', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  await input(app).fill('Nghe lại vẫn thấy hay')
  await send(app).click()
  await until(() => table.threads(T1).length, 5)
  const [id] = table.threads(T1)
  await shows(app, table.threads(T1))
  await reload(app, T1)
  await shows(app, table.threads(T1))
  assert.equal((await idsOf(app))[0], id)
  assert.equal((await read(app))[0].author, users.A.display_name)
  assert.equal(await trash(app, 'Nghe lại vẫn thấy hay').count(), 1, 'still recognised as A\'s own')
  assert.equal(await input(app).inputValue(), '')
})

test('PA5-TC-040-009-03 gửi bằng phím Enter chỉ một lần', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  await input(app).fill('Gửi bằng phím Enter')
  const release = app.state.hold(`/songs/${T1}/comments`)
  await app.page.keyboard.press('Enter')
  await app.page.keyboard.press('Enter')
  await release.started
  await app.page.keyboard.press('Enter')
  assert.equal(await send(app).isDisabled(), true)
  release()
  await shows(app, table.threads(T1))
  await until(() => input(app).inputValue(), '')
  await app.page.keyboard.press('Enter') // nothing left to send
  await settle(app)
  assert.equal(table.rows.filter(row => row.content === 'Gửi bằng phím Enter').length, 1)
  assert.equal(posts(app).length, 1)
  // The same with two quick clicks on the send button.
  await input(app).fill('Gửi bằng hai lần bấm nhanh')
  await send(app).dblclick()
  await until(() => input(app).inputValue(), '')
  await settle(app)
  assert.equal(posts(app).length, 2)
  await shows(app, table.threads(T1))
  assert.equal(table.threads(T1).length, 6)
})

test('PA5-TC-040-009-04 khách phải đăng nhập để bình luận', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table, { who: null })
  await shows(app, table.threads(T1))
  assert.equal(await panelOf(app).getByRole('textbox').count(), 0)
  assert.equal((await direct(app, 'POST', `/songs/${T1}/comments`, null, { content: 'Khách gửi thẳng' })).status, 401)
  assert.equal(table.threads(T1).length, 4)
  await signInFromPanel(app, 'A', T1) // EF-01: the listener signs in and goes on
  await input(app).fill('Khách đã đăng nhập')
  await send(app).click()
  await until(() => table.threads(T1).length, 5)
  await shows(app, table.threads(T1))
  assert.deepEqual([table.rows.at(-1).who, table.rows.at(-1).song], ['A', T1])
})

test('PA5-TC-040-009-05 không gửi được nội dung rỗng', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  // UC-040-009 EF-02: the send control stays disabled, so nothing is posted.
  for (const text of ['', '     ', '\u00a0 \u3000']) {
    await input(app).fill(text)
    assert.equal(await send(app).isDisabled(), true, JSON.stringify(text))
    await input(app).press('Enter')
  }
  await settle(app)
  assert.equal(posts(app).length, 0)
  const refused = await direct(app, 'POST', `/songs/${T1}/comments`, 'A', { content: '   ' })
  assert.deepEqual([refused.status, refused.error], [400, 'invalid_comment'])
  await reload(app, T1)
  await shows(app, table.threads(T1))
  assert.equal(table.threads(T1).length, 4)
  await input(app).fill('x')
  assert.equal(await send(app).isEnabled(), true)
})

test('PA5-TC-040-009-06 giới hạn 300 ký tự', async (t) => {
  const table = seeded(2)
  const app = await commentsApp(t, table)
  const text = (length, mark) => (mark + 'ợ'.repeat(length)).slice(0, length)
  const post = async (content) => {
    const before = table.threads(T1).length
    await input(app).fill(content)
    await panelOf(app).getByText(`${[...content].length}/300`, { exact: true }).waitFor()
    await send(app).click()
    await until(() => table.threads(T1).length, before + 1)
    await until(() => input(app).inputValue(), '')
    await reload(app, T1)
    await shows(app, table.threads(T1))
    assert.equal((await read(app))[0].text, content)
    assert.equal([...(await read(app))[0].text].length, [...content].length)
  }
  await post(text(299, 'Mốc 299 '))
  await post(text(300, 'Mốc 300 '))
  // 301: typing stops at the limit.
  await input(app).fill(text(300, 'Gõ thêm '))
  await input(app).press('End')
  await app.page.keyboard.type('z')
  assert.equal(await input(app).inputValue(), text(300, 'Gõ thêm '))
  await input(app).fill('')
  await input(app).click()
  await app.page.keyboard.insertText(text(301, 'Dán 301 '))
  assert.equal([...await input(app).inputValue()].length, 300)
  assert.equal(await input(app).inputValue(), [...text(301, 'Dán 301 ')].slice(0, 300).join(''))
  // When the server refuses the text all the same, its message is shown and the text stays.
  app.api.before = ({ method, no }) => method === 'POST' && no(400, 'invalid_comment', 'Bình luận phải có từ 1 đến 300 ký tự.')
  await input(app).fill('Máy chủ từ chối')
  await send(app).click()
  await panelOf(app).getByRole('alert').getByText('Bình luận phải có từ 1 đến 300 ký tự.').waitFor()
  assert.equal(await input(app).inputValue(), 'Máy chủ từ chối')
  app.api.before = null
  assert.equal(table.threads(T1).length, 4)
  await reload(app, T1)
  await shows(app, table.threads(T1))
  // 300 characters as the counter and the server count them, the last one an emoji.
  const emoji = `${text(299, 'Mốc 300 có emoji ')}🎧`
  await input(app).fill(emoji)
  const typed = await input(app).inputValue()
  assert.equal([...typed].length, 300, 'a 300-character comment that ends in an emoji fits in the input')
  await input(app).fill('')
  await post(emoji)
})

test('PA5-TC-040-009-07 đổi bài khi đang soạn', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  await input(app).fill('Bản nháp viết cho bài một')
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  await settle(app)
  assert.equal(posts(app).length, 0, 'changing the song sends nothing')
  await panelOf(app).getByLabel(`Bình luận về ${titleOf(T3)}`).waitFor()
  await input(app).fill('Viết cho bài ba')
  await send(app).click()
  await until(() => table.threads(T3).length, 3)
  await shows(app, table.threads(T3))
  assert.deepEqual([table.rows.at(-1).song, table.rows.at(-1).content], [T3, 'Viết cho bài ba'])
  assert.equal(table.threads(T1).length, 4)
  // The song changes while a comment is on its way: it still belongs to the song it was sent from.
  const release = app.state.hold(`/songs/${T3}/comments`)
  await input(app).fill('Gửi cho bài ba rồi chuyển bài')
  await send(app).click()
  await release.started
  await slider(app).fill('0')
  await change(app, 'Bài trước', T1)
  await shows(app, table.threads(T1))
  release()
  await until(() => table.threads(T3).length, 4)
  await settle(app)
  assert.deepEqual(await idsOf(app), table.threads(T1), 'T1 does not show the comment of T3')
  assert.equal(table.threads(T1).length, 4)
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
})

test('PA5-TC-040-009-08 phiên hết hạn trước khi gửi', async (t) => {
  const table = seeded(4)
  const draft = 'Bản nháp của A lúc hết phiên'
  const expired = async (cookieOf) => {
    const saved = table.threads(T1)
    const app = await commentsApp(t, table)
    await shows(app, table.threads(T1))
    await input(app).fill(draft)
    app.api.expired = true
    app.state.who = cookieOf
    await send(app).click()
    await signIn(app).waitFor()
    await until(() => panelOf(app).getByRole('textbox').count(), 0)
    assert.deepEqual(table.threads(T1), saved, 'nothing was saved')
    return app
  }
  // The refresh cookie now belongs to B: the comment must not be sent in B's name.
  const mixed = await expired('B')
  assert.deepEqual(posts(mixed).map(call => call.who), ['A'])
  // No session left at all: A signs in again and finds the text (EF-04, 046-FR-013).
  const app = await expired(null)
  await signInFromPanel(app, 'A', T1)
  assert.equal(await input(app).inputValue(), draft, 'the text is kept through the sign-in')
  await send(app).click()
  await until(() => table.threads(T1).length, 5)
  await shows(app, table.threads(T1))
  assert.deepEqual([table.rows.at(-1).who, table.rows.at(-1).content], ['A', draft])
  assert.equal((await read(app))[0].author, users.A.display_name)
  // B signs in on this device instead: the words of A must not wait there to be sent in B's name.
  const shared = await expired(null)
  await signInFromPanel(shared, 'B', T1)
  await until(() => input(shared).inputValue(), '', 'B starts with an empty input', 2000)
})

test('PA5-TC-040-009-09 mất mạng trong lúc gửi', async (t) => {
  const table = seeded(4)
  const app = await commentsApp(t, table)
  await shows(app, table.threads(T1))
  const attempt = async (text, answer, message) => {
    const before = table.threads(T1).length
    app.api.before = request => request.method === 'POST' && answer(request)
    await input(app).fill(text)
    await send(app).click()
    await panelOf(app).getByRole('alert').getByText(message).waitFor()
    assert.equal(await input(app).inputValue(), text, 'the text is kept')
    app.api.before = null
    await send(app).click()
    await until(() => input(app).inputValue(), '')
    await until(() => table.threads(T1).length > before, true)
    await settle(app)
    assert.equal(table.rows.filter(row => row.content === text).length, 1, `"${text}" is stored once`)
    await shows(app, table.threads(T1))
  }
  const cut = ({ route }) => route.abort('internetdisconnected').then(() => true)
  await attempt('Mất mạng trước khi tới máy chủ', cut, OFFLINE)
  await app.playing(T1)
  await attempt('Máy chủ báo 503', ({ no }) => no(503, 'comment_storage_failed', 'Không lưu hoặc đọc được bình luận, vui lòng thử lại.'), 'Không lưu hoặc đọc được bình luận')
  // The network drops after the server saved the comment: sending again finds it, shows it and stores nothing.
  // Only a further send, after that message, posts the same words once more.
  const text = 'Đã lưu nhưng mất phản hồi'
  app.api.before = request => {
    if (request.method !== 'POST') return false
    table.add('A', T1, request.body.content)
    return cut(request)
  }
  await input(app).fill(text)
  await send(app).click()
  await panelOf(app).getByRole('alert').getByText(OFFLINE).waitFor()
  app.api.before = null
  await send(app).click()
  await panelOf(app).getByRole('alert').getByText(MAYBE_STORED).waitFor()
  assert.equal(await input(app).inputValue(), text)
  assert.equal(table.rows.filter(row => row.content === text).length, 1)
  await shows(app, table.threads(T1))
  await send(app).click()
  await until(() => input(app).inputValue(), '')
  assert.equal(table.rows.filter(row => row.content === text).length, 2)
  const shown = async () => (await read(app)).filter(item => item.text === text).length
  await until(shown, 2)
  await reload(app, T1)
  await until(shown, 2)
})

test('an older identical reply outside the preview does not confirm a failed POST', async (t) => {
  const table = commentTable()
  const parent = table.add('B', T1, 'Ý kiến của B').id
  for (let i = 1; i <= PREVIEW; i++) table.add('B', T1, 'Phản hồi ' + i, { parent })
  const text = 'Mình cũng thấy vậy'
  table.add('A', T1, text, { parent, minutes: 30 })
  const app = await commentsApp(t, table)
  const panel = panelOf(app)
  const twins = listOf(app).getByText(text, { exact: true })
  await listOf(app).getByRole('button', { name: /^Trả lời / }).first().click()
  const draft = panel.getByRole('textbox', { name: /^Trả lời / })
  await draft.fill(text)
  app.api.before = request => request.method === 'POST' && request.route.abort('internetdisconnected').then(() => true)
  await button(panel, 'Gửi phản hồi').click()
  await panel.getByRole('alert').getByText(OFFLINE).waitFor()
  assert.equal(await draft.inputValue(), text)
  assert.equal(await twins.count(), 0)
  app.api.before = null
  await button(panel, 'Gửi phản hồi').click()
  await panel.getByRole('alert').getByText(MAYBE_STORED).waitFor()
  assert.equal(await draft.inputValue(), text)
  assert.equal(posts(app).length, 1)
  assert.equal(await twins.count(), 1)
  await button(panel, 'Gửi phản hồi').click()
  await until(() => twins.count(), 2)
  assert.equal(await input(app).inputValue(), '')
  assert.equal(table.replies(parent).length, PREVIEW + 2)
})

test('each lost send is remembered, and typing during a send is kept', async (t) => {
  const table = seeded(2)
  const app = await commentsApp(t, table)
  const lose = request => {
    if (request.method !== 'POST') return false
    table.add('A', T1, request.body.content)
    return request.route.abort('connectionreset').then(() => true)
  }
  const attempt = async (text, answer) => {
    app.api.before = answer
    await input(app).fill(text)
    await send(app).click()
  }
  await attempt('Câu thứ nhất', lose)
  await panelOf(app).getByRole('alert').getByText(OFFLINE).waitFor()
  await attempt('Câu thứ hai', null)
  await until(() => input(app).inputValue(), '')
  await attempt('Câu thứ nhất', null)
  await panelOf(app).getByRole('alert').getByText(MAYBE_STORED).waitFor()
  assert.equal(table.rows.filter(row => row.content === 'Câu thứ nhất').length, 1)

  const hold = Promise.withResolvers()
  await attempt('Gửi trước', async (request) => { if (request.method === 'POST') await hold.promise; return false })
  await input(app).fill('Gửi trước, còn đang viết')
  hold.resolve()
  await until(() => table.rows.at(-1).content, 'Gửi trước')
  await shows(app, table.threads(T1))
  assert.equal(await input(app).inputValue(), 'Gửi trước, còn đang viết')

  // The same for a reply: the rest of the text still answers the same comment.
  const release = Promise.withResolvers()
  app.api.before = async (request) => { if (request.method === 'POST') await release.promise; return false }
  await listOf(app).getByRole('button', { name: /^Trả lời / }).first().click()
  const draft = panelOf(app).getByRole('textbox', { name: /^Trả lời / })
  await draft.fill('Đồng ý')
  await button(panelOf(app), 'Gửi phản hồi').click()
  await draft.fill('Đồng ý. Đoạn cuối cũng hay')
  release.resolve()
  await until(() => table.rows.at(-1).content, 'Đồng ý')
  await listOf(app).getByText('Đồng ý', { exact: true }).waitFor()
  assert.equal(await draft.inputValue(), 'Đồng ý. Đoạn cuối cũng hay')
})

test('a comment sent while the list is still loading stays when the list arrives', async (t) => {
  const table = seeded(3)
  const list = Promise.withResolvers()
  const app = await commentsApp(t, table, { setup: ({ api, state }) => {
    api.before = async ({ method, path, json }) => {
      if (method !== 'GET' || !path.endsWith('/comments')) return false
      const early = table.threads(T1).map(table.find)
      await list.promise
      await json(early.map(row => ({ id: row.id, song_id: T1, parent_id: null, content: row.content, created_at: row.at, deleted: false, can_delete: false, author: { id: users[row.who].id, name: users[row.who].display_name, avatar_url: null }, replies: [], reply_count: 0 })), 200, { pagination: { limit: 50, has_more: false, next_before: null } })
      return true
    }
  } })
  await input(app).fill('Gửi khi đang tải')
  await send(app).click()
  await listOf(app).getByText('Gửi khi đang tải', { exact: true }).waitFor()
  list.resolve()
  await shows(app, table.threads(T1))
  assert.equal(table.threads(T1).length, 4)
})

test('sending a reply again after the thread was read again leaves no gap', async (t) => {
  const table = commentTable()
  const parent = table.add('B', T1, 'Ý kiến của B').id
  for (let i = 1; i <= 10; i++) table.add('B', T1, 'Phản hồi ' + i, { parent })
  const app = await commentsApp(t, table)
  const panel = panelOf(app)
  await listOf(app).getByRole('button', { name: /^Xem thêm phản hồi/ }).click()
  await shows(app, [parent, ...table.replies(parent).map(row => row.id)])
  await listOf(app).getByRole('button', { name: /^Trả lời / }).first().click()
  await panel.getByRole('textbox', { name: /^Trả lời / }).fill('Mất phản hồi')
  app.api.before = request => {
    if (request.method !== 'POST') return false
    table.add('A', T1, request.body.content, { parent })
    return request.route.abort('connectionreset').then(() => true)
  }
  await button(panel, 'Gửi phản hồi').click()
  await panel.getByRole('alert').getByText(OFFLINE).waitFor()
  app.api.before = null
  const lists = () => app.requests(`/songs/${T1}/comments`).filter(call => call.method === 'GET').length
  const before = lists()
  await button(app.full, 'Thu nhỏ trình phát').click()
  await app.expandButton(T1).click()
  await until(() => lists() > before, true, 'the list is read again')
  await settle(app)
  await button(panel, 'Gửi phản hồi').click()
  await panel.getByRole('alert').getByText(MAYBE_STORED).waitFor()
  await shows(app, [parent, ...table.replies(parent).map(row => row.id)])
  assert.equal(table.replies(parent).length, 11)
})

test('a comment sent while the list failed to load brings the whole list back', async (t) => {
  const table = seeded(6)
  const app = await commentsApp(t, table, { setup: ({ api }) => { api.before = ({ method, path, no }) => method === 'GET' && path.endsWith('/comments') && no(503, 'comment_storage_failed', 'Không đọc được bình luận.') } })
  await listOf(app).getByRole('button', { name: 'Thử lại' }).waitFor()
  app.api.before = null
  await input(app).fill('Vẫn gửi được')
  await send(app).click()
  await until(() => input(app).inputValue(), '')
  await shows(app, table.threads(T1))
  assert.equal(table.threads(T1).length, 7)
})

test('PA5-TC-040-009-10 nội dung tiếng Việt có dấu', async (t) => {
  const table = seeded(2)
  const text = 'Ừ, “Mưa Cuối Hạ” nghe thật dễ chịu: đoạn điệp khúc ở phút 1:05 đẹp quá, Đỗ Nguyễn ạ! <b>Ỹ</b> & ỡ ẵ ặ 🎧'
  const app = await commentsApp(t, table)
  await input(app).fill(`  ${text}  `)
  await send(app).click()
  await until(() => table.threads(T1).length, 3)
  assert.equal(table.rows.at(-1).content, text)
  await until(async () => (await read(app))[0].text, text)
  await reload(app, T1)
  await until(async () => (await read(app))[0]?.text, text)
  const other = await commentsApp(t, table, { who: 'B' })
  await until(async () => (await read(other))[0]?.text, text)
})

// ---------- UC-040-010 ----------

/** T1: one comment of B and one of A to delete. T3: the two control comments. */
function disposable() {
  const table = seeded(0)
  const b = table.add('B', T1, 'Của B ở bài một')
  const a = table.add('A', T1, 'Của A để xóa')
  return { table, a, b, control: table.songOf(T3) }
}

test('PA5-TC-040-010-01 tác giả xóa bình luận của mình', async (t) => {
  const { table, a, b, control } = disposable()
  const app = await commentsApp(t, table)
  await shows(app, [a.id, b.id])
  const dialogs = []
  app.page.on('dialog', (dialog) => { dialogs.push(dialog.message()); return dialog.dismiss() })
  await trash(app, a.content).click()
  await shows(app, [b.id])
  // UC-040-010 has no confirmation step and the app shows none.
  assert.deepEqual(dialogs, [])
  assert.deepEqual(deletes(app).map(({ path, who }) => ({ path, who })), [{ path: `/comments/${a.id}`, who: 'A' }])
  await reload(app, T1)
  await shows(app, [b.id])
  assert.equal(await app.full.getByText(a.content).count(), 0)
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  assert.deepEqual(table.songOf(T3), control)
})

test('PA5-TC-040-010-02 xóa bình luận cuối cùng', async (t) => {
  const { table, a, b } = disposable()
  table.remove(b.id)
  const app = await commentsApp(t, table)
  await shows(app, [a.id])
  await trash(app, a.content).click()
  await listOf(app).getByText(EMPTY).waitFor()
  assert.deepEqual(await read(app), [])
  await reload(app, T1)
  await listOf(app).getByText(EMPTY).waitFor()
  assert.deepEqual(table.threads(T1), [])
})

test('PA5-TC-040-010-03 mất quyền admin trước khi bấm xóa', async (t) => {
  // EF-01: B was an administrator when the list was read and is not any more.
  const { table, a, b } = disposable()
  const app = await commentsApp(t, table, { who: 'B', admins: ['B'] })
  await shows(app, [a.id, b.id])
  app.api.admins.clear()
  await trash(app, a.content).click()
  await app.toast('Bạn chỉ có thể xóa bình luận của mình.').waitFor()
  assert.deepEqual(await idsOf(app), [a.id, b.id])
  assert.ok(table.find(a.id))
  await reload(app, T1)
  await shows(app, [a.id, b.id])
  assert.equal(await trash(app, a.content).count(), 0, 'the control is gone with the role')
})

test('PA5-TC-040-010-04 listener B không xóa được bình luận của A', async (t) => {
  const { table, a, b } = disposable()
  const appA = await commentsApp(t, table)
  const appB = await commentsApp(t, table, { who: 'B' })
  await shows(appB, [a.id, b.id])
  await item(appB, a.content).hover()
  assert.equal(await trash(appB, a.content).count(), 0)
  assert.equal(await trash(appB, b.content).count(), 1, 'B may delete only the own comment')
  const refused = await direct(appB, 'DELETE', `/comments/${a.id}`, 'B')
  assert.deepEqual([refused.status, refused.error], [403, 'forbidden'])
  await reload(appA, T1)
  await shows(appA, [a.id, b.id])
})

test('PA5-TC-040-010-05 khách không xóa được', async (t) => {
  const { table, a, b } = disposable()
  const app = await commentsApp(t, table, { who: null })
  await shows(app, [a.id, b.id])
  await item(app, a.content).hover()
  assert.equal(await button(panelOf(app), 'Xóa bình luận').count(), 0)
  assert.equal((await direct(app, 'DELETE', `/comments/${a.id}`, null)).status, 401)
  await signInFromPanel(app, 'A', T1)
  await shows(app, [a.id, b.id])
  assert.equal(await trash(app, a.content).count(), 1, 'the delete control comes with the sign-in')
  assert.equal(await trash(app, b.content).count(), 0)
})

test('PA5-TC-040-010-06 admin xóa bình luận của người khác', async (t) => {
  const { table, a, b, control } = disposable()
  const admin = await commentsApp(t, table, LIVE ? { who: 'Admin' } : { who: 'B', admins: ['B'] })
  const last = table.add('A', T1, 'Của A được giữ lại')
  await reload(admin, T1)
  await shows(admin, [last.id, a.id, b.id])
  assert.equal(await button(listOf(admin), 'Xóa bình luận').count(), 3, 'a delete control on every comment')
  await trash(admin, a.content).click()
  await shows(admin, [last.id, b.id])
  assert.deepEqual(deletes(admin).map(call => call.path), [`/comments/${a.id}`])
  const reader = await commentsApp(t, table)
  await shows(reader, [last.id, b.id])
  await change(reader, 'Bài tiếp theo', T3)
  await shows(reader, control.map(row => row.id).reverse())
  assert.deepEqual(table.songOf(T3), control)
})

test('PA5-TC-040-010-07 phiên hết hạn trước khi xóa', async (t) => {
  const { table, a, b } = disposable()
  const app = await commentsApp(t, table)
  await shows(app, [a.id, b.id])
  app.api.expired = true
  app.state.who = null
  await trash(app, a.content).click()
  await signIn(app).waitFor()
  await app.toast(/Phiên đăng nhập đã hết hạn/).waitFor()
  await shows(app, [a.id, b.id], 'the comment is still there')
  assert.equal(await button(panelOf(app), 'Xóa bình luận').count(), 0)
  assert.ok(table.find(a.id))
  await signInFromPanel(app, 'A', T1)
  await shows(app, [a.id, b.id])
  await trash(app, a.content).click()
  await shows(app, [b.id])
})

test('PA5-TC-040-010-08 bình luận đã bị xóa ở cửa sổ khác', async (t) => {
  const { table, a, b } = disposable()
  const text = 'Của A, đã có người trả lời' // the table empties it when the comment is deleted
  const answered = table.add('A', T1, text)
  const reply = table.add('B', T1, 'B trả lời A', { parent: answered.id })
  const app = await commentsApp(t, table)
  const other = await commentsApp(t, table)
  await shows(app, [answered.id, reply.id, a.id, b.id])
  await trash(other, a.content).click()
  await shows(other, [answered.id, reply.id, b.id])
  await trash(app, a.content).click()
  await shows(app, [answered.id, reply.id, b.id], 'the missing comment leaves the list, the others stay')
  assert.deepEqual(deletes(app).map(call => call.path), [`/comments/${a.id}`])
  await until(() => button(listOf(app), 'Xóa bình luận').first().isEnabled(), true)
  // A comment with a reply stays as "deleted" on the server: the reply of B is still public.
  await trash(other, text).click()
  await listOf(other).getByText('Bình luận đã bị xóa').waitFor()
  await shows(other, [reply.id, b.id])
  await trash(app, text).click()
  await until(() => listOf(app).getByText(text).count(), 0)
  await shows(app, [reply.id, b.id], 'the reply of B is still there, as in the other window')
})

test('PA5-TC-040-010-09 máy chủ xóa lỗi', async (t) => {
  const { table, a, b } = disposable()
  const app = await commentsApp(t, table)
  await shows(app, [a.id, b.id])
  const failures = [[({ no }) => no(503, 'comment_storage_failed', 'Không lưu hoặc đọc được bình luận, vui lòng thử lại.'), 'Không lưu hoặc đọc được bình luận, vui lòng thử lại.'],
    [({ route }) => route.abort('internetdisconnected').then(() => true), OFFLINE]]
  for (const [answer, message] of failures) {
    app.api.before = request => request.method === 'DELETE' && answer(request)
    await trash(app, a.content).click()
    await app.toast(message).waitFor()
    assert.deepEqual(await idsOf(app), [a.id, b.id])
  }
  await app.playing(T1)
  await reload(app, T1)
  await shows(app, [a.id, b.id])
  app.api.before = null
  await trash(app, a.content).click() // the same control is the retry
  await shows(app, [b.id])
})

test('PA5-TC-040-010-10 chuyển bài khi đang xóa', async (t) => {
  const { table, a, b, control } = disposable()
  const app = await commentsApp(t, table)
  await shows(app, [a.id, b.id])
  const release = app.state.hold(`/comments/${a.id}`)
  await trash(app, a.content).click()
  await release.started
  assert.equal(await trash(app, a.content).isDisabled(), true)
  await change(app, 'Bài tiếp theo', T3)
  await shows(app, table.threads(T3))
  assert.equal(await trash(app, 'Ý kiến của A về bài ba').isEnabled(), true)
  release()
  await until(() => table.threads(T1), [b.id])
  await settle(app)
  assert.deepEqual(await idsOf(app), table.threads(T3))
  assert.deepEqual(table.songOf(T3), control)
  assert.deepEqual(deletes(app).map(call => call.path), [`/comments/${a.id}`])
  await slider(app).fill('0')
  await change(app, 'Bài trước', T1)
  await shows(app, [b.id])
})
