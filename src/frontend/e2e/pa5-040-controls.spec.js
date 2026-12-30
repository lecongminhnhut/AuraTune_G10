// PA5 (Group 10): UC-040-001 playback, UC-040-002 volume and UC-040-003 seeking.
// Cases: docs/test/pa5/cases/huy.md. All API answers come from the pa5Listener fixture.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIVE, T, artistName, lyricLines, openApp, titleOf } from './fixtures/pa5Listener.js'

const BYTES_PER_SECOND = 16000 // fixture media: 8 kHz, mono, 16 bit, 44-byte header
const WAVE_BYTES = 44 + 120 * BYTES_PER_SECOND
const STREAM_ERROR = /Không tải được bài hát\.|Mất kết nối mạng\.|Tệp âm thanh bị lỗi\./
const near = (actual, wanted, slack, what) => assert.ok(Math.abs(actual - wanted) <= slack, `${what}: ${actual}, expected ${wanted} ± ${slack}`)

/** Open the app with a paused queue; `current` is the loaded song and `at` its position. */
async function ready(t, { ids = [T(1), T(2), T(3)], current = T(2), at = 0, prepare, ...options } = {}) {
  const app = await openApp(t, options)
  await prepare?.(app)
  await app.seedQueue(ids, { trackId: current, currentOccurrenceId: `seed-${ids.indexOf(current)}`, elapsed: at })
  await app.goto('/')
  await app.page.getByRole('button', { name: 'Phát Aura Mix' }).waitFor()
  const bar = options.viewport?.width < 768 ? app.compact : app.footer
  await bar.getByText(titleOf(current), { exact: true }).waitFor()
  await app.page.evaluate(() => {
    window.pa5Events = []
    for (const type of ['loadstart', 'playing', 'waiting', 'seeking', 'seeked', 'pause', 'ended', 'error']) {
      window.pa5Audio.addEventListener(type, () => window.pa5Events.push({ type, at: performance.now(), time: window.pa5Audio.currentTime, id: /songs\/([^/]+)\/stream/.exec(window.pa5Audio.src)?.[1] }))
    }
  })
  return {
    ...app, bar,
    ui: controls(app.full),
    mini: controls(bar),
    events: type => app.page.evaluate(wanted => window.pa5Events.filter(event => event.type === wanted), type),
    streams: id => app.requests(`/songs/${id}/stream`),
    historyPosts: () => app.requests('/users/me/history', 'POST'),
    /** Play from the bottom bar. The wide bar opens the full player by itself, the phone bar does not. */
    async start(id = current) {
      await bar.getByRole('button', { name: 'Phát', exact: true }).click()
      if (bar === app.compact) await app.expandButton(id).click()
      await app.full.getByRole('button', { name: 'Tạm dừng', exact: true }).waitFor()
      await app.page.waitForFunction(want => window.pa5Audio.currentSrc.includes(`/songs/${want}/stream`) && !window.pa5Audio.paused && !window.pa5Audio.seeking && window.pa5Audio.currentTime > 0, id)
    },
    /** Click a transport button in the page as soon as the audio clock reaches `second`. */
    pressAt: (label, second) => app.page.evaluate(({ label, second }) => new Promise((resolve) => {
      const audio = window.pa5Audio
      const check = () => {
        if (audio.currentTime < second) return
        audio.removeEventListener('timeupdate', check)
        const time = audio.currentTime
        ;[...document.querySelectorAll(`button[aria-label="${label}"]`)].find(button => button.checkVisibility()).click()
        resolve(time)
      }
      audio.addEventListener('timeupdate', check)
    }), { label, second }),
    /** Listen up to `second`. Rate 4 gives timeupdate steps of about 1 s, under the 2 s that the hook
     *  still counts as listening; the last two seconds run at rate 1 to stop precisely. */
    listenTo: second => app.page.evaluate(second => new Promise((resolve) => {
      const audio = window.pa5Audio
      const check = () => {
        audio.playbackRate = audio.currentTime < second - 2 ? 4 : 1
        if (audio.currentTime < second) return
        audio.removeEventListener('timeupdate', check)
        resolve(audio.currentTime)
      }
      audio.addEventListener('timeupdate', check)
      check()
    }), second),
  }
}

/** The same controls exist in the bottom bar and in the full player. */
const controls = root => ({
  play: root.getByRole('button', { name: 'Phát', exact: true }),
  pause: root.getByRole('button', { name: 'Tạm dừng', exact: true }),
  next: root.getByRole('button', { name: 'Bài tiếp theo' }),
  previous: root.getByRole('button', { name: 'Bài trước' }),
  repeat: root.getByRole('button', { name: /lặp lại/i }),
  mute: root.getByRole('button', { name: 'Tắt tiếng' }),
  unmute: root.getByRole('button', { name: 'Bật tiếng' }),
  volume: root.getByRole('slider', { name: 'Âm lượng' }),
  seek: root.getByRole('slider', { name: /^(Tua|Tiến trình) bài hát$/ }),
  retry: root.getByRole('button', { name: 'Thử lại' }),
  skip: root.getByRole('button', { name: 'Bỏ qua' }),
  alert: root.getByRole('alert').filter({ hasText: /\S/ }),
})

