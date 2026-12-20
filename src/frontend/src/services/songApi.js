import { API_BASE_URL } from './sessionApiClient.js'

// Địa chỉ luồng âm thanh của bài hát (Group 040). Bài đã có audioUrl riêng (ví dụ tệp do
// nghệ sĩ tải lên kho media) dùng thẳng địa chỉ đó; còn lại phát qua endpoint stream của backend.
export const songStreamUrl = (trackId) => `${API_BASE_URL}/songs/${encodeURIComponent(trackId)}/stream`

export const trackAudioUrl = (track) => track.audioUrl || songStreamUrl(track.id)

async function readSongData(url, options, fetchImpl, retryOnFailure) {
  if (!retryOnFailure) return fetchImpl(url, options)

  const first = await fetchImpl(url, options).catch(error => {
    if (error?.name === 'AbortError') throw error
    return null
  })
  return !first || first.status >= 500 ? fetchImpl(url, options) : first
}

export async function fetchCatalogSongs({ signal, includeUnavailable = false, fetchImpl = fetch } = {}) {
  const songs = []
  const limit = 200
  for (let offset = 0; ; offset += limit) {
    const params = new URLSearchParams({ limit, offset })
    if (includeUnavailable) params.set('include_unavailable', '1')
    const response = await readSongData(`${API_BASE_URL}/songs?${params}`, { signal, cache:'no-store', headers: { Accept: 'application/json' } }, fetchImpl, true)
    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload?.success || !Array.isArray(payload.data)) {
      throw new Error(payload?.message || 'Không tải được kho nhạc.')
    }
    songs.push(...payload.data)
    const hasMore = typeof payload.pagination?.has_more === 'boolean'
      ? payload.pagination.has_more
      : payload.data.length === limit
    if (!hasMore) return songs
  }
}

// Metadata of one catalog song (GET /api/v1/songs/:id); null when it cannot be loaded.
export async function fetchSongMetadata(songId, { playbackOnly = false, fetchImpl = fetch } = {}) {
  try {
    const query = playbackOnly ? '?view=playback' : ''
    const response = await readSongData(`${API_BASE_URL}/songs/${encodeURIComponent(songId)}${query}`, { cache: 'no-store' }, fetchImpl, playbackOnly)
    if (!response.ok) return null
    const payload = await response.json()
    return payload?.success ? payload.data : null
  } catch {
    return null
  }
}

// Songs returned by the live catalog use numeric database identifiers.
export const isCatalogSongId = (id) => {
  if (typeof id === 'number' && !Number.isSafeInteger(id)) return false
  const value = String(id ?? '')
  return /^\d{1,19}$/.test(value) && BigInt(value) <= 9223372036854775807n
}

// Feature 044 (T031): lyrics of one catalog song (GET /api/v1/songs/:id/lyrics).
// Resolves to { synced: [{ time, text }], plain: string | null }; throws when the request fails.
export async function fetchSongLyrics(songId, { signal, fetchImpl = fetch } = {}) {
  const response = await fetchImpl(`${API_BASE_URL}/songs/${encodeURIComponent(songId)}/lyrics`, { signal, cache: 'no-cache' })
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) {
    const error = new Error(payload?.message || 'Không tải được lời bài hát.')
    error.status = response.status
    throw error
  }
  return {
    synced: Array.isArray(payload.data?.synced) ? payload.data.synced : [],
    plain: typeof payload.data?.plain === 'string' ? payload.data.plain : null,
  }
}
