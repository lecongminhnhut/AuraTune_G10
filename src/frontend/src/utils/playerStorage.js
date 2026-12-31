import { getDurationSeconds } from './playback.js'

// Lưu và khôi phục trạng thái trình phát trong localStorage (045-FR-012, 051-FR-011).
// Trạng thái tự phát chỉ dành cho lần tải lại trong cùng tab.
const RESUME_KEY = 'auratune:resume-on-reload'

export function saveReloadIntent(state, audio) {
  try {
    if (!state.isPlaying || !state.track.id || !audio) {
      window.sessionStorage.removeItem(RESUME_KEY)
      return
    }
    window.sessionStorage.setItem(RESUME_KEY, JSON.stringify({
      trackId: state.track.id, elapsed: state.elapsed,
    }))
  } catch { /* Trình duyệt có thể chặn sessionStorage. */ }
}

export function takeReloadIntent() {
  try {
    const raw = window.sessionStorage.getItem(RESUME_KEY)
    window.sessionStorage.removeItem(RESUME_KEY)
    if (window.performance.getEntriesByType('navigation')[0]?.type !== 'reload') return null
    return JSON.parse(raw)
  } catch { return null }
}

// 042-FR-010: âm lượng và tắt tiếng giữ theo tab, nên F5 lúc đang phát hay tạm dừng đều nghe như cũ.
const VOLUME_KEY = 'auratune:volume'
export const DEFAULT_VOLUME = 68

export function saveVolume(volume, muted) {
  try {
    window.sessionStorage.setItem(VOLUME_KEY, JSON.stringify({ volume, muted }))
  } catch { /* Trình duyệt có thể chặn sessionStorage. */ }
}

export function loadVolume() {
  try {
    const saved = JSON.parse(window.sessionStorage.getItem(VOLUME_KEY))
    if (Number.isInteger(saved?.volume) && saved.volume >= 0 && saved.volume <= 100) {
      return { volume: saved.volume, muted: saved.muted === true }
    }
  } catch { /* Dữ liệu hỏng hoặc bị chặn: dùng mức mặc định. */ }
  return { volume: DEFAULT_VOLUME, muted: false }
}

export const PLAYER_STORAGE_KEY = 'auratune:player'
const VERSION = 2

export function browserStorage() {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

// Shuffle và lặp không được lưu: sau F5 cả hai về tắt (043).
export function savePlayerSnapshot(storage, state) {
  if (!storage) return
  const snapshot = {
    v: VERSION,
    trackId: state.track.id,
    defaultQueue: Boolean(state.defaultQueue),
    queueLists: state.queue.map((track) => track.listId ?? null),
    queueIds: state.queue.map((track) => track.id),
    queueOccurrences: state.queue.map(track => track.occurrenceId ?? null),
    currentOccurrenceId: state.currentOccurrenceId ?? null,
    playlistId: state.playlistId ?? null,
    elapsed: Math.floor(state.elapsed),
    pinnedNextIds: state.pinnedNextIds ?? [],
  }
  try {
    storage.setItem(PLAYER_STORAGE_KEY, JSON.stringify(snapshot))
  } catch {
    // Bộ nhớ đầy hoặc trình duyệt chặn lưu trữ: trình phát vẫn hoạt động, chỉ không khôi phục được.
  }
}

export function loadPlayerSnapshot(storage, { findTrack, isPlayable = () => true }) {
  let snapshot
  try {
    snapshot = JSON.parse(storage?.getItem(PLAYER_STORAGE_KEY) ?? 'null')
  } catch {
    return null
  }
  if (!snapshot || ![1, VERSION].includes(snapshot.v) || typeof snapshot.trackId !== 'string') return null

  const track = findTrack(snapshot.trackId)
  if (!track || !isPlayable(track.id)) return null

  // Written before the lists were kept per song: the whole queue came from the playlist that was playing.
  const listOf = (index) => [Array.isArray(snapshot.queueLists) ? snapshot.queueLists[index] : snapshot.playlistId].find((id) => typeof id === 'string') ?? null
  const seen = new Set()
  const queue = (Array.isArray(snapshot.queueIds) ? snapshot.queueIds : []).flatMap((id, index) => {
    const item = typeof id === 'string' ? findTrack(id) : null
    if (!item || !isPlayable(id)) return []
    const saved = snapshot.v === VERSION && Array.isArray(snapshot.queueOccurrences) ? snapshot.queueOccurrences[index] : null
    let occurrenceId = typeof saved === 'string' && saved && !seen.has(saved) ? saved : 'restored-' + index
    while (seen.has(occurrenceId)) occurrenceId += '-'
    seen.add(occurrenceId)
    return [{ ...item, occurrenceId, listId: listOf(index) }]
  })
  if (!queue.some(item => item.id === track.id)) {
    let occurrenceId = 'restored-active'
    while (seen.has(occurrenceId)) occurrenceId += '-'
    queue.unshift({ ...track, occurrenceId })
  }
  const active = queue.find(item => item.id === track.id && item.occurrenceId === snapshot.currentOccurrenceId)
    ?? queue.find(item => item.id === track.id)

  const ids = new Set(queue.map((item) => item.id))
  const duration = getDurationSeconds(track.duration)
  const elapsed = Number.isFinite(snapshot.elapsed) ? Math.max(0, Math.min(snapshot.elapsed, Math.max(0, duration - 1))) : 0

  return {
    track: active,
    defaultQueue: snapshot.defaultQueue === true,
    queue,
    currentOccurrenceId: active.occurrenceId,
    playlistId: typeof snapshot.playlistId === 'string' ? snapshot.playlistId : null,
    elapsed,
    pinnedNextIds: Array.isArray(snapshot.pinnedNextIds) ? snapshot.pinnedNextIds.filter((id) => ids.has(id) && id !== track.id) : [],
  }
}