/** Screen point of a value on a native range input (its thumb is 16 px wide and stays inside the track). */
async function pointOf(slider, value) {
  const box = await slider.boundingBox()
  const max = Number(await slider.getAttribute('max'))
  return { x: box.x + 8 + (box.width - 16) * value / max, y: box.y + box.height / 2 }
}
async function drag(page, slider, from, to) {
  const [start, end] = [await pointOf(slider, from), await pointOf(slider, to)]
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(end.x, end.y, { steps: 8 })
  await page.mouse.up()
}
async function clickAt(page, slider, value) {
  const point = await pointOf(slider, value)
  await page.mouse.click(point.x, point.y)
}
const valueOf = async slider => Number(await slider.inputValue())

/** UC-040-002 starts with T1 playing at volume 40 in the full player. */
async function atVolume40(t, options = {}) {
  const app = await ready(t, { current: T(1), ...options })
  await app.start()
  await app.ui.volume.fill('40')
  await sound(app, { volume: 40, muted: false })
  return app
}
/** The slider and the media element agree on what the listener hears. */
async function sound(app, { volume, muted, shown = muted ? 0 : volume }, ui = app.ui) {
  const media = await app.audio()
  assert.deepEqual({ volume: media.volume, muted: media.muted, shown: await valueOf(ui.volume) }, { volume, muted, shown })
  assert.equal(await (muted ? ui.unmute : ui.mute).getAttribute('aria-pressed'), String(muted))
  return media
}

/** Answer only the first 20 s of `id` at once (a correct 206 for that part). Requests for later bytes wait
 *  for the returned function and then follow the normal fixture path: 206, 503 or 410. */
const FIRST_PART = 44 + 20 * BYTES_PER_SECOND
function shortFirstPart(state, id) {
  const wave = Buffer.alloc(FIRST_PART)
  wave.write('RIFF', 0); wave.writeUInt32LE(WAVE_BYTES - 8, 4); wave.write('WAVEfmt ', 8)
  wave.writeUInt32LE(16, 16); wave.writeUInt16LE(1, 20); wave.writeUInt16LE(1, 22)
  wave.writeUInt32LE(8000, 24); wave.writeUInt32LE(BYTES_PER_SECOND, 28); wave.writeUInt16LE(2, 32); wave.writeUInt16LE(16, 34)
  wave.write('data', 36); wave.writeUInt32LE(WAVE_BYTES - 44, 40)
  const gate = Promise.withResolvers()
  state.override = async ({ path, route }) => {
    if (path !== `/songs/${id}/stream`) return false
    const from = rangeStart(route.request().headers().range)
    if (from >= FIRST_PART) { await gate.promise; return false }
    if (!state.songs.find(row => row.song_id === id).is_active) return false
    await route.fulfill({ status: 206, body: wave.subarray(from), contentType: 'audio/wav', headers: {
      'accept-ranges': 'bytes', 'content-range': `bytes ${from}-${FIRST_PART - 1}/${WAVE_BYTES}`,
    } }).catch(() => {})
    return true
  }
  return gate.resolve
}
const rangeStart = range => Number(/^bytes=(\d+)/.exec(range ?? '')?.[1] ?? 0)

/** T2 plays at second 10 with only 20 s of audio loaded; then the listener seeks to 60 in the full player. */
async function seekPastBuffer(t, { pausedFirst = false, quick = false, ...options } = {}) {
  let release
  const app = await ready(t, { at: 10, ...options, prepare: ({ state }) => { release = shortFirstPart(state, T(2)) } })
  t.after(() => release())
  const responses = []
  app.page.on('response', response => { if (response.url().includes(`/songs/${T(2)}/stream`)) responses.push(response) })
  await app.start()
  if (pausedFirst) await app.ui.pause.click()
  const before = await app.audio()
  near(before.time, 10, 3, 'position before the seek')
  await clickAt(app.page, app.ui.seek, 60)
  await app.page.waitForFunction(() => window.pa5Audio.seeking)
  await app.full.locator('[aria-busy="true"]').filter({ has: app.page.getByRole('slider') }).waitFor()
  assert.match(await app.ui.seek.getAttribute('aria-valuetext'), /, đang tải$/)
  // The player has a 150 ms timer after a seek. Unless the case is about a quick answer, go well past it.
  if (!quick) await app.page.waitForTimeout(500)
  return { ...app, before, release, responses }
}
/** The stream failed: the button offers Play, and the clock does not move. (Chromium leaves `paused` false on a
 *  media element that failed while playing, so `error` and the clock are the evidence.) */
