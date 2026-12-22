import { memo, useRef } from 'react'
import { ChevronLeft, ChevronRight, Play } from 'lucide-react'
import TrackCover from '../song/TrackCover.jsx'

export function otherAlbumSongs(track, tracks) {
  const current = tracks.find(item => String(item.id) === String(track.id)) ?? track
  const albumId = current.albumId ?? current.album_id
  if (!albumId) return []
  return tracks
    .filter(item => String(item.albumId) === String(albumId) && String(item.id) !== String(track.id))
    .sort((a, b) => (a.trackNumber ?? Infinity) - (b.trackNumber ?? Infinity))
}

function AlbumSongs({ track, tracks, onSelect }) {
  const row = useRef(null)
  const songs = otherAlbumSongs(track, tracks)
  if (!songs.length) return null

  function scroll(direction) {
    const list = row.current
    list.scrollBy({ left: direction * list.clientWidth * 0.85, behavior: 'smooth' })
  }

  return (
    <section aria-labelledby="album-songs-title" className="mt-5 border-t border-white/15 pt-6">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 id="album-songs-title" className="text-lg font-bold tracking-tight sm:text-xl">Bài hát khác trong album</h2>
          <p className="mt-1 truncate text-sm text-white/70">{songs[0].album || track.album}</p>
        </div>
        {songs.length > 2 && <div className="flex shrink-0 gap-1">
          <button type="button" aria-label="Cuộn album sang trái" className="player-icon-button bg-black/20" onClick={() => scroll(-1)}><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Cuộn album sang phải" className="player-icon-button bg-black/20" onClick={() => scroll(1)}><ChevronRight size={19} /></button>
        </div>}
      </div>
      <ul ref={row} className="flex snap-x gap-4 overflow-x-auto overscroll-x-contain pb-4 [scrollbar-width:thin] sm:gap-5">
        {songs.map(song => (
          <li key={song.id} className="w-[132px] shrink-0 snap-start sm:w-[156px]">
            <button type="button" aria-label={`Phát ${song.title} của ${song.artist}`} onClick={() => onSelect(song)}
              className="group/card block w-full rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-white">
              <div className="relative overflow-hidden rounded-lg shadow-lg" aria-hidden="true">
                <TrackCover track={song} className="aspect-square w-full transition-transform duration-300 group-hover/card:scale-105" />
                <span className="absolute bottom-2 right-2 grid h-10 w-10 place-items-center rounded-full bg-white text-slate-900 shadow-lg transition md:translate-y-2 md:opacity-0 md:group-hover/card:translate-y-0 md:group-hover/card:opacity-100 md:group-focus-visible/card:translate-y-0 md:group-focus-visible/card:opacity-100">
                  <Play size={18} fill="currentColor" />
                </span>
              </div>
              <span className="mt-3 line-clamp-2 text-sm font-semibold leading-5">{song.title}</span>
              <span className="mt-1 block truncate text-xs text-white/70">{song.artist}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default memo(AlbumSongs)
