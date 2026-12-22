import { useEffect, useMemo } from 'react'
import PlaylistCard from '../../components/playlist/PlaylistCard.jsx'
import { PageHeader } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { formatTotalDuration, useStore } from '../../context/AppStore.jsx'
import useSectionData from '../../hooks/useSectionData.js'
import useCollectionPlayback from '../../hooks/useCollectionPlayback.js'
import { fetchPublicPlaylists } from '../../services/homeApi.js'
import { buildCatalogMixes, catalogMixPath, toPlaylistCard } from '../../utils/homeSections.js'
import { Link, navigate } from '../../utils/navigation.jsx'
import { getDurationSeconds } from '../../utils/playback.js'

const gridClass = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

// Public playlists first; when there is none, the catalog mixes Home shows in the same section.
// status: public playlist request; mixStatus: catalog behind the mixes ('loading' | 'ready' | 'error').
export function ForYouPlaylistGrid({ status, playlists = [], mixStatus = 'ready', mixes = [], onRetry, onRetryMixes, onPlayPlaylist, onPlayMix, onOpenMix }) {
  const loading = status === 'loading' || (status === 'ready' && !playlists.length && mixStatus === 'loading')
  return (
    <div aria-live="polite" aria-busy={loading}>
      {loading && <SectionSkeleton count={10} label="Đang tải tuyển tập" />}
      {status === 'error' && <SectionError message="Không tải được tuyển tập." onRetry={onRetry} />}
      {status === 'ready' && (playlists.length ? (
        <ul className={gridClass} aria-label="Tuyển tập dành cho bạn">
          {playlists.map((playlist) => <li key={playlist.id} className="min-w-0"><PlaylistCard playlist={playlist} onPlayPlaylist={onPlayPlaylist} /></li>)}
        </ul>
      ) : mixStatus === 'error' ? (
        <SectionError message="Không tải được kho nhạc để tạo tuyển tập." onRetry={onRetryMixes} />
      ) : mixStatus === 'ready' && (mixes.length ? (
        <ul className={gridClass} aria-label="Tuyển tập dành cho bạn">
          {mixes.map((playlist) => <li key={playlist.id} className="min-w-0"><PlaylistCard playlist={playlist} onNavigate={() => onOpenMix?.(playlist)} onPlayPlaylist={onPlayMix} /></li>)}
        </ul>
      ) : (
        <SectionEmpty>Chưa có tuyển tập công khai. Hãy ghé trang <Link to="/explore" className="font-semibold text-zinc-200 underline-offset-2 hover:underline">Khám phá</Link> để tìm thêm nhạc.</SectionEmpty>
      )))}
    </div>
  )
}

// "Tuyển tập dành cho bạn" from Home: every playlist of that section.
export default function ForYouPlaylistsPage() {
  const store = useStore()
  const { publicTracks, catalogLoaded, catalogError, ensureCatalog, reloadCatalog } = store
  const { playPlaylist, playCatalogMix } = useCollectionPlayback()
  useEffect(() => { ensureCatalog() }, [ensureCatalog])

  const section = useSectionData((options) => fetchPublicPlaylists(options), 'all-public-playlists')
  const playlists = useMemo(() => (section.data ?? []).map(toPlaylistCard), [section.data])
  const mixes = useMemo(() => buildCatalogMixes(publicTracks, { durationOf: (track) => getDurationSeconds(track.duration), formatDuration: formatTotalDuration }), [publicTracks])
  const mixStatus = catalogError ? 'error' : (catalogLoaded ? 'ready' : 'loading')

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Trang chủ" title="Tuyển tập dành cho bạn" description="Các playlist công khai trên AuraTune, hoặc tuyển tập chọn từ kho nhạc khi chưa có playlist nào." />
      <div className="px-5 sm:px-8">
        <ForYouPlaylistGrid
          status={section.status}
          playlists={playlists}
          mixStatus={mixStatus}
          mixes={mixes}
          onRetry={section.retry}
          onRetryMixes={reloadCatalog}
          onPlayPlaylist={playPlaylist}
          onPlayMix={playCatalogMix}
          onOpenMix={(playlist) => navigate(catalogMixPath(playlist))}
        />
      </div>
    </div>
  )
}
