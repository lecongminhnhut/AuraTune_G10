// Song cards: the small play button plays the song in the bottom player (or pauses/resumes it when
// it is already the current song) and keeps the listener on the page. Clicking the rest of the
// card still opens the full-screen player.

export const stopCardClick = (event) => {
  event?.preventDefault?.()
  event?.stopPropagation?.()
}

export const isCardTrackCurrent = (player, trackId) => (
  trackId != null && trackId !== '' && player?.track?.id != null && String(player.track.id) === String(trackId)
)

export function playCardTrackInBar(player, track, onPlay) {
  if (!player || !track) return null
  // On a first visit the player already holds the first catalog song. Nobody has played it, so Play
  // starts it with the queue of this list (023-FR-006, 024-FR-010) instead of resuming it.
  const untouched = player.playKey === 0 && !player.isPlaying && !player.elapsed
  if (isCardTrackCurrent(player, track.id) && !(onPlay && untouched)) {
    player.togglePlayback?.()
    return 'toggle'
  }
  if (onPlay) onPlay(track, { openPlayer: false })
  else player.playTrack?.(track, null, null, { openPlayer: false })
  return 'play'
}

// Recommendation and mood items describe a song with API fields; prefer the catalog track when loaded.
export function cardTrackOf(item, findTrack) {
  const { title, subtitle, image_url: imageUrl, extra } = item
  const targetId = item.target_id || item.id
  const credits = item.artist_credits ?? extra?.artist_credits
  return findTrack?.(targetId) || {
    id: targetId,
    title,
    artist: subtitle,
    artistId: extra?.artist_id,
    ...(Array.isArray(credits) && credits.length ? { artistCredits: credits } : {}),
    albumId: extra?.album_id,
    duration: extra?.duration,
    audioUrl: extra?.audio_url || `/api/v1/songs/${targetId}/stream`,
    cover: imageUrl,
  }
}

export function recommendationSongItem(track) {
  return {
    id: track.id, target_id: track.id, type: 'song', title: track.title, subtitle: track.artist,
    image_url: track.coverUrl ?? null,
    extra: { artist_id: track.artistId, artist_credits: track.artistCredits, album_id: track.albumId, duration: track.duration, audio_url: track.audioUrl },
  }
}
