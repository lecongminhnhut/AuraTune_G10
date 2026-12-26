import { API_BASE_URL } from './sessionApiClient.js'

// Group 020 (Home and Charts): public reads for the Home sections and the Charts page.
// Every call throws on failure so each section can show its own error and "Thử lại".

async function getJson(path, { signal, fetchImpl = fetch } = {}) {
  let response
  try {
    response = await fetchImpl(`${API_BASE_URL}${path}`, { signal, cache:'no-store', headers: { Accept: 'application/json' } })
  } catch (error) {
    if (error?.name === 'AbortError') throw error
    throw new Error('Không kết nối được máy chủ.')
  }
  const payload = await response.json().catch(() => null)
  if (!response.ok || !payload?.success) throw new Error(payload?.message || 'Không tải được dữ liệu.')
  return payload.data
}

const query = (params) => {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  const text = search.toString()
  return text ? `?${text}` : ''
}

// { period, since, genre, total, items: [song + rank + play_count] }
export const fetchChartSongs = ({ period = 'week', genre = '', limit = 20, ...options } = {}) =>
  getJson(`/charts/songs${query({ period, genre, limit })}`, options)

export const fetchChartArtists = ({ period = 'week', limit = 20, ...options } = {}) =>
  getJson(`/charts/artists${query({ period, limit })}`, options)

export const fetchPopularSongs = ({ limit = 5, ...options } = {}) => getJson(`/songs/popular${query({ limit })}`, options)

// { total, items: [{ id, title, artist: { id, name }, cover_url, release_date, track_ids }] }
export const fetchNewAlbums = ({ limit = 5, ...options } = {}) => getJson(`/albums/new${query({ limit })}`, options)

// { total, items: [{ id, name, image_url, play_count, song_count }] }
export const fetchFeaturedArtists = ({ limit = 5, ...options } = {}) => getJson(`/artists/featured${query({ limit })}`, options)

// Public playlists (Group 060, GET /playlists): an array.
export async function fetchPublicPlaylists(options = {}) {
  const data = await getJson('/playlists', options)
  return Array.isArray(data) ? data : (Array.isArray(data?.items) ? data.items : [])
}
