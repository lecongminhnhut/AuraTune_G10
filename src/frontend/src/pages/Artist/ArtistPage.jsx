import { useEffect, useId, useRef, useState } from 'react'
import { ChevronDown, Share2, UserRound } from 'lucide-react'
import { ErrorState, NotFound, SectionHeading } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { AlbumCard } from '../../components/playlist/MediaCards.jsx'
import PlaylistCard from '../../components/playlist/PlaylistCard.jsx'
import SongTable from '../../components/song/SongTable.jsx'
import { useStore } from '../../context/AppStore.jsx'
import FollowButton from '../../components/artist/FollowButton.jsx'
import { useArtistProfile } from '../../hooks/useArtistProfile.js'
import { copyArtistLink } from '../../utils/artistRoute.js'
import { loadArtistSection } from '../../services/artistProfileService.js'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { loadPlayableArtistSong, pendingArtistSongOutcome } from '../../utils/artistPlayback.js'

function safeImage(value) {
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null
  } catch { return null }
}

export function ArtistImage({ name, imageUrl }) {
  const [failed, setFailed] = useState(false)
  const source = safeImage(imageUrl)
  if (!source || failed) {
    return <div role="img" aria-label="Ảnh nghệ sĩ chưa được cung cấp" className="grid h-full w-full place-items-center bg-zinc-800 text-zinc-500"><UserRound className="h-1/2 w-1/2" aria-hidden="true" /></div>
  }
  return <img src={source} alt={`Ảnh nghệ sĩ ${name}`} referrerPolicy="no-referrer" onError={() => setFailed(true)} className="h-full w-full object-cover" />
}

// Pure public presentation is also exercised independently of auth/player state.
export function ArtistIdentity({ artist, onCopy, followControl = null, children = null }) {
  return (
    <div className="pb-12">
      <section className="relative overflow-hidden bg-gradient-to-br from-violet-900/60 via-violet-950/30 to-transparent px-5 pb-6 pt-7 sm:px-8 sm:pb-8 sm:pt-9">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-36 h-80 w-80 rounded-full bg-fuchsia-500/20 blur-[100px]" />
        <div className="relative flex items-end gap-4 sm:gap-7">
          <div className="h-24 w-24 shrink-0 overflow-hidden rounded-full shadow-2xl shadow-black/50 ring-1 ring-white/15 sm:h-40 sm:w-40 lg:h-44 lg:w-44">
            <ArtistImage key={`${artist.id}/${artist.imageUrl}`} name={artist.name} imageUrl={artist.imageUrl} />
          </div>
          <div className="min-w-0 pb-1 sm:pb-2">
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-violet-200">Nghệ sĩ</p>
            <h1 className="mt-1.5 break-words text-4xl font-extrabold tracking-[-0.055em] text-white sm:text-6xl lg:text-7xl">{artist.name}</h1>
          </div>
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-3 px-5 pt-2 sm:px-8">
        {followControl}
        <button type="button" onClick={onCopy} aria-label={`Sao chép liên kết nghệ sĩ ${artist.name}`} className="flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-zinc-300 transition hover:border-white/50 hover:text-white"><Share2 size={16} aria-hidden="true" /> Sao chép liên kết</button>
      </div>
      {children}
      <section className="px-5 pt-9 sm:px-8">
        <SectionHeading title="Giới thiệu" />
        <div className="mt-4 rounded-xl bg-white/[0.035] p-5">
          {artist.biography?.trim()
            ? <p className="whitespace-pre-wrap break-words text-sm leading-7 text-zinc-300">{artist.biography}</p>
            : <p className="text-sm italic text-zinc-500">Nghệ sĩ chưa cung cấp tiểu sử.</p>}
        </div>
      </section>
    </div>
  )
}

function ArtistTrackList({ songs }) {
  const store = useStore()
  const player = usePlayer()
  const listId = useId()
  const [showAll, setShowAll] = useState(false)
  const [pending, setPending] = useState(null)
  const pendingRef = useRef(null)
  const playSong = async (item) => {
    if (player.track.id === item.id && store.isPlayable(item.id)) {
      pendingRef.current = null
      setPending(null)
      player.togglePlayback()
      return
    }
    const request = { id: item.id }
    pendingRef.current = request
    const metadata = await loadPlayableArtistSong(item.id, store)
    if (pendingRef.current !== request) return
    if (!metadata) {
      pendingRef.current = null
      setPending(null)
      store.toast('Bài hát này hiện không khả dụng.', 'error')
      return
    }
    store.rememberTracks([...songs.filter(song => song.isPlayable), metadata])
    setPending(request)
  }
  useEffect(() => {
    if (!pending || pendingRef.current !== pending) return
    const track = store.findTrack(pending.id)
    const outcome = pendingArtistSongOutcome(Boolean(track), track, store.isPlayable(pending.id))
    if (outcome === 'waiting') return
    pendingRef.current = null
    setPending(null)
    if (outcome === 'play') {
      const queue = songs.filter(song => song.isPlayable).map(song => store.findTrack(song.id)).filter(Boolean)
      player.playTrack(track, queue)
    } else {
      store.toast('Bài hát này hiện không khả dụng.', 'error')
    }
  }, [pending, songs, player.playTrack, store.findTrack, store.isPlayable, store.toast])
  useEffect(() => () => { pendingRef.current = null }, [])

  return (
    <>
      <SongTable songs={showAll ? songs : songs.slice(0, 5)} layout="artist" listId={listId} onPlayTrack={playSong} />
      {songs.length > 5 && (
        <button type="button" aria-controls={listId} aria-expanded={showAll} onClick={() => setShowAll(value => !value)} className="mt-3.5 inline-flex items-center gap-2 rounded-full border border-violet-200/20 px-4 py-2 text-xs font-semibold text-violet-100 transition hover:border-violet-200/50 hover:bg-violet-200/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
          {showAll ? 'Thu gọn' : 'Xem thêm'} <ChevronDown size={15} aria-hidden="true" className={showAll ? 'rotate-180' : ''} />
        </button>
      )}
    </>
  )
}

