import PlaylistArtwork from '../playlist/PlaylistArtwork.jsx'
import { artworkUrl } from '../playlist/artworkDesign.js'
import MediaCardInfo from '../common/MediaCardInfo.jsx'
import { AlbumArtwork, ArtistAvatar } from '../playlist/MediaCards.jsx'
import { Link } from '../../utils/navigation.jsx'
import { useOptionalStore } from '../../context/AppStore.jsx'
import RecommendationSongCard from './RecommendationSongCard.jsx'

export default function RecommendedItemCard({ item, onPlaySong }) {
  const store = useOptionalStore()
  if (!item) return null
  if (item.type === 'song') return <RecommendationSongCard item={item} onPlaySong={onPlaySong} />

  const { type, id, title, subtitle, image_url: imageUrl, badge, target_id: targetId = id, extra } = item
  const knownPlaylist = type === 'playlist' ? store?.findPlaylistById?.(targetId) : null
  const artwork = artworkUrl(imageUrl)
  const cover = extra?.cover ?? imageUrl
  const url = `/${type}/${encodeURIComponent(targetId)}`

  return (
    <Link to={url} className="block h-full w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <article className="aura-card group relative flex h-full min-w-0 flex-col rounded-xl p-3.5" data-aura-tilt="card" data-testid={`recommended-card-${type}-${targetId}`}>
        <div className="artwork-card-frame aspect-square w-full rounded-lg">
          {type === 'artist' ? <ArtistAvatar artist={{ id: targetId, imageUrl: artwork, name: title }} />
            : type === 'playlist' ? <PlaylistArtwork playlist={{ ...knownPlaylist, id: targetId, title, coverUrl: knownPlaylist?.coverUrl ?? artwork, cover: knownPlaylist?.cover ?? cover }} className="h-full w-full rounded-lg" />
              : <AlbumArtwork album={{ id: targetId, title, coverArt: artwork, cover }} className="h-full w-full rounded-lg" />}
        </div>
        <MediaCardInfo className="mt-3" title={<p className="truncate text-sm font-semibold group-hover:underline">{title}</p>} artist={subtitle} artistClassName="mt-1 truncate text-xs text-zinc-400" />
        {badge && <span className="recommendation-song-badge">{badge}</span>}
      </article>
    </Link>
  )
}
