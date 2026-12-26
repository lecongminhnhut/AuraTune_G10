import { useContext } from 'react'
import { Pause, Play } from '../icons/index.jsx'
import { PlayerContext } from '../../context/PlayerContext.jsx'
import { useOptionalStore } from '../../context/AppStore.jsx'
import { cardTrackOf, isCardTrackCurrent, playCardTrackInBar } from '../../utils/cardPlayback.js'
import ArtistCredits from '../song/ArtistCredits.jsx'
import TrackCover, { trackArtwork } from '../song/TrackCover.jsx'
import { artworkUrl } from '../playlist/artworkDesign.js'

export default function RecommendationSongCard({ item, onPlaySong, onPlayTrack, testId }) {
  const player = useContext(PlayerContext)
  const store = useOptionalStore()
  const track = cardTrackOf(item, store?.findTrack)
  const current = isCardTrackCurrent(player, track.id)
  const active = current && player?.isPlaying
  const artwork = trackArtwork(track) ?? artworkUrl(item.image_url)
  const playable = track.isPlayable !== false

  const open = () => {
    if (onPlaySong) onPlaySong(item)
    else player?.playTrack?.(track)
  }

  return (
    <article className="aura-card recommendation-song group" data-aura-tilt="card" data-cover-light
      data-testid={testId ?? `recommended-card-song-${track.id}`} data-entity-type="song">
      <div className="recommendation-song-art">
        <div className="artwork-card-frame aspect-square rounded-xl">
          <TrackCover track={{ ...track, coverUrl: artwork }} className="h-full w-full rounded-xl" />
        </div>
        <button type="button" className="recommendation-song-play aura-play-button" data-current={current || undefined}
          aria-label={`${active ? 'Tạm dừng' : 'Phát ngay'} bài hát ${track.title}`} disabled={!playable}
          onClick={() => playCardTrackInBar(player, track, onPlayTrack)}>
          {active ? <Pause size={17} fill="currentColor" aria-hidden="true" /> : <Play size={17} fill="currentColor" aria-hidden="true" />}
        </button>
      </div>
      <div className="recommendation-song-copy">
        <button type="button" className="recommendation-song-title" title={track.title} disabled={!playable} onClick={open}>
          {track.title}
        </button>
        <p className="recommendation-song-credits"><ArtistCredits track={track} /></p>
        {item.badge && <span className="recommendation-song-badge">{item.badge}</span>}
      </div>
    </article>
  )
}
