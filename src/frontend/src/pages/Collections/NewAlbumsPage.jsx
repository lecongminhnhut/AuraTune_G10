import { useEffect, useMemo } from 'react'
import { AlbumCard } from '../../components/playlist/MediaCards.jsx'
import { PageHeader } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { useStore } from '../../context/AppStore.jsx'
import useSectionData from '../../hooks/useSectionData.js'
import useCollectionPlayback from '../../hooks/useCollectionPlayback.js'
import { fetchNewAlbums } from '../../services/homeApi.js'
import { SEE_ALL_LIMIT, toAlbumCard } from '../../utils/homeSections.js'

const gridClass = 'mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5'

// The album list with its loading, error and empty states. Albums keep the server order (newest first).
export function NewAlbumsGrid({ status, albums = [], total = 0, onRetry, onPlay }) {
  return (
    <div aria-live="polite" aria-busy={status === 'loading'}>
      {status === 'loading' && <SectionSkeleton count={10} label="Đang tải album mới" />}
      {status === 'error' && <SectionError message="Không tải được album mới." onRetry={onRetry} />}
      {status === 'ready' && (albums.length ? (
        <>
          <ul className={gridClass} aria-label="Album mới phát hành">
            {albums.map((album) => <li key={album.id} className="min-w-0"><AlbumCard album={album} artistName={album.artistName} onPlay={onPlay} /></li>)}
          </ul>
          {total > albums.length && <p className="mt-4 text-xs text-zinc-500">Đang hiển thị {albums.length} trong {total} album mới nhất.</p>}
        </>
      ) : <SectionEmpty>Chưa có album mới.</SectionEmpty>)}
    </div>
  )
}

// "Album mới phát hành" from Home: every newly released album, newest first.
export default function NewAlbumsPage() {
  const store = useStore()
  const { catalogLoaded, ensureCatalog } = store
  const { playAlbum } = useCollectionPlayback()
  useEffect(() => { ensureCatalog() }, [ensureCatalog])

  const section = useSectionData((options) => fetchNewAlbums({ limit: SEE_ALL_LIMIT, ...options }), 'all-new-albums')
  const albums = useMemo(() => (section.data?.items ?? []).map(toAlbumCard), [section.data])

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Trang chủ" title="Album mới phát hành" description="Tất cả album mới trên AuraTune, album phát hành gần nhất đứng đầu." />
      <div className="px-5 sm:px-8">
        <NewAlbumsGrid status={section.status} albums={albums} total={section.data?.total ?? 0} onRetry={section.retry} onPlay={catalogLoaded ? playAlbum : undefined} />
      </div>
    </div>
  )
}
