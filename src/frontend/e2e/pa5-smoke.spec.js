// PA5-27 (Group 10): the main path of each of the 12 groups on a candidate build, before wave 2 starts.
//
//   node docs/test/pa5/local-stack/start.mjs             in another window, with the AI service as that script prints
//   (for the demo machine: --studio --cloudinary --data demo)
//   node src/frontend/e2e/pa5-smoke.spec.js              one line per group
//   node src/frontend/e2e/pa5-smoke.spec.js --record     also writes the evidence file and the table of docs/test/pa5/smoke.md
//
// Real frontend, backend and database of stack E2. Google, Facebook, e-mail, Cloudinary, speakers and touch are not
// covered here. Group 120 says which provider answered. Without a Gemini key that is not Gemini, so that line stays open.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { after, describe, test } from 'node:test'
import { fileURLToPath } from 'node:url'

process.env.PA5_LIVE = '1'
const root = fileURLToPath(new URL('../../../', import.meta.url))
const record = process.argv.includes('--record')
const git = (...command) => execFileSync('git', command, { cwd: root, encoding: 'utf8' }).trim()
const sha = git('rev-parse', '--short', 'HEAD')
const edited = () => git('status', '--porcelain', '--untracked-files=no', '--', 'src')
const answers = url => fetch(url).then(answer => answer.ok, () => false)
if (!await answers('http://localhost:5000/api/health')) { console.error('Start the local stack first.'); process.exit(1) }
const ai = await answers('http://localhost:8000/ai/health')
if (!ai) console.log('The AI service does not answer on port 8000. Groups 030, 100 and 120 cannot pass without it.')
// Vite names the file it serves. A stack that was started from another folder tests another build.
const served = /[fF]ileName\s*[=:]\s*"([^"]+)\/src\/frontend\/src\/App\.jsx"/.exec(await (await fetch('http://localhost:5173/src/App.jsx')).text())?.[1]
if (record && (edited() || (served && path.relative(served, root)))) { console.error('Commit the changes in src, and start the stack from this folder. Nothing was run.'); process.exit(1) }

const { API, openApp, T, titleOf, users } = await import('./fixtures/pa5Listener.js')
const { sql } = await import('./fixtures/pa5Live.js')
const album = '9200002'
const results = []
const started = new Date()

/** One group: its main path, what was seen, and what still needs a person or a provider. */
function group(id, owner, name, run, byHand = '') {
  test(`${id} ${name}`, { timeout: 120000 }, async (t) => {
    const row = { id, owner, name, byHand, state: 'Không đạt', seen: [] }
    results.push(row)
    try {
      await run(t, text => row.seen.push(text), (open) => { row.open = open })
      row.state = row.open ? 'Chưa đủ' : 'Đạt'
    } catch (error) { row.seen.push(`lỗi: ${error.message.split('\n')[0].slice(0, 220)}`); throw error }
  })
}
/** One API answer, with a session of its own so that the page keeps the one it has. */
const json = async (route, who) => {
  const post = { method: 'POST', headers: { 'content-type': 'application/json' } }
  const token = who && (await (await fetch(`${API}/auth/login`, { ...post, body: JSON.stringify({ email: who.email, password: who.password }) })).json()).data.session.access_token
  const answer = await fetch(API + route, { headers: token ? { authorization: `Bearer ${token}` } : {} })
  return { status: answer.status, body: await answer.json().catch(() => null) }
}
const songIds = list => (list ?? []).filter(item => ['song', 'track', undefined].includes(item.type)).map(item => String(item.target_id ?? item.song_id ?? item.id))
const playable = async ids => (await sql('SELECT count(*)::int AS n FROM playable_catalog_songs WHERE song_id = ANY($1::bigint[])', [ids]))[0].n === ids.length

