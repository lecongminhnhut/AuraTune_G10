import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { ChevronDown, Disc3, ListMusic, Loader2, Music2, Play, Share2 } from '../../components/icons/index.jsx'
import { EmptyState, ErrorState, NotFound, SectionHeading } from '../../components/common/ui.jsx'
import ExpandableChipList from '../../components/common/ExpandableChipList.jsx'
import { useStore } from '../../context/AppStore.jsx'
import FollowButton from '../../components/artist/FollowButton.jsx'
import { useArtistProfile } from '../../hooks/useArtistProfile.js'
import { copyArtistLink } from '../../utils/artistRoute.js'
import { loadArtistSection, loadArtistStats } from '../../services/artistProfileService.js'
import { Link } from '../../utils/navigation.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { loadPlayableArtistSong, pendingArtistSongOutcome } from '../../utils/artistPlayback.js'
import TrackCover from '../../components/song/TrackCover.jsx'
import PlaylistArtwork from '../../components/playlist/PlaylistArtwork.jsx'
import SongTable from '../../components/song/SongTable.jsx'
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js'
import { AlbumCard } from '../../components/playlist/MediaCards.jsx'
import SceneBanner from '../../components/visuals/SceneBanner.jsx'

const numberFormat = new Intl.NumberFormat('vi-VN')
export const formatCount = (value) => numberFormat.format(value)
export const formatDuration = (seconds) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`

function safeImage(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch { return null }
}

export function initialsOf(name) {
  const words = String(name ?? '').trim().split(/\s+/).filter(Boolean)
  if (!words.length) return '?'
  const first = (word) => Array.from(word)[0] ?? ''
  const letters = words.length > 1 ? first(words[0]) + first(words.at(-1)) : Array.from(words[0]).slice(0, 2).join('')
  return letters.toLocaleUpperCase('vi-VN')
}

export function ArtistImage({ name, imageUrl, textClassName = 'text-5xl sm:text-6xl' }) {
  const [failed, setFailed] = useState(false)
  const source = safeImage(imageUrl)
  if (!source || failed) {
    return (
      <div role="img" aria-label="Ảnh nghệ sĩ chưa được cung cấp" className="grid h-full w-full place-items-center bg-gradient-to-br from-violet-500 via-fuchsia-600 to-indigo-900">
        <span aria-hidden="true" className={`select-none font-extrabold tracking-tight text-white/90 drop-shadow ${textClassName}`}>{initialsOf(name)}</span>
      </div>
    )
  }
  return <img src={source} alt={`Ảnh nghệ sĩ ${name}`} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
}

function Biography({ text }) {
  const [expanded, setExpanded] = useState(false)
  const long = text.length > 320
  return (
    <div>
      <p className={`whitespace-pre-wrap break-words text-sm leading-7 text-zinc-300 ${long && !expanded ? 'line-clamp-5' : ''}`}>{text}</p>
      {long && <button type="button" onClick={() => setExpanded((value) => !value)} className="mt-2 text-xs font-semibold text-white hover:underline">{expanded ? 'Thu gọn' : 'Xem thêm'}</button>}
    </div>
  )
}

// Pure public presentation is also exercised independently of auth/player state.
export function ArtistIdentity({ artist, onCopy, followControl = null, playControl = null, followerCount = null, totalPlays = null, children = null }) {
  const image = safeImage(artist.imageUrl)
  const profileCount = typeof artist.followerCount === 'string' && /^\d+$/.test(artist.followerCount)
    ? BigInt(artist.followerCount) : null
  const displayCount = Number.isSafeInteger(followerCount) && followerCount >= 0 ? followerCount : profileCount
  return (
    <div className="pb-12">
      <SceneBanner artwork={image} className="px-5 pb-7 pt-8 sm:px-8 sm:pb-9 sm:pt-10">
        {image && <img src={image} alt="" aria-hidden="true" referrerPolicy="no-referrer" className="absolute inset-0 -z-20 h-full w-full scale-110 object-cover opacity-30 blur-2xl" onError={(event) => { event.currentTarget.style.display = 'none' }} />}
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-[#121223]/15 via-[#111113]/50 to-[#111113]/80" />
        <div className="relative flex items-end gap-4 sm:gap-7">
          <div data-aura-tilt="portrait" data-cinematic-cover data-cover-light className="aura-portrait h-24 w-24 shrink-0 overflow-hidden rounded-full sm:h-40 sm:w-40 lg:h-44 lg:w-44">
            <ArtistImage key={`${artist.id}/${artist.imageUrl}`} name={artist.name} imageUrl={artist.imageUrl} />
          </div>
          <div className="min-w-0 max-w-full pb-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-violet-200">Nghệ sĩ</p>
            <h1 data-cinematic-title className="mt-2 break-words text-4xl font-extrabold tracking-[-0.04em] text-white sm:text-6xl lg:text-7xl">{artist.name}</h1>
            {(displayCount !== null || totalPlays !== null) && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-zinc-300">
              {displayCount !== null && <p><span className="font-semibold text-white">{formatCount(displayCount)}</span> người theo dõi</p>}
              {totalPlays !== null && <p><span className="font-semibold text-white">{formatCount(totalPlays)}</span> lượt nghe</p>}
            </div>}
          </div>
        </div>
      </SceneBanner>
      <section className="px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-center gap-3 pb-2 sm:justify-start">
          {playControl}
          {followControl}
          {onCopy && <button type="button" onClick={onCopy} aria-label={`Sao chép liên kết nghệ sĩ ${artist.name}`} className="flex items-center gap-2 rounded-full p-2.5 text-zinc-300 transition hover:bg-white/10 hover:text-white"><Share2 size={19} aria-hidden="true" /><span className="sr-only sm:not-sr-only sm:text-xs sm:font-semibold">Sao chép liên kết</span></button>}
        </div>
      </section>
      {children}
      <section className="px-5 pt-10 sm:px-8" aria-label="Giới thiệu">
        <SectionHeading title="Giới thiệu" />
        <div className="mt-4 rounded-2xl bg-white/[0.04] p-5 sm:p-6">
          {artist.biography?.trim()
            ? <Biography text={artist.biography} />
            : <p className="text-sm italic text-zinc-500">Nghệ sĩ chưa cung cấp tiểu sử.</p>}
        </div>
      </section>
    </div>
  )
}

// FollowButton dispatches this after a follow/unfollow has been sent and reconciled.
export const FOLLOWING_CHANGED_EVENT = 'auratune-following-changed'

// Loads the public follower count now and again after every follow change, keeping the
// last known value while reloading and ignoring responses that arrive out of order.
export function watchFollowerCount({ artistId, onCount, onPlays, target, load = loadArtistStats }) {
  let controller = null
  let stopped = false
  const refresh = () => {
    controller?.abort()
    const current = new AbortController()
    controller = current
    load(artistId, { signal: current.signal })
      .then((stats) => {
        if (stopped || controller !== current) return
        onCount(stats.followerCount)
        onPlays?.(stats.totalPlays ?? null)
      })
      .catch(() => {})
  }
  refresh()
  target?.addEventListener?.(FOLLOWING_CHANGED_EVENT, refresh)
  return () => {
    stopped = true
    controller?.abort()
    target?.removeEventListener?.(FOLLOWING_CHANGED_EVENT, refresh)
  }
}

export function useArtistSection(artistId, section, onUnavailable, { allSongs = false, details = false } = {}) {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setState({ status: 'loading', items: [] })
    if (!artistId) return undefined
    const controller = new AbortController()
    loadArtistSection(artistId, section, { signal: controller.signal, allSongs, details })
      .catch((error) => {
        if (!allSongs || controller.signal.aborted || error.kind !== 'unavailable') throw error
        return loadArtistSection(artistId, section, { signal: controller.signal })
      })
      .then((items) => { if (!controller.signal.aborted) setState({ status: 'ready', items }) })
      .catch((error) => {
        if (controller.signal.aborted || error.name === 'AbortError') return
        if (error.kind === 'not-found') onUnavailable?.()
        setState({ status: 'error', items: [] })
      })
    return () => controller.abort()
  }, [artistId, section, attempt, allSongs, details, onUnavailable])
  const retry = useCallback(() => setAttempt((value) => value + 1), [])
  return { ...state, retry }
}

function SectionError({ label, onRetry }) {
  return <div className="mt-4" role="alert"><ErrorState compact title={`Không tải được ${label}`} onRetry={onRetry} /></div>
}

function ArtistTrackList({ songs, onPlay }) {
  const listId = useId()
  const [showAll, setShowAll] = useState(false)

  return (
    <>
      <SongTable songs={showAll ? songs : songs.slice(0, 5)} layout="artist" listId={listId} onPlayTrack={onPlay} />
      {songs.length > 5 && (
        <button type="button" aria-controls={listId} aria-expanded={showAll} onClick={() => setShowAll(value => !value)} className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-violet-200/20 px-4 py-2 text-xs font-semibold text-violet-100 transition hover:border-violet-200/50 hover:bg-violet-200/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          {showAll ? 'Thu gọn' : 'Xem thêm'} <ChevronDown size={15} aria-hidden="true" className={showAll ? 'rotate-180' : ''} />
        </button>
      )}
    </>
  )
}

export function PopularSongs({ state, onPlay, title = 'Phổ biến', pendingId = null, currentId = null }) {
  const detailed = state.items.some((item) => typeof item.isPlayable === 'boolean')
  return (
    <section className="px-5 pt-8 sm:px-8" aria-label={title}>
      <SectionHeading title={title} />
      {state.status === 'loading' && <ol role="status" aria-label="Đang tải bài hát phổ biến" className="mt-4 space-y-2">{[0, 1, 2, 3, 4].map((index) => <li key={index} className="h-14 animate-pulse rounded-lg bg-white/[0.04]" />)}</ol>}
      {state.status === 'error' && <SectionError label="bài hát phổ biến" onRetry={state.retry} />}
      {state.status === 'ready' && (state.items.length === 0
        ? <div className="mt-4"><EmptyState compact icon={Music2} title="Chưa có bài hát công khai" description="Bài hát của nghệ sĩ sẽ xuất hiện ở đây khi được phát hành." /></div>
        : detailed ? <ArtistTrackList songs={state.items} onPlay={onPlay} />
        : <ol className="mt-3">{state.items.map((item, index) => {
          const active = currentId === item.id
          const pending = pendingId === item.id
          return (
            <li key={item.id}>
              <button type="button" onClick={() => onPlay?.(item)} aria-label={`Phát ${item.title}`} className="group grid w-full grid-cols-[1.75rem_minmax(0,1fr)_auto] items-center gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300 sm:grid-cols-[1.75rem_minmax(0,1fr)_9rem_3.5rem] sm:px-3">
                <span className="grid place-items-center text-sm tabular-nums text-zinc-400">
                  {pending ? <Loader2 size={15} className="animate-spin text-violet-300" aria-hidden="true" />
                    : <><span className={`group-hover:hidden ${active ? 'text-violet-300' : ''}`}>{index + 1}</span><Play size={15} className="hidden fill-current text-white group-hover:block" aria-hidden="true" /></>}
                </span>
                <span className="flex min-w-0 items-center gap-3">
                  <TrackCover track={{ id: item.id, title: item.title, coverUrl: item.coverUrl }} className="h-10 w-10 shrink-0 rounded" />
                  <span className="min-w-0">
                    <span className={`block truncate text-sm font-semibold ${active ? 'text-violet-300' : 'text-white'}`}>{item.title}</span>
                    <span className="block truncate text-xs text-zinc-400">
                      <span className="sm:hidden">{item.plays != null ? `${formatCount(item.plays)} lượt nghe` : item.album?.title ?? ''}</span>
                      <span className="hidden sm:inline">{item.album?.title ?? ''}</span>
                    </span>
                  </span>
                </span>
                <span className="hidden text-right text-sm tabular-nums text-zinc-400 sm:block">{item.plays != null ? formatCount(item.plays) : '—'}</span>
                <span className="text-right text-sm tabular-nums text-zinc-400">{item.durationSeconds != null ? formatDuration(item.durationSeconds) : ''}</span>
              </button>
            </li>
          )
        })}</ol>)}
    </section>
  )
}

const releaseKind = (album) => album.trackCount === 1 ? 'single' : 'album'
const releaseFilters = [{ id: 'all', label: 'Tất cả' }, { id: 'album', label: 'Album' }, { id: 'single', label: 'Đĩa đơn' }]

export function Discography({ state }) {
  const [filter, setFilter] = useState('all')
  const items = state.items ?? []
  const kinds = new Set(items.map(releaseKind))
  const visible = filter === 'all' ? items : items.filter((album) => releaseKind(album) === filter)
  return (
    <section className="px-5 pt-10 sm:px-8" aria-label="Album và đĩa đơn">
      <SectionHeading title="Album và đĩa đơn" />
      {state.status === 'loading' && <div role="status" aria-label="Đang tải album" className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">{[0, 1, 2, 3, 4].map((index) => <div key={index} className="aspect-[4/5] animate-pulse rounded-xl bg-white/[0.04]" />)}</div>}
      {state.status === 'error' && <SectionError label="album" onRetry={state.retry} />}
      {state.status === 'ready' && (items.length === 0
        ? <div className="mt-4"><EmptyState compact icon={Disc3} title="Chưa có album hoặc đĩa đơn" description="Nghệ sĩ chưa phát hành album công khai." /></div>
        : <>
          {kinds.size > 1 && <ExpandableChipList className="mt-4" label="Lọc loại phát hành" items={releaseFilters} selected={filter} onSelect={setFilter} />}
          <div data-cinematic-stagger className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {visible.map((album) => <AlbumCard key={album.id} album={{ id: album.id, title: album.title, coverArt: album.coverUrl ?? null, releaseDate: album.releaseYear ? String(album.releaseYear) : undefined }} artistName={releaseKind(album) === 'single' ? 'Đĩa đơn' : 'Album'} showCoverLabel={false} />)}
          </div>
        </>)}
    </section>
  )
}

const playlistVariants = ['violet', 'ocean', 'sunset', 'rose', 'forest', 'night']

export function FeaturedPlaylists({ state }) {
  if (state.status === 'ready' && state.items.length === 0) return null
  return (
    <section className="px-5 pt-10 sm:px-8" aria-label="Có mặt trong playlist">
      <SectionHeading title="Có mặt trong playlist" />
      {state.status === 'loading' && <p role="status" className="mt-4 text-sm text-zinc-400">Đang tải playlist…</p>}
      {state.status === 'error' && <SectionError label="playlist" onRetry={state.retry} />}
      {state.status === 'ready' && <div data-cinematic-stagger className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {state.items.map((playlist, index) => (
          <Link key={playlist.id} to={'/playlist/' + encodeURIComponent(playlist.id)} data-aura-tilt="card" data-cinematic-card className="aura-card group min-w-0 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
            <div data-cinematic-art className="artwork-card-frame aspect-square rounded-lg">
              <PlaylistArtwork playlist={{ ...playlist, cover: playlistVariants[index % playlistVariants.length] }} className="h-full w-full rounded-lg" />
            </div>
            <p className="mt-3 flex items-center gap-1.5 truncate text-sm font-semibold text-white group-hover:underline"><ListMusic size={14} className="shrink-0 text-zinc-400" aria-hidden="true" />{playlist.title}</p>
          </Link>
        ))}
      </div>}
    </section>
  )
}

function ArtistSkeleton() {
  return (
    <div className="animate-pulse px-5 pb-12 pt-10 sm:px-8 sm:pt-14" aria-busy="true" aria-label="Đang tải hồ sơ nghệ sĩ">
      <div className="flex flex-col items-center gap-6 sm:flex-row sm:items-end sm:gap-8">
        <div className="h-40 w-40 rounded-full bg-white/[0.06] sm:h-52 sm:w-52" />
        <div className="w-full max-w-md space-y-3"><div className="mx-auto h-3 w-16 rounded bg-white/[0.06] sm:mx-0" /><div className="mx-auto h-12 w-3/4 rounded bg-white/[0.08] sm:mx-0" /><div className="mx-auto h-3 w-32 rounded bg-white/[0.06] sm:mx-0" /></div>
      </div>
      <div className="mt-10 space-y-2">{[0, 1, 2, 3, 4].map((index) => <div key={index} className="h-14 rounded-lg bg-white/[0.04]" />)}</div>
    </div>
  )
}

export default function ArtistPage({ artistId }) {
  const store = useStore()
  const player = usePlayer()
  const { status, artist, retry } = useArtistProfile(artistId)
  // `{ ids, single }`: songs whose fresh metadata was loaded and now wait for the catalog.
  const [pending, setPending] = useState(null)
  const [loadingId, setLoadingId] = useState(null)
  const pendingRef = useRef(null)
  const [followerCount, setFollowerCount] = useState(null)
  const [totalPlays, setTotalPlays] = useState(null)
  const ready = status === 'ready'
  // Sections wait for the public profile so an unknown artist never fans out requests.
  const sectionId = ready ? artistId : null
  const songs = useArtistSection(sectionId, 'songs', retry, { allSongs: true })
  const albums = useArtistSection(sectionId, 'albums', retry)
  const playlists = useArtistSection(sectionId, 'playlists', retry, { details: true })

  useEffect(() => {
    setFollowerCount(null)
    setTotalPlays(null)
    if (!ready) return undefined
    return watchFollowerCount({ artistId, onCount: setFollowerCount, onPlays: setTotalPlays, target: globalThis })
  }, [artistId, ready])

  const unavailable = useCallback(() => store.toast('Bài hát này hiện không khả dụng.', 'error'), [store.toast])

  const startPlayback = async (items, single, key, options) => {
    if (pendingRef.current) return
    pendingRef.current = key
    setLoadingId(key)
    const results = await Promise.all(items.map((item) => loadPlayableArtistSong(item.id, store).catch(() => null)))
    if (pendingRef.current !== key) return
    const playable = results.filter(Boolean)
    if (!playable.length) {
      pendingRef.current = null
      setLoadingId(null)
      unavailable()
      return
    }
    store.rememberTracks(playable)
    setPending({ ids: playable.map((metadata) => String(metadata.id ?? metadata.song_id)), single, options })
  }
  const playableSongs = useMemo(() => songs.items.filter((item) => item.isPlayable !== false), [songs.items])
  const playSong = (item, options) => {
    if (player.track?.id === item.id && store.isPlayable(item.id)) return player.togglePlayback()
    return startPlayback([item], true, item.id, options)
  }
  const playAll = () => startPlayback(playableSongs.slice(0, MAX_QUEUE_ITEMS), false, 'all')

  useEffect(() => {
    if (!pending) return
    const tracks = pending.ids.map((id) => store.findTrack(id))
    if (pending.single) {
      const outcome = pendingArtistSongOutcome(player.catalogReadyForPlayback, tracks[0], store.isPlayable(pending.ids[0]))
      if (outcome === 'waiting') return
      if (outcome === 'play') {
        const queue = playableSongs.map((song) => store.findTrack(song.id)).filter(Boolean)
        player.playTrack(tracks[0], queue, null, pending.options)
      } else unavailable()
    } else {
      if (!player.catalogReadyForPlayback) return
      const playable = tracks.filter((track, index) => track && store.isPlayable(pending.ids[index]))
      if (playable.length) player.playCollection(playable)
      else unavailable()
    }
    pendingRef.current = null
    setLoadingId(null)
    setPending(null)
  }, [pending, playableSongs, player.catalogReadyForPlayback, store.findTrack, store.isPlayable, unavailable, player.playTrack, player.playCollection])

  useEffect(() => {
    pendingRef.current = null
    setLoadingId(null)
    setPending(null)
  }, [artistId])

  useEffect(() => {
    if (!artist?.name) return undefined
    const previousTitle = document.title
    document.title = `${artist.name} | AuraTune`
    return () => { document.title = previousTitle }
  }, [artist?.name])

  const copy = async () => {
    try {
      await copyArtistLink(artist.id)
      store.toast('Đã sao chép liên kết nghệ sĩ.')
    } catch {
      store.toast('Không thể sao chép liên kết. Vui lòng thử lại.', 'error')
    }
  }
  if (status === 'loading') return <ArtistSkeleton />
  if (status === 'error') return <div className="px-5 py-10 sm:px-8"><ErrorState title="Không tải được hồ sơ nghệ sĩ" description="Dữ liệu tạm thời chưa tải được. Vui lòng thử lại." onRetry={retry} /></div>
  if (status === 'not-found') return <NotFound title="Không tìm thấy nghệ sĩ" description="Nghệ sĩ bạn tìm không có trên AuraTune." />
  const canPlay = songs.status === 'ready' && playableSongs.length > 0
  const playControl = (
    <button type="button" onClick={playAll} disabled={!canPlay || loadingId !== null} aria-label={`Phát nhạc của ${artist.name}`} className="aura-play-button grid h-14 w-14 place-items-center rounded-full transition hover:scale-105 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:scale-100">
      {loadingId === 'all' ? <Loader2 size={22} className="animate-spin" aria-hidden="true" /> : <Play size={24} className="ml-0.5 fill-current" aria-hidden="true" />}
    </button>
  )
  return (
    <ArtistIdentity artist={artist} onCopy={copy} followerCount={followerCount} totalPlays={totalPlays} playControl={playControl} followControl={<FollowButton artistId={artist.id} onUnavailable={retry} />}>
      <PopularSongs state={songs} title="Bài hát nổi bật" onPlay={playSong} pendingId={loadingId} currentId={player.track?.id ?? null} />
      <Discography state={albums} />
      <FeaturedPlaylists state={playlists} />
    </ArtistIdentity>
  )
}
