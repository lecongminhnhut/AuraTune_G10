import { useState } from 'react'
import { GripVertical } from 'lucide-react'
import Icon from '../common/Icon.jsx'
import TrackCover from './TrackCover.jsx'
import TrackMenu from './TrackMenu.jsx'
import ArtistCredits from './ArtistCredits.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { Link } from '../../utils/navigation.jsx'
import { formatTime } from '../../utils/playback.js'

export const artistSongColumns = 'grid-cols-[24px_minmax(0,1fr)_auto] md:grid-cols-[28px_minmax(0,1fr)_minmax(72px,.23fr)_116px]'
const standardSongColumns = 'grid-cols-[28px_minmax(0,1fr)_auto] md:grid-cols-[28px_minmax(0,1.8fr)_minmax(120px,1fr)_minmax(90px,.8fr)_132px]'
const playNumbers = new Intl.NumberFormat('vi-VN')
const formatPlays = (count) => count == null ? '—' : playNumbers.format(typeof count === 'string' && /^\d+$/.test(count) ? BigInt(count) : count)
const formatDuration = (duration, padMinutes) => {
  if (duration == null) return '—'
  const totalSeconds = typeof duration === 'number'
    ? duration
    : typeof duration === 'string' && /^\d+:\d{2}$/.test(duration)
      ? duration.split(':').reduce((minutes, value, index) => index === 0 ? Number(value) * 60 : minutes + Number(value), 0)
      : Number.NaN
  if (!Number.isFinite(totalSeconds)) return '—'
  if (padMinutes) return totalSeconds > 0 ? formatTime(totalSeconds, true) : '—'
  const seconds = String(Math.floor(totalSeconds) % 60).padStart(2, '0')
  const totalMinutes = Math.floor(totalSeconds / 60)
  if (totalMinutes < 60) return `${totalMinutes}:${seconds}`
  const hours = Math.floor(totalMinutes / 60)
  return `${hours}:${String(totalMinutes % 60).padStart(2, '0')}:${seconds}`
}

// Các nút phụ chỉ ẩn khi thiết bị có hover (chuột); trên màn hình cảm ứng luôn hiển thị.
const hoverReveal = '[@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-within:opacity-100'

