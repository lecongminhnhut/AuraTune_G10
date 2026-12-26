import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Copy, Music2, Pause, Pencil, Plus, Search, Share2, Shuffle, Trash2, Users, X } from '../../components/icons/index.jsx'
import Icon from '../../components/common/Icon.jsx'
import PlaylistArtwork from '../../components/playlist/PlaylistArtwork.jsx'
import { firstArtworkUrl, playlistArtworkSources } from '../../components/playlist/artworkDesign.js'
import SceneBanner from '../../components/visuals/SceneBanner.jsx'
import SongTable from '../../components/song/SongTable.jsx'
import TrackCover from '../../components/song/TrackCover.jsx'
import { EmptyState, ErrorState, LoadingState, LoginRequired, Modal, NotFound, inputClass, primaryButton, secondaryButton } from '../../components/common/ui.jsx'
import { LIKED_PLAYLIST_ID, formatTotalDuration, fromApiPlaylist, toCatalogTrack, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { normalizeText } from '../../utils/textNormalization.js'
import { navigate, useLocation } from '../../utils/navigation.jsx'
import { playlistApi } from '../../services/playlistApi.js'
import { searchMetadata } from '../../services/searchApi.js'
import { getDurationSeconds } from '../../utils/playback.js'
import { getPersonalizedRecommendations } from '../../services/recommendationService.js'
import { REORDER_CONFLICT_MESSAGE, REORDER_FAILED_MESSAGE, moveItem, persistReorder } from '../../utils/playlistEditing.js'
import PlaylistSuggestions from './PlaylistSuggestions.jsx'
import { CATALOG_MIX_PRESETS } from '../../utils/homeSections.js'

export default function PlaylistDetailPage({ playlistId }) {
  const store = useStore()
  const player = usePlayer()
  const { search } = useLocation()
  const params = new URLSearchParams(search)
  const generatedTracks = playlistId === 'recommended'
    ? (params.get('ids') || '').split(',').filter(Boolean).map((id) => store.findTrack(id)).filter((track) => track && store.isPlayable(track.id))
    : []
  const generatedTitle = params.get('title') || 'Tuyển tập dành cho bạn'
  const generatedPlaylist = generatedTracks.length ? {
    id: 'recommended', title: generatedTitle,
    artCategory: CATALOG_MIX_PRESETS.find(preset => preset.title === generatedTitle)?.artCategory ?? 'collection',
    description: 'Tuyển tập tạm thời từ các bài hát đang có trong catalog AuraTune.',
    trackIds: generatedTracks.map((track) => track.id), songs: generatedTracks, count: generatedTracks.length,
    duration: formatTotalDuration(generatedTracks.reduce((sum, track) => sum + getDurationSeconds(track.duration), 0)),
    cover: generatedTracks[0]?.cover || 'aurora', owner: 'AuraTune',
  } : null
  const [following, setFollowing] = useState(false)
  const [savingPlaylist, setSavingPlaylist] = useState(false)
  const savingPlaylistRef = useRef(false)
  const [addOpen, setAddOpen] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [collabOpen, setCollabOpen] = useState(false)
  const [remote, setRemote] = useState(null)
  // Optimistic order shown while a drag or move is being saved; null shows the stored order.
  const [orderOverride, setOrderOverride] = useState(null)
  const [reordering, setReordering] = useState(false)
  const request = useRef(null)
  const backend = store.state.session?.source === 'backend'
  const viewer = store.currentUser?.id ?? null
  const libraryPlaylist = store.findPlaylistById(playlistId)
  const localPlaylist = playlistId === LIKED_PLAYLIST_ID || !backend ? libraryPlaylist : null
  const useRemote = playlistId !== LIKED_PLAYLIST_ID && playlistId !== 'recommended' && (!localPlaylist || backend)
  const detail = remote?.viewer === viewer ? remote : null
  const playlist = localPlaylist ?? generatedPlaylist ?? detail?.playlist

  const loadDetail = useCallback(async () => {
    if (!useRemote || store.sessionRestoring) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    try {
      const row = await playlistApi.get(playlistId, { signal: controller.signal, cache: 'no-store' })
      if (!controller.signal.aborted) setRemote({ viewer, playlist: fromApiPlaylist(row) })
    } catch (error) {
      if (!controller.signal.aborted && error.name !== 'AbortError') setRemote({ viewer, error })
    }
  }, [playlistId, viewer, useRemote, store.sessionRestoring])

  useEffect(() => {
    if (!useRemote || store.sessionRestoring) return undefined
    loadDetail()
    const timer = window.setInterval(loadDetail, 10000)
    window.addEventListener('focus', loadDetail)
    return () => {
      request.current?.abort()
      window.clearInterval(timer)
      window.removeEventListener('focus', loadDetail)
    }
  }, [loadDetail, useRemote, store.sessionRestoring])

  // Library mutations such as editing the title refresh the detail view as well.
  const libraryUpdate = libraryPlaylist?.updatedAt
  useEffect(() => { if (libraryUpdate) loadDetail() }, [libraryUpdate, loadDetail])
  const storedTracks = useMemo(() => store.getPlaylistTracks(playlist, { includeUnavailable: true }), [store, playlist])
  const tracks = useMemo(() => {
    if (!orderOverride || orderOverride.playlistId !== playlist?.id) return storedTracks
    const byId = new Map(storedTracks.map((track) => [track.id, track]))
    const ordered = orderOverride.ids.map((id) => byId.get(id)).filter(Boolean)
    // Tracks that appeared meanwhile (polling) stay at the end until the save finishes.
    return [...ordered, ...storedTracks.filter((track) => !orderOverride.ids.includes(track.id))]
  }, [storedTracks, orderOverride, playlist?.id])
  const playableTracks = tracks.filter((track) => store.isPlayable(track.id))

  if (!playlist) {
    if (playlistId === LIKED_PLAYLIST_ID && !store.currentUser) return <LoginRequired description="Đăng nhập để xem những bài hát bạn đã thích." />
    if (useRemote && !detail) return <LoadingState />
    if (detail?.error && ![401, 403, 404].includes(detail.error.status)) {
      return <ErrorState title="Không tải được playlist" onRetry={loadDetail} />
    }
    return <NotFound title="Không tìm thấy playlist" description="Playlist có thể đã bị xóa hoặc bạn không có quyền xem." />
  }

  const isLiked = playlist.id === LIKED_PLAYLIST_ID
  const isGenerated = playlist.id === 'recommended'
  const isOwner = useRemote ? playlist.isOwner === true : Boolean(viewer && playlist.ownerId === viewer)
  const canEdit = isLiked || (useRemote ? playlist.canEdit === true : isOwner || playlist.collaborators?.includes(viewer))
  const playlistIsPlaying = player.playlistId === playlist.id && player.isPlaying
  const playlistShuffleActive = player.playlistId === playlist.id && player.shuffle
  const removeTrack = async (track) => {
    const removed = await store.removeTrackFromPlaylist(playlist.id, track.id)
    if (removed !== false) {
      store.toast(`Đã xóa “${track.title}” khỏi ${playlist.title}.`)
    }
    await loadDetail()
  }

  // Drag and drop, arrow keys and the "…" menu all land here. The new order shows at once, is
  // saved through PUT /playlists/:id/songs/order and is rolled back with a message if saving fails.
  const moveTrack = async (from, to) => {
    if (reordering) return
    const previous = tracks.map((track) => track.id)
    const next = moveItem(previous, from, to)
    if (next === previous) return
    setReordering(true)
    const saved = await persistReorder({
      previous,
      next,
      apply: (ids) => setOrderOverride({ playlistId: playlist.id, ids }),
      save: (ids) => store.reorderPlaylistTracks(playlist.id, ids),
      onError: (error) => store.toast([409, 412].includes(error?.status) || error?.code === 'PLAYLIST_CHANGED' ? REORDER_CONFLICT_MESSAGE : REORDER_FAILED_MESSAGE, 'error'),
    })
    if (useRemote) await loadDetail()
    setOrderOverride(null)
    setReordering(false)
    return saved
  }

  const deletePlaylist = async () => {
    try {
      await store.deletePlaylist(playlist.id)
      store.toast(`Đã xóa playlist “${playlist.title}”.`)
      navigate('/library', { replace: true })
    } catch (error) { store.toast(error.message, 'error') }
  }

  const artworkTracks = playlist.songs?.length ? playlist.songs : tracks
  const artwork = firstArtworkUrl(playlist.coverUrl, playlist.cover_url, playlist.image_url) ?? playlistArtworkSources(playlist, artworkTracks)[0]

  return (
    <div className="pb-12">
      <SceneBanner artwork={artwork} className="px-5 pb-7 pt-7 sm:px-8 sm:pb-9 sm:pt-10">
        <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:gap-7">
          <div data-aura-tilt="media" data-cinematic-cover data-cover-light className="aura-collectible h-48 w-48 shrink-0 sm:h-56 sm:w-56">
            <PlaylistArtwork playlist={playlist} tracks={artworkTracks} loading="eager" showLabel className="h-full w-full rounded-xl shadow-2xl shadow-black/40" />
          </div>
          <div className="min-w-0 pb-1">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-200">{playlist.isCollaborative ? 'PLAYLIST CỘNG TÁC' : (playlist.label ?? 'PLAYLIST')}</p>
            <h1 data-cinematic-title className="mt-2 text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">{playlist.title}</h1>
            {playlist.description && <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300">{playlist.description}</p>}
            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-300">
              <span className="font-semibold text-white">{playlist.owner}</span><span className="text-zinc-600">·</span><span>{playlist.count} bài hát</span><span className="text-zinc-600">·</span><span>{playlist.duration}</span>
              {playlist.official && <><span className="text-zinc-600">·</span><span className="text-zinc-400">AuraTune tuyển chọn</span></>}
              {playlist.collaborators?.length > 0 && <><span className="text-zinc-600">·</span><span className="text-zinc-400">{playlist.collaborators.length} cộng tác viên</span></>}
            </div>
          </div>
        </div>
      </SceneBanner>

      <section className="px-5 sm:px-8">
        <div className="flex flex-wrap items-center gap-3 py-5">
          <button onClick={() => playlistIsPlaying ? player.togglePlayback() : player.playPlaylist(playlist)} disabled={!playableTracks.length} aria-label={playlistIsPlaying ? 'Tạm dừng playlist' : 'Phát playlist'} aria-pressed={playlistIsPlaying} className="aura-play-button grid h-14 w-14 place-items-center rounded-full transition hover:scale-105 disabled:opacity-40">{playlistIsPlaying ? <Pause size={23} fill="currentColor" /> : <Icon name="play" size={23} />}</button>
          <button onClick={() => player.playPlaylist(playlist, { shuffle: true })} disabled={!playableTracks.length} aria-label="Phát ngẫu nhiên" aria-pressed={playlistShuffleActive} title="Phát ngẫu nhiên" className={`rounded-full p-2 transition disabled:opacity-40 ${playlistShuffleActive ? 'bg-violet-300/15 text-violet-200' : 'text-zinc-300 hover:bg-white/10 hover:text-white'}`}><Shuffle size={21} /></button>
          {!canEdit && !isGenerated && <button onClick={async () => { if (!store.currentUser) { player.requireLogin('Đăng nhập để lưu playlist vào thư viện.'); return } if (savingPlaylistRef.current || following || playlist.saved) return; savingPlaylistRef.current = true; setSavingPlaylist(true); try { await store.bookmarkPlaylist(playlist.id); setFollowing(true); store.toast('Đã lưu playlist vào thư viện.') } catch (error) { store.toast(error.message, 'error') } finally { savingPlaylistRef.current = false; setSavingPlaylist(false) } }} disabled={savingPlaylist || following || playlist.saved} aria-pressed={following || playlist.saved} className={`rounded-full border px-4 py-1.5 text-xs font-semibold transition ${(following || playlist.saved) ? 'border-violet-300/40 bg-violet-300/10 text-violet-200' : 'border-white/20 text-zinc-300 hover:border-white/50 hover:text-white'}`}>{savingPlaylist ? 'Đang lưu…' : following || playlist.saved ? 'Đã lưu vào thư viện' : 'Lưu playlist'}</button>}
          {canEdit && !isLiked && <button onClick={() => setAddOpen(true)} className="flex items-center gap-1.5 rounded-full border border-white/20 px-4 py-1.5 text-xs font-semibold text-zinc-200 transition hover:border-white/50 hover:text-white"><Plus size={15} /> Thêm bài hát</button>}
          {isOwner && <button onClick={() => store.openEditPlaylist(playlist)} aria-label="Chỉnh sửa playlist" title="Chỉnh sửa" className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"><Pencil size={18} /></button>}
          {isOwner && <button onClick={() => setCollabOpen(true)} aria-label="Quản lý cộng tác" title="Cộng tác" className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"><Users size={19} /></button>}
          {!isLiked && <button onClick={() => player.share(`/playlist/${playlist.id}${isGenerated ? `?${params.toString()}` : ''}`, playlist.title)} aria-label="Chia sẻ playlist" title="Chia sẻ" className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"><Share2 size={18} /></button>}
          {isOwner && <button onClick={() => setConfirmDelete(true)} aria-label="Xóa playlist" title="Xóa playlist" className="rounded-full p-2 text-zinc-400 transition hover:bg-rose-400/10 hover:text-rose-300"><Trash2 size={18} /></button>}
          {playableTracks.length > 0 && <button onClick={() => player.addManyToQueue(playableTracks)} className="ml-auto text-xs font-semibold text-zinc-400 transition hover:text-white">Thêm vào danh sách chờ</button>}
        </div>

        {tracks.length ? (
          <SongTable
            songs={tracks}
            onPlayTrack={(track, options) => player.playTrack(track, tracks, playlist.id, options)}
            onRemove={canEdit ? removeTrack : undefined}
            removeLabel={isLiked ? 'Bỏ thích' : 'Xóa khỏi playlist'}
            onMove={canEdit && !isLiked ? moveTrack : undefined}
            reorderBusy={reordering}
          />
        ) : (
          <EmptyState title={isLiked ? 'Bạn chưa thích bài hát nào' : 'Playlist chưa có bài hát'} description={isLiked ? 'Thả tim một bài hát để lưu vào đây.' : 'Thêm bài hát từ tìm kiếm, album hoặc nút “Thêm bài hát”.'}>
            {canEdit && !isLiked && <button onClick={() => setAddOpen(true)} className={primaryButton}><Plus size={15} /> Thêm bài hát</button>}
          </EmptyState>
        )}
        {canEdit && !isOwner && !isLiked && <CollaboratorSuggestions playlist={playlist} onChanged={loadDetail} />}
        {canEdit && !isLiked && tracks.length > 1 && <p className="mt-4 text-[11px] text-zinc-500">Mẹo: kéo biểu tượng ⋮⋮ để sắp xếp, hoặc dùng menu “…” để di chuyển lên/xuống.</p>}
        {playlist.official && <p className="mt-7 text-xs text-zinc-500">Cập nhật gần đây · {tracks.length} bài hát trong bản xem trước</p>}
      </section>

      {isOwner && !isLiked && !isGenerated && <PlaylistSuggestions playlist={playlist} tracks={tracks} remote={useRemote} onAdded={loadDetail} />}

      {canEdit && addOpen && <AddSongsDialog playlist={playlist} onClose={() => setAddOpen(false)} onChanged={loadDetail} />}
      {isOwner && collabOpen && <CollaboratorsDialog playlist={playlist} onClose={() => setCollabOpen(false)} onChanged={loadDetail} />}
      {isOwner && confirmDelete && (
        <Modal title="Xóa playlist?" description={`“${playlist.title}” sẽ bị xóa khỏi thư viện của bạn. Không thể hoàn tác.`} onClose={() => setConfirmDelete(false)} labelledBy="delete-playlist-title">
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(false)} className={secondaryButton}>Hủy</button>
            <button type="button" onClick={deletePlaylist} className="inline-flex h-10 items-center rounded-full bg-rose-400 px-5 text-xs font-bold text-zinc-950 transition hover:bg-rose-300">Xóa</button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function CollaboratorSuggestions({ playlist, onChanged }) {
  const store = useStore()
  const player = usePlayer()
  const [suggestions, setSuggestions] = useState([])
  const [pending, setPending] = useState(null)
  useEffect(() => {
    let active = true
    const excluded = new Set(playlist.trackIds.map(String))
    const fallback = () => (store.publicTracks || []).filter(track => !excluded.has(String(track.id))).slice(0, 8)
    getPersonalizedRecommendations({ type: 'song', limit: 20 }).then(response => {
      if (!active) return
      const songs = (response?.data?.items || []).filter(item => item.type === 'song')
        .map(item => store.findTrack(String(item.target_id ?? item.id)))
        .filter(track => track && !excluded.has(String(track.id)) && store.isPlayable(track.id))
      setSuggestions(songs.length ? songs.slice(0, 8) : fallback())
    }).catch(() => { if (active) setSuggestions(fallback()) })
    return () => { active = false }
  }, [playlist.id, playlist.trackIds.join(','), store.publicTracks, store.findTrack, store.isPlayable])

  if (!suggestions.length) return null
  return <section className="mt-10">
    <h2 className="flex items-center gap-2 text-lg font-bold text-white"><Music2 size={18} className="text-violet-200" /> Gợi ý bài hát để thêm</h2>
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      {suggestions.map(track => <div key={track.id} className="group flex min-w-0 items-center gap-3 rounded-lg py-2 transition-[box-shadow,background-color] hover:bg-white/[0.025] hover:shadow-[0_0_0_8px_rgba(255,255,255,0.025)]">
        <button type="button" onClick={() => player.playTrack(track)} aria-label={`Phát ${track.title}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          <TrackCover track={track} className="h-10 w-10 shrink-0 rounded-md" />
          <span className="min-w-0"><span className="block truncate text-sm font-medium text-white">{track.title}</span><span className="mt-0.5 block truncate text-xs text-zinc-500">{track.artist}</span></span>
        </button>
        <button type="button" disabled={pending === track.id} aria-label={`Thêm ${track.title} vào playlist`} title="Thêm vào playlist" onClick={async () => { setPending(track.id); try { const added = await store.addTrackToPlaylist(playlist.id, track.id); if (added) { setSuggestions(items => items.filter(item => item.id !== track.id)); await onChanged() } } finally { setPending(null) } }} className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-400 transition hover:bg-violet-300/10 hover:text-violet-200 disabled:opacity-50"><Plus size={18} /></button>
      </div>)}
    </div>
  </section>
}

// Backend playlists only accept songs from the Supabase catalog, so in a backend session the
// picker searches it through GET /api/v1/search (type=tracks) instead of the demo tracks.
function useCatalogTrackSearch(query, enabled) {
  const [result, setResult] = useState({ tracks: [], loading: false, error: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    const q = query.trim()
    if (!enabled || q.length < 2) { setResult({ tracks: [], loading: false, error: null }); return undefined }
    const controller = new AbortController()
    setResult((previous) => ({ ...previous, loading: true, error: null }))
    const timer = setTimeout(() => {
      searchMetadata({ q, type: 'tracks', limit: 30 }, { signal: controller.signal })
        .then((response) => setResult({ tracks: (response.data || []).filter((item) => item.type === 'track').map(toCatalogTrack).filter(Boolean), loading: false, error: null }))
        .catch((error) => { if (error.name !== 'AbortError') setResult({ tracks: [], loading: false, error }) })
    }, 250)
    return () => { clearTimeout(timer); controller.abort() }
  }, [query, enabled, attempt])
  return { ...result, retry: () => setAttempt((count) => count + 1) }
}

function AddSongsDialog({ playlist, onClose, onChanged }) {
  const store = useStore()
  const [query, setQuery] = useState('')
  const backend = store.state.session?.source === 'backend'
  const catalog = useCatalogTrackSearch(query, backend)
  const needle = normalizeText(query.trim())
  const recentCatalog = Object.values(store.state.knownTracks || {}).filter((track) => /^\d+$/.test(track.id)).slice(0, 30)
  const results = backend
    ? (query.trim().length < 2 ? recentCatalog : catalog.tracks)
    : store.publicTracks.filter((track) => !needle || normalizeText(`${track.title} ${track.artist} ${track.album}`).includes(needle)).slice(0, 30)
  // Buttons stay disabled while their request runs, so a double click adds the song once.
  const [pending, setPending] = useState(() => new Set())
  const [addedIds, setAddedIds] = useState(() => new Set())
  const add = async (track) => {
    if (pending.has(track.id)) return
    setPending((current) => new Set(current).add(track.id))
    try {
      if (backend) store.rememberTracks([track])
      const success = await store.addTrackToPlaylist(playlist.id, track.id)
      if (success) {
        store.toast(`Đã thêm “${track.title}” vào playlist.`)
        setAddedIds((current) => new Set(current).add(track.id))
      }
      await onChanged()
    } finally {
      setPending((current) => { const next = new Set(current); next.delete(track.id); return next })
    }
  }

  return (
    <Modal title="Thêm bài hát" description={`Vào playlist “${playlist.title}”`} onClose={onClose} labelledBy="add-songs-title">
      <label className="relative block">
        <Search size={15} className="pointer-events-none absolute left-3 top-1/2 mt-1 -translate-y-1/2 text-zinc-500" aria-hidden="true" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm bài hát, nghệ sĩ…" aria-label="Tìm bài hát để thêm" className={`${inputClass} pl-9`} />
      </label>
      <div className="mt-3 max-h-[50dvh] space-y-1 overflow-y-auto scrollbar-thin">
        {results.map((track) => {
          const added = playlist.trackIds.includes(track.id) || addedIds.has(track.id)
          const busy = pending.has(track.id)
          return (
            <div key={track.id} className="flex items-center gap-3 rounded-lg p-2 hover:bg-white/[0.05]">
              <TrackCover track={track} className="h-10 w-10 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-medium text-white">{track.title}</p><p className="truncate text-[11px] text-zinc-500">{track.artist}</p></div>
              <button type="button" disabled={added || busy} aria-busy={busy || undefined} onClick={() => add(track)} className="rounded-full border border-white/20 px-3 py-1 text-[11px] font-semibold text-white transition hover:border-white/50 disabled:border-transparent disabled:text-violet-300">{busy ? 'Đang thêm…' : added ? 'Đã thêm' : 'Thêm'}</button>
            </div>
          )
        })}
        {backend && catalog.loading && <p className="py-6 text-center text-xs text-zinc-500" role="status">Đang tìm trong kho nhạc…</p>}
        {backend && catalog.error && <p className="py-6 text-center text-xs text-rose-300" role="alert">Không tải được kho nhạc. <button type="button" onClick={catalog.retry} className="underline">Thử lại</button></p>}
        {!results.length && !catalog.loading && !catalog.error && <p className="py-6 text-center text-xs text-zinc-500">{backend && query.trim().length < 2 ? 'Nhập ít nhất 2 ký tự để tìm bài hát trong kho nhạc.' : 'Không tìm thấy bài hát phù hợp.'}</p>}
      </div>
    </Modal>
  )
}

function CollaboratorsDialog({ playlist, onClose, onChanged }) {
  const store = useStore()
  const [error, setError] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [inviteEmail, setInviteEmail] = useState('')
  const [sendingInvite, setSendingInvite] = useState(false)
  const [creatingLink, setCreatingLink] = useState(false)
  const [collaborationEnabled, setCollaborationEnabled] = useState(Boolean(playlist.isCollaborative))
  const [updatingCollaboration, setUpdatingCollaboration] = useState(false)
  useEffect(() => setCollaborationEnabled(Boolean(playlist.isCollaborative)), [playlist.isCollaborative])

  const collaborators = playlist.collaboratorDetails?.length
    ? playlist.collaboratorDetails
    : (playlist.collaborators ?? []).map((id) => store.state.users.find((user) => user.id === id)).filter(Boolean)

  const createInviteLink = async () => {
    setError('')
    setCreatingLink(true)
    try {
      const { token } = await playlistApi.createInviteLink(playlist.id)
      setInviteLink(`${window.location.origin}/playlist-invitations?token=${encodeURIComponent(token)}`)
    } catch (linkError) {
      setError(linkError.message || 'Không tạo được liên kết mời.')
    } finally {
      setCreatingLink(false)
    }
  }

  const copyInviteLink = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink)
      store.toast('Đã sao chép liên kết mời.')
    } catch {
      setError('Không sao chép được liên kết. Hãy chọn và sao chép nội dung bên dưới.')
    }
  }

  return (
    <Modal title="Cộng tác playlist" description="Mời mọi người cùng thêm, xóa và sắp xếp bài hát trong playlist." onClose={onClose} labelledBy="collab-title">
      <label className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
        Cho phép cộng tác
        <input type="checkbox" checked={collaborationEnabled} disabled={updatingCollaboration} onChange={async (event) => {
          const enabled = event.target.checked
          if (!enabled && !window.confirm('Tắt cộng tác sẽ gỡ quyền truy cập của tất cả cộng tác viên khỏi playlist này. Bạn có muốn tiếp tục không?')) return
          setCollaborationEnabled(enabled)
          setUpdatingCollaboration(true)
          try { await store.updatePlaylist(playlist.id, { isCollaborative: enabled }); await onChanged() }
          catch (toggleError) { setCollaborationEnabled(!enabled); store.toast(toggleError.message, 'error') }
          finally { setUpdatingCollaboration(false) }
        }} className="h-4 w-4 accent-violet-300 disabled:opacity-60" />
      </label>
      <form className="mt-3 flex gap-2" onSubmit={async (event) => {
        event.preventDefault()
        setError('')
        setSendingInvite(true)
        try {
          const invited = await playlistApi.invite(playlist.id, inviteEmail)
          setInviteEmail('')
          store.toast(`Đã gửi lời mời cho ${invited.displayName || invited.email}.`)
        } catch (inviteError) { setError(inviteError.message || 'Không gửi được lời mời.') }
        finally { setSendingInvite(false) }
      }}>
        <input type="email" required value={inviteEmail} onChange={(event) => setInviteEmail(event.target.value)} placeholder="Email tài khoản AuraTune" aria-label="Email người được mời" disabled={!collaborationEnabled || sendingInvite} className={`${inputClass} min-w-0 flex-1`} />
        <button type="submit" disabled={!collaborationEnabled || sendingInvite} className={secondaryButton}>{sendingInvite ? 'Đang gửi…' : 'Mời'}</button>
      </form>
      <div className="mt-3">
        <button type="button" disabled={!collaborationEnabled || creatingLink} className={secondaryButton} onClick={createInviteLink}>{creatingLink ? 'Đang tạo liên kết…' : 'Tạo liên kết mời'}</button>
        {inviteLink && <div className="mt-2 flex min-w-0 items-center gap-2">
          <input readOnly value={inviteLink} aria-label="Liên kết mời cộng tác" className={`${inputClass} min-w-0 flex-1 text-xs`} />
          <button type="button" onClick={copyInviteLink} aria-label="Sao chép liên kết mời" title="Sao chép liên kết" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-white/15 text-zinc-300 transition hover:border-violet-300/50 hover:text-white"><Copy size={16} /></button>
        </div>}
        {inviteLink && <p className="mt-1 text-[11px] text-zinc-500">Liên kết có hiệu lực trong 7 ngày.</p>}
        {error && <p role="alert" className="mt-2 break-words text-xs text-rose-300">{error}</p>}
      </div>
      <div className="mt-5 space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Cộng tác viên</p>
        {collaborators.length ? collaborators.map((user) => (
          <div key={user.id} className="flex items-center gap-3 rounded-lg bg-white/[0.03] px-3 py-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-violet-300/20 text-xs font-bold text-violet-100">{(user.displayName || user.display_name || 'U').slice(0, 1)}</span>
            <div className="min-w-0 flex-1"><p className="truncate text-[13px] text-white">{user.displayName || user.display_name}</p><p className="truncate text-[11px] text-zinc-500">{user.email}</p></div>
            <button type="button" onClick={async () => { const result = await store.removeCollaborator(playlist.id, user.id); if (result !== false) { store.toast(`Đã gỡ ${user.display_name || user.displayName} khỏi playlist.`); await onChanged() } }} aria-label={`Gỡ ${user.display_name || user.displayName}`} className="rounded p-1 text-zinc-500 hover:text-rose-300"><X size={15} /></button>
          </div>
        )) : <p className="text-xs text-zinc-500">Chưa có cộng tác viên.</p>}
      </div>
    </Modal>
  )
}
