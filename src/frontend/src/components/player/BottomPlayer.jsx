import { Maximize2, RotateCcw, Sparkles } from '../icons/index.jsx'
import Icon from '../common/Icon.jsx'
import AuraIconButton from '../icons/AuraIconButton.jsx'
import WaveformSeekBar from './WaveformSeekBar.jsx'
import PlaybackAlert from './PlaybackAlert.jsx'
import TrackCover from '../song/TrackCover.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import { repeatLabels } from '../../utils/playback.js'

export default function BottomPlayer({ player, playlistContext, liked, onToggleLike, onOpenChat, chatOpen, onExpand, fullScreenOpen, onTogglePlayback, onOpenQueue, queueOpen }) {
  const { track, isPlaying, elapsed, duration, shuffle, repeatMode, volume, muted, status, error, isBuffering } = player
  const playIcon = isBuffering ? 'loading' : isPlaying ? 'pause' : 'play'

  return (
    <>
    {player.resumeBlocked && !fullScreenOpen && (
      <button type="button" onClick={player.togglePlayback} title="Trình duyệt đã chặn tự động phát"
        className="aura-play-button fixed bottom-36 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold md:bottom-40 lg:bottom-24">
        <Icon name="play" size={16} /> Nghe tiếp
      </button>
    )}
    <CompactPlayer onOpenQueue={onOpenQueue} queueOpen={queueOpen} track={track} isPlaying={isPlaying} isBuffering={isBuffering} error={status === 'error' ? error : null} onRetry={player.retry} onExpand={onExpand} fullScreenOpen={fullScreenOpen} onTogglePlayback={player.togglePlayback} onNext={status === 'error' ? player.skipTrack : player.nextTrack} />
    <footer aria-label="Trình phát nhạc" className="aura-player-bar fixed inset-x-0 bottom-14 z-40 hidden h-[88px] border-t border-white/[0.08] px-3 sm:px-5 md:block lg:bottom-0">
      <div className="grid h-full grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(180px,1.2fr)_minmax(0,1fr)] md:gap-6">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={onExpand} aria-label={`Mở trình phát toàn màn hình: ${track.title}`} aria-expanded={fullScreenOpen} aria-controls="full-screen-player" title="Mở giao diện đang phát" className="group flex min-w-0 flex-1 items-center gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
            <div className="relative shrink-0 overflow-hidden rounded-md">
              <TrackCover track={track} loading="eager" className="h-10 w-10 shadow-lg sm:h-12 sm:w-12" />
              <span className="absolute inset-0 grid place-items-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100"><Maximize2 size={17} aria-hidden="true" /></span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-white sm:text-sm">{track.title}</p>
              <p className="mt-1 truncate text-[11px] text-zinc-400"><ArtistCredits track={track} linkArtists={false} /></p>
              {playlistContext && <p className="truncate text-[10px] text-violet-200">{playlistContext}</p>}
            </div>
          </button>
          <AuraIconButton icon="heart" size={18} onClick={onToggleLike} label={liked ? 'Bỏ thích bài hát' : 'Thích bài hát'} aria-pressed={liked} className="ml-1 hidden sm:inline-flex" />
        </div>

        <div className="flex min-w-0 flex-col items-center justify-center gap-1.5">
          <div className="flex items-center gap-3 sm:gap-5">
            <AuraIconButton icon="shuffle" size={18} onClick={player.toggleShuffle} label="Phát ngẫu nhiên" aria-pressed={shuffle} className="aura-player-toggle hidden sm:inline-flex" />
            <button onClick={player.previousTrack} aria-label="Bài trước" className="hidden text-zinc-400 transition hover:text-white sm:inline-flex"><Icon name="previous" size={19} /></button>
            {/* Until the catalog arrives there is no song, and a press would do nothing. */}
            <AuraIconButton icon={playIcon} size={18} variant="primary" onClick={onTogglePlayback} label={isPlaying ? 'Tạm dừng' : 'Phát'} disabled={!track.id}
              aria-busy={isBuffering || undefined} className="grid h-9 w-9 place-items-center rounded-full transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40" />
            <button onClick={player.nextTrack} aria-label="Bài tiếp theo" className="hidden text-zinc-400 transition hover:text-white sm:inline-flex"><Icon name="next" size={19} /></button>
            <AuraIconButton icon={repeatMode === 'one' ? 'repeatOne' : 'repeat'} size={18} onClick={player.cycleRepeat} label={repeatLabels[repeatMode]} aria-pressed={repeatMode !== 'off'} className="aura-player-toggle hidden sm:inline-flex" />
          </div>
          <div className="hidden w-full sm:block">
            {status === 'error'
              ? <PlaybackAlert compact message={error} onRetry={player.retry} onSkip={player.skipTrack} />
              : <WaveformSeekBar compact track={track} elapsed={elapsed} duration={duration} buffering={isBuffering} onSeek={player.seek} />}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 text-zinc-400 sm:gap-3">
          <button onClick={onExpand} aria-label="Xem lời bài hát" className="hidden transition hover:text-violet-300 lg:inline-flex"><Icon name="lyrics" size={17} /></button>
          <AuraIconButton icon="queue" size={18} aria-controls="playback-queue" onClick={onOpenQueue} label="Danh sách chờ" aria-expanded={queueOpen} title="Danh sách chờ" className="inline-flex" />
          <AuraIconButton icon={muted || volume === 0 ? 'mute' : 'volume'} size={18} onClick={() => player.setMuted(!muted)} label={muted ? 'Bật tiếng' : 'Tắt tiếng'} aria-pressed={muted} className="hidden md:inline-flex" />
          <input aria-label="Âm lượng" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={(event) => { player.setVolume(Number(event.target.value)); if (muted) player.setMuted(false) }} className="hidden h-1 w-16 cursor-pointer accent-violet-300 md:block xl:w-24" />
          <button onClick={onExpand} aria-label="Mở rộng trình phát" aria-expanded={fullScreenOpen} aria-controls="full-screen-player" title="Toàn màn hình" className="hidden rounded-md p-1.5 transition hover:bg-white/5 hover:text-white sm:inline-flex"><Maximize2 size={17} /></button>
          <button type="button" onClick={onOpenChat} aria-label="Mở AI Host từ trình phát" aria-expanded={chatOpen} aria-controls="ai-host-panel" className="relative ml-1 grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-sky-300/20 bg-sky-300/[0.07] text-sky-200 transition hover:border-sky-300/50 hover:bg-sky-300/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
            <Sparkles size={18} aria-hidden="true" /><span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-zinc-950 bg-emerald-400" />
          </button>
        </div>
      </div>
    </footer>
    </>
  )
}

