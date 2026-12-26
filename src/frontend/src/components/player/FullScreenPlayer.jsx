import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import AuraIcon from '../icons/AuraIcon.jsx'
import AuraIconButton from '../icons/AuraIconButton.jsx'
import RecordDeck from './RecordDeck.jsx'
import TrackComments from './TrackComments.jsx'
import LyricsPanel from './LyricsPanel.jsx'
import { QueueContent } from './QueuePanel.jsx'
import PlaybackAlert from './PlaybackAlert.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import useTrackLyrics from '../../hooks/useTrackLyrics.js'
import { formatTime, getDurationSeconds } from '../../utils/playback.js'
import { useStore } from '../../context/AppStore.jsx'
import { getPersonalizedRecommendations } from '../../services/recommendationService.js'

const repeatLabels = { off: 'Bật lặp lại', all: 'Lặp lại danh sách', one: 'Lặp lại một bài' }

export default function FullScreenPlayer({ isOpen, inert, tracks = [], onClose, player, playlistContext, liked, onToggleLike, onAddToPlaylist, onAddToQueue, onSaveQueueAsPlaylist, onShare }) {
  const [panel, setPanel] = useState('lyrics')
  const [suggestions, setSuggestions] = useState([])
  const panelRef = useRef(null)
  const store = useStore()
  const { track, isPlaying, elapsed, duration, shuffle, repeatMode, volume, muted, status, error, isBuffering } = player
  const queueKey = [track.id, ...player.upcoming.map((item) => item.id)].join('|')
  const lyrics = useTrackLyrics(track, { enabled: isOpen && panel === 'lyrics' })
  const playIcon = isBuffering ? 'loading' : isPlaying ? 'pause' : 'play'

  useLayoutEffect(() => {
    if (!isOpen) return undefined
    const frame = requestAnimationFrame(() => { panelRef.current.scrollTop = 0 })
    return () => cancelAnimationFrame(frame)
  }, [isOpen, track.id])

  useEffect(() => {
    if (!isOpen || panel !== 'queue') return undefined
    const controller = new AbortController()
    const excluded = new Set([String(track.id), ...player.upcoming.map((item) => String(item.id))])
    const candidates = tracks.filter((item) => item?.id && !excluded.has(String(item.id)) && store.isPlayable(item.id))
    const sameGenre = track.genre ? candidates.filter((item) => item.genre === track.genre) : []
    const fallback = [...sameGenre, ...candidates.filter((item) => !sameGenre.includes(item))].slice(0, 8)
    setSuggestions(fallback)
    getPersonalizedRecommendations({ type: 'song', limit: 24, signal: controller.signal }).then((response) => {
      if (controller.signal.aborted) return
      const recommended = (response?.data?.items ?? []).filter((item) => item.type === 'song')
        .map((item) => store.findTrack(String(item.target_id ?? item.id)))
        .filter((item) => item && !excluded.has(String(item.id)) && store.isPlayable(item.id))
      const unique = [...new Map(recommended.map((item) => [String(item.id), item])).values()]
      if (unique.length) setSuggestions(unique.slice(0, 8))
    }).catch(() => {})
    return () => controller.abort()
  }, [isOpen, panel, queueKey, tracks, track.genre, store.findTrack, store.isPlayable])

  return (
    <div ref={panelRef} data-aura-pan inert={inert ? '' : undefined} className="fullscreen-player scrollbar-thin">
      <div data-aura-pan className="now-playing-shell relative mx-auto flex min-h-full w-full max-w-[1360px] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4">
          <AuraIconButton data-player-close icon="minimize" size={24} onClick={onClose} label="Thu nhỏ trình phát" title="Thu nhỏ (Esc)" className="player-icon-button -ml-2" />
          <div className="flex min-w-0 items-center justify-center gap-2 text-[13px] font-medium tracking-wide text-white/75"><AuraIcon name="audio" size={32} /><span className="truncate"><ArtistCredits track={track} onNavigate={onClose} /></span></div>
          <AuraIconButton icon="heart" size={24} onClick={onToggleLike} label={liked ? 'Bỏ thích bài đang phát' : 'Thích bài đang phát'} aria-pressed={liked} className="player-icon-button -mr-2" />
        </header>
        <div className="now-playing-layout">
          <div className="now-playing-art-section min-w-0">
            <RecordDeck track={track} isOpen={isOpen} isPlaying={isPlaying} />
            <div className="now-playing-metadata text-left">
              <h1 id="now-playing-title" className="text-base font-semibold tracking-[-0.025em] drop-shadow-sm sm:text-lg lg:text-xl">{track.title}</h1>
              <p className="mt-0.5 text-lg font-normal tracking-wide text-white/75 lg:text-xl">{track.artist}</p>
              {playlistContext && <p className="mt-1 text-xs text-white/60">Đang phát từ {playlistContext}</p>}
            </div>
            <div className="now-playing-controls">
              {status === 'error' && <div className="mb-2"><PlaybackAlert message={error} onRetry={player.retry} onSkip={player.nextTrack} /></div>}
              <PlayerProgress track={track} elapsed={elapsed} duration={duration} buffering={isBuffering} onSeek={player.seek} />
              <div className="now-playing-transport mt-1 flex items-center justify-center gap-2.5 sm:gap-4">
                <AuraIconButton icon="shuffle" onClick={player.toggleShuffle} label="Phát ngẫu nhiên" aria-pressed={shuffle} className="player-icon-button aura-player-toggle" />
                <AuraIconButton icon="previous" size={22} onClick={player.previousTrack} label="Bài trước" className="player-icon-button" />
                <AuraIconButton icon={playIcon} size={24} variant="primary" onClick={player.togglePlayback} label={isPlaying ? 'Tạm dừng' : 'Phát'} aria-busy={isBuffering || undefined} className="grid h-14 w-14 place-items-center rounded-full transition hover:scale-105 active:scale-95" />
                <AuraIconButton icon="next" size={22} onClick={player.nextTrack} label="Bài tiếp theo" className="player-icon-button" />
                <AuraIconButton icon={repeatMode === 'one' ? 'repeatOne' : 'repeat'} onClick={player.cycleRepeat} label={repeatLabels[repeatMode]} aria-pressed={repeatMode !== 'off'} className="player-icon-button aura-player-toggle" />
              </div>
              <div className="now-playing-actions mt-1.5 flex items-center justify-between gap-2 border-t border-white/[0.09] pt-1.5">
                <div className="flex items-center gap-1">
                  <AuraIconButton icon="playlistAdd" size={18} onClick={() => onAddToPlaylist(track)} label="Thêm vào playlist" title="Thêm vào playlist" className="player-icon-button h-9 w-9" />
                  <AuraIconButton icon="queueAdd" size={18} onClick={() => onAddToQueue(track)} label="Thêm vào danh sách chờ" title="Thêm vào danh sách chờ" className="player-icon-button h-9 w-9" />
                  <AuraIconButton icon="share" size={18} onClick={() => onShare(track)} label="Chia sẻ bài hát" title="Chia sẻ" className="player-icon-button h-9 w-9" />
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <AuraIconButton icon={muted || volume === 0 ? 'mute' : 'volume'} size={18} onClick={() => player.setMuted(!muted)} label={muted ? 'Bật tiếng' : 'Tắt tiếng'} aria-pressed={muted} className="player-icon-button h-9 w-9" />
                  <input aria-label="Âm lượng" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={(event) => { player.setVolume(Number(event.target.value)); if (muted) player.setMuted(false) }} className="h-1 w-[clamp(2.25rem,16vw,5rem)] cursor-pointer accent-white" />
                </div>
              </div>
            </div>
          </div>
          <div className="now-playing-details flex min-w-0 flex-col">
            <div className="now-playing-tabs flex flex-nowrap items-center justify-start gap-1 lg:gap-2" role="tablist" aria-label="Nội dung bên cạnh trình phát">
              <Tab id="lyrics" label="Lời bài hát" icon="lyrics" panel={panel} setPanel={setPanel} />
              <Tab id="comments" label="Bình luận" icon="comments" panel={panel} setPanel={setPanel} />
              <Tab id="queue" label="Danh sách chờ" icon="queue" panel={panel} setPanel={setPanel} />
            </div>
            <div id="now-playing-panel" className={`now-playing-panel ${panel === 'queue' ? 'now-playing-queue-panel' : ''}`} role="tabpanel" aria-labelledby={`now-playing-tab-${panel}`}>
              {panel === 'lyrics' ? <LyricsPanel track={{ ...track, lyrics: lyrics.synced, plainLyrics: lyrics.plain }} status={lyrics.status} onRetry={lyrics.retry} elapsed={elapsed} onSeekLine={player.playFrom} active={isOpen} isPlaying={isPlaying} readPosition={player.readPosition} subscribePosition={player.subscribePosition} />
                : panel === 'comments' ? <TrackComments track={track} active={isOpen} onNavigateAway={onClose} />
                  : <QueueContent player={player} onAddToPlaylist={onAddToPlaylist} onSaveAsPlaylist={onSaveQueueAsPlaylist} suggestions={suggestions} onAddSuggestion={onAddToQueue} embedded />}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Tab({ id, label, icon, panel, setPanel }) {
  const selected = panel === id
  return <button id={`now-playing-tab-${id}`} type="button" role="tab" aria-controls="now-playing-panel" aria-selected={selected} onClick={() => setPanel(id)} className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-1 py-2 text-[13px] font-semibold transition lg:gap-1.5 lg:px-3 lg:text-sm ${selected ? 'bg-white/20 text-white shadow-[0_4px_18px_rgba(255,255,255,0.08)]' : 'text-white/65 hover:bg-white/[0.06] hover:text-white'}`}><AuraIcon name={icon} size={18} /> {label}</button>
}

function PlayerProgress({ track, elapsed, duration: mediaDuration, buffering, onSeek }) {
  const duration = mediaDuration || getDurationSeconds(track.duration)
  const max = Math.max(1, Math.floor(duration))
  const progress = duration > 0 ? Math.min(1, elapsed / duration) : 0
  return <div className="now-playing-progress"><div aria-busy={buffering || undefined} className={`relative flex h-5 items-center ${buffering ? 'animate-pulse' : ''}`}><span className="absolute inset-x-0 h-1 overflow-hidden rounded-full bg-white/20"><span className="block h-full rounded-full bg-white" style={{ width: `${progress * 100}%` }} /></span><input type="range" aria-label="Tua bài hát" aria-valuetext={`${formatTime(elapsed)} trên ${formatTime(duration)}${buffering ? ', đang tải' : ''}`} min={0} max={max} step={1} value={Math.min(Math.floor(elapsed), max)} onChange={(event) => onSeek(Number(event.target.value))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></div><div className="flex justify-between text-[11px] tabular-nums text-white/60"><span>{formatTime(elapsed, true)}</span><span>{formatTime(duration, true)}</span></div></div>
}
