import { isCardTrackCurrent, playCardTrackInBar, stopCardClick } from '../../utils/cardPlayback.js'
import { GripVertical } from 'lucide-react'
import Icon from '../common/Icon.jsx'
import TrackCover from './TrackCover.jsx'
import TrackMenu from './TrackMenu.jsx'
import ArtistCredits from './ArtistCredits.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { Link } from '../../utils/navigation.jsx'

const formatPlays = (count) => count == null ? '—' : new Intl.NumberFormat('vi-VN').format(count)
const formatDuration = (duration) => {
  if (duration == null) return '—'
  const totalSeconds = typeof duration === 'number'
    ? duration
    : typeof duration === 'string' && /^\d+:\d{2}$/.test(duration)
      ? duration.split(':').reduce((minutes, value, index) => index === 0 ? Number(value) * 60 : minutes + Number(value), 0)
      : Number.NaN
  if (!Number.isFinite(totalSeconds)) return '—'
  const seconds = String(totalSeconds % 60).padStart(2, '0')
  const totalMinutes = Math.floor(totalSeconds / 60)
  if (totalMinutes < 60) return `${totalMinutes}:${seconds}`
  const hours = Math.floor(totalMinutes / 60)
  return `${hours}:${String(totalMinutes % 60).padStart(2, '0')}:${seconds}`
}

// Các nút phụ chỉ ẩn khi thiết bị có hover (chuột); trên màn hình cảm ứng luôn hiển thị.
const hoverReveal = '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100'

export default function SongRow({ track, index, onPlay, onDownloadTrack, compact = false, showPlays = false, onRemove, removeLabel, menuItems, dragHandleProps, rowProps, disabled = false, disabledReason = 'This track is currently unavailable.' }) {
  const store = useStore()
  const player = usePlayer()
  const liked = store.isLiked(track.id)
  const isCurrent = isCardTrackCurrent(player, track.id)
  const isActive = isCurrent && player.isPlaying
  const playInBar = (event) => {
    stopCardClick(event)
    playCardTrackInBar(player, track, onPlay)
  }

  const toggleLike = () => {
    if (!store.toggleLike(track.id)) player.requireLogin('Đăng nhập để lưu bài hát yêu thích.')
  }

  return (
    <div
      {...rowProps}
      aria-disabled={disabled}
      title={disabled ? disabledReason : undefined}
      className={`group grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 rounded-md px-3 py-2.5 text-sm transition hover:bg-white/[0.07] md:grid-cols-[28px_minmax(0,1.8fr)_minmax(120px,1fr)_minmax(90px,.8fr)_132px] ${disabled ? 'opacity-45' : ''} ${rowProps?.className ?? ''}`}
    >
      <div className="flex items-center">
        {dragHandleProps ? (
          <span {...dragHandleProps} className="grid h-7 w-7 cursor-grab place-items-center text-zinc-500 hover:text-white active:cursor-grabbing" title="Kéo để sắp xếp"><GripVertical size={16} aria-hidden="true" /></span>
        ) : (
          <button type="button" disabled={disabled} onClick={playInBar} aria-label={disabled ? `${track.title}: ${disabledReason}` : `${isActive ? 'Pause' : 'Play'} ${track.title}`} className={`grid h-7 w-7 place-items-center text-xs transition group-hover:text-white disabled:cursor-not-allowed ${isCurrent ? 'text-violet-300' : 'text-zinc-500'}`}>
            <span className={isActive ? '' : 'hidden group-hover:block group-focus-within:block'}><Icon name={isActive ? 'pause' : 'play'} size={15} /></span>
            {!isActive && <span className="group-hover:hidden group-focus-within:hidden">{String(index + 1).padStart(2, '0')}</span>}
          </button>
        )}
      </div>
      <div className="flex min-w-0 items-center gap-3">
        <button type="button" disabled={disabled} onClick={() => onPlay(track)} aria-label={disabled ? `${track.title}: ${disabledReason}` : `Play ${track.title}`} className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:cursor-not-allowed">
          <TrackCover track={track} className="h-10 w-10 rounded-md" />
        </button>
        <div className="min-w-0">
          <button disabled={disabled} onClick={() => onPlay(track)} className={`block max-w-full truncate text-left font-medium transition hover:underline disabled:cursor-not-allowed disabled:no-underline ${isCurrent ? 'text-violet-200' : 'text-white'}`}>{track.title}</button>
          <p className="mt-0.5 truncate text-xs text-zinc-400">
            <ArtistCredits track={track} />
          </p>
          {/* Group 020 (024-FR-006): narrow screens hide the plays column, so show the count here. */}
          {showPlays && !compact && <p className="mt-0.5 truncate text-[11px] text-zinc-500 md:hidden">{formatPlays(track.playCount)} lượt nghe</p>}
          {track.addedByName && <p className="mt-0.5 truncate text-[10px] text-zinc-500">Thêm bởi {track.addedByName}</p>}
          {disabled && <p className="mt-0.5 truncate text-xs text-amber-300/80">{disabledReason}</p>}
        </div>
      </div>
      <span className="hidden truncate text-xs text-zinc-400 md:block">
        {track.albumId ? <Link to={`/album/${track.albumId}`} className="hover:text-white hover:underline">{track.album}</Link> : track.album}
      </span>
      {!compact && <span className="hidden truncate text-xs text-zinc-500 md:block">{showPlays ? `${formatPlays(track.playCount)} lượt nghe` : track.added}</span>}
      <div className="flex items-center justify-end gap-1.5 text-xs text-zinc-400 sm:gap-2">
        <button onClick={toggleLike} aria-label={liked ? `Bỏ thích ${track.title}` : `Thích ${track.title}`} aria-pressed={liked} className={`inline-flex transition ${liked ? 'text-violet-300' : `text-zinc-500 hover:text-violet-300 ${hoverReveal}`}`}><Icon name="heart" size={15} className={liked ? 'fill-current' : ''} /></button>
        {onDownloadTrack && <button onClick={() => onDownloadTrack(track)} aria-label={`Tải xuống ${track.title}`} title="Tải xuống" className={`hidden text-zinc-400 transition hover:text-violet-200 sm:inline-flex ${hoverReveal}`}><Icon name="download" size={15} /></button>}
        <span className="w-12 text-right tabular-nums">{formatDuration(track.duration)}</span>
        {!disabled && <TrackMenu track={track} onRemove={onRemove} removeLabel={removeLabel} extraItems={menuItems} className={hoverReveal} />}
      </div>
    </div>
  )
}
