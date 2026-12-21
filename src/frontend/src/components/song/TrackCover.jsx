import CoverArt from '../playlist/CoverArt.jsx'
import { firstArtworkUrl } from '../playlist/artworkDesign.js'

export const trackArtwork = (track) => firstArtworkUrl(track?.coverUrl, track?.coverArt, track?.cover_url, track?.artwork, track?.image_url)

export default function TrackCover({ track, className = '', loading }) {
  return <CoverArt kind="track" entityId={track?.id ?? track?.song_id} variant={track?.cover} coverArt={trackArtwork(track)} title={track?.title} className={className} loading={loading} />
}
