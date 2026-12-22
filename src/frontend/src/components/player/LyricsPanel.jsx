import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { Loader2, RotateCw } from 'lucide-react'
import { formatTime } from '../../utils/playback.js'
import { centeredScrollTop, createAutoScrollGate, SCROLL_KEYS } from '../../utils/lyricsScroll.js'
import useSyncedLyrics from '../../hooks/useSyncedLyrics.js'

// Feature 044 — Lời bài hát trong trình phát toàn màn hình.
// - Lời có mốc thời gian: toàn bộ bài hiện thành danh sách cuộn; dòng đang hát được nhấn mạnh và
//   luôn được đưa về giữa khung, dòng đã qua và sắp tới mờ hơn; chạm một dòng để tua tới đó và phát
//   tiếp (FR-002..005, FR-012). Người nghe tự cuộn thì tạm ngưng tự cuộn vài giây.
// - Chỉ có lời thường: hiển thị nguyên văn, không nhấn mạnh (FR-006).
// - Không có lời: báo chưa có lời (hoặc nhạc không lời khi catalog xác nhận), nhạc vẫn phát (FR-007, FR-008).
// - Catalog songs load their lyrics from the backend (T031): `status` is 'loading' or 'error' meanwhile.
export default function LyricsPanel({ track, elapsed, onSeekLine, status = 'ready', onRetry, active = true, isPlaying = false, readPosition, subscribePosition }) {
  const synced = Array.isArray(track.lyrics) && track.lyrics.length ? track.lyrics : null
  const plain = !synced && typeof track.plainLyrics === 'string' && track.plainLyrics.trim() ? track.plainLyrics.trim() : null

  if (status === 'loading') {
    return (
      <div className="now-playing-lyrics text-center" role="status">
        <p className="inline-flex items-center gap-2 text-[14px] text-white/60"><Loader2 size={15} className="animate-spin" aria-hidden="true" /> Đang tải lời bài hát…</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="now-playing-lyrics text-center" role="alert">
        <p className="text-[15px] font-semibold text-white/80">Không tải được lời bài hát.</p>
        <p className="mt-1 text-[13px] text-white/50">Nhạc vẫn tiếp tục phát.</p>
        {onRetry && <button type="button" onClick={onRetry} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white transition hover:bg-white/25"><RotateCw size={12} aria-hidden="true" /> Thử lại</button>}
      </div>
    )
  }

  if (synced) {
    return (
      <SyncedLyrics
        lines={synced}
        elapsed={elapsed}
        onSeekLine={onSeekLine}
        active={active}
        isPlaying={isPlaying}
        readPosition={readPosition}
        subscribePosition={subscribePosition}
      />
    )
  }

  if (plain) {
    return (
      <div tabIndex={0} aria-label="Lời bài hát" className="now-playing-lyrics max-h-[34vh] overflow-y-auto whitespace-pre-line rounded-lg text-center text-[15px] leading-7 text-white/75 scrollbar-thin focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50 lg:max-h-[46vh] lg:text-[16px]">
        {plain}
      </div>
    )
  }

  // Empty lyrics data only means no lyrics are stored yet; call it instrumental only when the catalog says so.
  const instrumental = track.instrumental === true || track.filterEvidence?.instrumental === true
  return (
    <div className="now-playing-lyrics text-center" role="status">
      <p className="mx-auto max-w-[360px] text-[19px] font-semibold leading-[1.35] tracking-[-0.02em] text-white/85 lg:text-[22px]">
        {instrumental ? 'Đây là bài hát không lời.' : 'Bài hát này chưa có lời.'}
      </p>
      <p className="mt-2.5 text-[14px] leading-6 text-white/45">
        {instrumental ? 'Cứ thả mình theo giai điệu nhé.' : 'Nhạc vẫn tiếp tục phát.'}
      </p>
    </div>
  )
}

const prefersReducedMotion = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function SyncedLyrics({ lines, elapsed, onSeekLine, active, isPlaying, readPosition, subscribePosition }) {
  const activeIndex = useSyncedLyrics(lines, { enabled: active, isPlaying, elapsed, readPosition, subscribePosition })
  const containerRef = useRef(null)
  const lineRefs = useRef([])
  const gateRef = useRef(null)
  gateRef.current ??= createAutoScrollGate()
  const shownRef = useRef({ lines: null, active: false })

  const scrollToLine = useCallback((index, behavior) => {
    const container = containerRef.current
    const line = lineRefs.current[Math.max(0, index)]
    if (!container || !line) return
    const top = centeredScrollTop({
      containerHeight: container.clientHeight,
      scrollHeight: container.scrollHeight,
      lineTop: line.offsetTop,
      lineHeight: line.offsetHeight,
    })
    if (typeof container.scrollTo === 'function') container.scrollTo({ top, behavior })
    else container.scrollTop = top
  }, [])

  // Đưa dòng đang hát về giữa khung mỗi khi đổi dòng, trừ khi người nghe đang tự xem lời.
  // Lần đầu panel hiện ra hoặc khi đổi bài thì nhảy thẳng tới dòng đó, không cuộn mượt.
  useLayoutEffect(() => {
    if (!active) {
      shownRef.current = { lines, active: false }
      return
    }
    const jump = shownRef.current.lines !== lines || !shownRef.current.active
    shownRef.current = { lines, active: true }
    if (jump) gateRef.current.resume()
    else if (gateRef.current.isPaused()) return
    scrollToLine(activeIndex, jump || prefersReducedMotion() ? 'auto' : 'smooth')
  }, [activeIndex, active, lines, scrollToLine])

  // Xoay màn hình hoặc đổi cỡ cửa sổ làm cỡ chữ và chiều cao khung thay đổi: căn lại dòng đang hát.
  const activeIndexRef = useRef(activeIndex)
  activeIndexRef.current = activeIndex
  useEffect(() => {
    const container = containerRef.current
    if (!active || !container || typeof ResizeObserver !== 'function') return undefined
    const observer = new ResizeObserver(() => {
      if (!gateRef.current.isPaused()) scrollToLine(activeIndexRef.current, 'auto')
    })
    observer.observe(container)
    return () => observer.disconnect()
  }, [active, scrollToLine])

  const pauseAutoScroll = () => gateRef.current.pause()
  const onPointerDown = (event) => {
    // Kéo thanh cuộn hoặc chạm vào khoảng trống; chạm vào một dòng là để tua, không tính.
    if (!event.target.closest?.('[data-lyric-line]')) pauseAutoScroll()
  }
  const onKeyDown = (event) => { if (SCROLL_KEYS.has(event.key)) pauseAutoScroll() }

  const seekTo = (index) => {
    gateRef.current.resume()
    onSeekLine(lines[index].time)
    scrollToLine(index, prefersReducedMotion() ? 'auto' : 'smooth')
  }

  return (
    <div className="now-playing-lyrics">
      <div
        ref={containerRef}
        role="group"
        aria-label="Lời bài hát"
        className="synced-lyrics relative overflow-y-auto overflow-x-hidden overscroll-contain"
        onWheel={pauseAutoScroll}
        onTouchMove={pauseAutoScroll}
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
      >
        <div aria-hidden="true" className="synced-lyrics-spacer" />
        {lines.map((line, index) => {
          const state = index === activeIndex ? 'current' : index < activeIndex ? 'past' : 'upcoming'
          return (
            <button
              key={`${line.time}-${index}`}
              ref={(node) => { lineRefs.current[index] = node }}
              type="button"
              data-lyric-line=""
              data-state={state}
              onClick={() => seekTo(index)}
              aria-current={state === 'current' ? 'true' : undefined}
              title={`Phát từ ${formatTime(line.time)}`}
              className="synced-lyrics-line"
            >
              {line.text}
            </button>
          )
        })}
        <div aria-hidden="true" className="synced-lyrics-spacer" />
      </div>
    </div>
  )
}