async function failed(app) {
  await app.ui.alert.waitFor()
  await app.ui.play.waitFor()
  const before = await app.audio()
  await app.page.waitForTimeout(1000)
  assert.equal((await app.audio()).time, before.time, 'the clock stands still')
  assert.equal(await app.page.evaluate(() => window.pa5Audio.error !== null), true)
}
/** 042 SC-004: shown time and slider stay within one second of the media clock (all read in one step). */
async function shownPosition(app, ui = app.ui) {
  const shown = await ui.seek.evaluate(input => ({ value: Number(input.value), text: input.getAttribute('aria-valuetext'), time: window.pa5Audio.currentTime, length: window.pa5Audio.duration }))
  near(shown.value, shown.time, 1.3, 'slider against the media clock') // 1 s plus one timeupdate step
  const clock = seconds => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds) % 60).padStart(2, '0')}`
  assert.equal(shown.text, `${clock(shown.value)} trên ${clock(shown.length)}`)
  return shown
}

// ---------- UC-040-001 · Điều khiển phát nhạc ----------

test('PA5-TC-040-001-01 chọn phát bài mẫu từ Home', async (t) => {
  const app = await ready(t, { current: T(1) })
  // The second button of the row (the cover) also opens the full player.
  await app.section('Đang được yêu thích').getByRole('button', { name: `Play ${titleOf(T(2))}` }).nth(1).click()
  await app.ui.pause.waitFor()
  const media = await app.playing(T(2))
  assert.equal(new URL(media.src).pathname, `/api/v1/songs/${T(2)}/stream`)
  assert.equal(media.duration, 120)
  assert.equal(app.streams(T(1)).length, 0)
  assert.equal(await app.full.locator('#now-playing-title').innerText(), titleOf(T(2)))
  await shownPosition(app)
  // 041-FR-010/011: the bottom bar shows the same song, artist, duration and state.
  await app.minimize.click()
  await app.mini.pause.waitFor()
  await app.footer.getByText(titleOf(T(2)), { exact: true }).waitFor()
  await app.footer.getByText(artistName).waitFor()
  await app.footer.getByText('2:00', { exact: true }).waitFor()
  await app.playing(T(2))
})

test('PA5-TC-040-001-02 tạm dừng rồi phát lại', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await app.playing(T(2))
  await app.ui.pause.click()
  const paused = await app.stopped()
  await app.ui.play.waitFor()
  const loads = app.streams(T(2)).length
  await app.page.evaluate(() => { window.pa5Same = window.pa5Audio })
  const pressed = await app.ui.play.evaluate((button) => { const at = performance.now(); button.click(); return at })
  await app.page.waitForFunction(at => window.pa5Events.some(event => event.type === 'playing' && event.at > at), pressed)
  const resumed = (await app.events('playing')).at(-1)
  t.diagnostic(`play → playing: ${Math.round(resumed.at - pressed)} ms`)
  near(resumed.time, paused.time, 0.3, 'position when it resumes')
  const later = await app.playing(T(2))
  assert.equal(later.src, paused.src)
  assert.equal((await app.events('loadstart')).length, 1, 'the source is loaded once')
  assert.equal(app.streams(T(2)).length, loads, 'no new stream request')
  assert.equal(await app.page.evaluate(() => window.pa5Same === window.pa5Audio), true)
  await app.minimize.click()
  await app.mini.pause.click() // the bottom bar controls the same playback
  await app.stopped()
  await app.mini.play.waitFor()
})

test('PA5-TC-040-001-03 bấm tiếp theo khi có bài chờ', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await app.ui.next.click()
  const media = await app.playing(T(3))
  assert.ok(media.time < 5, `T3 starts from its beginning, not from T2's second 10: ${media.time}`)
  const first = (await app.events('playing')).find(event => event.id === T(3))
  assert.ok(first.time < 0.5, `first playing position of T3: ${first.time}`)
  assert.equal(await app.full.locator('#now-playing-title').innerText(), titleOf(T(3)))
  await shownPosition(app)
  assert.equal(app.streams(T(1)).length, 0)
})

test('PA5-TC-040-001-04 bấm trước ở gần đầu bài', async (t) => {
  const app = await ready(t)
  await app.start()
  const pressed = await app.pressAt('Bài trước', 2)
  assert.ok(pressed >= 2 && pressed <= 3, `pressed at ${pressed}`)
  const media = await app.playing(T(1))
  assert.ok(media.time < 5)
  assert.ok((await app.events('playing')).find(event => event.id === T(1)).time < 0.5)
  assert.equal(await app.full.locator('#now-playing-title').innerText(), titleOf(T(1)))
})

test('PA5-TC-040-001-05 bấm trước sau ngưỡng quy định', async (t) => {
  const app = await ready(t)
  await app.start()
  const pressed = await app.pressAt('Bài trước', 4)
  assert.ok(pressed >= 4 && pressed < 5, `pressed at ${pressed}`)
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 2)
  const media = await app.playing(T(2))
  assert.ok(media.time < 4, `T2 restarts: ${media.time}`)
  near((await app.events('seeked')).at(-1).time, 0, 0.3, 'position after the restart')
  assert.equal(await app.full.locator('#now-playing-title').innerText(), titleOf(T(2)))
  assert.equal(app.streams(T(1)).length, 0)
})

test('PA5-TC-040-001-06 đến cuối hàng chờ khi tắt lặp', async (t) => {
  const app = await ready(t)
  await app.start()
  await app.ui.next.click()
  await app.playing(T(3))
  await app.nearEnd()
  await app.page.waitForFunction(() => window.pa5Events.some(event => event.type === 'ended'))
  await app.ui.play.waitFor()
  await app.page.waitForTimeout(1500)
  const end = await app.stopped()
  assert.equal(end.id, T(3))
  near(end.time, end.duration, 0.5, 'end position')
  assert.equal(app.streams(T(1)).length, 0, 'T1 never starts')
  near(await valueOf(app.ui.seek), end.duration, 0.5, 'slider at the end')
  await app.ui.play.click() // AF-03: Play starts the last song again
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 5)
  await app.playing(T(3))
})

