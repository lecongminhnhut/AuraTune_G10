import { fetchSongMetadata } from '../services/songApi.js'

export async function loadPlayableArtistSong(id, { fetchMetadata = fetchSongMetadata, trackStatus }) {
  const metadata = await fetchMetadata(id)
  return metadata && String(metadata.id ?? metadata.song_id) === id && metadata.is_active === true && trackStatus(id) === 'active' ? metadata : null
}

export function pendingArtistSongOutcome(catalogReady, track, playable) {
  if (!catalogReady) return 'waiting'
  return track && playable ? 'play' : 'unavailable'
}
