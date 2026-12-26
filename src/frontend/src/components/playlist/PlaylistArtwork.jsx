import CoverArt from './CoverArt.jsx'
import { firstArtworkUrl, playlistArtworkSources } from './artworkDesign.js'

export default function PlaylistArtwork({ playlist, tracks, className = '', showLabel, loading }) {
  return (
    <CoverArt
      kind="playlist"
      entityId={playlist.id}
      title={playlist.title ?? playlist.name}
      description={playlist.description}
      variant={playlist.cover ?? playlist.cover_key}
      coverArt={firstArtworkUrl(playlist.coverUrl, playlist.cover_url, playlist.image_url)}
      companionCovers={playlistArtworkSources(playlist, tracks)}
      artCategory={playlist.artCategory}
      className={className}
      showLabel={showLabel}
      loading={loading}
    />
  )
}
