import { useCallback, useEffect, useState } from 'react'
import { fetchSongLyrics, isCatalogSongId } from '../services/songApi.js'

// The HTTP cache revalidates the catalog response each time the lyrics panel opens.

export const localLyricsOf = (track) => {
  const synced = Array.isArray(track?.lyrics) && track.lyrics.length ? track.lyrics : null
  const plain = typeof track?.plainLyrics === 'string' && track.plainLyrics.trim() ? track.plainLyrics : null
  return synced || plain ? { synced: synced ?? [], plain } : null
}

// Returns { status: 'ready' | 'loading' | 'error', synced, plain, retry }.
export function useTrackLyrics(track, { enabled = true, load = fetchSongLyrics } = {}) {
  const songId = track?.id != null ? String(track.id) : ''
  const remote = isCatalogSongId(songId)
  const local = remote ? null : localLyricsOf(track)
  const [state, setState] = useState({ songId: '', status: 'idle', lyrics: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!remote || !enabled) return undefined
    const controller = new AbortController()
    setState({ songId, status: 'loading', lyrics: null })
    load(songId, { signal: controller.signal })
      .then((lyrics) => {
        if (!controller.signal.aborted) setState({ songId, status: 'ready', lyrics })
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
