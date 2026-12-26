import { useLayoutEffect, useRef, useState } from 'react'
import AuraIcon from '../icons/AuraIcon.jsx'
import AuraIconButton from '../icons/AuraIconButton.jsx'
import RecordDeck from './RecordDeck.jsx'
import AlbumSongs from './AlbumSongs.jsx'
import WaveformSeekBar from './WaveformSeekBar.jsx'
import TrackComments from './TrackComments.jsx'
import LyricsPanel from './LyricsPanel.jsx'
import PlaybackAlert from './PlaybackAlert.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import useTrackLyrics from '../../hooks/useTrackLyrics.js'

const repeatLabels = { off: 'Bật lặp lại', all: 'Lặp lại danh sách', one: 'Lặp lại một bài' }

export default function FullScreenPlayer({ isOpen, inert, tracks = [], onSelectTrack, onClose, player, playlistContext, liked, onToggleLike, onOpenQueue, queueOpen, onAddToPlaylist, onAddToQueue, onShare }) {
  const [panel, setPanel] = useState('lyrics')
  const panelRef = useRef(null)
  const { track, isPlaying, elapsed, duration, shuffle, repeatMode, volume, muted, status, error, isBuffering } = player
  const playIcon = isBuffering ? 'loading' : isPlaying ? 'pause' : 'play'
  useLayoutEffect(() => {
    if (!isOpen) return undefined
    // The native dialog enters the top layer before this scroll reset runs.
    const frame = requestAnimationFrame(() => { panelRef.current.scrollTop = 0 })
    return () => cancelAnimationFrame(frame)
  }, [isOpen, track.id])
  // Catalog songs load lyrics only while the lyrics tab of the open player is shown (T031).
  const lyrics = useTrackLyrics(track, { enabled: isOpen && panel === 'lyrics' })

  return (
    <div ref={panelRef} data-aura-pan inert={inert ? '' : undefined} className="fullscreen-player scrollbar-thin">
      <div data-aura-pan className="now-playing-shell relative mx-auto flex min-h-full w-full max-w-[1140px] flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4">
          <AuraIconButton data-player-close icon="minimize" size={24} onClick={onClose} label="Thu nhỏ trình phát" title="Thu nhỏ (Esc)" className="player-icon-button -ml-2" />
          <div className="flex min-w-0 items-center justify-center gap-2 text-[13px] font-medium tracking-wide text-white/75"><AuraIcon name="audio" size={16} /><span className="truncate"><ArtistCredits track={track} onNavigate={onClose} /></span></div>
          <AuraIconButton icon="heart" size={24} onClick={onToggleLike} label={liked ? 'Bỏ thích bài đang phát' : 'Thích bài đang phát'} aria-pressed={liked} className="player-icon-button -mr-2" />
        </header>

        <div className="now-playing-layout">
          <div className="now-playing-record-section min-w-0">
            <RecordDeck track={track} isOpen={isOpen} isPlaying={isPlaying} />
            <div className="now-playing-metadata text-center">
              <h1 id="now-playing-title" className="text-2xl font-semibold tracking-[-0.025em] drop-shadow-sm sm:text-[28px] lg:text-[34px]">{track.title}</h1>
              <p className="mt-1.5 text-[15px] font-normal tracking-wide text-white/70">{track.artist}</p>
              {playlistContext && <p className="mt-1 text-xs text-white/60">Đang phát từ {playlistContext}</p>}
            </div>
          </div>

          <div className="now-playing-details flex min-w-0 flex-col">
            <div className="now-playing-tabs flex justify-center gap-1.5" role="tablist" aria-label="Nội dung bên cạnh trình phát">
              <button id="now-playing-tab-lyrics" type="button" role="tab" aria-controls="now-playing-panel" aria-selected={panel === 'lyrics'} onClick={() => setPanel('lyrics')} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${panel === 'lyrics' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'}`}><AuraIcon name="lyrics" size={14} /> Lời bài hát</button>
              <button id="now-playing-tab-comments" type="button" role="tab" aria-controls="now-playing-panel" aria-selected={panel === 'comments'} onClick={() => setPanel('comments')} className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition ${panel === 'comments' ? 'bg-white/20 text-white' : 'text-white/60 hover:text-white'}`}><AuraIcon name="comments" size={14} /> Bình luận</button>
            </div>
            <div id="now-playing-panel" className="now-playing-panel" role="tabpanel" aria-labelledby={`now-playing-tab-${panel}`}>
              {panel === 'lyrics' ? (
                <LyricsPanel
                  track={{ ...track, lyrics: lyrics.synced, plainLyrics: lyrics.plain }}
                  status={lyrics.status}
                  onRetry={lyrics.retry}
                  elapsed={elapsed}
                  onSeekLine={player.playFrom}
                  active={isOpen}
                  isPlaying={isPlaying}
                  readPosition={player.readPosition}
                  subscribePosition={player.subscribePosition}
                />
              ) : (
                <TrackComments track={track} active={isOpen} onNavigateAway={onClose} />
              )}
            </div>

            <div className="now-playing-controls rounded-[20px] border border-white/[0.12] bg-white/[0.12] px-[18px] pb-[14px] pt-[14px] shadow-[inset_0_1px_1px_rgba(255,255,255,0.06),0_12px_40px_rgba(10,25,40,0.06)] backdrop-blur-2xl">
              <div className="mb-3 flex items-center justify-between">
                <AuraIconButton icon="shuffle" onClick={player.toggleShuffle} label="Phát ngẫu nhiên" aria-pressed={shuffle} className="player-icon-button aura-player-toggle" />
                <AuraIconButton icon="previous" size={22} onClick={player.previousTrack} label="Bài trước" className="player-icon-button" />
                <AuraIconButton icon={playIcon} size={24} variant="primary" onClick={player.togglePlayback} label={isPlaying ? 'Tạm dừng' : 'Phát'}
                  aria-busy={isBuffering || undefined} className="grid h-[54px] w-[54px] place-items-center rounded-[15px] transition hover:scale-105 active:scale-95" />
                <AuraIconButton icon="next" size={22} onClick={player.nextTrack} label="Bài tiếp theo" className="player-icon-button" />
                <AuraIconButton icon={repeatMode === 'one' ? 'repeatOne' : 'repeat'} onClick={player.cycleRepeat} label={repeatLabels[repeatMode]}
                  aria-pressed={repeatMode !== 'off'} className="player-icon-button aura-player-toggle" />
              </div>
              {status === 'error' && <div className="mb-3"><PlaybackAlert message={error} onRetry={player.retry} onSkip={player.nextTrack} /></div>}
              <WaveformSeekBar track={track} elapsed={elapsed} duration={duration} buffering={isBuffering} onSeek={player.seek} />
              <div className="now-playing-actions mt-3 flex items-center justify-between gap-2 border-t border-white/10 pt-3">
                <div className="flex items-center gap-1">
                  <AuraIconButton icon="playlistAdd" size={18} onClick={() => onAddToPlaylist(track)} label="Thêm vào playlist" title="Thêm vào playlist" className="player-icon-button h-9 w-9" />
                  <AuraIconButton icon="queueAdd" size={18} onClick={() => onAddToQueue(track)} label="Thêm vào danh sách chờ" title="Thêm vào danh sách chờ" className="player-icon-button h-9 w-9" />
                  <AuraIconButton icon="queue" size={18} onClick={onOpenQueue} aria-expanded={queueOpen} aria-controls="playback-queue" label="Xem danh sách chờ" title="Danh sách chờ" className="player-icon-button h-9 w-9 aria-expanded:bg-white/20" />
                  <AuraIconButton icon="share" size={18} onClick={() => onShare(track)} label="Chia sẻ bài hát" title="Chia sẻ" className="player-icon-button h-9 w-9" />
                </div>
                <div className="flex min-w-0 items-center gap-2">
                  <AuraIconButton icon={muted || volume === 0 ? 'mute' : 'volume'} size={18} onClick={() => player.setMuted(!muted)} label={muted ? 'Bật tiếng' : 'Tắt tiếng'} aria-pressed={muted} className="player-icon-button h-9 w-9" />
                  <input aria-label="Âm lượng" type="range" min="0" max="100" value={muted ? 0 : volume} onChange={(event) => { player.setVolume(Number(event.target.value)); if (muted) player.setMuted(false) }} className="h-1 w-[clamp(2.25rem,16vw,5rem)] cursor-pointer accent-white" />
                </div>
              </div>
            </div>
            <p className="mt-4 hidden text-center text-[10px] tracking-wide text-white/30 lg:block">AuraTune · Phát trực tuyến</p>
          </div>
        </div>
        {isOpen && <AlbumSongs track={track} tracks={tracks} onSelect={onSelectTrack} />}
      </div>
    </div>
  )
}