test('PA5-TC-040-001-07 phát bài rồi di chuyển sang màn khác', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await app.minimize.click()
  let last = (await app.playing(T(2))).time
  for (const [name, path] of [['Khám phá', '/explore'], ['Bảng xếp hạng', '/charts'], ['Trang chủ', '/']]) {
    await app.page.locator(`a[href="${path}"]`).filter({ hasText: name, visible: true }).first().click()
    await app.page.waitForFunction(want => location.pathname === want, path)
    const media = await app.playing(T(2))
    assert.ok(media.time > last, `${path}: ${last} -> ${media.time}`)
    last = media.time
    await app.mini.pause.waitFor()
    await app.footer.getByText(titleOf(T(2)), { exact: true }).waitFor()
    await shownPosition(app, app.mini)
  }
  assert.equal((await app.events('loadstart')).length, 1, 'the source is never reloaded')
  assert.equal((await app.events('pause')).length, 0, 'playback is never interrupted')
  await app.mini.pause.click()
  await app.stopped()
})

test('PA5-TC-040-001-08 nghe dưới ngưỡng rồi dừng', { timeout: 90000 }, async (t) => {
  const app = await ready(t, { who: 'A' })
  await app.signedIn('A')
  const rows = app.state.history.A.length
  await app.start()
  await app.listenTo(27)
  const stop = await app.pressAt('Tạm dừng', 29)
  assert.ok(stop >= 29 && stop < 29.9, `first listen stops at ${stop}`)
  await app.stopped()
  assert.equal(app.historyPosts().length, 0, '29 s is not a qualified play')
  assert.equal(app.state.history.A.length, rows)
  // A second, new listen of the same song reaches 30 s and is recorded once.
  await app.ui.previous.click()
  await app.ui.play.click()
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 5 && !window.pa5Audio.paused)
  await app.listenTo(29)
  assert.equal(app.historyPosts().length, 0, 'the 29 s of the first listen are not carried over')
  await app.listenTo(30.6)
  await app.ui.pause.click()
  await app.stopped()
  assert.deepEqual(app.historyPosts().map(call => [call.who, call.body.songId, call.body.listenedSeconds]), [['A', T(2), 30]])
  assert.equal(app.state.history.A.length, rows + 1)
})

test('PA5-TC-040-001-09 trình duyệt chặn autoplay', async (t) => {
  const app = await ready(t, { autoplay: false, at: 10 })
  await app.start() // a real click: sound is allowed
  await app.playing(T(2))
  const before = await app.audio()
  const loads = app.streams(T(2)).length
  await app.page.reload() // the reloaded page has no user gesture yet
  // Every Playwright locator or evaluate counts as a user gesture, so do not touch the page before the app
  // itself has tried to resume (it then loads the stream).
  const deadline = Date.now() + 8000
  while (app.streams(T(2)).length === loads && Date.now() < deadline) await new Promise(resolve => setTimeout(resolve, 50))
  await new Promise(resolve => setTimeout(resolve, 700))
  const resume = app.page.getByRole('button', { name: 'Nghe tiếp' })
  await resume.waitFor()
  const blocked = await app.stopped()
  assert.equal(blocked.id, T(2))
  await app.mini.play.waitFor()
  await app.footer.getByText(titleOf(T(2)), { exact: true }).waitFor()
  await resume.click()
  const media = await app.playing(T(2))
  near(media.time, before.time, 5, 'resume position')
  await resume.waitFor({ state: 'detached' })
  await app.mini.pause.waitFor()
  assert.equal(app.streams(T(1)).length + app.streams(T(3)).length, 0)
})

test('PA5-TC-040-001-10 lỗi stream hoặc không còn bài phát được', { timeout: 60000 }, async (t) => {
  const app = await ready(t, { at: 10 })
  app.state.fail.add(`stream:${T(2)}`)
  await app.mini.play.click()
  await failed(app)
  assert.match(await app.ui.alert.innerText(), STREAM_ERROR)
  await app.ui.retry.click()
  await failed(app) // still down: the error comes back
  const tries = app.streams(T(2)).length
  await app.page.waitForTimeout(1500)
  assert.equal(app.streams(T(2)).length, tries, 'the player does not retry by itself')
  app.state.fail.clear()
  await app.ui.retry.click()
  near((await app.playing(T(2))).time, 11, 3, 'position after the retry')
  assert.equal(await app.ui.alert.count(), 0)

  // Every song of the queue becomes unavailable, with repeat-all on: the search for a song must end.
  const none = await ready(t)
  await none.mini.repeat.click()
  assert.equal(await none.mini.repeat.getAttribute('aria-pressed'), 'true')
  for (const row of none.state.songs) row.is_active = false
  await none.mini.play.click()
  await none.ui.alert.filter({ hasText: 'Bài hát không khả dụng' }).waitFor()
  await none.ui.play.waitFor()
  const checks = () => none.state.calls.filter(call => call.query.view === 'playback').length
  const checked = checks()
  await none.page.waitForTimeout(1500)
  assert.equal(checks(), checked, 'no endless search')
  assert.equal(checked, 3, 'each queued song is checked once')
  assert.equal([T(1), T(2), T(3)].flatMap(none.streams).length, 0, 'no hidden song is requested')
  assert.equal((await none.audio()).paused, true)

  // UC-040-001 EF-02 → AF-01: skipping after a stream failure starts the next song.
  const skip = await ready(t)
  skip.state.fail.add(`stream:${T(2)}`)
  await skip.mini.play.click()
  await failed(skip)
  await skip.ui.skip.click()
  await skip.full.locator('#now-playing-title').getByText(titleOf(T(3)), { exact: true }).waitFor()
  await skip.page.waitForTimeout(2000)
  const after = await skip.audio()
  assert.deepEqual({ alerts: await skip.ui.alert.count(), pauseButton: await skip.ui.pause.isVisible(), song: after.id, clockRuns: after.time > 0.5 },
    { alerts: 0, pauseButton: true, song: T(3), clockRuns: true }, 'T3 plays after Bỏ qua')
})

