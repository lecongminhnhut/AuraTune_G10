import { useEffect, useMemo } from 'react'
import { GenreTile } from '../../components/playlist/MediaCards.jsx'
import { PageHeader } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { listCatalogGenres } from '../../utils/catalogGenres.js'

const formatCount = (count) => new Intl.NumberFormat('vi-VN').format(count)

// Every genre that has tracks in the catalog, grouped by the same rule as the Explore page,
// so each tile opens a non-empty genre there.
// status: catalog state ('loading' | 'ready' | 'error').
export function GenreGrid({ status = 'ready', genres = [], onRetry }) {
  return (
    <div aria-live="polite" aria-busy={status === 'loading'}>
      {status === 'loading' && <SectionSkeleton count={6} label="Đang tải thể loại" />}
      {status === 'error' && <SectionError message="Không tải được kho nhạc để liệt kê thể loại." onRetry={onRetry} />}
      {status === 'ready' && (genres.length ? (
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" aria-label="Tất cả thể loại">
          {genres.map((genre) => (
            <li key={genre.id} className="min-w-0">
              <GenreTile genre={genre} />
              <p className="mt-2 text-xs font-semibold text-zinc-300">{formatCount(genre.songCount)} bài hát</p>
              {genre.description && <p className="mt-1 line-clamp-2 text-xs leading-5 text-zinc-400">{genre.description}</p>}
            </li>
          ))}
        </ul>
      ) : <SectionEmpty>Kho nhạc chưa có bài hát nào được gắn thể loại.</SectionEmpty>)}
    </div>
  )
}

// "Thể loại" from Home.
export default function GenresPage() {
  const store = useStore()
  const { publicTracks, catalogLoaded, catalogError, ensureCatalog, reloadCatalog } = store
  useEffect(() => { ensureCatalog() }, [ensureCatalog])
  const catalogGenres = useMemo(() => listCatalogGenres(publicTracks), [publicTracks])
  const status = catalogError ? 'error' : (catalogLoaded ? 'ready' : 'loading')

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Trang chủ" title="Tất cả thể loại" description="Các thể loại đang có bài hát trên AuraTune. Chọn một thể loại để nghe các bài thuộc thể loại đó." />
      <div className="px-5 sm:px-8">
        <GenreGrid status={status} genres={catalogGenres} onRetry={reloadCatalog} />
      </div>
    </div>
  )
}
