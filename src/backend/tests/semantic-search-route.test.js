import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createSearchController } from '../controllers/searchController.js'
import { createSemanticSearchOrchestrator } from '../services/semanticSearchOrchestrator.js'
import { createSemanticCatalogRepository } from '../repositories/semanticCatalogRepository.js'
import { searchSemanticWithAi } from '../services/semanticAiClient.js'

const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } })
const listenerProfile = async () => ({ name: 'Listener A', display_name: 'Listener A', email: 'pa5-listener-a@example.test' })

test('semantic mode rejects unauthenticated guests with 401 before calling semanticSearch (DG-2)', async () => {
  let called = false
  const controller = createSearchController({}, async () => { called = true; throw new Error('must not call') }, { loadProfile: async () => null })
  const result = response()
  await controller({ query: { q: 'lofi chill', mode: 'semantic' } }, result)
  assert.equal(result.statusCode, 401)
  assert.equal(result.body.error.code, 'UNAUTHORIZED')
  assert.equal(called, false)
})

test('semantic mode rejects revoked, expired, deleted, and banned sessions via verifyBearerSession', async () => {
  const { loadSemanticProfile } = await import('../services/semanticProfileLoader.js')
  const { authenticateToken, verifyBearerSession } = await import('../middleware/authMiddleware.js')
  const jwt = (await import('jsonwebtoken')).default
  const { JWT_SECRET } = await import('../utils/authHelpers.js')
  const { db: authDb } = await import('../repositories/authRepository.js')

  const origFindSession = authDb.findSessionById
  const origFindUser = authDb.findUserById
  const token = jwt.sign({ user_id: 'pa5-u1', session_id: 'pa5-s1' }, JWT_SECRET, { algorithm: 'HS256' })
  const tokenWithoutSession = jwt.sign({ user_id: 'pa5-u1' }, JWT_SECRET, { algorithm: 'HS256' })
  const req = { headers: { authorization: `Bearer ${token}`, 'user-agent': 'PA5-Test' } }
  const reqWithoutSession = { headers: { authorization: `Bearer ${tokenWithoutSession}`, 'user-agent': 'PA5-Test' } }

  const cases = [
    { name: 'revoked', req, session: { user_id: 'pa5-u1', is_revoked: true, expires_at: '2099-01-01T00:00:00Z', inactive_at: '2099-01-01T00:00:00Z' }, user: { id: 'pa5-u1', is_banned: false } },
    { name: 'expired', req, session: { user_id: 'pa5-u1', is_revoked: false, expires_at: '2020-01-01T00:00:00Z', inactive_at: '2099-01-01T00:00:00Z' }, user: { id: 'pa5-u1', is_banned: false } },
    { name: 'missing session row', req, session: null, user: { id: 'pa5-u1', is_banned: false } },
    { name: 'jwt without session_id', req: reqWithoutSession, session: { user_id: 'pa5-u1', is_revoked: false, expires_at: '2099-01-01T00:00:00Z', inactive_at: '2099-01-01T00:00:00Z' }, user: { id: 'pa5-u1', is_banned: false } },
    { name: 'banned', req, session: { user_id: 'pa5-u1', is_revoked: false, expires_at: '2099-01-01T00:00:00Z', inactive_at: '2099-01-01T00:00:00Z' }, user: { id: 'pa5-u1', is_banned: true } },
    { name: 'deleted user', req, session: { user_id: 'pa5-u1', is_revoked: false, expires_at: '2099-01-01T00:00:00Z', inactive_at: '2099-01-01T00:00:00Z' }, user: null },
  ]

  try {
    for (const tc of cases) {
      authDb.findSessionById = async () => tc.session
      authDb.findUserById = async () => tc.user
      let called = false
      const controller = createSearchController({}, async () => { called = true; throw new Error('must not call') }, { loadProfile: (r) => loadSemanticProfile(r, { verifySession: verifyBearerSession }) })
      const result = response()
      await controller({ ...tc.req, query: { q: 'lofi chill', mode: 'semantic' } }, result)
      assert.equal(result.statusCode, 401, `${tc.name} should return 401`)
      assert.equal(result.body.error.code, 'UNAUTHORIZED', `${tc.name} should return UNAUTHORIZED`)
      assert.equal(called, false, `${tc.name} must not call semanticSearch`)
    }

    // Shared authenticateToken keeps accepting legacy JWTs without session_id on other routes.
    authDb.findSessionById = async () => null
    authDb.findUserById = async () => ({ id: 'pa5-u1', role: 'listener', is_banned: false })
    let nextCalled = false
    await authenticateToken({ ...reqWithoutSession, originalUrl: '/api/v1/other', path: '/other' }, response(), () => { nextCalled = true })
    assert.equal(nextCalled, true)
  } finally {
    authDb.findSessionById = origFindSession
    authDb.findUserById = origFindUser
  }
})