// Trình phát thu gọn cho điện thoại (dưới md): nằm ngay trên thanh điều hướng, chạm vào để mở trình phát toàn màn hình.
function CompactPlayer({ onOpenQueue, queueOpen, track, isPlaying, isBuffering, error, onRetry, onExpand, fullScreenOpen, onTogglePlayback, onNext }) {
  const playIcon = isBuffering ? 'loading' : isPlaying ? 'pause' : 'play'
  return (
    <section aria-label="Trình phát thu gọn" className="aura-player-bar fixed inset-x-2 bottom-[60px] z-40 flex h-14 items-center gap-1 rounded-xl border border-white/[0.08] pl-2 pr-1 shadow-xl shadow-black/50 md:hidden">
      <button type="button" onClick={onExpand} aria-label={`Mở trình phát toàn màn hình: ${track.title}`} aria-expanded={fullScreenOpen} aria-controls="full-screen-player" className="flex min-w-0 flex-1 items-center gap-3 self-stretch rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
        <span className="shrink-0 overflow-hidden rounded-md">
          <TrackCover track={track} loading="eager" className="h-10 w-10" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold text-white">{track.title}</span>
          {error
            ? <span role="alert" className="mt-0.5 block truncate text-[11px] text-amber-300">{error}</span>
            : <span className="mt-0.5 block truncate text-[11px] text-zinc-400"><ArtistCredits track={track} linkArtists={false} /></span>}
        </span>
      </button>
      {error ? (
        <button type="button" onClick={onRetry} aria-label="Thử phát lại" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-amber-200 transition active:scale-95">
          <RotateCcw size={21} aria-hidden="true" />
        </button>
      ) : (
        <AuraIconButton icon={playIcon} size={22} variant="primary" onClick={onTogglePlayback} label={isPlaying ? 'Tạm dừng' : 'Phát'} disabled={!track.id}
          aria-busy={isBuffering || undefined} className="grid h-11 w-11 place-items-center rounded-full transition active:scale-95 disabled:cursor-not-allowed disabled:opacity-40" />
      )}
      <button type="button" onClick={onOpenQueue} aria-controls="playback-queue" aria-expanded={queueOpen} aria-label="Danh sách chờ" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-zinc-300 aria-expanded:bg-violet-300/15 aria-expanded:text-violet-300">
        <Icon name="queue" size={20} />
      </button>
      <button type="button" onClick={onNext} aria-label="Bài tiếp theo" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-zinc-300 transition hover:text-white active:scale-95">
        <Icon name="next" size={22} />
      </button>
    </section>
  )
}