// Four groups at a time. They use their own browser profiles, and no two of them change the same rows.
describe('PA5-27', { concurrency: 4 }, () => {
group('010', 'Khoa', 'đăng nhập, tải lại, đăng xuất', async (t, seen) => {
  const app = await openApp(t)
  await app.goto('/')
  await app.login('A')
  await app.page.reload()
  await app.signedIn('A')
  seen('A đăng nhập bằng email, tải lại trang vẫn đúng tên')
  await app.logout('A')
  await app.route('/library')
  await app.page.getByText('Đăng nhập để tiếp tục').waitFor()
  seen('đăng xuất rồi mở Thư viện thì phải đăng nhập')
}, 'Google, Facebook, email thật')

group('020', 'Huy', 'Home, bảng xếp hạng, phát từ thẻ', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await app.goto('/charts?period=week&genre=lofi')
  await app.signedIn('A')
  const { body } = await json('/charts/songs?period=week&genre=lofi&limit=20')
  const expected = body.data.items.map(item => titleOf(String(item.song_id)))
  await page.getByRole('button', { name: `Tùy chọn cho ${expected[0]}`, exact: true }).waitFor()
  const shown = await page.locator('#page-content').getByRole('button', { name: /^Tùy chọn cho / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').slice('Tùy chọn cho '.length)))
  assert.deepEqual(shown, expected, 'the chart shows the order of the API')
  seen(`bảng tuần, Lofi: ${shown.length} bài đúng thứ tự của API, hạng 1 là “${shown[0]}”`)
  await app.route('/')
  const card = page.locator('[data-testid^="recommended-card-song-"]').first()
  await card.waitFor()
  const id = (await card.getAttribute('data-testid')).split('-').at(-1)
  await card.getByRole('button', { name: /^Phát ngay/ }).click()
  await app.playing(id)
  seen(`bấm phát thẻ “${titleOf(id)}” trên Home, đúng bài ${id} chạy`)
})

group('030', 'Đăng', 'tìm theo tên và theo ngữ nghĩa', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await app.goto(`/search?q=${encodeURIComponent('quiét stúdy')}`)
  await app.signedIn('A')
  await page.getByRole('button', { name: `Tùy chọn cho ${titleOf(T(1))}`, exact: true }).first().waitFor()
  seen(`gõ “quiét stúdy” có dấu vẫn ra “${titleOf(T(1))}”`)
  const wish = 'nhạc buồn trời mưa đêm khuya'
  const { status, body } = await json(`/search?mode=semantic&limit=5&q=${encodeURIComponent(wish)}`, users.A)
  assert.equal(status, 200)
  assert.equal(body.meta.search_mode, 'semantic')
  const ids = songIds(body.data)
  assert.ok(ids.length && await playable(ids))
  seen(`“${wish}”: search_mode semantic, 5 bài đầu ${ids.join(', ')}`)
  await app.route(`/search?mode=semantic&q=${encodeURIComponent(wish)}`)
  // The two managed songs of the seed have no sound on E2, so take the first result that has.
  const heard = (await sql('SELECT song_id::text AS id FROM songs WHERE song_id = ANY($1::bigint[]) AND management_artist_id IS NULL', [ids])).map(row => row.id)
  const pick = ids.find(id => heard.includes(id))
  await page.getByRole('button', { name: `Play ${titleOf(pick)}`, exact: true }).first().click()
  await app.playing(pick)
  seen(`phát “${titleOf(pick)}” từ trang kết quả, đúng bài ${pick}`)
})

group('040', 'Huy', 'phát, dừng, tua, lời bài hát', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  await app.goto('/charts')
  await app.signedIn('A')
  await page.getByRole('button', { name: /^Tùy chọn cho / }).first().waitFor()
  const shown = await page.locator('#page-content').getByRole('button', { name: /^Tùy chọn cho / }).evaluateAll(nodes => nodes.map(node => node.getAttribute('aria-label').slice('Tùy chọn cho '.length)))
  const [song] = (await sql("SELECT song_id::text AS id, title, lyrics FROM songs WHERE title = ANY($1) AND coalesce(trim(lyrics), '') <> '' ORDER BY song_id", [shown]))
  await page.getByRole('button', { name: `Play ${song.title}`, exact: true }).first().click()
  await app.playing(song.id)
  const box = await app.footer.getByRole('slider', { name: 'Tiến trình bài hát' }).boundingBox()
  await page.mouse.click(box.x + box.width * 0.6, box.y + box.height / 2)
  await page.waitForFunction(() => window.pa5Audio.currentTime > window.pa5Audio.duration * 0.55 && !window.pa5Audio.paused)
  const later = await app.playing(song.id)
  await app.footer.getByRole('button', { name: 'Tạm dừng' }).first().click()
  const still = await app.stopped()
  const part = await fetch(`${API}/songs/${song.id}/stream`, { headers: { range: 'bytes=4096-8191' } })
  assert.deepEqual([part.status, (await part.arrayBuffer()).byteLength], [206, 4096])
  await app.footer.getByRole('button', { name: 'Phát', exact: true }).first().click()
  assert.ok((await app.playing(song.id)).time >= still.time, 'the song goes on from where it stopped')
  seen(`“${song.title}”: phát, tua tới giây ${Math.round(later.time)}/${Math.round(later.duration)}, tạm dừng, phát tiếp đúng chỗ, máy chủ trả HTTP 206`)
  if (!await app.full.count()) await app.expandButton(song.id).first().click()
  const words = song.lyrics.replace(/\[[\d:.]+\]/g, '').split('\n')[0].trim()
  await app.full.getByText(words).first().waitFor()
  seen(`trình phát lớn hiện lời “${words}”`)
}, 'nghe bằng loa')

group('050', 'Huy', 'Phát tiếp theo, đổi thứ tự, lưu hàng chờ', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page, queuePanel } = app
  const name = `PA5-27 ${Date.now()}`
  app.undo(async () => { for (const table of ['playlist_songs', 'playlists']) await sql(`DELETE FROM ${table} WHERE playlist_id IN (SELECT playlist_id FROM playlists WHERE name = $1)`, [name]) })
  await app.goto('/charts')
  await app.signedIn('A')
  await page.getByRole('button', { name: `Play ${titleOf(T(1))}`, exact: true }).first().click()
  await app.playing(T(1))
  await page.getByRole('button', { name: `Tùy chọn cho ${titleOf(T(8))}`, exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo', exact: true }).click()
  await page.waitForFunction(([now, next]) => { const saved = JSON.parse(localStorage.getItem('auratune:player')); const at = saved.queueOccurrences.indexOf(saved.currentOccurrenceId); return saved.queueIds[at] === now && saved.queueIds[at + 1] === next }, [T(1), T(8)])
  await app.footer.getByRole('button', { name: 'Danh sách chờ', exact: true }).filter({ visible: true }).first().click()
  const before = (await app.storedQueue()).ids
  await queuePanel.getByRole('button', { name: `Đưa ${titleOf(before[2])} xuống dưới`, exact: true }).click()
  await page.waitForFunction(id => JSON.parse(localStorage.getItem('auratune:player')).queueIds.includes(id), before[2])
  await queuePanel.getByRole('button', { name: 'Lưu thành playlist' }).click()
  const dialog = page.getByRole('dialog', { name: 'Lưu danh sách chờ thành playlist' })
  await dialog.getByLabel('Tên playlist').fill(name)
  const order = (await app.storedQueue()).ids
  assert.deepEqual(order.slice(0, 4), [before[0], before[1], before[3], before[2]])
  await dialog.getByRole('button', { name: 'Lưu playlist' }).click()
  await dialog.waitFor({ state: 'detached' })
  const read = async () => (await sql('SELECT s.song_id::text AS id FROM playlists p JOIN playlist_songs s USING (playlist_id) WHERE p.name = $1 ORDER BY s.sort_order', [name])).map(row => row.id)
  assert.deepEqual(await read(), order)
  await page.reload()
  await app.signedIn('A')
  assert.deepEqual((await app.storedQueue()).ids, order)
  seen(`“${titleOf(T(8))}” phát tiếp theo, đổi chỗ hai bài, lưu ${order.length} bài vào playlist đúng thứ tự, tải lại vẫn đúng`)
})

group('060', 'Khoa', 'tạo playlist, thêm bài, quyền xem của B', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  const name = `PA5-27 riêng ${Date.now()}`
  app.undo(async () => { for (const table of ['playlist_songs', 'playlists']) await sql(`DELETE FROM ${table} WHERE playlist_id IN (SELECT playlist_id FROM playlists WHERE name = $1)`, [name]) })
  await app.goto('/library')
  await app.signedIn('A')
  await page.locator('#page-content').getByRole('button', { name: 'Tạo playlist' }).first().click()
  await page.getByRole('dialog').getByLabel('Tên playlist').fill(name)
  await page.getByRole('dialog').locator('button[type="submit"]').click()
  await page.getByRole('dialog').waitFor({ state: 'detached' })
  await app.route('/charts')
  await page.getByRole('button', { name: `Tùy chọn cho ${titleOf(T(2))}`, exact: true }).first().click()
  await page.getByRole('menuitem', { name: 'Thêm vào playlist', exact: true }).click()
  await page.getByRole('dialog').getByText(name).click()
  await assert.doesNotReject(async () => { for (let i = 0; i < 40; i++) { if ((await sql('SELECT 1 FROM playlists p JOIN playlist_songs s USING (playlist_id) WHERE p.name = $1', [name])).length) return; await page.waitForTimeout(150) } throw new Error('the song did not reach the playlist') })
  const [{ id, status }] = await sql('SELECT playlist_id::text AS id, status FROM playlists WHERE name = $1', [name])
  assert.equal(status, 'Private')
  const asB = await json(`/playlists/${id}`, users.B)
  const asA = await json(`/playlists/${id}`, users.A)
  assert.deepEqual([asA.status, asB.status], [200, 404])
  const other = await openApp(t, { who: 'B' })
  await other.goto(`/playlist/${id}`)
  await other.signedIn('B')
  await other.page.waitForTimeout(800)
  assert.equal(await other.page.getByText(name).count(), 0)
  seen(`A tạo playlist riêng và thêm “${titleOf(T(2))}”. B mở cùng địa chỉ nhận HTTP 404 và không thấy tên playlist`)
}, 'AI playlist với Gemini')