test('a search that the browser cancels during the session check never reaches the AI service', async () => {
  let called = false
  const res = Object.assign(new EventEmitter(), response(), { writableEnded: false })
  const loadProfile = async () => { res.emit('close'); return { profile: { name: 'Listener A' } } }
  const controller = createSearchController({}, async () => { called = true }, { loadProfile })
  await controller({ query: { q: 'rainy night', mode: 'semantic' } }, res)
  assert.equal(called, false)
  assert.equal(res.body, null)
  assert.equal(res.listenerCount('close'), 0)
})

test('semanticAiClient defaults to 1500 ms timeout when env var is unset (DISC-03)', async () => {
  const previous = process.env.SEMANTIC_AI_TIMEOUT_MS
  delete process.env.SEMANTIC_AI_TIMEOUT_MS
  const realSetTimeout = globalThis.setTimeout
  let observedDelay = null
  globalThis.setTimeout = (fn, delay, ...args) => {
    observedDelay = delay
    return realSetTimeout(fn, delay, ...args)
  }
  try {
    await searchSemanticWithAi({ purpose: 'semantic_search', query: 'lofi' }, {
      fetchImpl: async () => new Response(JSON.stringify({ success: true, data: [] }), { status: 200 }),
    })
  } finally {
    globalThis.setTimeout = realSetTimeout
    if (previous !== undefined) process.env.SEMANTIC_AI_TIMEOUT_MS = previous
  }
  assert.equal(observedDelay, 1500)
})

test('semantic mode uses the existing search route and approved envelope', async () => {
  const controller = createSearchController({ search: async () => ({ data: [], pagination: { limit: 20, offset: 0, next_offset: null, has_more: false } }) }, async () => ({ data: [{ id: '1' }], pagination: { limit: 20, offset: 0, next_offset: null, has_more: false }, meta: { search_mode: 'semantic' }, message: 'Semantic search results retrieved' }), { loadProfile: listenerProfile })
  const result = response(); await controller({ query: { q: 'rainy night music', mode: 'semantic' }, signal: undefined }, result)
  assert.equal(result.statusCode, 200); assert.equal(result.body.meta.search_mode, 'semantic'); assert.equal(result.body.data[0].id, '1')
})

test('semantic mode rejects unknown parameters and invalid query locally', async () => {
  const controller = createSearchController({}, async () => { throw new Error('must not call') })
  const result = response(); await controller({ query: { q: '!!!', mode: 'semantic', secret: 'x' } }, result)
  assert.equal(result.statusCode, 400); assert.equal(result.body.error.code, 'VALIDATION_ERROR')
})

test('semantic mode paginates offset > 0 cleanly without double-slicing or redundant song queries', async () => {
  let songsReads = 0
  const songs = [
    { song_id: '10', title: 'Song Ten', total_plays: 50, is_active: true, deleted_at: null },
    { song_id: '2', title: 'Song Two', total_plays: 50, is_active: true, deleted_at: null },
    { song_id: '3', title: 'Song Three', total_plays: 100, is_active: true, deleted_at: null },
  ]
  const client = {
    from(table) {
      return {
        async select() {
          if (table === 'songs') {
            songsReads += 1
            return { data: songs, error: null }
          }
          return { data: [], error: null }
        },
      }
    },
  }
  const repository = createSemanticCatalogRepository(client)
  const orchestrator = createSemanticSearchOrchestrator({
    catalog: repository,
    privacyGuard: { inspect: async (q) => ({ safe: true, sanitizedQuery: q }) },
    aiSearch: async () => ({
      success: true,
      data: [
        { id: '10', score: 0.8, ai_reason: null },
        { id: '3', score: 0.8, ai_reason: null },
        { id: '2', score: 0.8, ai_reason: null },
      ],
    }),
  })
  const controller = createSearchController({}, orchestrator, { loadProfile: listenerProfile })

  const page1 = response()
  await controller({ query: { q: 'rainy night', mode: 'semantic', limit: '2', offset: '0' } }, page1)
  assert.equal(page1.statusCode, 200)
  assert.deepEqual(page1.body.data.map((item) => item.id), ['3', '2'])
  assert.deepEqual(page1.body.pagination, { limit: 2, offset: 0, next_offset: 2, has_more: true })
  assert.equal(songsReads, 1)

  const page2 = response()
  await controller({ query: { q: 'rainy night', mode: 'semantic', limit: '2', offset: '2' } }, page2)
  assert.equal(page2.statusCode, 200)
  assert.deepEqual(page2.body.data.map((item) => item.id), ['10'])
  assert.deepEqual(page2.body.pagination, { limit: 2, offset: 2, next_offset: null, has_more: false })
  assert.equal(songsReads, 2)
})

