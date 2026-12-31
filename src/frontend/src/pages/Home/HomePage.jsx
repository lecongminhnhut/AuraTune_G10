import { useEffect, useMemo, useState } from 'react'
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
  SEE_ALL_PATHS,
  allSectionsFailed,
  buildCatalogMixes,
  selectAlbumTracks,
  selectChartTracks,
  selectRecentTracks,
  toAlbumCard,
  toArtistCard,
} from '../../utils/homeSections.js'
import HomeHero from '../../components/home/HomeHero.jsx'
import RecommendationFeed from '../../components/recommendation/RecommendationFeed.jsx'
import RecommendationSongCard from '../../components/recommendation/RecommendationSongCard.jsx'
import { recommendationSongItem } from '../../utils/cardPlayback.js'
import MoodDiscoverySection from '../../components/mood/MoodDiscoverySection.jsx'
import { trackArtwork } from '../../components/song/TrackCover.jsx'
import { getDurationSeconds } from '../../utils/playback.js'

const gridClass = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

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
  const catalogMixes = useMemo(() => buildCatalogMixes(publicTracks, { durationOf: (track) => getDurationSeconds(track.duration), formatDuration: formatTotalDuration }), [publicTracks])

  // Ranked songs become known tracks, so they can be played even before the catalog arrives.
  useEffect(() => { if (popular.data?.items?.length) rememberTracks(popular.data.items) }, [popular.data, rememberTracks])

  // A week without plays is ranked by all-time plays: show those numbers and say so, as Charts does.
  const rankedBy = popular.data?.ranked_by === 'total' ? 'total' : 'period'
  const trending = useMemo(() => selectChartTracks(popular.data?.items, { toTrack: toCatalogTrack, findTrack, isPlayable, rankedBy }), [popular.data, findTrack, isPlayable, rankedBy])
  const albums = useMemo(() => (newAlbums.data?.items ?? []).map(toAlbumCard), [newAlbums.data])
  const artists = useMemo(() => (featured.data?.items ?? []).map(toArtistCard), [featured.data])
  const playlists = useMemo(() => (publicPlaylists.data ?? []).slice(0, HOME_PREVIEW_LIMIT).map(fromApiPlaylist), [publicPlaylists.data])
  const recentTracks = useMemo(() => selectRecentTracks(library.history, { findTrack, isPlayable }), [library.history, findTrack, isPlayable])

  const catalogStatus = catalogError ? 'error' : (catalogLoaded ? 'ready' : 'loading')
  const everythingFailed = allSectionsFailed([catalogStatus, popular.status, newAlbums.status, featured.status, publicPlaylists.status])
  const retryAll = () => {
    if (catalogError) reloadCatalog()
    if (store.historyFailed) store.refreshRemoteHistory()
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
    player.playCollection(tracks, { playlistId: playlist.id, openPlayer: false })
  }

  const playCatalogMix = (playlist) => player.playCollection(playlist.songs || [], { openPlayer: false })
  const openCatalogMix = (playlist) => navigate(`/playlist/recommended?${new URLSearchParams({ ids: playlist.trackIds.join(','), title: playlist.title })}`)

  // 023-FR-008, 023-FR-010: suggested playlists stand in for recent songs that are missing or could not be loaded.
  const suggestShortcuts = !recentTracks.length || store.historyFailed
  const shortcutPlaylists = playlists.slice(0, 3)
  const spotlightAlbum = albums.find(album => album.coverArt)
  const likes = store.likedPlaylist ?? { id: 'liked', title: 'Bài hát đã thích', cover: 'rose' }
  const nowPlaying = (player.isPlaying || player.playKey > 0) && trackArtwork(player.track) ? player.track : null
  const spotlightTrack = nowPlaying ?? trending.find(trackArtwork) ?? publicTracks.find(trackArtwork) ?? publicTracks[0]
  const [recommendationsUnavailable, setRecommendationsUnavailable] = useState(false)
  const recommendedTitle = currentUser && aiAvailable && !recommendationsUnavailable
    ? 'Có thể bạn sẽ thích'
    : trending.length ? 'Phổ biến trên AuraTune' : 'Gợi ý từ kho nhạc'

  return (
    <div className="pb-12">
      <HomeHero listenerName={currentUser?.displayName} track={spotlightTrack} catalogReady={catalogLoaded || Boolean(catalogError)} canPlayMix={publicTracks.length > 0}
        onPlayMix={() => player.playCollection(publicTracks)} />

      {everythingFailed ? (
        <section className="px-5 sm:px-8" aria-label="Trang chủ chưa tải được">
          <SectionError message="Không tải được nội dung trang chủ. Kiểm tra kết nối rồi thử lại." onRetry={retryAll} />
        </section>
      ) : (
        <>
          <nav aria-label="Lối tắt phát nhạc" className="home-discovery-section mt-8 grid grid-cols-1 gap-2.5 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {suggestShortcuts && shortcutPlaylists.map(item => (
              <Link key={item.id} to={`/playlist/${item.id}`} data-aura-tilt="card" className="aura-card flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-violet-300">
                <PlaylistArtwork playlist={item} className="h-10 w-10 shrink-0 rounded-md" />
                <span className="truncate">{item.title}</span>
              </Link>
            ))}
            {suggestShortcuts && !shortcutPlaylists.length && spotlightAlbum && (
              <Link to={`/album/${spotlightAlbum.id}`} data-aura-tilt="card" className="aura-card flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-violet-300">
                <AlbumArtwork album={spotlightAlbum} className="h-10 w-10 shrink-0 rounded-md" />
                <span className="truncate">{spotlightAlbum.title}</span>
              </Link>
            )}
            <Link to={currentUser ? '/playlist/liked' : loginPath('/playlist/liked')} data-aura-tilt="card" className="aura-card flex min-w-0 items-center gap-3 rounded-xl p-2.5 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-violet-300">
              <PlaylistArtwork playlist={likes} tracks={store.getPlaylistTracks(likes, { includeUnavailable: true })} className="h-10 w-10 shrink-0 rounded-md" />
              <span className="truncate">Bài hát đã thích</span>
            </Link>
          </nav>

          <section data-aura-reveal className="home-discovery-section mt-8">
            <SectionHeading title={recommendedTitle} action="Xem tất cả" actionTo="/explore" />
            <RecommendationFeed className="mt-4" limit={HOME_PREVIEW_LIMIT} type="song" fallbackTracks={trending.length ? trending : publicTracks} onUnavailableChange={setRecommendationsUnavailable} />
          </section>

          <section data-aura-reveal className="home-discovery-section mt-9">
            <MoodDiscoverySection initialTag="chill" />
          </section>

          {(recentTracks.length > 0 || store.historyFailed) && (
            <section data-aura-reveal className="home-discovery-section mt-9">
              <SectionHeading title="Nghe gần đây" action="Xem lịch sử" actionTo="/history" />
              {store.historyFailed && <SectionError message="Không tải được lịch sử nghe gần đây." onRetry={store.refreshRemoteHistory} />}
              {recentTracks.length > 0 && <div data-cinematic-stagger className="recommendation-grid mt-4">
                {recentTracks.map(track => <RecommendationSongCard key={track.id} item={recommendationSongItem(track)} testId={`recent-card-${track.id}`}
                  onPlaySong={() => player.playTrack(track, recentTracks)}
                  onPlayTrack={(item, options) => player.playTrack(item, recentTracks, null, options)} />)}
              </div>}
            </section>
          )}

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={newAlbums.status === 'loading'}>
            <SectionHeading title="Album mới phát hành" action="Khám phá thêm" actionTo={SEE_ALL_PATHS.newAlbums} />
            {newAlbums.status === 'loading' && <SectionSkeleton label="Đang tải album mới" />}
            {newAlbums.status === 'error' && <SectionError message="Không tải được album mới." onRetry={newAlbums.retry} />}
            {newAlbums.status === 'ready' && (albums.length ? (
              <div data-cinematic-stagger className={gridClass}>
                {albums.map((album) => <AlbumCard key={album.id} album={album} artistName={album.artistName} onPlay={catalogLoaded ? playAlbum : undefined} />)}
              </div>
            ) : <SectionEmpty>Chưa có album mới.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={popular.status === 'loading'}>
            <SectionHeading title="Đang được yêu thích" subtitle={rankedBy === 'total' ? 'Chưa có lượt nghe trong 7 ngày qua, đang xếp theo tổng lượt nghe' : 'Lượt nghe trên AuraTune trong 7 ngày qua'} action="Bảng xếp hạng" actionTo="/charts" />
            {popular.status === 'loading' && <SectionSkeleton variant="rows" label="Đang tải bài hát phổ biến" />}
            {popular.status === 'error' && <SectionError message="Không tải được bài hát phổ biến." onRetry={popular.retry} />}
            {popular.status === 'ready' && (trending.length ? (
              <div className="mt-4 rounded-xl bg-white/[0.025] p-1 sm:p-2">
                {trending.map((track, index) => <SongRow key={track.id} track={track} index={index} showPlays onPlay={(item, options) => player.playTrack(item, trending, null, options)} />)}
              </div>
            ) : <SectionEmpty>Chưa có bài hát nào để xếp hạng.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={featured.status === 'loading'}>
            <SectionHeading title="Nghệ sĩ nổi bật" subtitle="Nhiều lượt nghe nhất trên AuraTune" action={(featured.data?.total ?? 0) > artists.length ? 'Xem thêm' : undefined} actionTo={SEE_ALL_PATHS.artists} />
            {featured.status === 'loading' && <SectionSkeleton variant="avatars" label="Đang tải nghệ sĩ nổi bật" />}
            {featured.status === 'error' && <SectionError message="Không tải được nghệ sĩ nổi bật." onRetry={featured.retry} />}
            {featured.status === 'ready' && (artists.length ? (
              <div data-cinematic-stagger className={gridClass}>
                {artists.map((artist) => <ArtistCard key={artist.id} artist={artist} />)}
              </div>
            ) : <SectionEmpty>Chưa có nghệ sĩ nổi bật.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8" aria-busy={publicPlaylists.status === 'loading'}>
            <SectionHeading title="Tuyển tập dành cho bạn" action="Khám phá thêm" actionTo={SEE_ALL_PATHS.forYouPlaylists} />
            {publicPlaylists.status === 'loading' && <SectionSkeleton label="Đang tải tuyển tập" />}
            {publicPlaylists.status === 'error' && <SectionError message="Không tải được tuyển tập." onRetry={publicPlaylists.retry} />}
            {publicPlaylists.status === 'ready' && (playlists.length ? (
              <div data-cinematic-stagger className={gridClass}>
                {playlists.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onPlayPlaylist={playPlaylist} />)}
              </div>
            ) : catalogMixes.length ? (
              <div data-cinematic-stagger className={gridClass}>
                {catalogMixes.map((playlist) => <PlaylistCard key={playlist.id} playlist={playlist} onNavigate={() => openCatalogMix(playlist)} onPlayPlaylist={playCatalogMix} />)}
              </div>
            ) : <SectionEmpty>Chưa có tuyển tập công khai. Hãy ghé trang Khám phá để tìm thêm nhạc.</SectionEmpty>)}
          </section>

          <section data-aura-reveal className="mt-10 px-5 sm:px-8">
            <SectionHeading title="Thể loại" action="Tất cả thể loại" actionTo={SEE_ALL_PATHS.genres} />
            <div data-cinematic-stagger className="artwork-genre-grid mt-4">
              {genres.map((genre) => <GenreTile key={genre.id} genre={genre} />)}
            </div>
          </section>
        </>
      )}
      <div className="h-8" />
    </div>
  )
}
