import { ArrowUpRight } from '../icons/index.jsx'
import Icon from '../common/Icon.jsx'
import CoverArt from './CoverArt.jsx'
import { Link } from '../../utils/navigation.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import TrackCover from '../song/TrackCover.jsx'
import { firstArtworkUrl } from './artworkDesign.js'
import { genreExplorePath } from '../../utils/catalogGenres.js'
import AuraCategoryArt, { genreArt } from '../icons/AuraCategoryArt.jsx'
import { categoryScenes } from '../icons/categoryScenes.jsx'

export const releaseYear = (date) => typeof date === 'number' ? String(date) : date?.slice(0, 4) ?? ''

export function ArtistAvatar({ artist, className = 'h-full w-full', loading }) {
  const image = firstArtworkUrl(artist?.imageUrl, artist?.image_url, artist?.avatar_url, artist?.cover)
  return <CoverArt kind="artist" entityId={artist?.id} title={artist?.name} alt={`Ảnh nghệ sĩ ${artist?.name ?? ''}`} fallbackLabel="Ảnh nghệ sĩ chưa được cung cấp" coverArt={image} referrerPolicy="no-referrer" loading={loading} className={`rounded-full ${className}`} />
}

export const albumArtworkSource = album => firstArtworkUrl(album.coverArt, album.coverUrl, album.cover_url, album.image_url, album.cover)

export function AlbumArtwork({ album, className, loading, showLabel }) {
  const image = albumArtworkSource(album)
  return <CoverArt kind="album" entityId={album.id} variant={album.cover} coverArt={image} title={album.title} showLabel={showLabel} loading={loading} className={className} />
}

export function AlbumCard({ album, artistName, onPlay, showCoverLabel = false }) {
  return (
    <article data-aura-tilt="card" data-cinematic-card className="aura-card group relative min-w-0 rounded-xl p-3.5">
      <div data-cinematic-art className="artwork-card-frame aspect-square rounded-lg">
        <Link to={`/album/${album.id}`} aria-label={`Xem album ${album.title}`} className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <AlbumArtwork album={album} showLabel={showCoverLabel} className="h-full w-full rounded-lg" />
        </Link>
        {onPlay && (
          <button type="button" onClick={() => onPlay(album)} aria-label={`Phát album ${album.title}`} className="aura-play-button absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full transition duration-300 hover:scale-105 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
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
        <span aria-hidden="true" className="aura-play-button absolute bottom-2 right-2 grid h-10 w-10 place-items-center rounded-full"><Icon name="play" size={17} /></span>
      </button>
      <p className="mt-3 truncate text-sm font-semibold text-white">{track.title}</p>
      <p className="mt-1 truncate text-xs text-zinc-300"><ArtistCredits track={track} /></p>
    </article>
  )
}

export function ArtistCard({ artist, subtitle }) {
  const plays = artist.playCount ?? artist.play_count
  const caption = subtitle ?? (Number.isSafeInteger(plays) && plays >= 0 ? `${plays.toLocaleString('vi-VN')} lượt nghe` : 'Nghệ sĩ')
  return (
    <Link to={`/artist/${artist.id}`} data-aura-tilt="card" data-cinematic-card className="aura-card group block min-w-0 rounded-xl p-3.5 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <div data-cinematic-art className="artwork-card-frame mx-auto aspect-square w-full rounded-full"><ArtistAvatar artist={artist} /></div>
      <p className="mt-4 truncate text-sm font-semibold text-white group-hover:underline">{artist.name}</p>
      <p className="mt-1 truncate text-xs text-zinc-400">{caption}</p>
    </Link>
  )
}

export function GenreTile({ genre }) {
  const category = genreArt(genre.id)
  return (
    <Link to={genreExplorePath(genre)} data-aura-tilt="category" className="artwork-genre-tile focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300" style={{ '--category-glow': categoryScenes[category].tone }}>
      <span className="aura-genre-atmosphere"><AuraCategoryArt category={category} /></span>
      <span className="artwork-genre-title">{genre.name}<ArrowUpRight size={17} aria-hidden="true" /></span>
    </Link>
  )
}
