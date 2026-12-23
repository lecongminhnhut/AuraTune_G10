import { ArrowUpRight } from 'lucide-react'
import Icon from '../common/Icon.jsx'
import CoverArt from './CoverArt.jsx'
import { Link } from '../../utils/navigation.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import TrackCover from '../song/TrackCover.jsx'
import { firstArtworkUrl } from './artworkDesign.js'
import { genres as taxonomy } from '../../config/genres.js'
import { genreExplorePath } from '../../utils/catalogGenres.js'

export const releaseYear = (date) => typeof date === 'number' ? String(date) : date?.slice(0, 4) ?? ''

export function ArtistAvatar({ artist, className = 'h-full w-full', loading }) {
  const image = firstArtworkUrl(artist?.imageUrl, artist?.image_url, artist?.avatar_url, artist?.cover)
  return <CoverArt kind="artist" entityId={artist?.id} title={artist?.name} alt={`Ảnh nghệ sĩ ${artist?.name ?? ''}`} fallbackLabel="Ảnh nghệ sĩ chưa được cung cấp" coverArt={image} referrerPolicy="no-referrer" loading={loading} className={`rounded-full ${className}`} />
}

export function AlbumArtwork({ album, className, loading, showLabel }) {
  const image = firstArtworkUrl(album.coverArt, album.coverUrl, album.cover_url, album.image_url, album.cover)
  return <CoverArt kind="album" entityId={album.id} variant={album.cover} coverArt={image} title={album.title} showLabel={showLabel} loading={loading} className={className} />
}

export function AlbumCard({ album, artistName, onPlay, showCoverLabel = false }) {
  return (
    <article data-aura-tilt="card" className="aura-card group relative min-w-0 rounded-xl p-3.5">
      <div className="artwork-card-frame aspect-square rounded-lg">
        <Link to={`/album/${album.id}`} aria-label={`Xem album ${album.title}`} className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <AlbumArtwork album={album} showLabel={showCoverLabel} className="h-full w-full rounded-lg" />
        </Link>
        {onPlay && (
          <button type="button" onClick={() => onPlay(album)} aria-label={`Phát album ${album.title}`} className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full bg-violet-300 text-zinc-950 shadow-xl transition duration-300 hover:scale-105 hover:bg-violet-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
            <Icon name="play" size={19} />
          </button>
        )}
      </div>
      <Link to={`/album/${album.id}`} className="mt-4 block truncate text-sm font-semibold text-white hover:underline">{album.title}</Link>
      <p className="mt-1 truncate text-xs text-zinc-400">{[releaseYear(album.releaseDate), artistName].filter(Boolean).join(' · ')}</p>
    </article>
  )
}

export function SongCard({ track, onPlay }) {
  return (
    <article data-aura-tilt="card" className="aura-card group min-w-0 rounded-xl p-3">
      <button type="button" onClick={() => onPlay(track)} aria-label={`Phát ${track.title} từ thẻ khám phá`} className="artwork-card-frame block aspect-square w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
        <TrackCover track={track} className="h-full w-full rounded-lg" />
        <span aria-hidden="true" className="absolute bottom-2 right-2 grid h-10 w-10 place-items-center rounded-full bg-violet-200 text-violet-950 shadow-lg transition group-hover:bg-white"><Icon name="play" size={17} /></span>
      </button>
      <p className="mt-3 truncate text-sm font-semibold text-white">{track.title}</p>
      <p className="mt-1 truncate text-xs text-zinc-300"><ArtistCredits track={track} /></p>
    </article>
  )
}

export function ArtistCard({ artist, subtitle = 'Nghệ sĩ' }) {
  return (
    <Link to={`/artist/${artist.id}`} data-aura-tilt="card" className="aura-card group block min-w-0 rounded-xl p-3.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <div className="artwork-card-frame mx-auto aspect-square w-full rounded-full"><ArtistAvatar artist={artist} /></div>
      <p className="mt-4 truncate text-sm font-semibold text-white group-hover:underline">{artist.name}</p>
      <p className="mt-1 truncate text-xs text-zinc-400">{subtitle}</p>
    </Link>
  )
}

const fallbackCovers = ['aurora', 'night', 'ocean', 'rose', 'sunset', 'forest', 'violet']
const fallbackCover = (id) => fallbackCovers[[...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % fallbackCovers.length]

export function GenreTile({ genre }) {
  const featured = taxonomy.find((item) => item.id === genre.id)
  const artwork = genre.artwork ?? featured?.artwork
  const accent = genre.accent ?? featured?.accent
  const srcSet = artwork && `${artwork.replace(/\.webp$/, '-480.webp')} 480w, ${artwork} 960w`
  return (
    <Link to={genreExplorePath(genre)} data-aura-tilt="card" className="artwork-genre-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <CoverArt
        kind="genre" entityId={genre.id} variant={genre.cover || fallbackCover(genre.id)} coverArt={artwork} accent={accent} alt=""
        srcSet={srcSet} sizes="(min-width: 1024px) calc((100vw - 360px) / 3), (min-width: 720px) 29vw, 45vw"
        className="!absolute inset-0"
      />
      <span className="artwork-genre-title">{genre.name}<ArrowUpRight size={17} aria-hidden="true" /></span>
    </Link>
  )
}
