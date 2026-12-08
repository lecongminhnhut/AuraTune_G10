// Hàng chờ (Group 050): các hàm thuần, không phụ thuộc React hay phần tử <audio>.
//
// Mảng `queue` của trình phát có dạng [bài đã phát..., bài đang phát, bài tiếp theo...].
// Bảng hàng chờ chỉ hiển thị bài đang phát và các bài tiếp theo, nên giới hạn 50 bài
// (051-FR-013, 052-FR-012) được tính trên phần này. Các bài đã phát không hiển thị;
// khi mảng dài quá 50, chúng bị bỏ trước (bài cũ nhất trước) để nhường chỗ.

export const MAX_QUEUE_ITEMS = 50

export const currentIndexOf = (queue, currentId) => queue.findIndex((track) => track.id === currentId)

export const upcomingOf = (queue, currentId) => queue.slice(currentIndexOf(queue, currentId) + 1)

// Số bài người nghe thấy trong bảng: bài đang phát + các bài tiếp theo.
export const visibleCount = (queue, currentId) => {
  const index = currentIndexOf(queue, currentId)
  return index < 0 ? queue.length : queue.length - index
}

export const freeSlots = (queue, currentId, max = MAX_QUEUE_ITEMS) => Math.max(0, max - visibleCount(queue, currentId))

// Giữ tối đa `max` bài: bỏ bài đã phát trước, rồi mới cắt cuối danh sách.
export const fitQueue = (queue, currentId, max = MAX_QUEUE_ITEMS) => fitQueueFromIndex(queue, currentIndexOf(queue, currentId), max)

export function fitQueueFromIndex(queue, index, max = MAX_QUEUE_ITEMS) {
  if (queue.length <= max) return queue
  const dropPlayed = Math.min(Math.max(index, 0), queue.length - max)
  return queue.slice(dropPlayed, dropPlayed + max)
}

// Bỏ bài trùng mã, giữ lần xuất hiện đầu tiên.
export function uniqueTracks(tracks) {
  const seen = new Set()
  return tracks.filter((track) => track?.id && !seen.has(track.id) && seen.add(track.id))
}

// Đặt một danh sách làm hàng chờ khi bắt đầu phát từ bài `startId` (051-FR-004).
export const startQueue = (tracks, startId, max = MAX_QUEUE_ITEMS) => fitQueue(uniqueTracks(tracks), startId, max)

// Thêm một bài vào cuối hàng chờ (052-FR-001..005, FR-012).
// Kết quả: 'added' | 'playing' (bài đang phát) | 'duplicate' (đã có trong phần tiếp theo) | 'full'.
export function addTrack(queue, currentId, track, max = MAX_QUEUE_ITEMS) {
  if (track.id === currentId) return { status: 'playing', queue }
  if (upcomingOf(queue, currentId).some((item) => item.id === track.id)) return { status: 'duplicate', queue }
  if (!freeSlots(queue, currentId, max)) return { status: 'full', queue }
  // Bài đã phát được thêm lại thì chuyển xuống cuối (052-FR-005).
  return { status: 'added', queue: fitQueue([...queue.filter((item) => item.id !== track.id), track], currentId, max) }
}

// Thêm nhiều bài cùng lúc (052-FR-007): chỉ thêm bài mới và chỉ trong số chỗ còn trống.
// `skipped`: bài đang phát hoặc đã có trong phần tiếp theo; `overflow`: bài mới không còn chỗ.
export function addTracks(queue, currentId, tracks, max = MAX_QUEUE_ITEMS) {
  const upcomingIds = new Set(upcomingOf(queue, currentId).map((item) => item.id))
  const candidates = uniqueTracks(tracks)
  const fresh = candidates.filter((track) => track.id !== currentId && !upcomingIds.has(track.id))
  const accepted = fresh.slice(0, freeSlots(queue, currentId, max))
  const result = { added: accepted.length, skipped: candidates.length - fresh.length, overflow: fresh.length - accepted.length }
  if (!accepted.length) return { ...result, queue }
  const ids = new Set(accepted.map((track) => track.id))
  return { ...result, queue: fitQueue([...queue.filter((item) => !ids.has(item.id)), ...accepted], currentId, max) }
}

// "Phát tiếp theo" (054-FR-002..007): đặt bài ngay sau bài đang phát, không tạo bản trùng,
// giữ thứ tự các bài khác; lựa chọn mới nhất đứng đầu. `pinnedNextIds` giúp chế độ ngẫu nhiên
// vẫn phát bài này kế tiếp (054-FR-009).
// Kết quả: 'queued' | 'playing' | 'full'.
export function playNextTrack(queue, currentId, pinnedNextIds, track, max = MAX_QUEUE_ITEMS) {
  if (track.id === currentId) return { status: 'playing', queue, pinnedNextIds }
  const alreadyUpcoming = upcomingOf(queue, currentId).some((item) => item.id === track.id)
  if (!alreadyUpcoming && !freeSlots(queue, currentId, max)) return { status: 'full', queue, pinnedNextIds }
  const rest = queue.filter((item) => item.id !== track.id)
  rest.splice(currentIndexOf(rest, currentId) + 1, 0, track)
  return {
    status: 'queued',
    queue: fitQueue(rest, currentId, max),
    pinnedNextIds: [track.id, ...pinnedNextIds.filter((id) => id !== track.id)],
  }
}

// Xóa một bài tiếp theo (052-FR-008/009). Không xóa được bài đang phát: trả về null.
export function removeTrack(queue, currentId, pinnedNextIds, trackId) {
  if (trackId === currentId || !queue.some((item) => item.id === trackId)) return null
  return { queue: queue.filter((item) => item.id !== trackId), pinnedNextIds: pinnedNextIds.filter((id) => id !== trackId) }
}

// Đưa bài `trackId` tới vị trí `toIndex` trong phần tiếp theo (053-FR-001/002/005/006).
// Tìm bài theo mã nên vẫn đúng khi bài đang phát đổi trong lúc kéo. Trả về null nếu không đổi.
export function moveUpcoming(queue, currentId, trackId, toIndex) {
  const index = currentIndexOf(queue, currentId)
  const head = queue.slice(0, index + 1)
  const next = queue.slice(index + 1)
  const from = next.findIndex((item) => item.id === trackId)
  if (from < 0 || !Number.isInteger(toIndex) || toIndex < 0 || toIndex >= next.length || from === toIndex) return null
  const [moved] = next.splice(from, 1)
  next.splice(toIndex, 0, moved)
  return [...head, ...next]
}

// Xóa toàn bộ phần tiếp theo, giữ bài đang phát (051-FR-006).
export const clearUpcomingTracks = (queue, currentId) => queue.slice(0, currentIndexOf(queue, currentId) + 1)
