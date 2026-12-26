import { Sparkles } from '../icons/index.jsx'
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
        <button type="button" onClick={() => onPlayPlaylist(playlist)} aria-label={`${isPlaying ? 'Tạm dừng' : 'Phát'} playlist ${playlist.title}`} className="aura-play-button mt-3 flex h-9 w-full items-center justify-center gap-2 rounded-lg text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">
          <Icon name={isPlaying ? 'pause' : 'play'} size={15} /> {isPlaying ? 'Đang phát · Tạm dừng' : 'Phát playlist'}
        </button>
      </article>
    )
  }

  const path = `/playlist/${playlist.id}`
  const openPlaylist = (event) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return
    event.preventDefault()
    onNavigate(path)
  }

  return (
    <article
      data-aura-tilt="card"
      data-cinematic-card
      className="aura-card group relative min-w-0 rounded-xl p-3.5"
    >
      <div data-cinematic-art className="artwork-card-frame aspect-square rounded-lg">
        <a href={path} onClick={openPlaylist} aria-label={`Xem playlist ${playlist.title}`} className="absolute inset-0 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <PlaylistArtwork playlist={playlist} showLabel={showCoverLabel} className="h-full w-full rounded-lg" />
        </a>
        {onPlayPlaylist && <button type="button" onClick={() => onPlayPlaylist(playlist)} aria-label={`Phát playlist ${playlist.title}`} className="aura-play-button absolute bottom-2 right-2 z-10 grid h-11 w-11 place-items-center rounded-full transition hover:scale-105 focus-visible:translate-y-0 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white [@media(hover:hover)]:translate-y-2 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100">
          <Icon name="play" size={19} />
        </button>}
      </div>
      <a href={path} onClick={openPlaylist} className="mt-4 block truncate text-sm font-semibold text-white hover:underline">{playlist.title}</a>
      {playlist.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{playlist.description}</p>}
    </article>
  )
}