export function ArtistContentSection({ artistId, artistName, section, title, onUnavailable }) {
  const [state, setState] = useState({ status: 'loading', items: [] })
  const [attempt, setAttempt] = useState(0)
  const isSongs = section === 'songs'
  const isAlbum = section === 'albums'

  useEffect(() => {
    const controller = new AbortController()
    setState({ status: 'loading', items: [] })
    loadArtistSection(artistId, section, { signal: controller.signal, allSongs: isSongs, details: !isSongs })
      .then(items => { if (!controller.signal.aborted) setState({ status: 'ready', items }) })
      .catch(error => {
        if (controller.signal.aborted || error.name === 'AbortError') return
        if (error.kind === 'not-found') onUnavailable?.()
        setState({ status: 'error', items: [] })
      })
    return () => controller.abort()
  }, [artistId, section, isSongs, attempt, onUnavailable])

  if (section === 'playlists' && state.status === 'ready' && state.items.length === 0) return null

  return (
    <section className="px-5 pt-9 sm:px-8" aria-label={title}>
      <SectionHeading title={title} />
      {state.status === 'loading' && <SectionSkeleton variant={isSongs ? 'rows' : 'cards'} count={isSongs ? 5 : 2} label={`Đang tải ${title.toLowerCase()}`} />}
      {state.status === 'error' && <SectionError message={`Không tải được ${title.toLowerCase()}.`} onRetry={() => setAttempt(value => value + 1)} />}
      {state.status === 'ready' && (state.items.length === 0
        ? <SectionEmpty>{isSongs ? 'Nghệ sĩ chưa có bài hát công khai.' : 'Nghệ sĩ chưa có album công khai.'}</SectionEmpty>
        : isSongs ? <ArtistTrackList songs={state.items} /> : (
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
            {state.items.map(item => isAlbum
              ? <AlbumCard key={item.id} album={item} artistName={artistName} showCoverLabel={false} />
              : <PlaylistCard key={item.id} playlist={item} showCoverLabel={false} />)}
          </div>
        ))}
    </section>
  )
}

export default function ArtistPage({ artistId }) {
  const store = useStore()
  const { status, artist, retry } = useArtistProfile(artistId)
  useEffect(() => {
    if (!artist) return undefined
    const previousTitle = document.title
    document.title = `${artist.name} | AuraTune`
    return () => { document.title = previousTitle }
  }, [artist])
  const copy = async () => {
    try {
      await copyArtistLink(artist.id)
      store.toast('Đã sao chép liên kết nghệ sĩ.')
    } catch {
      store.toast('Không thể sao chép liên kết. Vui lòng thử lại.', 'error')
    }
  }
  if (status === 'loading') return (
    <div className="px-5 pb-10 pt-7 sm:px-8" aria-busy="true" aria-label="Đang tải hồ sơ nghệ sĩ">
      <div className="mb-9 flex animate-pulse items-end gap-4 sm:gap-7" aria-hidden="true"><div className="h-24 w-24 shrink-0 rounded-full bg-white/[0.06] sm:h-40 sm:w-40" /><div className="mb-2 h-8 w-36 rounded bg-white/[0.06] sm:h-12 sm:w-60" /></div>
      <SectionSkeleton variant="rows" label="Đang tải bài hát nổi bật" />
    </div>
  )
  if (status === 'error') return <div className="px-5 py-10 sm:px-8"><ErrorState title="Không tải được hồ sơ nghệ sĩ" description="Dữ liệu tạm thời chưa tải được. Vui lòng thử lại." onRetry={retry} /></div>
  if (status === 'not-found') return <NotFound title="Không tìm thấy nghệ sĩ" description="Nghệ sĩ bạn tìm không có trên AuraTune." />
  return (
    <ArtistIdentity key={artist.id} artist={artist} onCopy={copy} followControl={<FollowButton artistId={artist.id} onUnavailable={retry} />}>
      <ArtistContentSection artistId={artist.id} section="songs" title="Bài hát nổi bật" onUnavailable={retry} />
      <ArtistContentSection artistId={artist.id} artistName={artist.name} section="albums" title="Album" onUnavailable={retry} />
      <ArtistContentSection artistId={artist.id} section="playlists" title="Playlist liên quan" onUnavailable={retry} />
    </ArtistIdentity>
  )
}
