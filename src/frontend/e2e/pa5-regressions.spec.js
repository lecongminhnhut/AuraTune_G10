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
