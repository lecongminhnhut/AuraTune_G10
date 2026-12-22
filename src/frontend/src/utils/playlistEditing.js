// Group 060 playlist editing helpers shared by the playlist page and the store.
// Pure functions so ordering, rollback and duplicate handling can be tested without a browser.

export const DUPLICATE_SONG_MESSAGE = 'Bài hát đã có trong playlist.'
export const REORDER_FAILED_MESSAGE = 'Không lưu được thứ tự mới. Đã khôi phục thứ tự cũ.'
export const REORDER_CONFLICT_MESSAGE = 'Playlist vừa được thay đổi ở nơi khác. Đã khôi phục và tải lại thứ tự mới nhất.'

// Moves the item at `from` to `to` and returns a new array; out-of-range moves return the input.
export function moveItem(items, from, to) {
  if (!Array.isArray(items) || from === to || from < 0 || to < 0 || from >= items.length || to >= items.length) return items
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

// Applies a new order of the visible tracks to the full member list; hidden members keep their
// slots (same rule as the backend). Returns null when the visible order names an unknown id.
export function mergeVisibleOrder(memberIds, visibleOrder) {
  const members = (memberIds ?? []).map(String)
  const requested = (visibleOrder ?? []).map(String)
  const memberSet = new Set(members)
  if (new Set(requested).size !== requested.length || requested.some((id) => !memberSet.has(id))) return null
  const moving = new Set(requested)
  let next = 0
  return members.map((id) => (moving.has(id) ? requested[next++] : id))
}

// Optimistic reorder: shows `next` at once, saves it, and puts `previous` back when saving fails.
export async function persistReorder({ previous, next, apply, save, onError }) {
  apply(next)
  try {
    await save(next)
    return true
  } catch (error) {
    apply(previous)
    onError?.(error)
    return false
  }
}

// Joins repeated calls for the same key while the first one is still running, so a double
// click on "Thêm" or "Lưu" sends one request.
export function createPendingGuard() {
  const pending = new Map()
  return {
    run(key, task) {
      if (pending.has(key)) return pending.get(key)
      const promise = Promise.resolve().then(task).finally(() => pending.delete(key))
      pending.set(key, promise)
      return promise
    },
    isPending: (key) => pending.has(key),
  }
}

// One key per playlist form submission (see backend createPlaylist `requestKey`).
export function newRequestKey(prefix = 'create') {
  const random = globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
  return `${prefix}-${random}`.replace(/[^A-Za-z0-9:_-]/g, '').slice(0, 120)
}

// Request keys for one form. A key stands for one save, so the same content keeps its key on every
// retry (the server returns the playlist it already stored), and edited content gets a new key
// (otherwise the server would answer with the first version and the edit would be lost).
export function createRequestKeys(prefix = 'create') {
  const keys = new Map()
  return (content) => {
    const signature = JSON.stringify(content)
    if (!keys.has(signature)) keys.set(signature, newRequestKey(prefix))
    return keys.get(signature)
  }
}

// A failure whose outcome is unknown: no HTTP answer (connection dropped, response lost), a
// timeout or a server error. The write may have happened, so it must never be undone blindly.
export const isUncertainFailure = (error) => error?.name !== 'AbortError' && (error?.status === undefined || error.status === 408 || error.status >= 500)

export const SAVE_UNCERTAIN_MESSAGE = 'Chưa xác nhận được playlist đã lưu đủ bài hát. Hãy kiểm tra thư viện hoặc bấm lưu lại; playlist sẽ không bị tạo trùng.'

// POST /playlists with { requestKey, songIds } is one idempotent operation on the server, so the
// client never rolls a save back. When the outcome is unknown it sends the same request once
// more: the server returns the playlist it stored, or stores it now if the first try did not.
export async function saveNewPlaylist(create, body, { retries = 1 } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await create(body)
    } catch (error) {
      if (attempt >= retries || !isUncertainFailure(error)) throw error
    }
  }
}

// Result of POST /playlists/:id/songs: { added, duplicates }.
export function describeAddResult(result) {
  if (result?.added > 0) return 'added'
  if (result?.duplicates > 0) return 'duplicate'
  return 'none'
}

const normalize = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '')
const artistOf = (track) => (track?.artistId ? `id:${track.artistId}` : track?.artist ? `name:${normalize(track.artist)}` : '')

// Same rule as the backend suggestions (artist match, then genre match, then popularity) for
// sessions that use the local demo catalog.
export function rankLocalSuggestions(playlistTracks, catalog, { limit = 10 } = {}) {
  const members = new Set((playlistTracks ?? []).map((track) => String(track.id)))
  const count = (keyOf) => (playlistTracks ?? []).reduce((map, track) => {
    const key = keyOf(track)
    if (key) map.set(key, (map.get(key) ?? 0) + 1)
    return map
  }, new Map())
  const artists = count(artistOf)
  const genres = count((track) => normalize(track.genre))
  const seen = new Set()
  return (catalog ?? [])
    .filter((track) => {
      const id = String(track.id)
      if (members.has(id) || seen.has(id)) return false
      seen.add(id)
      return true
    })
    .map((track) => {
      const artistMatches = artists.get(artistOf(track)) ?? 0
      const genreMatches = genres.get(normalize(track.genre)) ?? 0
      return { track, score: artistMatches * 3 + genreMatches * 2, reason: artistMatches ? 'artist' : genreMatches ? 'genre' : 'popular' }
    })
    .sort((a, b) => b.score - a.score || (b.track.playCount ?? 0) - (a.track.playCount ?? 0) || String(a.track.id).localeCompare(String(b.track.id), undefined, { numeric: true }))
    .slice(0, limit)
    .map(({ track, reason }) => ({ ...track, reason }))
}

export const SUGGESTION_REASON_LABELS = {
  artist: 'Cùng nghệ sĩ',
  genre: 'Cùng thể loại',
  popular: 'Đang được nghe nhiều',
}
