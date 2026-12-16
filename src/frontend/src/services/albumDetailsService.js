import { API_BASE_URL } from './sessionApiClient.js'

const readPublic = (path, signal) => fetch(`${API_BASE_URL}${path}`, {
  cache: 'no-store', signal, headers: { Accept: 'application/json' },
})

const mapTrack = (track) => ({
  id: String(track.id),
  title: track.title,
  duration: track.duration,
  playCount: track.playCount,
  trackNumber: track.trackNumber,
  artistCredits: track.artist_credits ?? [],
})

const mapAlbumDetails = (album) => ({
  id: String(album.id),
  title: album.title,
  releaseYear: album.releaseYear,
  coverArt: album.coverArt,
  artist: {
    id: album.artist?.id,
    name: album.artist?.name,
    isPublic: album.artist?.is_public === true,
  },
  tracks: Array.isArray(album.tracks) ? album.tracks.map(mapTrack) : [],
})

const assertEnvelope = (payload, response, mapData = (data) => data) => {
  if (response.ok && payload?.success && payload.data) return mapData(payload.data)

  const error = new Error(payload?.message || 'Album details are unavailable.')
  error.code = payload?.error?.code || (response.status === 404 ? 'NOT_FOUND' : 'INTERNAL_ERROR')
  error.status = response.status
  throw error
}

export async function getAlbumDetails(albumId, { signal } = {}) {
  const response = await readPublic(`/albums/${encodeURIComponent(albumId)}`, signal)
  const payload = await response.json().catch(() => null)
  return assertEnvelope(payload, response, mapAlbumDetails)
}

export async function getArtistAlbums(artistId) {
  const response = await readPublic(`/artists/${encodeURIComponent(artistId)}/albums`)
  const payload = await response.json().catch(() => null)
  const data = assertEnvelope(payload, response)
  return Array.isArray(data) ? data : data.albums ?? []
}
