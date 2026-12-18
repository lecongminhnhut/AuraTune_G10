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
  if (isCardTrackCurrent(player, track.id)) {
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
  return findTrack?.(targetId) || {
    id: targetId,
    title,
    artist: subtitle,
    artistId: extra?.artist_id,
    albumId: extra?.album_id,
    duration: extra?.duration,
    audioUrl: extra?.audio_url || `/api/v1/songs/${targetId}/stream`,
    cover: imageUrl,
  }
}