// ---------- UC-040-002 · Chỉnh âm lượng và tắt tiếng ----------

test('PA5-TC-040-002-01 kéo thanh âm lượng từ mức thấp sang cao', async (t) => {
  const app = await atVolume40(t)
  await drag(app.page, app.ui.volume, 40, 10)
  await sound(app, { volume: 10, muted: false })
  await drag(app.page, app.ui.volume, 10, 80)
  await sound(app, { volume: 80, muted: false })
  await app.playing(T(1))
  await app.minimize.click()
  await sound(app, { volume: 80, muted: false }, app.mini)
})

test('PA5-TC-040-002-02 kéo về 0', async (t) => {
  const app = await atVolume40(t)
  const icon = app.ui.mute.locator('svg')
  assert.equal(await icon.getAttribute('data-aura-icon'), 'volume')
  await drag(app.page, app.ui.volume, 40, 0)
  await sound(app, { volume: 0, muted: false })
  assert.equal(await icon.getAttribute('data-aura-icon'), 'mute') // 042 AF-03: muted appearance
  await app.playing(T(1)) // silent, but the clock runs
  await drag(app.page, app.ui.volume, 0, 40)
  await sound(app, { volume: 40, muted: false })
  assert.equal(await icon.getAttribute('data-aura-icon'), 'volume')
})

test('PA5-TC-040-002-03 kéo lên mức tối đa', async (t) => {
  const app = await atVolume40(t)
  await drag(app.page, app.ui.volume, 40, 250) // far past the right end
  await sound(app, { volume: 100, muted: false })
  await app.ui.volume.press('ArrowRight')
  await sound(app, { volume: 100, muted: false })
  await app.playing(T(1))
})

test('PA5-TC-040-002-04 bấm tắt tiếng khi đang phát', async (t) => {
  const app = await atVolume40(t)
  await app.ui.mute.click()
  await sound(app, { volume: 40, muted: true })
  await app.playing(T(1))
  assert.equal(await app.ui.unmute.locator('svg').getAttribute('data-aura-icon'), 'mute')
  await app.minimize.click()
  await sound(app, { volume: 40, muted: true }, app.mini)
})

test('PA5-TC-040-002-05 bấm bật lại', async (t) => {
  const app = await atVolume40(t)
  await app.ui.mute.click()
  await sound(app, { volume: 40, muted: true })
  await app.ui.unmute.click()
  await sound(app, { volume: 40, muted: false })
  await app.minimize.click() // the same from the bottom bar
  await app.mini.mute.click()
  await sound(app, { volume: 40, muted: true }, app.mini)
  await app.mini.unmute.click()
  await sound(app, { volume: 40, muted: false }, app.mini)
  await app.playing(T(1))
})

test('PA5-TC-040-002-06 chỉnh giá trị lúc đang tắt tiếng', async (t) => {
  const app = await atVolume40(t)
  await app.ui.mute.click()
  await sound(app, { volume: 40, muted: true })
  await drag(app.page, app.ui.volume, 0, 80) // a muted slider rests at 0
  await sound(app, { volume: 80, muted: false })
  assert.equal(await app.page.evaluate(() => window.pa5Audio.volume), 0.8)
  await app.playing(T(1))
})

test('PA5-TC-040-002-07 chuyển bài sau khi chỉnh', async (t) => {
  const app = await atVolume40(t)
  await app.ui.next.click()
  await app.playing(T(2))
  await sound(app, { volume: 40, muted: false })
  await app.nearEnd() // natural end of T2
  await app.playing(T(3))
  await sound(app, { volume: 40, muted: false })
  await app.minimize.click()
  await app.section('Đang được yêu thích').getByRole('button', { name: `Play ${titleOf(T(30))}` }).first().click()
  await app.playing(T(30))
  await sound(app, { volume: 40, muted: false }, app.mini)
})

test('PA5-TC-040-002-08 tăng giảm bằng bàn phím', async (t) => {
  const app = await atVolume40(t)
  const check = async (ui, steps) => {
    for (const [key, volume] of steps) {
      await app.page.keyboard.press(key)
      await sound(app, { volume, muted: false }, ui)
      assert.equal(await ui.volume.evaluate(input => document.activeElement === input), true, `focus after ${key}`)
    }
  }
  await app.ui.mute.focus()
  await app.page.keyboard.press('Tab') // the slider is reachable with the keyboard
  await check(app.ui, [['ArrowRight', 41], ['ArrowUp', 42], ['ArrowLeft', 41], ['ArrowDown', 40], ['Home', 0], ['ArrowLeft', 0], ['End', 100], ['ArrowUp', 100], ['ArrowDown', 99]])
  // The mute button works with the keyboard and keeps the focus too.
  await app.ui.mute.focus()
  await app.page.keyboard.press('Enter')
  await sound(app, { volume: 99, muted: true })
  await app.page.keyboard.press('Space')
  await sound(app, { volume: 99, muted: false })
  assert.equal(await app.ui.mute.evaluate(button => document.activeElement === button), true)
  await app.minimize.click()
  await app.mini.volume.focus()
  await check(app.mini, [['ArrowDown', 98], ['ArrowRight', 99]])
  const media = await app.playing(T(1)) // the arrow keys did not seek or change the song
  assert.equal((await app.events('seeking')).length, 0)
  assert.ok(media.time < 30)
})