group('070', 'Khoa', 'một lượt nghe đủ 30 giây', async (t, seen) => {
  const app = await openApp(t, { who: 'B' })
  const count = async who => (await sql('SELECT count(*)::int AS n FROM listening_history WHERE user_id = $1 AND song_id = $2', [users[who].id, T(6)]))[0].n
  const before = [await count('A'), await count('B')]
  // Leave no play behind: the lists on Home are ranked by the plays of the last seven days.
  // Only the rows of this run go, by their IDs. What B heard before stays.
  const plays = async () => ({
    history: (await sql('SELECT history_id::text AS id FROM listening_history WHERE user_id = $1 AND song_id = $2 ORDER BY 1', [users.B.id, T(6)])).map(row => row.id),
    events: (await sql('SELECT event_id::text AS id FROM public_play_events WHERE listener_id = $1 AND song_id = $2 ORDER BY 1', [users.B.id, T(6)])).map(row => row.id),
  })
  const old = await plays()
  app.undo(async () => {
    const now = await plays()
    const added = { history: now.history.filter(id => !old.history.includes(id)), events: now.events.filter(id => !old.events.includes(id)) }
    await sql('DELETE FROM listening_history WHERE history_id::text = ANY($1)', [added.history])
    await sql('DELETE FROM public_play_events WHERE event_id::text = ANY($1)', [added.events])
    await sql('UPDATE songs SET total_plays = total_plays - $2 WHERE song_id = $1', [T(6), added.events.length])
    assert.deepEqual(await plays(), old, 'the earlier plays of B are still there')
  })
  await app.goto('/charts')
  await app.signedIn('B')
  await app.page.getByRole('button', { name: `Play ${titleOf(T(6))}`, exact: true }).first().click()
  await app.playing(T(6))
  await app.page.waitForTimeout(24000)
  assert.equal(await count('B'), before[1], 'nothing is counted before 30 seconds')
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 33, null, { timeout: 30000 })
  await app.page.waitForTimeout(1200)
  assert.deepEqual([await count('A'), await count('B')], [before[0], before[1] + 1])
  await app.route('/history')
  await app.page.locator('#page-content').getByText(titleOf(T(6))).first().waitFor()
  seen(`“${titleOf(T(6))}”: dưới 30 giây chưa tính, sau 33 giây có đúng một lượt của B, A không đổi`)
})

