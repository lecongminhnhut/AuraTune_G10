// PA5-23: defects found next to the PA5 cases, outside the expected result of any row.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { T, openApp, titleOf, users } from './fixtures/pa5Listener.js'

test('PA5-BUG-060-001 a guest opens a public playlist by its address without a 10 second wait', async (t) => {
  const app = await openApp(t)
  await app.goto('/playlist/71')
  await app.page.getByRole('heading', { level: 1, name: 'Tuyển tập Một' }).waitFor({ timeout: 4000 })
  await app.page.locator('#page-content').getByText(titleOf(T(8)), { exact: true }).waitFor()
})

test('a clicked album row is not a Play Next choice: the next album stays together', async (t) => {
  const app = await openApp(t)
  const queue = async (ids) => {
    await app.playing(ids[0])
    await app.page.waitForFunction(want => JSON.parse(localStorage.getItem('auratune:player')).queueIds.join() === want, ids.join())
  }
  await app.goto('/album/34')
  await app.page.locator('#page-content').getByRole('button', { name: titleOf(T(4)), exact: true }).click()
  await queue([T(4), T(5)])
  await app.full.getByRole('button', { name: 'Thu nhỏ trình phát' }).click()
  await app.route('/album/31')
  await app.page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await queue([T(3), T(1), T(5)])
})

test('PA5-BUG-040-004 signing out while an album plays removes the waiting songs of the liked list', async (t) => {
  const app = await openApp(t, { who: 'A' })
  app.state.liked.A = [T(1), T(2), T(3)]
  const queued = () => app.page.evaluate(() => JSON.parse(localStorage.getItem('auratune:player')))
  await app.goto('/playlist/liked')
  await app.signedIn('A')
  await app.page.getByRole('button', { name: 'Phát playlist', exact: true }).click()
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 0)
  const waiting = (await app.storedQueue()).ids.slice(1)
  await app.route('/album/34')
  await app.page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await app.playing(T(4))
  await app.page.waitForFunction(count => JSON.parse(localStorage.getItem('auratune:player')).queueIds.length === count, 2 + waiting.length)
  await app.page.reload() // the source is known after a reload too
  await app.signedIn('A')
  await app.footer.getByText(titleOf(T(4)), { exact: true }).waitFor()
  await app.logout('A')
  await app.page.waitForFunction(() => JSON.parse(localStorage.getItem('auratune:player')).queueIds.length === 2)
  assert.deepEqual([(await queued()).queueIds, (await queued()).queueLists], [[T(4), T(5)], [null, null]], 'the public album stays')
})

