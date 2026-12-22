import { useCallback, useEffect, useRef, useState } from 'react'
import { findActiveLyricIndex } from '../utils/playback.js'

// Feature 044 — chỉ số dòng lời đang hát, đồng bộ theo vị trí thật của phần tử <audio>.
// - Khi đang phát: đọc vị trí mỗi khung hình (requestAnimationFrame) thay vì chờ `timeupdate`
//   (chỉ ~4 lần/giây) hay state.elapsed (mỗi giây), nên dòng sáng lên đúng lúc và không trễ dần.
// - Khi tua hoặc nạp bài mới (seeking/seeked/loadedmetadata): cập nhật ngay, kể cả lúc tạm dừng.
// - Chỉ render lại khi chỉ số dòng đổi, không phải mỗi khung hình.
// `readPosition`/`subscribePosition` lấy từ useAudioPlayer; thiếu chúng thì dùng `elapsed`.
export function useSyncedLyrics(lines, { enabled = true, isPlaying = false, elapsed = 0, readPosition, subscribePosition } = {}) {
  const linesRef = useRef(lines)
  linesRef.current = lines
  const readRef = useRef(null)
  readRef.current = typeof readPosition === 'function' ? readPosition : () => elapsed

  const [synced, setSynced] = useState(() => ({ lines, index: findActiveLyricIndex(lines, readRef.current()) }))

  const update = useCallback(() => {
    const current = linesRef.current
    const index = findActiveLyricIndex(current, readRef.current())
    setSynced((previous) => (previous.lines === current && previous.index === index ? previous : { lines: current, index }))
  }, [])

  // Lời mới, vị trí trong state đổi (tua khi tạm dừng, mỗi giây khi phát) hoặc panel vừa hiện.
  useEffect(() => { if (enabled) update() }, [enabled, lines, elapsed, update])

  useEffect(() => {
    if (!enabled || !isPlaying || typeof requestAnimationFrame !== 'function') return undefined
    let frame = requestAnimationFrame(function tick() {
      update()
      frame = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(frame)
  }, [enabled, isPlaying, update])

  useEffect(() => {
    if (!enabled || typeof subscribePosition !== 'function') return undefined
    return subscribePosition(update)
  }, [enabled, subscribePosition, update])

  // Ngay khi đổi bài, tính lại trong lần render này để không nhấn nhầm dòng của bài trước.
  return synced.lines === lines ? synced.index : findActiveLyricIndex(lines, readRef.current())
}

export default useSyncedLyrics