group('080', 'Đăng', 'mở album, thứ tự phát', async (t, seen) => {
  const app = await openApp(t)
  const { page } = app
  const listed = new Set((await json('/songs')).body.data.map(song => String(song.song_id)))
  const order = (await sql('SELECT song_id::text AS id FROM songs WHERE album_id = $1 ORDER BY track_number NULLS LAST, song_id', [album])).map(row => row.id).filter(id => listed.has(id))
  await app.goto(`/album/${album}`)
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await app.playing(order[0])
  assert.deepEqual((await app.storedQueue()).ids.slice(0, order.length), order)
  await app.footer.getByRole('button', { name: 'Bài tiếp theo' }).filter({ visible: true }).first().click()
  await app.playing(order[1])
  seen(`khách mở /album/${album}, phát đúng thứ tự ${order.join(' → ')}`)
})

group('090', 'Hoàng', 'Studio của nghệ sĩ', async (t, seen) => {
  const app = await openApp(t, { who: 'Artist' })
  const { page } = app
  await app.goto('/studio')
  await app.signedIn('Artist')
  const mine = page.getByRole('region', { name: 'Bài hát của bạn' })
  await mine.getByRole('listitem').first().waitFor()
  const own = await mine.getByRole('listitem').count()
  const pub = await json('/artists/9100001')
  assert.equal(pub.status, 200)
  const asListener = await json('/studio/me/tracks', users.A)
  assert.equal(asListener.status, 403)
  const other = await openApp(t, { who: 'A' })
  await other.goto('/studio')
  await other.signedIn('A')
  await other.page.getByText('Không đủ quyền truy cập').waitFor()
  seen(`nghệ sĩ thấy ${own} bài của mình, người nghe vào Studio nhận HTTP 403 và trang “Không đủ quyền truy cập”`)
}, 'tải lên Cloudinary')