test('PA5-BUG-040-004 the guest never sees a waiting song of the liked list, not even for one frame', async (t) => {
  const app = await openApp(t, { who: 'A' })
  app.state.liked.A = [T(1), T(2), T(3)]
  await app.goto('/playlist/liked')
  await app.signedIn('A')
  await app.page.getByRole('button', { name: 'Phát playlist', exact: true }).click()
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 0)
  const [now, ...waiting] = (await app.storedQueue()).ids
  await app.route('/charts')
  await app.footer.getByRole('button', { name: 'Danh sách chờ', exact: true }).click()
  await app.queuePanel.getByText(titleOf(waiting[0]), { exact: true }).waitFor()
  // Sample what is about to be painted in every frame around the sign-out.
  await app.page.evaluate(({ account, titles }) => {
    window.frames = { guest: 0, leaked: [] }
    const sample = () => {
      const signedIn = Boolean(document.querySelector(`[aria-label="${account}"]`))
      if (!signedIn) {
        window.frames.guest += 1
        const queue = document.querySelector('#playback-queue')?.textContent ?? ''
        for (const title of titles) if (queue.includes(title)) window.frames.leaked.push(title)
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  }, { account: `Tài khoản: ${users.A.display_name}`, titles: waiting.map(titleOf) })
  await app.logout('A')
  await app.page.waitForFunction(() => window.frames.guest > 5)
  assert.deepEqual(await app.page.evaluate(() => window.frames.leaked), [])
  assert.deepEqual((await app.storedQueue()).ids, [now])
  await app.playing(now)
})

test('PA5-BUG-050-005 a Play Next check that ends after sign-out does not bring a song of the liked list back', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const { page, state } = app
  state.liked.A = [T(1), T(2), T(3)]
  await app.goto('/playlist/liked')
  await app.signedIn('A')
  await page.getByRole('button', { name: 'Phát playlist', exact: true }).click()
  await page.waitForFunction(() => window.pa5Audio.currentTime > 0)
  const [now, , last] = (await app.storedQueue()).ids
  const release = state.hold(`/songs/${last}`)
  await page.locator('#page-content').getByRole('button', { name: `Tùy chọn cho ${titleOf(last)}`, exact: true }).click()
  await page.getByRole('menuitem', { name: 'Phát tiếp theo', exact: true }).click()
  await release.started
  await app.logout('A')
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('auratune:player')).queueIds.length === 1)
  const answered = page.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/songs/${last}`)
  release()
  await answered
  await page.waitForTimeout(500)
  assert.deepEqual((await app.storedQueue()).ids, [now])
  assert.equal(await page.getByText('sẽ phát tiếp theo').count(), 0)
  await app.playing(now)
})

test('PA5-BUG-050-007 removing the last waiting song keeps a Play Next choice that is still being checked', async (t) => {
  const app = await openApp(t)
  const { page, state } = app
  await app.goto('/album/34')
  await page.getByRole('button', { name: 'Phát album', exact: true }).click()
  await app.playing(T(4))
  await app.route('/album/31')
  await app.footer.getByRole('button', { name: 'Danh sách chờ', exact: true }).click()
  const choose = async () => {
    const release = state.hold(`/songs/${T(1)}`)
    await page.locator('#page-content').getByRole('button', { name: `Tùy chọn cho ${titleOf(T(1))}`, exact: true }).click()
    await page.getByRole('menuitem', { name: 'Phát tiếp theo', exact: true }).click()
    await release.started
    return release
  }
  const queue = (ids) => page.waitForFunction(want => JSON.parse(localStorage.getItem('auratune:player')).queueIds.join() === want, ids.join())

  let release = await choose()
  await app.queuePanel.getByRole('button', { name: `Xóa ${titleOf(T(5))} khỏi danh sách chờ`, exact: true }).click()
  await queue([T(4)])
  release()
  await queue([T(4), T(1)])
  await app.queuePanel.getByText(titleOf(T(1)), { exact: true }).waitFor()

  // "Remove all" is a different wish: the choice that is still being checked goes too.
  release = await choose()
  await app.queuePanel.getByRole('button', { name: 'Xóa tất cả', exact: true }).click()
  await queue([T(4)])
  const answered = page.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/songs/${T(1)}`)
  release()
  await answered
  await page.waitForTimeout(500)
  assert.deepEqual((await app.storedQueue()).ids, [T(4)])
  await app.playing(T(4))
})

test('retrying an album that was withdrawn never starts a song from outside it (082-FR-014)', async (t) => {
  const app = await openApp(t)
  const { page, state, footer } = app
  const album = [T(4), T(5)]
  const available = (value) => album.forEach(id => { state.songs.find(row => row.song_id === id).is_active = value })
  await app.seedQueue([T(1), T(2)])
  await app.goto('/album/34')
  await app.footer.getByRole('button', { name: 'Phát', exact: true }).click()
  await app.playing(T(1))
  await app.minimize.click()
  available(false)
  await page.locator('#page-content').getByRole('button', { name: titleOf(T(4)), exact: true }).click()
  await app.minimize.click()
  const alert = footer.getByRole('alert')
  await alert.filter({ hasText: 'không khả dụng' }).waitFor()
  for (let round = 0; round < 2; round += 1) {
    const checked = page.waitForResponse(response => new URL(response.url()).pathname === `/api/v1/songs/${T(5)}`)
    await alert.getByRole('button', { name: 'Thử lại' }).click()
    await checked
    await alert.filter({ hasText: 'không khả dụng' }).waitFor()
    await page.waitForTimeout(300)
    assert.deepEqual([(await app.storedQueue()).trackId, (await app.audio()).paused], [T(5), true])
  }
  for (const id of [...album, T(2)]) assert.equal(app.requests(`/songs/${id}/stream`).length, 0)
  available(true)
  await alert.getByRole('button', { name: 'Thử lại' }).click()
  await app.playing(T(5))
  await footer.getByRole('button', { name: 'Bài tiếp theo' }).click()
  await app.playing(T(2))
})

test('PA5-BUG-040-013 Play waits for the catalog instead of losing the press', async (t) => {
  for (const viewport of [{ width: 1366, height: 768 }, { width: 390, height: 844 }]) {
    const app = await openApp(t, { viewport })
    await app.seedQueue([T(1), T(2)])
    const release = app.state.hold('/songs')
    await app.goto('/charts')
    await release.started
    const bar = viewport.width < 768 ? app.compact : app.footer
    const play = bar.getByRole('button', { name: 'Phát', exact: true })
    await play.waitFor()
    assert.equal(await play.isDisabled(), true, 'there is no song to play yet')
    release()
    await play.click() // waits until the button works
    await app.playing(T(1))
  }
})

