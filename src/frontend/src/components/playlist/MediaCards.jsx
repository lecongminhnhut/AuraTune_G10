import { UserRound } from 'lucide-react'
import { useState } from 'react'
import Icon from '../common/Icon.jsx'
import CoverArt from './CoverArt.jsx'
import { Link } from '../../utils/navigation.jsx'
import { genres as taxonomy } from '../../config/genres.js'
import { genreExplorePath } from '../../utils/catalogGenres.js'

export const releaseYear = (date) => typeof date === 'number' ? String(date) : date?.slice(0, 4) ?? ''

// Ảnh đại diện nghệ sĩ; khi không có ảnh dùng biểu tượng trung tính (spec 091 FR-004).
export function ArtistAvatar({ artist, className = 'h-full w-full' }) {
  const [failedSource, setFailedSource] = useState(null)
  let imageUrl = null
  try { const url = new URL(artist?.imageUrl); if (['http:', 'https:'].includes(url.protocol)) imageUrl = url.href } catch {}
  if (imageUrl && failedSource !== imageUrl) return <img src={imageUrl} alt={`Ảnh nghệ sĩ ${artist.name}`} referrerPolicy="no-referrer" onError={() => setFailedSource(imageUrl)} className={`rounded-full object-cover ${className}`} />
  if (!artist?.cover) {
    return (
      <div role="img" aria-label="Ảnh nghệ sĩ chưa được cung cấp" className={`grid place-items-center rounded-full bg-zinc-800 text-zinc-500 ${className}`}>
        <UserRound className="h-1/2 w-1/2" strokeWidth={1.4} aria-hidden="true" />
      </div>
    )
  }
  return <CoverArt variant={artist.cover} className={`rounded-full ${className}`} />
}

export function AlbumCard({ album, artistName, onPlay }) {
  return (
    <article className="group relative min-w-0 rounded-xl bg-white/[0.035] p-3.5 transition duration-300 hover:bg-white/[0.085]">
      <div className="relative aspect-square">
        <Link to={`/album/${album.id}`} aria-label={`Xem album ${album.title}`} className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <CoverArt albumId={album.id} variant={album.cover} coverArt={album.coverArt} title={album.title} showLabel className="h-full w-full rounded-lg shadow-xl" />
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

export function ArtistCard({ artist, subtitle = 'Nghệ sĩ' }) {
  return (
    <Link to={`/artist/${artist.id}`} className="group block min-w-0 rounded-xl bg-white/[0.035] p-3.5 text-center transition duration-300 hover:bg-white/[0.085] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
      <div className="mx-auto aspect-square w-full overflow-hidden rounded-full shadow-xl"><ArtistAvatar artist={artist} /></div>
      <p className="mt-4 truncate text-sm font-semibold text-white group-hover:underline">{artist.name}</p>
      <p className="mt-1 truncate text-xs text-zinc-400">{subtitle}</p>
    </Link>
  )
}

const photoGenres = new Set(taxonomy.map((genre) => genre.id))
const fallbackCovers = ['aurora', 'night', 'ocean', 'rose', 'sunset', 'forest', 'violet']
const fallbackCover = (id) => fallbackCovers[[...String(id)].reduce((sum, char) => sum + char.charCodeAt(0), 0) % fallbackCovers.length]

// Unsplash photo IDs, in genre order (https://unsplash.com/photos/<id>).
// 0iOtEZV1J88, QCh407JdMJ8, bcifZBVCDXk, opesRAxfRVI, BxEC9ot-jZk, TFyi0QOx08c
// Taxonomy genres have a photo; other catalog genres get a gradient cover.
export function GenreTile({ genre }) {
  const hasPhoto = photoGenres.has(genre.id)
  return (
    <Link to={genreExplorePath(genre)} className="group relative isolate block h-24 overflow-hidden rounded-xl bg-zinc-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:h-28">
      {hasPhoto ? (
        <img src={`/images/genres/${genre.id}.webp`} alt="" loading="lazy" decoding="async"
          style={{ objectPosition: genre.id === 'vpop' ? 'center 78%' : 'center', filter: ['rnb', 'lofi'].includes(genre.id) ? 'brightness(1.45)' : undefined }}
          className="absolute inset-0 h-full w-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105 motion-safe:group-focus-visible:scale-105" />
      ) : (
        <CoverArt variant={genre.cover || fallbackCover(genre.id)} className="absolute inset-0 h-full w-full [&_.cover-motif]:text-5xl" />
      )}
      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-black/80 via-black/25 to-transparent ring-1 ring-inset ring-white/10 rounded-[inherit]" />
      <span className="absolute left-3.5 top-3 text-base font-bold text-white drop-shadow-md">{genre.name}</span>
    </Link>
  )
}