group('100', 'Nhựt', 'gợi ý của A và B, đổi tâm trạng', async (t, seen) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  const [a, b] = [(await json('/recommendations/personalized?limit=10', users.A)).body.data, (await json('/recommendations/personalized?limit=10', users.B)).body.data]
  const [ofA, ofB] = [songIds(a.items), songIds(b.items)]
  assert.ok(ofA.length && ofB.length && await playable([...new Set([...ofA, ...ofB])]))
  assert.notDeepEqual(ofA, ofB)
  await app.goto('/')
  await app.signedIn('A')
  const mood = page.getByTestId('mood-discovery-section')
  const cards = () => mood.getByTestId('mood-cards-grid').locator('button, a').evaluateAll(nodes => [...new Set(nodes.map(node => node.getAttribute('aria-label') ?? node.textContent.trim()))].join('|'))
  await mood.getByTestId('mood-cards-grid').waitFor()
  const chill = await cards()
  await mood.getByText('Tập luyện / Thể thao').first().click()
  await page.waitForFunction(old => { const grid = document.querySelector('[data-testid="mood-cards-grid"]'); return grid && ![...grid.querySelectorAll('button, a')].map(node => node.getAttribute('aria-label') ?? node.textContent.trim()).every(text => old.includes(text)) }, chill)
  seen(`A: ${a.is_fallback ? `phổ biến (${a.fallback_reason})` : 'gợi ý riêng'} ${ofA.slice(0, 3).join(', ')}. B: ${b.is_fallback ? `phổ biến (${b.fallback_reason})` : 'gợi ý riêng'} ${ofB.slice(0, 3).join(', ')}. Mọi bài đều phát được, đổi chip thì danh sách đổi`)
})

group('110', 'Hoàng', 'trang quản trị', async (t, seen) => {
  const app = await openApp(t, { who: 'Admin' })
  const { page } = app
  await app.goto('/admin')
  await app.signedIn('Admin')
  await page.getByRole('tab', { name: 'Người dùng' }).click()
  await page.getByRole('region', { name: 'Quản lý người dùng' }).getByText(users.B.email).first().waitFor()
  const refused = await json('/admin/users', users.A)
  assert.equal(refused.status, 403)
  const other = await openApp(t, { who: 'A' })
  await other.goto('/admin')
  await other.signedIn('A')
  await other.page.getByText('Không đủ quyền truy cập').waitFor()
  seen('admin xem được danh sách người dùng, người nghe nhận HTTP 403 và trang “Không đủ quyền truy cập”')
})