test('searchController aborts semantic search signal when client closes connection and cleans up listener', async () => {
  const res = new EventEmitter()
  res.writableEnded = false
  res.statusCode = 200
  res.status = (code) => { res.statusCode = code; return res }
  res.json = (body) => { res.body = body; res.writableEnded = true; return res }

  let observedSignal = null
  let aborted = false
  const controller = createSearchController({}, async ({ signal }) => {
    observedSignal = signal
    signal.addEventListener('abort', () => { aborted = true }, { once: true })
    res.emit('close')
    return { data: [], pagination: { limit: 20, offset: 0, next_offset: null, has_more: false }, meta: { search_mode: 'semantic' }, message: 'ok' }
  }, { loadProfile: listenerProfile })

  await controller({ query: { q: 'rainy night', mode: 'semantic' } }, res)
  assert.ok(observedSignal instanceof AbortSignal)
  assert.equal(aborted, true)
  assert.equal(res.listenerCount('close'), 0)
})

test('semanticCatalogRepository caches catalog rows within TTL and refreshes after expiration', async () => {
  let songsReads = 0
  const client = {
    from(table) {
      return {
        async select() {
          if (table === 'songs') {
            songsReads += 1
            return { data: [{ song_id: '1', title: `Read ${songsReads}`, is_active: true, deleted_at: null }], error: null }
          }
          return { data: [], error: null }
        },
      }
    },
  }
  const repository = createSemanticCatalogRepository(client, { cacheTtlMs: 80 })
  const [r1, r2] = await Promise.all([repository.getRows(), repository.getRows()])
  assert.equal(songsReads, 1)
  assert.equal(r1[0].title, 'Read 1')
  assert.equal(r2[0].title, 'Read 1')

  await new Promise((resolve) => setTimeout(resolve, 110))
  const r3 = await repository.getRows()
  assert.equal(songsReads, 2)
  assert.equal(r3[0].title, 'Read 2')
})

test('semanticCatalogRepository re-verifies visibility so moderated songs are excluded immediately without short pages', async () => {
  const songs = [
    { song_id: '1', title: 'Rainy Night', is_active: true, deleted_at: null, admin_restricted: false },
    { song_id: '2', title: 'Rainy Day', is_active: true, deleted_at: null, admin_restricted: false },
    { song_id: '3', title: 'Rainy Morning', is_active: true, deleted_at: null, admin_restricted: false },
  ]
  const client = {
    from(table) {
      let filterIds = null
      const q = {
        select() { return q },
        in(_col, ids) { filterIds = new Set(ids.map(String)); return q },
        then(resolve) {
          const rows = table === 'songs'
            ? (filterIds ? songs.filter((s) => filterIds.has(String(s.song_id))) : [...songs])
            : []
          return Promise.resolve({ data: rows, error: null }).then(resolve)
        },
      }
      return q
    },
  }
  const repository = createSemanticCatalogRepository(client, { cacheTtlMs: 45_000 })
  const warmed = await repository.getRows()
  assert.deepEqual(warmed.map((s) => s.song_id), ['1', '2', '3'])

  songs[0].admin_restricted = true

  const hydrated = await repository.hydrate([{ id: '1', score: 0.9 }, { id: '2', score: 0.8 }, { id: '3', score: 0.7 }], 2, 0)
  assert.deepEqual(hydrated.data.map((s) => s.id), ['2', '3'])

  const fallback = await repository.fallback({ q: 'Rainy', limit: 2, offset: 0 })
  assert.deepEqual(fallback.data.map((s) => s.id), ['2', '3'])
})