export default function SongRow({ track, index, onPlay, onDownloadTrack, compact = false, showPlays = false, onRemove, removeLabel, menuItems, dragHandleProps, rowProps, disabled = false, disabledReason = 'Chưa thể phát', layout }) {
  const [hovered, setHovered] = useState(false)
  const store = useStore()
  const player = usePlayer()
  const liked = store.isLiked(track.id)
  const isCurrent = player.track.id === track.id
  const artistLayout = layout === 'artist'
  const isPlaying = artistLayout && isCurrent && player.isPlaying
  const action = isPlaying ? 'Tạm dừng' : 'Phát'
  const actionLabel = disabled ? `${track.title}: ${disabledReason}` : artistLayout ? `${action} ${track.title}` : `Play ${track.title}`
  const rank = String(index + 1).padStart(2, '0')
  const highlighted = artistLayout && isCurrent ? 'bg-violet-400/[0.13] ring-1 ring-inset ring-violet-300/25' : ''

  const toggleLike = () => {
    if (!store.toggleLike(track.id)) player.requireLogin('Đăng nhập để lưu bài hát yêu thích.')
  }

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      {...rowProps}
      aria-disabled={artistLayout ? undefined : disabled && !onRemove}
      aria-current={artistLayout && isCurrent ? 'true' : undefined}
      data-song-id={artistLayout ? track.id : undefined}
      title={disabled ? disabledReason : undefined}
      className={`group grid items-center rounded-md text-sm transition hover:bg-white/[0.07] ${artistLayout ? `${artistSongColumns} gap-2 px-2 py-2 sm:gap-3 sm:px-3` : `${standardSongColumns} gap-3 px-3 py-2.5`} ${highlighted} ${disabled && !artistLayout ? 'opacity-45' : ''} ${rowProps?.className ?? ''}`}
    >
      <div className="flex items-center">
        {dragHandleProps ? (
          <span {...dragHandleProps} className="grid h-7 w-7 cursor-grab place-items-center text-zinc-500 hover:text-white active:cursor-grabbing" title="Kéo để sắp xếp"><GripVertical size={16} aria-hidden="true" /></span>
        ) : (
          <button type="button" disabled={disabled} onClick={() => onPlay(track)} aria-label={actionLabel} className={`grid w-full place-items-center text-xs tabular-nums transition group-hover:text-white disabled:cursor-not-allowed ${artistLayout ? 'h-10' : 'h-7'} ${isCurrent ? 'text-violet-300' : 'text-zinc-500'}`}>
            <span className={artistLayout ? 'hidden md:inline-flex' : undefined}>
              {(hovered || isPlaying) && !disabled ? <Icon name={isPlaying ? 'pause' : 'play'} size={15} /> : rank}
            </span>
            {artistLayout && <span className="grid place-items-center gap-0.5 md:hidden">
              <span className="text-[10px]">{rank}</span>
              {!disabled && <Icon name={isPlaying ? 'pause' : 'play'} size={13} />}
            </span>}
          </button>
        )}
      </div>
      <div className={`flex min-w-0 items-center ${artistLayout ? 'gap-2 sm:gap-3' : 'gap-3'}`}>
        <button type="button" disabled={disabled} onClick={() => onPlay(track)} aria-label={artistLayout ? `${action} từ ảnh bìa ${track.title}` : actionLabel} className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 disabled:cursor-not-allowed">
          <TrackCover track={track} className={artistLayout ? 'h-12 w-12 rounded-md' : 'h-10 w-10 rounded-md'} />
        </button>
        <div className="min-w-0">
          <button type="button" disabled={disabled} onClick={() => onPlay(track)} className={`max-w-full text-left font-medium transition hover:underline disabled:cursor-not-allowed disabled:no-underline ${artistLayout ? 'line-clamp-2 sm:truncate' : 'block truncate'} ${isCurrent ? 'text-violet-200' : 'text-white'}`}>{track.title}</button>
          <p className="mt-0.5 truncate text-xs text-zinc-400">
            <ArtistCredits track={track} />
          </p>
          {/* Group 020 (024-FR-006): narrow screens hide the plays column, so show the count here. */}
          {showPlays && !compact && !artistLayout && <p className="mt-0.5 truncate text-[11px] text-zinc-500 md:hidden">{formatPlays(track.playCount)} lượt nghe</p>}
          {track.addedByName && <p className="mt-0.5 truncate text-[10px] text-zinc-500">Thêm bởi {track.addedByName}</p>}
          {disabled && <p className="mt-0.5 truncate text-xs text-amber-300/80">{disabledReason}</p>}
        </div>
      </div>
      {!artistLayout && <span className="hidden truncate text-xs text-zinc-400 md:block">
        {track.albumId ? <Link to={`/album/${track.albumId}`} className="hover:text-white hover:underline">{track.album}</Link> : 'Đĩa đơn'}
      </span>}
      {artistLayout ? <span className="hidden text-xs tabular-nums text-zinc-300 md:block">{formatPlays(track.playCount)}</span>
        : !compact && <span className="hidden truncate text-xs text-zinc-500 md:block">{showPlays ? `${formatPlays(track.playCount)} lượt nghe` : track.added}</span>}
      <div className="flex items-center justify-end gap-1.5 text-xs text-zinc-400 sm:gap-2">
        <button type="button" onClick={toggleLike} aria-label={liked ? `Bỏ thích ${track.title}` : `Thích ${track.title}`} aria-pressed={liked} className={`inline-flex transition ${liked ? 'text-violet-300' : `text-zinc-500 hover:text-violet-300 ${artistLayout ? '' : hoverReveal}`}`}><Icon name="heart" size={15} className={liked ? 'fill-current' : ''} /></button>
        {!disabled && onDownloadTrack && <button onClick={() => onDownloadTrack(track)} aria-label={`Tải xuống ${track.title}`} title="Tải xuống" className={`hidden text-zinc-400 transition hover:text-violet-200 sm:inline-flex ${hoverReveal}`}><Icon name="download" size={15} /></button>}
        <span className={`${artistLayout ? 'w-9' : 'w-12'} text-right tabular-nums`}>{formatDuration(track.duration, artistLayout)}</span>
        {(!disabled || onRemove || artistLayout) && <TrackMenu track={track} onRemove={onRemove} removeLabel={removeLabel} extraItems={menuItems} showPlayback={!disabled} className={artistLayout ? 'text-zinc-500' : hoverReveal} />}
      </div>
    </div>
  )
}