test('PA5-TC-040-002-09 thao tác cảm ứng ở màn nhỏ', async (t) => {
  const app = await atVolume40(t, { viewport: { width: 390, height: 844 }, context: { hasTouch: true, isMobile: true } })
  await app.ui.volume.scrollIntoViewIfNeeded()
  const [from, to] = [await pointOf(app.ui.volume, 40), await pointOf(app.ui.volume, 80)]
  const cdp = await app.context.newCDPSession(app.page)
  const touch = (type, point) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: point ? [point] : [] })
  const url = app.page.url()
  await touch('touchStart', from)
  for (let i = 1; i <= 10; i++) await touch('touchMove', { x: from.x + (to.x - from.x) * i / 10, y: from.y })
  await touch('touchEnd')
  await app.page.waitForFunction(() => Math.round(window.pa5Audio.volume * 100) === 80)
  await sound(app, { volume: 80, muted: false })
  await app.playing(T(1))
  assert.equal((await app.events('seeking')).length, 0, 'no seek')
  assert.equal((await app.events('loadstart')).length, 1, 'no song change')
  assert.equal(app.page.url(), url)
  await app.full.locator('#now-playing-title').getByText(titleOf(T(1)), { exact: true }).waitFor()
})

test('PA5-TC-040-002-10 reload sau khi chỉnh', async (t) => {
  // 042-FR-010: the level and mute survive F5, whether the song was playing or paused.
  const app = await atVolume40(t)
  await app.minimize.click()
  await app.page.reload()
  await app.playing(T(1))
  await sound(app, { volume: 40, muted: false }, app.mini)

  await app.mini.pause.click()
  await app.stopped()
  await app.page.reload()
  await app.mini.play.waitFor()
  await sound(app, { volume: 40, muted: false }, app.mini)
  await app.mini.play.click()
  await app.playing(T(1))
  await sound(app, { volume: 40, muted: false }) // the first Play opens the full player
  await app.minimize.click()

  await app.mini.mute.click()
  await app.page.reload()
  await app.playing(T(1))
  await sound(app, { volume: 40, muted: true }, app.mini)
  await app.mini.unmute.click()
  await sound(app, { volume: 40, muted: false }, app.mini)

  // Another tab is a new session and starts at the default.
  const tab = await app.context.newPage()
  await tab.goto(app.origin + '/')
  const slider = tab.locator('footer').getByRole('slider', { name: 'Âm lượng' })
  await slider.waitFor()
  assert.equal(await slider.inputValue(), '68')
})

// ---------- UC-040-003 · Tua tới vị trí trong bài ----------

test('PA5-TC-040-003-01 tua về giữa bài khi phát', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await clickAt(app.page, app.ui.seek, 60)
  await app.page.waitForFunction(() => window.pa5Events.filter(event => event.type === 'seeked').length === 2) // 10, then 60
  near((await app.events('seeked')).at(-1).time, 60, 1, 'seek target')
  near((await app.playing(T(2))).time, 61, 2, 'position after the seek')
  await shownPosition(app)
  await app.minimize.click()
  await drag(app.page, app.mini.seek, 62, 90) // the bottom bar seeks too
  near((await app.playing(T(2))).time, 91, 2.5, 'position after the drag')
  await shownPosition(app, app.mini)
  assert.equal((await app.events('loadstart')).length, 1)
})

test('PA5-TC-040-003-02 tua lúc tạm dừng', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await app.ui.pause.click()
  near((await app.stopped()).time, 10, 3, 'position before the seek')
  await clickAt(app.page, app.ui.seek, 60)
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 50 && !window.pa5Audio.seeking)
  const media = await app.stopped()
  near(media.time, 60, 1, 'position after the seek')
  await app.ui.play.waitFor()
  await shownPosition(app)
  await app.ui.play.click() // AF-01: Play continues from the chosen position
  near((await app.playing(T(2))).time, media.time + 1, 1.5, 'position after Play')
})

test('PA5-TC-040-003-03 tua bằng phím', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await app.ui.pause.click()
  await app.stopped()
  assert.deepEqual(await app.ui.seek.evaluate(input => [input.min, input.max, input.step]), ['0', '120', '1'])
  await app.ui.seek.focus()
  const start = await valueOf(app.ui.seek)
  const steps = [['ArrowRight', start + 1], ['ArrowUp', start + 2], ['ArrowLeft', start + 1], ['ArrowDown', start],
    ['Home', 0], ['ArrowLeft', 0], ['ArrowRight', 1], ['End', 120], ['ArrowRight', 120], ['ArrowLeft', 119]]
  for (const [key, second] of steps) {
    await app.page.keyboard.press(key)
    await app.page.waitForFunction(want => Math.abs(window.pa5Audio.currentTime - want) < 0.05 && !window.pa5Audio.seeking, second)
    const shown = await shownPosition(app)
    assert.equal(shown.value, second, key)
    assert.equal(await app.ui.seek.evaluate(input => document.activeElement === input), true, `focus after ${key}`)
  }
  const media = await app.stopped() // still T2, still paused
  assert.equal(media.id, T(2))
  assert.equal(app.streams(T(3)).length, 0)
})

