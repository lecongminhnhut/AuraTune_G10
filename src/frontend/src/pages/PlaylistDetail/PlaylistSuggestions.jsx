import { useCallback, useEffect, useMemo, useState } from 'react'
import { Loader2, Plus } from '../../components/icons/index.jsx'
import TrackCover from '../../components/song/TrackCover.jsx'
import ArtistCredits from '../../components/song/ArtistCredits.jsx'
import { toCatalogTrack, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { playlistApi } from '../../services/playlistApi.js'
import { SUGGESTION_REASON_LABELS, rankLocalSuggestions } from '../../utils/playlistEditing.js'

export const SUGGESTION_LIMIT = 10

// "Gợi ý cho playlist này" (owner only): about ten catalog songs that are not in the playlist,
// ranked by the playlist's artists and genres, with popular songs as the fallback.
// Backend sessions read GET /playlists/:id/suggestions; local demo sessions rank the demo catalog.
export default function PlaylistSuggestions({ playlist, tracks, remote, onAdded }) {
  const store = useStore()
  const player = usePlayer()
  const [result, setResult] = useState({ status: remote ? 'loading' : 'ready', items: [] })
  const [reload, setReload] = useState(0)
  const [pending, setPending] = useState(() => new Set())
  const membership = (playlist.trackIds || []).join(',')

  useEffect(() => {
    if (!remote) return undefined
    const controller = new AbortController()
    setResult((current) => ({ ...current, status: current.items.length ? 'refreshing' : 'loading' }))
    playlistApi.suggestions(playlist.id, { limit: SUGGESTION_LIMIT, signal: controller.signal })
      .then((data) => {
        const items = (data?.items || []).map((song) => ({ ...toCatalogTrack(song), reason: song.reason })).filter((track) => track.id)
        store.rememberTracks(data?.items || [])
        setResult({ status: 'ready', items })
      })
      .catch((error) => { if (error.name !== 'AbortError') setResult({ status: 'error', items: [] }) })
    return () => controller.abort()
    // store.rememberTracks is stable; membership changes refresh the list.
  }, [remote, playlist.id, membership, reload]) // eslint-disable-line react-hooks/exhaustive-deps

  const localItems = useMemo(() => remote ? [] : rankLocalSuggestions(tracks, store.publicTracks.filter((track) => store.isPlayable(track.id)), { limit: SUGGESTION_LIMIT }),
    [remote, tracks, store])
  const items = remote ? result.items.filter((track) => !(playlist.trackIds || []).includes(track.id)) : localItems

  const add = useCallback(async (track) => {
    if (pending.has(track.id)) return
    setPending((current) => new Set(current).add(track.id))
    try {
      const added = await store.addTrackToPlaylist(playlist.id, track.id)
      if (added) store.toast(`Đã thêm “${track.title}” vào ${playlist.title}.`)
      await onAdded?.()
      setReload((count) => count + 1)
    } finally {
      setPending((current) => { const next = new Set(current); next.delete(track.id); return next })
    }
  }, [pending, store, playlist.id, playlist.title, onAdded])

  return (
    <SuggestionList
      items={items}
      status={remote ? result.status : 'ready'}
      pendingIds={pending}
      onAdd={add}
      onPlay={(track) => player.playTrack(track, items, null)}
      onRetry={() => setReload((count) => count + 1)}
    />
  )
}

export function SuggestionList({ items, status, pendingIds = new Set(), onAdd, onPlay, onRetry }) {
  return (
    <section aria-labelledby="playlist-suggestions-title" className="mt-10 px-5 sm:px-8">
      <div className="flex items-end justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 id="playlist-suggestions-title" className="text-lg font-bold text-white">Gợi ý cho playlist này</h2>
          <p className="mt-0.5 text-xs text-zinc-500">Dựa trên nghệ sĩ và thể loại trong playlist của bạn.</p>
        </div>
        {status === 'refreshing' && <Loader2 size={15} className="animate-spin text-zinc-500" aria-label="Đang cập nhật gợi ý" />}
      </div>
      {status === 'loading' && <p role="status" className="py-6 text-center text-xs text-zinc-500">Đang tìm bài hát phù hợp…</p>}
      {status === 'error' && <p role="alert" className="py-6 text-center text-xs text-rose-300">Không tải được gợi ý. <button type="button" onClick={onRetry} className="underline">Thử lại</button></p>}
      {(status === 'ready' || status === 'refreshing') && !items.length && <p className="py-6 text-center text-xs text-zinc-500">Chưa có gợi ý mới cho playlist này.</p>}
      {(status === 'ready' || status === 'refreshing') && items.length > 0 && (
        <ul className="mt-2 space-y-1">
          {items.map((track) => {
            const busy = pendingIds.has(track.id)
            return (
              <li key={track.id} className="flex items-center gap-3 rounded-md px-3 py-2 hover:bg-white/[0.05]">
                <button type="button" onClick={() => onPlay?.(track)} aria-label={`Phát ${track.title}`} className="shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
                  <TrackCover track={track} className="h-10 w-10 rounded-md" />
                </button>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-white">{track.title}</p>
                  <p className="truncate text-xs text-zinc-400"><ArtistCredits track={track} /></p>
                </div>
                {track.reason && <span className="hidden shrink-0 text-[11px] text-zinc-500 sm:inline">{SUGGESTION_REASON_LABELS[track.reason] ?? ''}</span>}
                <button type="button" disabled={busy} aria-busy={busy || undefined} onClick={() => onAdd(track)} aria-label={`Thêm ${track.title} vào playlist`} className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/20 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-white/50 disabled:cursor-wait disabled:opacity-60">
                  {busy ? <Loader2 size={12} className="animate-spin" aria-hidden="true" /> : <Plus size={12} aria-hidden="true" />} {busy ? 'Đang thêm…' : 'Thêm'}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
