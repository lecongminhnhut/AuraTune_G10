import { describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { fetchChartSongs, fetchFeaturedArtists, fetchNewAlbums, fetchPopularSongs, fetchPublicPlaylists } from './homeApi.js'

// Group 020 Home and Charts API client.

const jsonResponse = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body })

function fakeFetch(response) {
  const calls = []
  const fetchImpl = async (url, options = {}) => {
    calls.push({ url, ...options })
    if (response instanceof Error) throw response
    return response
  }
  return { calls, fetchImpl }
}

describe('homeApi', () => {
  test('fetchChartSongs sends period, genre and limit and returns data', async () => {
    const data = { period: 'day', items: [] }
    const { calls, fetchImpl } = fakeFetch(jsonResponse(200, { success: true, data, error: null }))
    assert.deepEqual(await fetchChartSongs({ period: 'day', genre: 'Soul-RnB', limit: 20, fetchImpl }), data)
    const url = new URL(calls[0].url, 'http://localhost')
    assert.match(url.pathname, /\/charts\/songs$/)
    assert.equal(url.searchParams.get('period'), 'day')
    assert.equal(url.searchParams.get('genre'), 'Soul-RnB')
    assert.equal(url.searchParams.get('limit'), '20')
  })

  test('fetchChartSongs leaves out an empty genre', async () => {
    const { calls, fetchImpl } = fakeFetch(jsonResponse(200, { success: true, data: { items: [] } }))
    await fetchChartSongs({ fetchImpl })
    const url = new URL(calls[0].url, 'http://localhost')
    assert.equal(url.searchParams.get('period'), 'week')
    assert.equal(url.searchParams.has('genre'), false)
  })

  test('the other Home reads use their own paths', async () => {
    for (const [call, path] of [[fetchPopularSongs, '/songs/popular'], [fetchNewAlbums, '/albums/new'], [fetchFeaturedArtists, '/artists/featured']]) {
      const { calls, fetchImpl } = fakeFetch(jsonResponse(200, { success: true, data: { items: [] } }))
      await call({ fetchImpl })
      assert.ok(new URL(calls[0].url, 'http://localhost').pathname.endsWith(path), path)
    }
  })

  test('fetchPublicPlaylists returns an array', async () => {
    const { fetchImpl } = fakeFetch(jsonResponse(200, { success: true, data: [{ id: 1 }] }))
    assert.deepEqual(await fetchPublicPlaylists({ fetchImpl }), [{ id: 1 }])
  })

  test('a failed response throws the server message', async () => {
    const { fetchImpl } = fakeFetch(jsonResponse(503, { success: false, message: 'Không tải được dữ liệu, vui lòng thử lại.' }))
    await assert.rejects(fetchChartSongs({ fetchImpl }), { message: 'Không tải được dữ liệu, vui lòng thử lại.' })
  })

  test('a network failure throws a readable message; an abort is passed through', async () => {
    await assert.rejects(fetchNewAlbums({ fetchImpl: fakeFetch(new TypeError('fetch failed')).fetchImpl }), { message: 'Không kết nối được máy chủ.' })
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' })
    await assert.rejects(fetchNewAlbums({ fetchImpl: fakeFetch(abort).fetchImpl }), { name: 'AbortError' })
  })
})
