import { after } from 'node:test';
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { resolveMusicIntent } from '../../../shared/agentMusicIntent.js';
import { workflowPlan } from '../../../shared/agentWorkflowContract.js';
import { mediaWave, tracks } from './agentWorkflowV2.js';

const rows = Object.values(tracks).map(({ id: title, instrumental, indieViet }, i) => ({
  id: String(100 + i), title, artist: 'Fixture Artist', artist_id: '91',
  duration: 60, is_active: true, playable: true, catalogSource: 'database',
  filterEvidence: { instrumental, indieViet },
  genre: indieViet ? 'Indie Việt' : 'Study', total_plays: title === 'Q' ? 50 : 10,
}));
export const idFor = title => rows.find(row => row.title === title).id;
const catalogRows = (...titles) => titles.map(title => rows.find(row => row.title === title));
const wave = Buffer.from(mediaWave());
const listenerDisplayName = 'Workflow listener';
const model = { provider: 'gemini', model: 'fixture-gemini', responseId: 'fixture-response' };
const incoming = (workflowId, type, sequence, fields) => ({ workflowId, protocolVersion: 2, type, sequence, ...fields });
const sse = frames => ({
  status: 200, contentType: 'text/event-stream',
  body: frames.map(frame => 'event: ' + frame.type + '\ndata: ' + JSON.stringify(frame) + '\n\n').join(''),
});

let runtime;
after(async () => {
  if (!runtime) return;
  const { browser, vite } = await runtime;
  await browser.close();
  await vite.close();
});

async function startRuntime() {
  process.env.VITE_API_BASE_URL = '/api/v1';
  process.env.VITE_USE_MOCKS = 'false';
  process.env.VITE_FIREBASE_API_KEY = 'fixture-key';
  process.env.VITE_FIREBASE_PROJECT_ID = 'auratune-agent-fixture';
  const vite = await createServer({
    server: { port: 0, host: '127.0.0.1', hmr: false },
    optimizeDeps: { include: ['ajv/dist/2020.js'] },
  });
  await vite.listen();
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  return { browser, vite, url: 'http://127.0.0.1:' + vite.httpServer.address().port };
}

function makeToken(userId) {
  return 'fixture.' + Buffer.from(JSON.stringify({ user_id: userId, session_id: userId + '-session' })).toString('base64url') + '.fixture';
}

