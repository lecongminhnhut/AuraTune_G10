import { useState } from 'react'
import { Heart, ListMusic, Plus, Sparkles } from '../../components/icons/index.jsx'
import PlaylistCard from '../../components/playlist/PlaylistCard.jsx'
import { AlbumCard, ArtistCard } from '../../components/playlist/MediaCards.jsx'
import { EmptyState, ErrorState, LoginRequired, PageHeader, SectionHeading, primaryButton, secondaryButton } from '../../components/common/ui.jsx'
import ExpandableChipList from '../../components/common/ExpandableChipList.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { Link } from '../../utils/navigation.jsx'
import { normalizeText } from '../../utils/textNormalization.js'

const grid = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
const filters = [{ id: 'all', label: 'Tất cả' }, { id: 'playlists', label: 'Playlist', icon: 'playlist' }, { id: 'albums', label: 'Album', icon: 'album' }, { id: 'artists', label: 'Nghệ sĩ', icon: 'artist' }]

function SavedAlbumCard({ album, artistName }) {
  const store = useStore()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  const removeAlbum = async () => {
    if (pending) return
    setPending(true)
    setError(null)
    const result = await store.removeSavedAlbum(album.id)
    if (!result.ok) setError(`${result.error} Please try again.`)
    setPending(false)
  }

  return (
    <div className={pending ? 'opacity-60' : ''}>
      <AlbumCard album={{ ...album, cover: album.cover ?? album.coverArt, releaseDate: album.releaseDate ?? (album.releaseYear ? String(album.releaseYear) : undefined) }} artistName={artistName ?? album.artist?.name} />
      <button type="button" onClick={removeAlbum} disabled={pending} className="mt-2 w-full rounded-full border border-white/15 px-3 py-1.5 text-xs font-semibold text-zinc-300 transition hover:border-rose-300/50 hover:text-rose-200 disabled:cursor-not-allowed disabled:opacity-50">
        {pending ? 'Removing...' : 'Remove from saved'}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-rose-300">{error}</p>}
    </div>
  )
}

export default function LibraryPage() {
  const store = useStore()
  const player = usePlayer()
  const [filter, setFilter] = useState('all')
  const [query, setQuery] = useState('')
  const needle = normalizeText(query.trim())
  const matches = (text) => !needle || normalizeText(text).includes(needle)

  const playlists = [store.likedPlaylist, ...store.userPlaylists].filter(Boolean).map((playlist) => store.findPlaylistById(playlist.id) ?? playlist)
  const albums = store.library.savedAlbums
  const artists = store.followingList.artists

  if (!store.currentUser) return <LoginRequired description="Đăng nhập để xem playlist, album đã lưu và nghệ sĩ bạn theo dõi." />

  const shownPlaylists = playlists.filter((playlist) => matches(playlist.title))
  const shownAlbums = albums.filter((album) => matches(album.title))
  const shownArtists = artists.filter((artist) => matches(artist.name))

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Thư viện của bạn" title="Thư viện" description="Playlist, album và nghệ sĩ bạn đã lưu.">
        <div className="flex gap-2">
          <Link to="/ai-playlist" className={secondaryButton}><Sparkles size={15} /> AI Playlist</Link>
          <button type="button" onClick={() => store.openCreatePlaylist()} className={primaryButton}><Plus size={15} /> Tạo playlist</button>
        </div>
      </PageHeader>
      <div className="px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <ExpandableChipList className="basis-full sm:flex-1" label="Lọc thư viện" optionRole="tab" items={filters} selected={filter} onSelect={setFilter} />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm trong thư viện" aria-label="Tìm trong thư viện" className="aura-focus h-9 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs text-white outline-none focus:border-violet-300/50 sm:w-56" />
        </div>

        {(filter === 'all' || filter === 'playlists') && (
          <section className="mt-8">
            <SectionHeading title="Playlist" />
            {store.playlistsStatus === 'loading' ? (
              <p role="status" aria-live="polite" className="py-4 text-zinc-400">Đang tải playlist…</p>
            ) : store.playlistsStatus === 'error' ? (
              <div className="mt-4"><ErrorState compact title="Không tải được playlist" description="Dịch vụ playlist đang gặp sự cố. Dữ liệu của bạn vẫn an toàn." onRetry={store.refreshRemoteLibrary} /></div>
            ) : (
              <>
                {shownPlaylists.length ? <div data-cinematic-stagger className={grid}>{shownPlaylists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPlayPlaylist={player.playPlaylist} />)}</div> : <div className="mt-4"><EmptyState compact icon={Heart} title="Không có playlist phù hợp" description="Thử tìm bằng tên khác." /></div>}
                {!needle && store.userPlaylists.length === 0 && (
                  <div className="mt-4">
                    <EmptyState compact icon={ListMusic} title="Bạn chưa tạo playlist nào" description="Tạo playlist đầu tiên để gom những bài bạn muốn nghe cùng nhau.">
                      <button type="button" onClick={() => store.openCreatePlaylist()} className={primaryButton}><Plus size={15} /> Tạo playlist</button>
                    </EmptyState>
                  </div>
                )}
              </>
            )}
          </section>
        )}
        {(filter === 'all' || filter === 'albums') && (
          <section className="mt-10">
            <SectionHeading title="Album đã lưu" />
            {store.savedAlbumsLoading ? <p role="status" className="py-4 text-zinc-400">Đang tải album đã lưu...</p> : store.savedAlbumsError ? <button type="button" onClick={store.refreshSavedAlbums} className="py-4 text-sm text-violet-300 hover:underline">Không tải được album đã lưu. Thử lại.</button> : shownAlbums.length ? <div data-cinematic-stagger className={grid}>{shownAlbums.map((album) => <SavedAlbumCard key={album.id} album={album} artistName={album.artist?.name} />)}</div> : <div className="mt-4"><EmptyState compact title="Chưa lưu album nào" description="Bấm “Lưu album” trên trang album để thêm vào đây." /></div>}
          </section>
        )}
        {(filter === 'all' || filter === 'artists') && (
          <section className="mt-10">
            <SectionHeading title="Nghệ sĩ đang theo dõi" action="Xem tất cả" actionTo="/following" />
            {store.followingList.status === 'loading' ? <p role="status" className="py-4 text-zinc-400">Đang tải nghệ sĩ…</p> : store.followingList.status !== 'confirmed' ? <ErrorState compact onRetry={store.followingList.retry} /> : shownArtists.length ? <div data-cinematic-stagger className={grid}>{shownArtists.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}</div> : <div className="mt-4"><EmptyState compact title="Chưa theo dõi nghệ sĩ nào phù hợp" /></div>}
          </section>
        )}
      </div>
    </div>
  )
}
