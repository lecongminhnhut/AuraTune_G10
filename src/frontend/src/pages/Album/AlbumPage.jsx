import { useEffect, useMemo, useState } from 'react'
import { Bookmark, BookmarkCheck, Share2, Shuffle } from 'lucide-react'
import Icon from '../../components/common/Icon.jsx'
import CoverArt from '../../components/playlist/CoverArt.jsx'
import { AlbumCard } from '../../components/playlist/MediaCards.jsx'
import SongTable from '../../components/song/SongTable.jsx'
import { EmptyState, ErrorState, LoadingState, NotFound, SectionHeading } from '../../components/common/ui.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { Link } from '../../utils/navigation.jsx'
import { copyLink, shareLink, shareMessage } from '../../utils/share.js'
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js'

const formatDuration = (seconds) => {
  const value = Math.max(0, Math.floor(seconds))
  const remainingSeconds = String(value % 60).padStart(2, '0')
  const totalMinutes = Math.floor(value / 60)
  if (totalMinutes < 60) return `${totalMinutes}:${remainingSeconds}`
  return `${Math.floor(totalMinutes / 60)}:${String(totalMinutes % 60).padStart(2, '0')}:${remainingSeconds}`
}

export default function AlbumPage({ albumId }) {
  const store = useStore()
  const player = usePlayer()
  const request = store.getAlbumDetailsStatus(albumId)
  const album = request.data
  const [relatedAlbums, setRelatedAlbums] = useState([])
  const [visibleTrackCount, setVisibleTrackCount] = useState(MAX_QUEUE_ITEMS)
  const [pendingQueueIds, setPendingQueueIds] = useState([])
  const [savePending, setSavePending] = useState(false)
  const [saveError, setSaveError] = useState(null)
  const [shareFeedback, setShareFeedback] = useState(null)

  useEffect(() => {
    store.loadAlbumDetails(albumId).catch(() => {})
  }, [albumId, store.loadAlbumDetails])

  useEffect(() => {
    if (!album?.artist?.id) {
      setRelatedAlbums([])
      return undefined
    }

    let cancelled = false
    store.loadArtistAlbums(album.artist.id)
      .then((items) => {
        if (cancelled) return
        setRelatedAlbums(items.filter((item) => item.id !== album.id && (!item.artistId && !item.artist || item.artistId === album.artist.id || item.artist?.id === album.artist.id)))
      })
      .catch(() => { if (!cancelled) setRelatedAlbums([]) })
    return () => { cancelled = true }
  }, [album?.artist?.id, album?.id, store.loadArtistAlbums])

  const albumTracks = useMemo(() => {
    if (!album) return []
    const catalog = new Map(store.allTracks.map((track) => [track.id, track]))
    const verified = store.catalogLoaded && !store.catalogError
    return album.tracks.map((track) => {
      const metadata = catalog.get(track.id)
      const isPlayable = verified && Boolean(metadata) && store.isPlayable(track.id)
      const artistCredits = track.artistCredits.length ? track.artistCredits : metadata?.artistCredits
      const mainCredits = artistCredits?.filter((credit) => !credit.is_featured) ?? []
      const primary = mainCredits.length === 1 ? mainCredits[0] : null
      return {
        ...metadata,
        ...track,
        artist: primary?.name || metadata?.artist || mainCredits.map(({ name }) => name).join(', ') || album.artist.name,
        artistId: primary?.id ?? metadata?.artistId,
        artistCredits,
        album: album.title,
        albumId: album.id,
        coverArt: album.coverArt,
        isPlayable,
        unavailableReason: verified ? 'Bài hát hiện không thể phát.' : 'Đang chờ xác minh khả năng phát.',
      }
    })
  }, [album, store.allTracks, store.catalogLoaded, store.catalogError, store.isPlayable])

  const totalDuration = useMemo(() => {
    const knownDurations = albumTracks.filter((track) => Number.isFinite(track.duration) && track.duration >= 0)
    if (!knownDurations.length) return null
    return knownDurations.reduce((sum, track) => sum + track.duration, 0)
  }, [albumTracks])

  const visibleAlbumTracks = useMemo(() => albumTracks.slice(0, visibleTrackCount), [albumTracks, visibleTrackCount])
  const playableAlbumTracks = useMemo(() => albumTracks.filter((track) => track.isPlayable), [albumTracks])
  const hasMoreTracks = visibleTrackCount < albumTracks.length
  const queuedIds = useMemo(() => new Set([player.track, ...player.upcoming].map((track) => track.id)), [player.track, player.upcoming])
  useEffect(() => {
    setPendingQueueIds((previous) => previous.some((id) => queuedIds.has(id)) ? previous.filter((id) => !queuedIds.has(id)) : previous)
  }, [queuedIds])
  const pendingTracks = playableAlbumTracks.filter((track) => pendingQueueIds.includes(track.id) && !queuedIds.has(track.id))
  const queuePage = (tracks) => {
    const missing = tracks.filter((track) => track.isPlayable && !queuedIds.has(track.id))
    const added = missing.length ? player.addManyToQueue(missing) : 0
    setPendingQueueIds(missing.slice(added).map((track) => track.id))
  }
  const loadMoreTracks = () => {
    const nextTracks = albumTracks.slice(visibleTrackCount, visibleTrackCount + MAX_QUEUE_ITEMS)
    queuePage([...pendingTracks, ...nextTracks])
    setVisibleTrackCount((count) => Math.min(count + MAX_QUEUE_ITEMS, albumTracks.length))
  }

  if (!album && request.status === 'loading') return <LoadingState />
  if (!album && request.error?.code === 'NOT_FOUND') return <NotFound title="Không tìm thấy album" />
  if (!album && request.error) return <ErrorState title="Không tải được chi tiết album" onRetry={() => store.loadAlbumDetails(albumId).catch(() => {})} />
  if (!album) return <LoadingState />

  const saved = store.isAlbumSaved(album.id)
  const toggleSave = async () => {
    if (!store.currentUser) {
      player.requireLogin('Đăng nhập để lưu album vào thư viện.')
      return
    }
    if (savePending || store.savedAlbumsLoading) return

    setSavePending(true)
    setSaveError(null)
    const result = saved ? await store.removeSavedAlbum(album.id) : await store.saveAlbum(album.id)
    if (!result.ok) setSaveError(saved ? 'Không thể bỏ lưu album. Vui lòng thử lại.' : 'Không thể lưu album. Vui lòng thử lại.')
    else store.toast(saved ? 'Đã bỏ lưu album.' : 'Đã lưu album vào thư viện.')
    setSavePending(false)
  }

  const canonicalAlbumUrl = new URL(`/album/${encodeURIComponent(album.id)}`, window.location.origin).toString()
  const copyAlbumLink = async ({ instagram = false } = {}) => {
    const result = await copyLink(`/album/${encodeURIComponent(album.id)}`)
    if (result === 'copied') setShareFeedback({ tone: 'success', message: instagram ? 'Đã sao chép liên kết để dán vào Instagram.' : shareMessage(result) })
    else setShareFeedback({ tone: 'error', message: 'Không thể sao chép liên kết. Hãy thử sao chép từ thanh địa chỉ.' })
  }
  const shareAlbum = async () => {
    const result = await shareLink(`/album/${encodeURIComponent(album.id)}`, `${album.title} · ${album.artist.name}`)
    if (result === 'cancelled') setShareFeedback({ tone: 'info', message: 'Đã hủy chia sẻ album.' })
    else if (result === 'failed') setShareFeedback({ tone: 'error', message: shareMessage(result) })
    else setShareFeedback({ tone: 'success', message: shareMessage(result) })
  }
  const shareUrls = {
    Facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(canonicalAlbumUrl)}`,
    X: `https://twitter.com/intent/tweet?url=${encodeURIComponent(canonicalAlbumUrl)}`,
    Zalo: `https://share.zalo.me/?url=${encodeURIComponent(canonicalAlbumUrl)}`,
  }

  return (
    <div className="pb-12">
      <section className="relative overflow-hidden bg-gradient-to-b from-violet-900/50 via-violet-950/20 to-transparent px-5 pb-7 pt-6 sm:px-8 sm:pb-9 sm:pt-8">
        <div className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-[100px]" />
        <div className="relative flex flex-col items-start gap-6 sm:flex-row sm:items-end sm:gap-7">
          <CoverArt coverArt={album.coverArt} title={album.title} showLabel className="h-48 w-48 shrink-0 rounded-xl shadow-2xl shadow-black/40 sm:h-56 sm:w-56" />
          <div className="min-w-0 pb-1">
            {albumTracks.length > 0 && <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-200">{albumTracks.length === 1 ? 'Đĩa đơn' : 'Album'}</p>}
            <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.04em] text-white sm:text-5xl">{album.title || 'Album chưa có tên'}</h1>
            <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-300">
              {album.artist.isPublic ? <Link to={`/artist/${album.artist.id}`} className="font-semibold text-white hover:underline">{album.artist.name}</Link> : <span>{album.artist.name}</span>}
              {album.releaseYear != null && <><span className="text-zinc-600">·</span><span>{album.releaseYear}</span></>}
              <span className="text-zinc-600">·</span><span>{albumTracks.length} bài hát</span>
              <span className="text-zinc-600">·</span><span>{totalDuration == null ? '—' : formatDuration(totalDuration)}</span>
            </div>
          </div>
        </div>
      </section>

      <section className="px-5 sm:px-8">
        {request.status === 'error' && <ErrorState compact title="Không làm mới được chi tiết album" onRetry={() => store.loadAlbumDetails(albumId).catch(() => {})} />}
        {albumTracks.length > 0 && (store.catalogError
          ? <ErrorState compact title="Chưa xác minh được khả năng phát" onRetry={store.reloadCatalog} />
          : !store.catalogLoaded && <p role="status" className="pt-4 text-xs text-zinc-400">Đang xác minh khả năng phát…</p>)}
        <div className="flex flex-wrap items-center gap-3 py-5">
          <button onClick={() => player.playAlbum(playableAlbumTracks, albumTracks)} disabled={!playableAlbumTracks.length} aria-label="Phát album" className="grid h-14 w-14 place-items-center rounded-full bg-violet-300 text-zinc-950 shadow-glow transition hover:scale-105 hover:bg-violet-200 disabled:opacity-40"><Icon name="play" size={23} /></button>
          <button onClick={() => player.playCollection(playableAlbumTracks, { shuffle: true })} disabled={!playableAlbumTracks.length} aria-label="Phát album ngẫu nhiên" className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white disabled:opacity-40"><Shuffle size={21} /></button>
          <button onClick={toggleSave} disabled={savePending || store.savedAlbumsLoading} aria-pressed={saved} aria-label={saved ? 'Bỏ lưu album' : 'Lưu album'} className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${saved ? 'border-violet-300/40 bg-violet-300/10 text-violet-200' : 'border-white/20 text-zinc-300 hover:border-white/50 hover:text-white'}`}>{savePending ? 'Đang lưu thay đổi…' : saved ? <><BookmarkCheck size={15} />Đã lưu</> : <><Bookmark size={15} />Lưu album</>}</button>
          <button onClick={shareAlbum} aria-label="Chia sẻ album" className="rounded-full p-2 text-zinc-300 transition hover:bg-white/10 hover:text-white"><Share2 size={19} /></button>
          <button onClick={() => copyAlbumLink()} className="rounded-full px-2 text-xs text-zinc-400 transition hover:text-white">Sao chép liên kết</button>
          {Object.entries(shareUrls).map(([provider, url]) => (
            <a key={provider} href={url} target="_blank" rel="noopener noreferrer" aria-label={`Chia sẻ album qua ${provider}`} onClick={() => setShareFeedback({ tone: 'info', message: 'Nếu cửa sổ chia sẻ không mở, hãy chọn Sao chép liên kết.' })} className="rounded-full px-2 text-xs text-zinc-400 transition hover:text-white">{provider}</a>
          ))}
          <button onClick={() => copyAlbumLink({ instagram: true })} aria-label="Sao chép liên kết để chia sẻ qua Instagram" className="rounded-full px-2 text-xs text-zinc-400 transition hover:text-white">Instagram</button>
          <button onClick={() => player.addManyToQueue(playableAlbumTracks)} disabled={!playableAlbumTracks.length} className="ml-auto text-xs font-semibold text-zinc-400 transition hover:text-white disabled:opacity-40">Thêm tất cả vào danh sách chờ</button>
        </div>
        {saveError && <p role="alert" className="mt-1 text-xs text-rose-300">{saveError}</p>}
        {shareFeedback && <p role="status" className={`mt-1 text-xs ${shareFeedback.tone === 'error' ? 'text-rose-300' : shareFeedback.tone === 'success' ? 'text-emerald-300' : 'text-zinc-300'}`}>{shareFeedback.message}</p>}

        {albumTracks.length ? <>
          <SongTable songs={visibleAlbumTracks} showPlays onPlayTrack={(track) => player.playSelectedTrack(track, albumTracks)} onDownloadTrack={player.downloadTrack} />
          {hasMoreTracks && <button type="button" onClick={loadMoreTracks} className="mx-auto mt-5 block rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-violet-300/50 hover:text-white">Hiện thêm bài hát</button>}
          {pendingTracks.length > 0 && <button type="button" onClick={() => queuePage(pendingTracks)} className="mx-auto mt-5 block rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-zinc-300">Thêm {pendingTracks.length} bài còn lại vào danh sách chờ</button>}
        </> : <EmptyState title="Album chưa có bài hát" />}
        <p className="mt-7 text-xs text-zinc-500">{album.releaseYear ?? 'Chưa có năm phát hành'} · © {album.artist.name}</p>

        {relatedAlbums.length > 0 && <section className="mt-10"><SectionHeading title={`Album khác của ${album.artist.name}`} /><div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{relatedAlbums.map((item) => <AlbumCard key={item.id} album={{ ...item, coverArt: item.coverArt ?? item.cover_art, releaseDate: item.releaseDate ?? (item.releaseYear ? String(item.releaseYear) : undefined) }} artistName={album.artist.name} />)}</div></section>}
      </section>
    </div>
  )
}