export async function workflowApp(test, {
  queue = ['Q'], initial = 'C', person = 'listener-a', setup, beforeLoad, audio = true,
} = {}) {
  runtime ??= startRuntime();
  const { browser, url } = await runtime;
  const ctx = await browser.newContext({ viewport: { width: 1420, height: 900 } });
  test.after(() => ctx.close());
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));
  const faults = new Set();
  const requests = [];
  const state = { faults, requests, person, routes: null, plan: null, personalized: ['A'], liked: [], history: [] };
  setup?.(state);
  await page.addInitScript(({ queueIds, initialId }) => {
    window.workflowAudio = [];
    const BrowserAudio = window.Audio;
    window.Audio = class extends BrowserAudio {
      constructor() { super(); window.workflowAudio.push(this); }
    };
    const ids = initialId ? [initialId, ...queueIds] : queueIds;
    if (initialId) localStorage.setItem('auratune:player', JSON.stringify({
      v: 2, trackId: initialId, queueIds: ids, currentOccurrenceId: 'o0', queueOccurrences: ids.map((_, i) => 'o' + i),
    }));
  }, { queueIds: queue.map(idFor), initialId: initial && idFor(initial) });
  await page.route('**/*', route => new URL(route.request().url()).origin === url ? route.continue() : route.abort());
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    const u = new URL(request.url());
    const path = u.pathname.slice('/api/v1'.length);
    const method = request.method();
    const payload = request.postDataJSON();
    requests.push({ path, method, payload });
    const reply = (data, status = 200, headers) => route.fulfill({
      status, json: { success: status < 400, data, error: status < 400 ? null : { code: 'FIXTURE_ERROR' } }, headers,
    });
    const custom = await state.routes?.({ route, request, path, method, payload, reply });
    if (custom) return;
    if (path === '/auth/refresh') {
      return route.fulfill({ json: state.person ? { status: 'success', data: {
        user: { id: state.person, email: 'fixture@example.invalid', display_name: listenerDisplayName, role: 'user' },
        access_token: makeToken(state.person),
      } } : { status: 'error' } });
    }
    if (path === '/agent/session') {
      return route.fulfill({ status: state.person && request.headers().authorization === 'Bearer ' + makeToken(state.person) ? 204 : 401 });
    }
    if (path === '/agent/health') return reply({ status: 'online' });
    if (path === '/agent/chat') {
      if (faults.has('chat')) return route.abort();
      const { workflowId, prompt } = payload;
      const intent = state.plan?.(prompt) ?? resolveMusicIntent(prompt);
      const plan = intent && workflowPlan(workflowId, intent);
      const frames = [incoming(workflowId, 'thinking', 1, { text: 'Chuẩn bị' })];
      if (faults.has('404') || faults.has('timeout')) {
        frames.push(incoming(workflowId, 'done', 2, { outcome: 'unavailable', totalDurationMs: 1,
          source: { provider: 'local_fallback', reason: faults.has('404') ? 'model_not_found' : 'timeout' },
        }));
      } else {
        if (plan) frames.push(incoming(workflowId, 'plan', 2, { plan }));
        if (plan && faults.has('duplicate')) frames.push(frames.at(-1));
        if (faults.has('error')) frames.push(incoming(workflowId, 'error', plan ? 3 : 2, {
          message: 'fixture failure', code: 'AI_SERVICE_ERROR',
        }));
        else if (!faults.has('incomplete')) frames.push(incoming(workflowId, 'done', plan ? 3 : 2, {
          outcome: plan ? 'ready' : 'needs_clarification', ...(plan ? { planId: plan.planId } : {}),
          totalDurationMs: 1, source: model,
        }));
      }
      return route.fulfill(sse(frames));
    }
    if (path === '/songs') return reply(rows);
    if (path === '/search') {
      if (faults.has('search')) return reply(null, 503);
      const query = u.searchParams.get('q') || '';
      if (u.searchParams.get('type') === 'playlists') return reply([]);
      if (/indie/iu.test(query)) return reply(catalogRows('I1', 'I2', 'I3', 'I4', 'I5'));
      if (u.searchParams.get('mode') === 'semantic') return reply(catalogRows('A', 'V', 'B'));
      return reply(rows.filter(row => row.title.toLowerCase() === query.toLowerCase()));
    }
    if (path === '/recommendations/personalized') return reply({ user_id: state.person, items: catalogRows(...state.personalized) });
    if (path === '/recommendations/mood-context') return reply({ items: [], alternative_suggestions: [] });
    if (path === '/recommendations/mood-context/tags') return reply({ tags: [] });
    const song = /^\/songs\/([^/]+)(\/stream|\/like)?$/u.exec(path);
    if (song) {
      const row = rows.find(item => item.id === song[1]);
      if (!row) return reply(null, 404);
      if (song[2] === '/stream') {
        if (faults.has('audio:' + row.title)) return route.fulfill({ status: 404 });
        const first = Number(request.headers().range?.match(/bytes=(\d+)-/u)?.[1] || 0);
        return route.fulfill({ status: 206, contentType: 'audio/wav', body: wave.subarray(first), headers: {
          'Content-Range': 'bytes ' + first + '-' + (wave.length - 1) + '/' + wave.length, 'Accept-Ranges': 'bytes',
        } });
      }
      if (song[2] === '/like') {
        state.liked = method === 'PUT' ? [...new Set([...state.liked, row.id])] : state.liked.filter(id => id !== row.id);
        return reply({ liked: method === 'PUT' });
      }
      return reply(faults.has('no-filter-evidence') ? { ...row, filterEvidence: null } : row);
    }
    if (path === '/users/me/liked-songs') return reply(state.liked);
    if (path === '/users/me/history' && method === 'POST') {
      const entry = { id: String(state.history.length + 1), song_id: payload.songId, listened_duration: payload.listenedSeconds, played_at: new Date().toISOString() };
      state.history.push(entry);
      return reply(entry, 201);
    }
    if (path === '/users/me/history') return reply(state.history);
    return reply([]);
  });
  try {
    await beforeLoad?.(page);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });
    if (person) await page.getByRole('button', { name: `Tài khoản: ${listenerDisplayName}`, exact: true }).waitFor();
    if (initial) await page.getByRole('button', { name: 'Mở trình phát toàn màn hình: ' + initial, exact: true }).filter({ visible: true }).waitFor();
    if (initial && audio) {
      await page.locator('footer[aria-label="Trình phát nhạc"] button[aria-label="Phát"]').click();
      await page.waitForFunction(() => window.workflowAudio.at(-1)?.currentTime > 0.1);
      await page.keyboard.press('Escape');
      await page.locator('#full-screen-player[aria-hidden="true"]').waitFor({ state: 'attached' });
    }
  } catch (error) {
    throw new Error(error.message + '\nBrowser errors: ' + pageErrors.join(' | ') + '\nObserved labels: ' +
      (await page.locator('footer button[aria-label]').evaluateAll(buttons => buttons.map(b => b.getAttribute('aria-label')))).join(', ') +
      '\nRequests: ' + requests.map(item => item.path).join(', '));
  }
  await page.getByRole('button', { name: 'Mở AuraTune AI Host', exact: true }).click();
  const composer = page.getByRole('textbox', { name: 'Nhập yêu cầu cho AuraTune Agent' });
  const chat = page.getByRole('log', { name: 'Phiên làm việc với AuraTune Agent' });
  const submit = async prompt => {
    await composer.fill(prompt);
    await page.getByRole('button', { name: 'Gửi', exact: true }).click();
  };
  const media = () => page.evaluate(() => {
    const player = window.workflowAudio.at(-1);
    return { paused: player.paused, time: player.currentTime, src: player.currentSrc, volume: player.volume };
  });
  const lastRun = () => chat.getByRole('region', { name: 'Tiến độ yêu cầu' }).last();
  const completed = async () => {
    try {
      await lastRun().getByText('Đã kiểm tra kết quả của tất cả các bước.').waitFor();
    } catch (error) {
      throw new Error(error.message + '\nLast workflow: ' + await lastRun().innerText(), { cause: error });
    }
  };
  const persistedQueue = () => page.evaluate(() => JSON.parse(localStorage.getItem('auratune:player')));
  return { page, composer, chat, media, state, submit, lastRun, completed, persistedQueue };
}