test('PA5-TC-040-003-04 tua về đầu', async (t) => {
  const app = await ready(t, { at: 60 })
  await app.start()
  near((await app.audio()).time, 60, 3, 'position before the seek')
  await drag(app.page, app.ui.seek, 62, -10) // past the left end: limited to 0
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 10 && !window.pa5Audio.seeking)
  near((await app.events('seeked')).at(-1).time, 0, 0.3, 'seek target')
  const media = await app.playing(T(2))
  assert.ok(media.time < 5, `T2 continues from the start: ${media.time}`)
  await shownPosition(app)
  assert.equal(app.streams(T(1)).length, 0)
})

test('PA5-TC-040-003-05 tua sát cuối bài', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  await clickAt(app.page, app.ui.seek, 119)
  await app.page.waitForFunction(() => window.pa5Events.some(event => event.type === 'seeked' && event.time > 100))
  near((await app.events('seeked')).at(-1).time, 119, 0.5, 'seek target')
  assert.ok((await app.playing(T(3))).time < 5)
  await app.page.waitForTimeout(2000) // no second jump
  await app.playing(T(3))
  assert.equal((await app.events('ended')).length, 1)
  assert.deepEqual((await app.events('loadstart')).map(event => event.id), [T(2), T(3)])
  assert.equal(await app.full.locator('#now-playing-title').innerText(), titleOf(T(3)))
})

test('PA5-TC-040-003-06 chọn một dòng lời đồng bộ', async (t) => {
  const app = await ready(t, { at: 10 })
  await app.start()
  const line = app.full.getByRole('button', { name: lyricLines.minute })
  await line.click()
  await app.page.waitForFunction(() => window.pa5Events.filter(event => event.type === 'seeked').length === 2)
  near((await app.events('seeked')).at(-1).time, 60, 0.3, 'time of the line')
  near((await app.playing(T(2))).time, 61, 2, 'position')
  assert.equal(await line.getAttribute('aria-current'), 'true')
  await shownPosition(app)
  // While paused, choosing the first line goes to 0 and plays (044-FR-012).
  await app.ui.pause.click()
  await app.stopped()
  await app.full.getByRole('button', { name: lyricLines.start }).click()
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 10)
  assert.ok((await app.playing(T(2))).time < 5)
})

// The same case on the real server. A slow line replaces the held answer of the fixture; every byte is the server's.
if (LIVE) test('PA5-TC-040-003-07 tua tới đoạn chưa buffer', { timeout: 60000 }, async (t) => {
  for (const pausedFirst of [false, true]) {
    const app = await ready(t, { at: 10 })
    const answers = []
    app.page.on('response', response => { if (response.url().includes(`/songs/${T(2)}/stream`)) answers.push(response) })
    const line = await app.context.newCDPSession(app.page)
    await line.send('Network.enable')
    await line.send('Network.setCacheDisabled', { cacheDisabled: true })
    const speed = bytes => line.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: bytes, uploadThroughput: bytes })
    await speed(120_000)
    await app.start()
    await speed(34_000) // hardly more than the 32,000 bytes a second of the song, so second 110 stays far away
    if (pausedFirst) await app.ui.pause.click()
    const loaded = await app.page.evaluate(() => { const { buffered } = window.pa5Audio; return buffered.length ? buffered.end(buffered.length - 1) : 0 })
    assert.ok(loaded < 100, `second 110 is not loaded yet, only up to ${loaded}`)
    await app.page.evaluate(() => {
      const full = document.querySelector('#full-screen-player')
      window.pa5Busy = []
      const look = () => { if (full.querySelector('[aria-valuetext$=", đang tải"]')) window.pa5Busy.push(performance.now()); requestAnimationFrame(look) }
      look()
    })
    await speed(60_000)
    await clickAt(app.page, app.ui.seek, 110)
    await app.page.waitForFunction(() => window.pa5Audio.seeking && window.pa5Audio.readyState < 3)
    await app.page.waitForFunction(() => window.pa5Busy.length > 0)
    const waiting = await app.audio()
    near(waiting.time, 110, 1, 'requested position')
    await app.page.waitForFunction(() => !window.pa5Audio.seeking && window.pa5Audio.readyState >= 3, null, { timeout: 25000 })
    const media = pausedFirst ? await app.stopped() : await app.playing(T(2))
    near(media.time, 110, 3, 'position when the data arrives')
    await (pausedFirst ? app.ui.play : app.ui.pause).waitFor()
    await shownPosition(app)
    const parts = answers.map(response => ({ status: response.status(), asked: rangeStart(response.request().headers().range), range: response.headers()['content-range'] }))
    t.diagnostic(`stream answers: ${JSON.stringify(parts)}`)
    for (const part of parts) {
      assert.equal(part.status, 206)
      assert.match(part.range, new RegExp(`^bytes ${part.asked}-\\d+/\\d+$`))
    }
    const size = Number(parts[0].range.split('/')[1])
    assert.ok(parts.some(part => part.asked > size * 0.8 && part.asked <= size * 0.92), 'the browser asked for the bytes around second 110')
  }
})
else test('PA5-TC-040-003-07 tua tới đoạn chưa buffer', { timeout: 60000 }, async (t) => {
  for (const pausedFirst of [false, true]) {
    const app = await seekPastBuffer(t, { pausedFirst })
    await app.page.waitForTimeout(1000)
    const waiting = await app.audio()
    near(waiting.time, 60, 1, 'requested position')
    assert.ok(await app.page.evaluate(() => window.pa5Audio.seeking && window.pa5Audio.readyState < 3), 'no audio for this position yet')
    assert.equal((await app.audio()).time, waiting.time, 'the clock waits')
    if (!pausedFirst) assert.ok((await app.events('waiting')).some(event => event.time > 50))
    const asked = app.streams(T(2)).map(call => rangeStart(call.headers.range)).find(from => from > 44 + 50 * BYTES_PER_SECOND)
    assert.ok(asked <= 44 + 60 * BYTES_PER_SECOND, `the browser asks for the bytes around second 60: ${asked}`)

    app.release()
    await app.page.waitForFunction(() => !window.pa5Audio.seeking && window.pa5Audio.readyState >= 3)
    const media = pausedFirst ? await app.stopped() : await app.playing(T(2))
    near(media.time, 60, 3, 'position when the data arrives')
    await (pausedFirst ? app.ui.play : app.ui.pause).waitFor()
    await shownPosition(app) // also proves that ", đang tải" is gone
    for (const response of app.responses) {
      const from = rangeStart(response.request().headers().range)
      assert.equal(response.status(), 206)
      assert.match(await response.headerValue('content-range'), new RegExp(`^bytes ${from}-\\d+/${WAVE_BYTES}$`))
    }
    assert.ok(app.responses.some(response => rangeStart(response.request().headers().range) === asked))
  }
})

