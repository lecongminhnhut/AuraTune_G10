import { Sparkles } from 'lucide-react'
import Icon from '../common/Icon.jsx'
import PlaylistArtwork from './PlaylistArtwork.jsx'
import { navigate } from '../../utils/navigation.jsx'

export default function PlaylistCard({ playlist, onNavigate = navigate, onPlayPlaylist, compact = false, isPlaying = false, showRecommendationLabel = true, showCoverLabel = false }) {
  if (compact) {
    return (
      <article className="mt-3 rounded-xl border border-sky-300/15 bg-gradient-to-br from-sky-300/[0.08] to-violet-400/[0.06] p-3">
        <div className="flex items-center gap-3">
          <PlaylistArtwork playlist={playlist} className="h-14 w-14 shrink-0 rounded-lg" />
          <div className="min-w-0 flex-1">
            {showRecommendationLabel && <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-sky-200"><Sparkles size={11} aria-hidden="true" /> AI Gợi ý</span>}
            <p className="mt-1 truncate text-[13px] font-semibold text-white">{playlist.title}</p>
            <p className="mt-1 text-[10px] text-zinc-400">{playlist.count} bài hát{playlist.duration ? ' · ' + playlist.duration : ''}</p>
          </div>
        </div>
        <button type="button" onClick={() => onPlayPlaylist(playlist)} aria-label={`${isPlaying ? 'Tạm dừng' : 'Phát'} playlist ${playlist.title}`} className="mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-sky-200 text-xs font-bold text-slate-950 transition hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Icon name={isPlaying ? 'pause' : 'play'} size={15} /> {isPlaying ? 'Đang phát · Tạm dừng' : 'Phát playlist'}
        </button>
      </article>
    )
  }

  return (
    <article
      data-aura-tilt="card"
      className="aura-card group relative min-w-0 rounded-xl p-3.5"
    >
      <div className="artwork-card-frame aspect-square rounded-lg">
        <a href={`/playlist/${playlist.id}`} onClick={(event) => { event.preventDefault(); onNavigate(`/playlist/${playlist.id}`) }} aria-label={`Xem playlist ${playlist.title}`} className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <PlaylistArtwork playlist={playlist} showLabel={showCoverLabel} className="h-full w-full rounded-lg" />
        </a>
        {onPlayPlaylist && <button type="button" onClick={() => onPlayPlaylist(playlist)} aria-label={`Phát playlist ${playlist.title}`} className="absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full bg-violet-200 text-zinc-950 shadow-lg shadow-black/50 transition hover:scale-105 hover:bg-white focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
          <Icon name="play" size={19} />
        </button>}
      </div>
      <a href={`/playlist/${playlist.id}`} onClick={(event) => { event.preventDefault(); onNavigate(`/playlist/${playlist.id}`) }} className="mt-4 block truncate text-sm font-semibold text-white hover:underline">{playlist.title}</a>
      {playlist.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{playlist.description}</p>}
    </article>
  )
}
