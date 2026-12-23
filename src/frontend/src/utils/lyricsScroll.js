// Feature 044 — tự cuộn lời bài hát. Hàm thuần để kiểm thử không cần trình duyệt.

// Người nghe tự cuộn hoặc chạm vào khung lời thì tạm ngưng tự cuộn trong khoảng này;
// hết thời gian, lần đổi dòng kế tiếp sẽ đưa dòng đang hát về giữa khung như cũ.
export const AUTO_SCROLL_PAUSE_MS = 3500

// Vị trí scrollTop để tâm của dòng nằm giữa khung, giới hạn trong vùng cuộn được.
export function centeredScrollTop({ containerHeight, scrollHeight, lineTop, lineHeight }) {
  const maxScroll = Math.max(0, scrollHeight - containerHeight)
  const target = Math.round(lineTop + lineHeight / 2 - containerHeight / 2)
  return Math.min(maxScroll, Math.max(0, target))
}

export function createAutoScrollGate({ pauseMs = AUTO_SCROLL_PAUSE_MS, now = () => Date.now() } = {}) {
  let pausedUntil = 0
  return {
    pause() { pausedUntil = now() + pauseMs },
    resume() { pausedUntil = 0 },
    isPaused() { return now() < pausedUntil },
  }
}

// Phím làm khung lời cuộn khi đang được chọn.
export const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'])
