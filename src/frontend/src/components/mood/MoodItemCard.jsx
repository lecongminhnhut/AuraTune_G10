import { ArrowUpRight } from '../icons/index.jsx'
import PlaylistArtwork from '../playlist/PlaylistArtwork.jsx'
import { artworkUrl } from '../playlist/artworkDesign.js'
import { Link } from '../../utils/navigation.jsx'
import { useOptionalStore } from '../../context/AppStore.jsx'
import RecommendationSongCard from '../recommendation/RecommendationSongCard.jsx'

export default function MoodItemCard({ item, onPlaySong }) {
  const store = useOptionalStore()
  if (!item) return null
  if (item.type === 'song') return <RecommendationSongCard item={item} onPlaySong={onPlaySong} testId="mood-item-card" />

  const id = item.target_id || item.id
  const playlist = store?.findPlaylistById?.(id)
  return (
    <article className="aura-card recommendation-song group" data-aura-tilt="card" data-cover-light data-testid="mood-item-card" data-entity-type="playlist">
      <div className="recommendation-song-art">
        <div className="artwork-card-frame aspect-square rounded-xl">
          <PlaylistArtwork playlist={{ ...playlist, id, title: item.title, coverUrl: playlist?.coverUrl ?? artworkUrl(item.image_url), cover: playlist?.cover ?? item.extra?.cover ?? item.image_url }} className="h-full w-full rounded-xl" />
        </div>
      </div>
      <div className="recommendation-song-copy">
        <Link to={`/playlist/${id}`} className="recommendation-song-title" aria-label={`Mở danh sách phát ${item.title}`}>
          {item.title} <ArrowUpRight size={14} aria-hidden="true" className="inline" />
        </Link>
        <p className="recommendation-song-credits">{item.subtitle}</p>
        {item.badge && <span className="recommendation-song-badge">{item.badge}</span>}
      </div>
    </article>
  )
}