test('PA5-BUG-040-011 a comment is shown once when its answer arrives after the list was read again', async (t) => {
  const app = await openApp(t, { who: 'A' })
  const rows = []
  const answer = Promise.withResolvers()
  const sent = Promise.withResolvers()
  app.state.override = async ({ path, method, body, json }) => {
    if (path !== `/songs/${T(1)}/comments`) return false
    if (method === 'POST') {
      const row = { id: '7', parent_id: null, content: body.content, created_at: new Date().toISOString(), author: { id: users.A.id, name: users.A.display_name }, can_delete: true, replies: [], reply_count: 0 }
      rows.unshift(row)
      sent.resolve()
      await answer.promise
      await json(row, 201)
    } else await json([...rows], 200, { pagination: { limit: 50, has_more: false, next_before: null } })
    return true
  }
  await app.seedQueue([T(1), T(3)])
  await app.goto('/charts')
  await app.signedIn('A')
  await app.expandButton(T(1)).click()
  await app.full.getByRole('tab', { name: 'Bình luận' }).click()
  await app.full.getByRole('textbox', { name: 'Viết bình luận' }).fill('Chỉ một lần')
  await app.full.getByRole('button', { name: 'Gửi bình luận' }).click()
  await sent.promise
  for (const [name, id] of [['Bài tiếp theo', T(3)], ['Bài trước', T(1)]]) {
    await app.full.getByRole('button', { name, exact: true }).click()
    await app.full.getByLabel(`Bình luận về ${titleOf(id)}`).waitFor()
  }
  await app.full.getByText('Chỉ một lần', { exact: true }).waitFor()
  answer.resolve()
  await app.full.getByRole('button', { name: 'Gửi bình luận' }).and(app.page.locator(':not(:has(.animate-spin))')).waitFor()
  assert.equal(await app.full.getByText('Chỉ một lần', { exact: true }).count(), 1)
})

test('PA5-BUG-050-008 a listener stays signed in when the access token ends after 15 minutes', async (t) => {
  const app = await openApp(t, { who: 'A' })
  let [expired, broken, ended] = [false, false, false]
  app.state.override = async ({ path, json }) => {
    if (path === '/auth/refresh' && (broken || ended)) { await json(null, broken ? 503 : 401); return true }
    if (path === '/auth/refresh') { expired = false; return false }
    if (!expired || path.endsWith('/stream')) return false
    await json(null, 401)
    return true
  }
  await app.page.clock.install()
  await app.seedQueue([T(1), T(3)])
  await app.goto('/charts')
  await app.signedIn('A')
  await app.footer.getByRole('button', { name: 'Phát', exact: true }).click()
  await app.playing(T(1))
  if (await app.full.count()) await app.minimize.click()
  // The queue only changes the page. It sends nothing that could renew the token.
  await app.page.clock.fastForward('16:00')
  expired = true
  await app.footer.getByRole('button', { name: 'Danh sách chờ', exact: true }).filter({ visible: true }).first().click()
  await app.queuePanel.waitFor()
  await app.signedIn('A')
  // The heart is refused once, the token is renewed and the same request goes through.
  await app.page.getByRole('button', { name: `Thích ${titleOf(T(2))}`, exact: true }).first().click()
  await app.page.getByRole('button', { name: `Bỏ thích ${titleOf(T(2))}`, exact: true }).first().waitFor()
  await app.signedIn('A')
  assert.deepEqual(app.state.liked.A, [T(2)])
  assert.equal(expired, false, 'the page renewed its token')
  // The renewal itself fails. The listener stays signed in and the next try works.
  expired = broken = true
  const heart = app.page.getByRole('button', { name: `Thích ${titleOf(T(4))}`, exact: true }).first()
  await heart.click()
  await app.toast('Chưa làm mới được phiên đăng nhập. Vui lòng thử lại.').waitFor()
  await app.signedIn('A')
  broken = false
  await heart.click()
  await app.page.getByRole('button', { name: `Bỏ thích ${titleOf(T(4))}`, exact: true }).first().waitFor()
  await app.signedIn('A')
  // The server says that the session is over.
  expired = ended = true
  await app.page.getByRole('button', { name: `Thích ${titleOf(T(5))}`, exact: true }).first().click()
  await app.page.getByRole('button', { name: `Tài khoản: ${users.A.display_name}` }).waitFor({ state: 'detached' })
})