group('120', 'Nhựt', 'AI Host thêm một bài vào hàng chờ', async (t, seen, open) => {
  const app = await openApp(t, { who: 'A' })
  const { page } = app
  const wanted = T(2)
  await app.seedQueue([T(1), T(3)])
  let stream = ''
  page.on('response', async (answer) => { if (answer.url().endsWith('/agent/chat')) stream += await answer.text().catch(() => '') })
  await app.goto('/')
  await app.signedIn('A')
  await page.getByRole('button', { name: 'Mở AuraTune AI Host' }).filter({ visible: true }).first().click()
  const box = page.getByLabel('Nhập yêu cầu cho AuraTune Agent')
  await box.fill(`Thêm ${titleOf(wanted)} của AuraTune Public Artist vào cuối hàng chờ`)
  await box.press('Enter')
  for (let i = 0; i < 180 && !/event: done/.test(stream); i++) await page.waitForTimeout(250)
  const { source, outcome } = JSON.parse(/event: done\s+data: (.*)/.exec(stream)?.[1] ?? '{}')
  assert.ok(source, 'the stream ends with a done event')
  if (source.provider !== 'gemini') {
    await page.waitForTimeout(500)
    assert.deepEqual((await app.storedQueue()).ids, [T(1), T(3)], 'an unavailable AI Host changes nothing')
    seen(`nguồn ${source.provider}, kết cục ${outcome}, hàng chờ giữ nguyên`)
    return open(`chưa có lượt Gemini thật (${source.reason ?? 'không rõ lý do'})`)
  }
  await page.waitForFunction(id => JSON.parse(localStorage.getItem('auratune:player')).queueIds.includes(id), wanted, { timeout: 15000 })
  assert.deepEqual((await app.storedQueue()).ids, [T(1), T(3), wanted])
  seen(`Gemini (${source.model ?? 'không ghi model'}) trả lời, hàng chờ có thêm đúng một bài ${wanted} ở cuối`)
}, 'lượt gọi Gemini thật')
})

after(() => {
  const order = [...results].sort((a, b) => a.id.localeCompare(b.id))
  for (const { id, state, name, seen, open } of order) console.log(`${state.padEnd(9)} ${id} ${name}: ${seen.join('. ')}${open ? ` (${open})` : ''}`)
  const passed = order.filter(({ state }) => state === 'Đạt').length
  console.log(`${passed}/12 groups passed on ${sha}, ${Math.round((Date.now() - started) / 1000)} s`)
  if (!record) return
  if (order.length !== 12 || edited() || git('rev-parse', '--short', 'HEAD') !== sha) { console.error('src changed or a group is missing. Nothing was recorded.'); process.exitCode = 1; return }
  const two = value => String(value).padStart(2, '0')
  const day = `${two(started.getDate())}/${two(started.getMonth() + 1)}/${started.getFullYear()} ${two(started.getHours())}:${two(started.getMinutes())}`
  const stamp = `${started.getFullYear()}-${two(started.getMonth() + 1)}-${two(started.getDate())}-${two(started.getHours())}${two(started.getMinutes())}`
  const evidence = `evidence/runs/${stamp}-smoke.md`
  const cell = text => text.replaceAll('|', '\\|')
  writeFileSync(path.join(root, 'docs/test/pa5', evidence), `# PA5-27 · Kiểm tra nhanh ${day}\n\nBản thử \`${sha}\`, E2, Node ${process.version}, Chromium của Playwright. Chạy bằng \`pa5-smoke.spec.js --record\`.\n\n| Nhóm | Chủ | Kết quả | Đã thấy | Còn kiểm tay hoặc cần nhà cung cấp |\n| --- | --- | --- | --- | --- |\n${order.map(({ id, owner, state, seen, open, byHand }) => `| ${id} | ${owner} | ${state}${open ? `, ${open}` : ''} | ${cell(seen.join('. '))} | ${byHand || 'Không'} |`).join('\n')}\n`)
  const file = path.join(root, 'docs/test/pa5/smoke.md')
  let text = readFileSync(file, 'utf8')
  for (const { id, state, open } of order) text = text.replace(new RegExp(`^(\\| ${id} \\|[^|]*\\|[^|]*\\|)[^|\\r\\n]*\\|`, 'm'), `$1 ${state}${open ? `, ${open}` : ''}, ${day}, \`${sha}\`. [Bằng chứng](${evidence}) |`)
  writeFileSync(file, text)
  console.log(`Recorded in docs/test/pa5/${evidence} and docs/test/pa5/smoke.md.`)
})
