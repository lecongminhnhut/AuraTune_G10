import test from 'node:test'
import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createSearchController } from '../controllers/searchController.js'
import { createSemanticSearchOrchestrator } from '../services/semanticSearchOrchestrator.js'
import { createSemanticCatalogRepository } from '../repositories/semanticCatalogRepository.js'

const response = () => ({ statusCode: 200, body: null, status(code) { this.statusCode = code; return this }, json(body) { this.body = body; return this } })

test('semantic mode uses the existing search route and approved envelope', async () => {
  const controller = createSearchController({ search: async () => ({ data: [], pagination: { limit: 20, offset: 0, next_offset: null, has_more: false } }) }, async () => ({ data: [{ id: '1' }], pagination: { limit: 20, offset: 0, next_offset: null, has_more: false }, meta: { search_mode: 'semantic' }, message: 'Semantic search results retrieved' }))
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
  const controller = createSearchController({}, orchestrator)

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
  })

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