test('PA5-TC-040-003-08 tua nhanh vượt ngưỡng nghe', { timeout: 90000 }, async (t) => {
  const app = await ready(t, { who: 'A' })
  await app.signedIn('A')
  await app.start()
  await app.listenTo(10)
  await clickAt(app.page, app.ui.seek, 60)
  await app.page.waitForFunction(() => window.pa5Audio.currentTime > 55 && !window.pa5Audio.seeking)
  await app.playing(T(2))
  assert.equal(app.historyPosts().length, 0, 'the jump over 50 s is not listening time')
  await app.listenTo(77) // 10 + 17 s heard
  await app.ui.pause.click()
  await app.stopped()
  assert.equal(app.historyPosts().length, 0, 'less than 30 s heard at position 77')
  // Compare: a new listen without a seek qualifies at 30 s.
  await app.ui.previous.click()
  await app.ui.play.click()
  await app.page.waitForFunction(() => window.pa5Audio.currentTime < 5 && !window.pa5Audio.paused)
  await app.listenTo(29)
  assert.equal(app.historyPosts().length, 0)
  await app.listenTo(30.6)
  await app.ui.pause.click()
  await app.stopped()
  assert.deepEqual(app.historyPosts().map(call => [call.body.songId, call.body.listenedSeconds]), [[T(2), 30]])
})

test('PA5-TC-040-003-09 không còn track khả dụng trong lúc tua', async (t) => {
  const app = await seekPastBuffer(t, { ids: [T(2)] })
  app.state.songs.find(row => row.song_id === T(2)).is_active = false // hidden while the seek waits: stream answers 410
  app.release()
  await failed(app)
  assert.match(await app.ui.alert.innerText(), STREAM_ERROR)
  const streams = app.streams(T(2)).length
  await app.ui.retry.click() // the retry checks the song again and refuses it
  await app.ui.alert.filter({ hasText: 'Bài hát không khả dụng' }).waitFor()
  await failed(app)
  assert.equal(app.streams(T(2)).length, streams, 'the hidden song is not requested again')
  await app.minimize.click()
  await app.section('Đang được yêu thích').getByRole('button', { name: `Play ${titleOf(T(30))}` }).first().click()
  await app.playing(T(30))
  assert.equal(await app.footer.getByRole('alert').count(), 0)
})

test('PA5-TC-040-003-10 range request lỗi', async (t) => {
  const app = await seekPastBuffer(t)
  app.state.fail.add(`stream:${T(2)}`)
  app.release()
  await failed(app)
  assert.match(await app.ui.alert.innerText(), STREAM_ERROR)
  const shown = { value: await valueOf(app.ui.seek), text: await app.ui.seek.getAttribute('aria-valuetext') }
  assert.doesNotMatch(shown.text, /đang tải/)
  app.state.fail.clear()
  await app.ui.retry.click()
  await app.playing(T(2))
  assert.equal(await app.ui.alert.count(), 0)

  // The same failure, but answered within 150 ms of the seek.
  const quick = await seekPastBuffer(t, { quick: true })
  quick.state.fail.add(`stream:${T(2)}`)
  quick.release()
  await quick.page.waitForFunction(() => window.pa5Audio.error)
  const [seeked, broken] = [(await quick.events('seeking')).at(-1), (await quick.events('error'))[0]]
  t.diagnostic(`seek → stream error: ${Math.round(broken.at - seeked.at)} ms`)
  await quick.page.waitForTimeout(1000)

  // Both observations in one comparison, so that one failure does not hide the other.
  assert.deepEqual({
    // UC-040-003 EF-02: the player keeps the previous position, not the one without data.
    keepsPreviousPosition: Math.abs(shown.value - app.before.time) <= 3 || shown.text,
    // 041-FR-009: the message and its retry button stay while the stream is broken.
    quickErrorStaysVisible: await quick.ui.retry.isVisible() || await quick.ui.seek.getAttribute('aria-valuetext'),
  }, { keepsPreviousPosition: true, quickErrorStaysVisible: true })
})
