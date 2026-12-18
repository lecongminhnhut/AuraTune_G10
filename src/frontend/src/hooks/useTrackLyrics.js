import { useCallback, useEffect, useMemo, useState } from 'react'
import { fetchSongLyrics, isCatalogSongId } from '../services/songApi.js'
import { parseLrc } from '../utils/lrc.js'

// The HTTP cache revalidates the catalog response each time the lyrics panel opens.

// Lời có mốc thời gian còn ở dạng văn bản LRC ("[00:12.50] lời") được đọc ngay tại trình duyệt;
// văn bản không có mốc nào được giữ nguyên làm lời thường.
export const normalizeLyrics = ({ synced, plain }) => {
  if (Array.isArray(synced) && synced.length) return { synced, plain: null }
  const text = typeof plain === 'string' && plain.trim() ? plain : null
  const parsed = text ? parseLrc(text) : []
  return parsed.length ? { synced: parsed, plain: null } : { synced: [], plain: text }
}

export const localLyricsOf = (track) => {
  const lrcText = typeof track?.lyrics === 'string' ? track.lyrics : null
  const synced = Array.isArray(track?.lyrics) && track.lyrics.length ? track.lyrics : null
  const plain = typeof track?.plainLyrics === 'string' && track.plainLyrics.trim() ? track.plainLyrics : lrcText
  const lyrics = normalizeLyrics({ synced, plain })
  return lyrics.synced.length || lyrics.plain ? lyrics : null
}

// Returns { status: 'ready' | 'loading' | 'error', synced, plain, retry }.
export function useTrackLyrics(track, { enabled = true, load = fetchSongLyrics } = {}) {
  const songId = track?.id != null ? String(track.id) : ''
  const remote = isCatalogSongId(songId)
  // Giữ nguyên mảng dòng giữa các lần render để khung lời không tưởng là đã đổi bài.
  const local = useMemo(() => (remote ? null : localLyricsOf(track)), [remote, track?.lyrics, track?.plainLyrics])
  const [state, setState] = useState({ songId: '', status: 'idle', lyrics: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!remote || !enabled) return undefined
    const controller = new AbortController()
    setState({ songId, status: 'loading', lyrics: null })
    load(songId, { signal: controller.signal })
      .then((response) => {
        if (!controller.signal.aborted) setState({ songId, status: 'ready', lyrics: normalizeLyrics(response ?? {}) })
      })
      .catch((error) => {
        if (!controller.signal.aborted && error?.name !== 'AbortError') setState({ songId, status: 'error', lyrics: null })
      })
    return () => controller.abort()
  }, [remote, enabled, songId, attempt, load])

  const retry = useCallback(() => setAttempt((value) => value + 1), [])

  if (local) return { status: 'ready', synced: local.synced, plain: local.plain, retry }
  if (!remote) return { status: 'ready', synced: [], plain: null, retry }
  const current = state.songId === songId ? state : { status: 'loading', lyrics: null }
  if (current.lyrics) return { status: 'ready', synced: current.lyrics.synced, plain: current.lyrics.plain, retry }
  return { status: current.status === 'error' ? 'error' : 'loading', synced: [], plain: null, retry }
}

export default useTrackLyrics
