import { useEffect, useMemo } from 'react'
import Icon from '../../components/common/Icon.jsx'
import Logo from '../../components/common/Logo.jsx'
import PlaylistCard from '../../components/playlist/PlaylistCard.jsx'
import PlaylistArtwork from '../../components/playlist/PlaylistArtwork.jsx'
import { AlbumArtwork, AlbumCard, ArtistCard, GenreTile } from '../../components/playlist/MediaCards.jsx'
import SongRow from '../../components/song/SongRow.jsx'
import { SectionHeading } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { formatTotalDuration, fromApiPlaylist, toCatalogTrack, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import useSectionData from '../../hooks/useSectionData.js'
import { fetchFeaturedArtists, fetchNewAlbums, fetchPopularSongs, fetchPublicPlaylists } from '../../services/homeApi.js'
import { genres } from '../../config/genres.js'
import { Link, loginPath, navigate } from '../../utils/navigation.jsx'
import {
  HOME_PREVIEW_LIMIT,
  allSectionsFailed,
  selectAlbumTracks,
  selectChartTracks,
  selectRecentTracks,
  toAlbumCard,
  toArtistCard,
} from '../../utils/homeSections.js'
import RecommendationFeed from '../../components/recommendation/RecommendationFeed.jsx'
import MoodDiscoverySection from '../../components/mood/MoodDiscoverySection.jsx'
import TrackCover from '../../components/song/TrackCover.jsx'
import { getDurationSeconds } from '../../utils/playback.js'

const gridClass = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'
const formatCount = (count) => new Intl.NumberFormat('vi-VN').format(count)

// Group 020 Home (021-025): sections load and fail independently.
export default function HomePage() {
  const store = useStore()
  const player = usePlayer()
  const { publicTracks, currentUser, library, aiAvailable, catalogLoaded, catalogError, reloadCatalog, findTrack, isPlayable, rememberTracks } = store

  const popular = useSectionData((options) => fetchPopularSongs({ limit: HOME_PREVIEW_LIMIT, ...options }), 'popular')
  const newAlbums = useSectionData((options) => fetchNewAlbums({ limit: HOME_PREVIEW_LIMIT, ...options }), 'albums')
  const featured = useSectionData((options) => fetchFeaturedArtists({ limit: HOME_PREVIEW_LIMIT, ...options }), 'artists')
  const publicPlaylists = useSectionData((options) => fetchPublicPlaylists(options), 'playlists')
  // Catalog mixes (#85): shown in "Tuyển tập dành cho bạn" when there is no public playlist.
  const catalogMixes = useMemo(() => {
    const shuffle = (items) => {
      const result = [...items]
      for (let index = result.length - 1; index > 0; index -= 1) {
        const other = Math.floor(Math.random() * (index + 1))
        ;[result[index], result[other]] = [result[other], result[index]]
      }
      return result
    }
    const presets = [
      { title: 'Khám phá hôm nay', description: 'Một vài bài hát được chọn ngẫu nhiên từ catalog AuraTune.', cover: 'aurora' },
      { title: 'Nghe thêm một chút', description: 'Tuyển tập thay đổi theo catalog nhạc hiện có.', cover: 'ocean' },
      { title: 'Giai điệu bất ngờ', description: 'Những bài hát khác đang có trong kho nhạc.', cover: 'violet' },
      { title: 'Nhịp điệu mới', description: 'Một lựa chọn ngẫu nhiên khác từ catalog AuraTune.', cover: 'sunset' },
      { title: 'Ngẫu hứng mỗi ngày', description: 'Thêm vài giai điệu đang có trong kho nhạc.', cover: 'forest' },
    ]
    return presets.map((preset, index) => {
      const selected = shuffle(publicTracks).slice(0, 5)
      return { ...preset, id: `home-pick-${index}`, trackIds: selected.map((track) => track.id), songs: selected, count: selected.length, duration: formatTotalDuration(selected.reduce((sum, track) => sum + getDurationSeconds(track.duration), 0)) }
    }).filter((playlist) => playlist.count > 0)
  }, [publicTracks])

  // Ranked songs become known tracks, so they can be played even before the catalog arrives.
  useEffect(() => { if (popular.data?.items?.length) rememberTracks(popular.data.items) }, [popular.data, rememberTracks])

  const trending = useMemo(() => selectChartTracks(popular.data?.items, { toTrack: toCatalogTrack, findTrack, isPlayable }), [popular.data, findTrack, isPlayable])
  const albums = useMemo(() => (newAlbums.data?.items ?? []).map(toAlbumCard), [newAlbums.data])
  const artists = useMemo(() => (featured.data?.items ?? []).map(toArtistCard), [featured.data])
  const playlists = useMemo(() => (publicPlaylists.data ?? []).slice(0, HOME_PREVIEW_LIMIT).map(fromApiPlaylist), [publicPlaylists.data])
  const recentTracks = useMemo(() => selectRecentTracks(library.history, { findTrack, isPlayable }), [library.history, findTrack, isPlayable])

  const catalogStatus = catalogError ? 'error' : (catalogLoaded ? 'ready' : 'loading')
  const everythingFailed = allSectionsFailed([catalogStatus, popular.status, newAlbums.status, featured.status, publicPlaylists.status])
  const retryAll = () => {
    if (catalogError) reloadCatalog()
    for (const section of [popular, newAlbums, featured, publicPlaylists]) if (section.status === 'error') section.retry()
  }

  const playAlbum = (album) => {
    const tracks = selectAlbumTracks(album, { findTrack, isPlayable })
    if (!tracks.length) { store.toast(`Album “${album.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playAlbum(tracks)
  }
  const playPlaylist = (playlist) => {
    const tracks = selectAlbumTracks(playlist, { findTrack, isPlayable })
    if (!tracks.length) { store.toast(`Playlist “${playlist.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playCollection(tracks, { playlistId: playlist.id })
  }

  const playCatalogMix = (playlist) => player.playCollection(playlist.songs || [])
  const openCatalogMix = (playlist) => navigate(`/playlist/recommended?${new URLSearchParams({ ids: playlist.trackIds.join(','), title: playlist.title })}`)

  const shortcutPlaylists = playlists.slice(0, 3)
  const spotlightAlbum = albums.find(album => album.coverArt)
  const likes = store.likedPlaylist ?? { id: 'liked', title: 'Bài hát đã thích', cover: 'rose' }
  // Guests get public playlists, or popular tracks when there are none (022-FR-003, FR-007).
  const recommendedTitle = currentUser
    ? (aiAvailable ? 'Có thể bạn sẽ thích' : 'Phổ biến trên AuraTune')
    : (playlists.length ? 'Playlist gợi ý' : 'Phổ biến trên AuraTune')

  return (
    <div className="pb-12">
      <section data-aura-banner className="aura-detail-hero overflow-hidden px-5 pb-8 pt-5 sm:px-8 sm:pt-7">
        <div className="relative flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-violet-200/80">{currentUser ? `Chào ${currentUser.displayName}` : 'Thứ bạn muốn nghe, ở đây'}</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-[-0.045em] text-white sm:text-5xl">Tối nay, nghe gì?</h1>
          </div>
          <Logo variant="feature" decorative />
        </div>

        <div className="mt-7 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <button type="button" data-aura-tilt="banner" onClick={() => player.playCollection(publicTracks)} disabled={!publicTracks.length} className="aura-mix group relative min-h-[240px] overflow-hidden rounded-2xl border border-violet-200/20 p-6 text-left shadow-glow hover:border-violet-300/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-200 disabled:opacity-60 sm:min-h-[270px] sm:p-8">
            <span aria-hidden="true" className="aura-mix-orbit"><span className="aura-mix-record" /></span>
            <div className="aura-mix-copy flex h-full flex-col justify-between">
              <div>
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/20 px-3 py-1.5 text-[10px] font-bold tracking-[0.18em] text-violet-100"><Icon name="spark" size={14} /> AURATUNE MIX</span>
                <h2 className="mt-5 max-w-md text-2xl font-bold leading-tight sm:text-3xl">Giai điệu hợp với<br className="hidden sm:block" /> khoảnh khắc của bạn.</h2>
                <p className="mt-2 max-w-sm text-sm leading-6 text-white/70">Một tuyển tập được làm mới mỗi ngày, bắt đầu từ những gì bạn yêu thích.</p>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white">{catalogLoaded ? 'Phát Aura Mix' : 'Đang tải kho nhạc…'} <span className="transition group-hover:translate-x-1">→</span></span>
            </div>
          </button>

          <div className="grid grid-cols-2 content-start gap-2.5">
            {recentTracks.length > 0 ? recentTracks.map((track) => (
              <button key={track.id} type="button" data-aura-tilt="card" onClick={() => player.playTrack(track, recentTracks)} aria-label={`Phát ${track.title} và các bài nghe gần đây`} className="aura-card group flex min-w-0 items-center gap-3 overflow-hidden rounded-lg pr-2 text-left">
                <TrackCover track={track} className="h-14 w-14 shrink-0 rounded-l-lg" />
                <span className="min-w-0"><span className="line-clamp-1 text-xs font-semibold leading-4 text-zinc-100">{track.title}</span><span className="mt-0.5 line-clamp-1 text-[10px] text-zinc-500">{track.artist}</span></span>
              </button>
            )) : shortcutPlaylists.length ? shortcutPlaylists.map((item) => (
              <Link key={item.id} to={`/playlist/${item.id}`} data-aura-tilt="card" className="aura-card group flex min-w-0 items-center gap-3 overflow-hidden rounded-lg pr-2 text-left">
                <PlaylistArtwork playlist={item} className="h-14 w-14 shrink-0 rounded-l-lg" />
                <span className="line-clamp-2 text-xs font-semibold leading-4 text-zinc-100">{item.title}</span>
              </Link>
            )) : spotlightAlbum ? (
              <Link to={`/album/${spotlightAlbum.id}`} data-aura-tilt="card" className="aura-card col-span-2 flex min-w-0 items-center gap-4 rounded-xl p-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-300">
                <AlbumArtwork album={spotlightAlbum} className="aspect-square w-24 shrink-0 rounded-lg shadow-lg sm:w-32" />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-violet-200">Album mới</p>
                  <p className="mt-1 line-clamp-2 text-lg font-semibold leading-tight text-white">{spotlightAlbum.title}</p>
                  {spotlightAlbum.artistName && <p className="mt-1 truncate text-sm text-zinc-300">{spotlightAlbum.artistName}</p>}
                </div>
              </Link>
            ) : currentUser && <p className="col-span-2 rounded-lg bg-white/[0.04] p-3 text-xs text-zinc-400">Lịch sử nghe của bạn sẽ xuất hiện ở đây.</p>}
            <Link to={currentUser ? '/playlist/liked' : loginPath('/playlist/liked')} data-aura-tilt="card" className="aura-card flex items-center gap-3 overflow-hidden rounded-lg pr-3">
              <PlaylistArtwork playlist={likes} tracks={store.getPlaylistTracks(likes, { includeUnavailable: true })} className="h-14 w-14 shrink-0 rounded-l-lg" />
              <p className="text-xs font-semibold leading-4 text-zinc-200">Những bản hit<br />bạn đã lưu</p>
            </Link>
          </div>
        </div>
        {recentTracks.length > 0 && <p className="mt-3 text-[11px] text-zinc-500">Bài hát bạn nghe gần đây · <Link to="/history" className="font-semibold text-zinc-300 hover:text-white">Xem lịch sử</Link></p>}
      </section>

      {everythingFailed ? (
        <section className="px-5 sm:px-8" aria-label="Trang chủ chưa tải được">
          <SectionError message="Không tải được nội dung trang chủ. Kiểm tra kết nối rồi thử lại." onRetry={retryAll} />
        </section>
      ) : (
        <>
          <section data-aura-reveal className="px-5 pt-5 sm:px-8">
            <SectionHeading title={recommendedTitle} action="Xem tất cả" actionTo="/explore" />
            {!currentUser && playlists.length > 0 ? (
              <div className={gridClass}>
                {playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPlayPlaylist={playPlaylist} />)}
              </div>
            ) : (
              <div className="mt-4">
                <RecommendationFeed limit={HOME_PREVIEW_LIMIT} type="song" />
              </div>
            )}
          </section>

          <section className="px-5 sm:px-8">
            <MoodDiscoverySection initialTag="chill" />
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={newAlbums.status === 'loading'}>
            <SectionHeading title="Album mới phát hành" action="Khám phá thêm" actionTo="/explore" />
            {newAlbums.status === 'loading' && <SectionSkeleton label="Đang tải album mới" />}
            {newAlbums.status === 'error' && <SectionError message="Không tải được album mới." onRetry={newAlbums.retry} />}
            {newAlbums.status === 'ready' && (albums.length ? (
              <div className={gridClass}>
                {albums.map((album) => <AlbumCard key={album.id} album={album} artistName={album.artistName} onPlay={catalogLoaded ? playAlbum : undefined} />)}
              </div>
            ) : <SectionEmpty>Chưa có album mới.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={popular.status === 'loading'}>
            <SectionHeading title="Đang được yêu thích" subtitle="Lượt nghe trên AuraTune trong 7 ngày qua" action="Bảng xếp hạng" actionTo="/charts" />
            {popular.status === 'loading' && <SectionSkeleton variant="rows" label="Đang tải bài hát phổ biến" />}
            {popular.status === 'error' && <SectionError message="Không tải được bài hát phổ biến." onRetry={popular.retry} />}
            {popular.status === 'ready' && (trending.length ? (
              <div className="mt-4 rounded-xl bg-white/[0.025] p-1 sm:p-2">
                {trending.map((track, index) => <SongRow key={track.id} track={track} index={index} showPlays onPlay={(item) => player.playTrack(item, trending)} onDownloadTrack={player.downloadTrack} />)}
              </div>
            ) : <SectionEmpty>Chưa có bài hát nào để xếp hạng.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={featured.status === 'loading'}>
            <SectionHeading title="Nghệ sĩ nổi bật" subtitle="Nhiều lượt nghe nhất trên AuraTune" action={(featured.data?.total ?? 0) > artists.length ? 'Xem thêm' : undefined} actionTo="/search?type=artists" />
            {featured.status === 'loading' && <SectionSkeleton variant="avatars" label="Đang tải nghệ sĩ nổi bật" />}
            {featured.status === 'error' && <SectionError message="Không tải được nghệ sĩ nổi bật." onRetry={featured.retry} />}
            {featured.status === 'ready' && (artists.length ? (
              <div className={gridClass}>
                {artists.map((artist) => <ArtistCard key={artist.id} artist={artist} subtitle={`${formatCount(artist.playCount)} lượt nghe`} />)}
              </div>
            ) : <SectionEmpty>Chưa có nghệ sĩ nổi bật.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={publicPlaylists.status === 'loading'}>
            <SectionHeading title="Tuyển tập dành cho bạn" action="Khám phá thêm" actionTo="/explore" />
            {publicPlaylists.status === 'loading' && <SectionSkeleton label="Đang tải tuyển tập" />}
            {publicPlaylists.status === 'error' && <SectionError message="Không tải được tuyển tập." onRetry={publicPlaylists.retry} />}
            {publicPlaylists.status === 'ready' && (playlists.length ? (
              <div className={gridClass}>
                {playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPlayPlaylist={playPlaylist} />)}
              </div>
            ) : catalogMixes.length ? (
              <div className={gridClass}>
                {catalogMixes.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onNavigate={() => openCatalogMix(playlist)} onPlayPlaylist={playCatalogMix} />)}
              </div>
            ) : <SectionEmpty>Chưa có tuyển tập công khai. Hãy ghé trang Khám phá để tìm thêm nhạc.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8">
            <SectionHeading title="Thể loại" action="Tất cả thể loại" actionTo="/explore" />
            <div className="artwork-genre-grid mt-4">
              {genres.map((genre) => <GenreTile key={genre.id} genre={genre} />)}
            </div>
          </section>
        </>
      )}
      <div className="h-8" />
    </div>
  )
}