test('semanticCatalogRepository works on minimal baseline schema without optional moderation columns', async () => {
  const baselineColumns = new Set(['song_id', 'album_id', 'title', 'genre', 'duration', 'audio_url', 'image_url', 'total_plays'])
  const songs = [{ song_id: '1', title: 'Rainy Minimal', genre: 'lofi', duration: 180, total_plays: 10 }]
  const client = {
    from(table) {
      let requestedColumns = '*'
      let filterIds = null
      const q = {
        select(columns) { requestedColumns = columns; return q },
        in(_col, ids) { filterIds = new Set(ids.map(String)); return q },
        then(resolve) {
          if (table === 'songs') {
            const topLevel = requestedColumns.replace(/\([^()]*\)/g, '').replace(/\([^()]*\)/g, '')
            const explicitCols = topLevel
              .split(',')
              .map((c) => c.trim().split(':')[0])
              .filter((c) => c && c !== '*' && c !== 'albums' && c !== 'management_artist_id')
            const unknown = explicitCols.find((c) => !baselineColumns.has(c))
            if (unknown) return Promise.resolve({ data: null, error: { code: '42703', message: `column songs.${unknown} does not exist` } }).then(resolve)
            const rows = filterIds ? songs.filter((s) => filterIds.has(String(s.song_id))) : [...songs]
            return Promise.resolve({ data: rows, error: null }).then(resolve)
          }
          return Promise.resolve({ data: [], error: null }).then(resolve)
        },
      }
      return q
    },
  }
  const repository = createSemanticCatalogRepository(client, { cacheTtlMs: 45_000 })
  const hydrated = await repository.hydrate([{ id: '1', score: 0.9 }], 20, 0)
  assert.deepEqual(hydrated.data.map((s) => s.id), ['1'])
  const fallback = await repository.fallback({ q: 'Rainy', limit: 20, offset: 0 })
  assert.deepEqual(fallback.data.map((s) => s.id), ['1'])
})

test('searchSemanticWithAi does not call fetch when client signal is already aborted', async () => {
  const ac = new AbortController()
  ac.abort()
  let fetchCalled = false
  await assert.rejects(
    () => searchSemanticWithAi(
      { purpose: 'semantic_search', query: 'rain' },
      { signal: ac.signal, fetchImpl: async () => { fetchCalled = true; throw new Error('must not call') } },
    ),
    (err) => err.code === 'CLIENT_ABORTED',
  )
  assert.equal(fetchCalled, false)
})

test('semanticSearchOrchestrator stops without keyword fallback when client signal aborts in flight', async () => {
  const ac = new AbortController()
  let fallbackCalled = false
  const orchestrator = createSemanticSearchOrchestrator({
    privacyGuard: { inspect: async (q) => ({ safe: true, sanitizedQuery: q }) },
    aiSearch: async (_payload, { signal }) => {
      ac.abort()
      return searchSemanticWithAi(
        { purpose: 'semantic_search', query: 'rain' },
        { signal, fetchImpl: async () => { throw new Error('aborted') } },
      )
    },
    catalog: {
      getRows: async () => [],
      fallback: async () => { fallbackCalled = true; return { data: [], pagination: {} } },
    },
  })

  await assert.rejects(() => orchestrator({ q: 'rain', signal: ac.signal }), (err) => err.code === 'CLIENT_ABORTED')
  assert.equal(fallbackCalled, false)
})

test('semanticSearchOrchestrator falls back to keyword_fallback on AI timeout when client is still waiting', async () => {
  const clientAc = new AbortController()
  let fallbackCalled = false
  const orchestrator = createSemanticSearchOrchestrator({
    privacyGuard: { inspect: async (q) => ({ safe: true, sanitizedQuery: q }) },
    aiSearch: (payload, { signal }) => searchSemanticWithAi(payload, {
      signal,
      timeoutMs: 20,
      fetchImpl: (_url, { signal: fetchSignal }) => new Promise((_resolve, reject) => {
        fetchSignal.addEventListener('abort', () => reject(Object.assign(new Error('timeout'), { name: 'AbortError' })), { once: true })
      }),
    }),
    catalog: {
      fallback: async ({ limit, offset }) => {
        fallbackCalled = true
        return { data: [{ id: '1', title: 'Rain' }], pagination: { limit, offset, next_offset: null, has_more: false } }
      },
    },
  })

  const result = await orchestrator({ q: 'rain', signal: clientAc.signal })
  assert.equal(fallbackCalled, true)
  assert.equal(result.meta.search_mode, 'keyword_fallback')
  assert.equal(result.data[0].id, '1')
})

test('public search endpoint propagates keyword_fallback when AI service falls back internally', async () => {
  const orchestrator = createSemanticSearchOrchestrator({
    privacyGuard: { inspect: async (q) => ({ safe: true, sanitizedQuery: q }) },
    aiSearch: async () => ({ success: true, data: [{ id: '1', score: 0.7 }], meta: { search_mode: 'keyword_fallback' } }),
    catalog: {
      getRows: async () => [{ song_id: '1', title: 'Rain', is_active: true, deleted_at: null }],
      hydrate: async (items, limit, offset) => ({ data: items, pagination: { limit, offset, next_offset: null, has_more: false } }),
    },
  })
  const controller = createSearchController({}, orchestrator, { loadProfile: listenerProfile })
  const res = response()
  await controller({ query: { q: 'rain', mode: 'semantic' } }, res)
  assert.equal(res.statusCode, 200)
  assert.equal(res.body.meta.search_mode, 'keyword_fallback')
})
