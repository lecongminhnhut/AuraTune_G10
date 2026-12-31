import {fetchSongMetadata,isCatalogSongId} from './songApi.js';
import {API_BASE_URL} from './sessionApiClient.js';
// New starts/repeats must revalidate even when the browser already has audio bytes.
// Existing in-progress playback is not polled or forcibly stopped.
export async function verifyPlaybackStart(track,lookup=fetchSongMetadata) {
  if(!isCatalogSongId(track.id))return true;
  try {
    const song=await lookup(String(track.id),{playbackOnly:true});
    return song?.is_active===true&&String(song.id??song.song_id)===String(track.id);
  }catch{return false;}
}

// 054-FR-008: asked before a song is placed next. Answers 'available', 'unavailable' or, without a usable
// answer within the limit, 'unconfirmed'. It never throws, and the queue changes only for 'available'.
export async function checkPlayNext(track, { timeoutMs = 2000, fetchImpl = fetch } = {}) {
  if (!isCatalogSongId(track.id)) return 'available'
  try {
    const response = await fetchImpl(`${API_BASE_URL}/songs/${encodeURIComponent(track.id)}?view=playback`,
      { cache: 'no-store', signal: AbortSignal.timeout(timeoutMs) })
    if (response.status === 404 || response.status === 410) return 'unavailable'
    const payload = response.ok ? await response.json() : null
    if (!payload?.success || String(payload.data?.id) !== String(track.id)) return 'unconfirmed'
    return payload.data.is_active === true ? 'available' : 'unavailable'
  } catch {
    return 'unconfirmed'
  }
}
