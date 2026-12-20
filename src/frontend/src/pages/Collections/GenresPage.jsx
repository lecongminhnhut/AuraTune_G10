import { GenreTile } from '../../components/playlist/MediaCards.jsx'
import { PageHeader } from '../../components/common/ui.jsx'
import { SectionEmpty } from '../../components/home/SectionStatus.jsx'
import { genres as appGenres } from '../../config/genres.js'

// Every genre of the application taxonomy; each tile opens that genre on the Explore page.
export function GenreGrid({ genres = [] }) {
  if (!genres.length) return <SectionEmpty>Chưa có thể loại nào.</SectionEmpty>
  return (
    <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6" aria-label="Tất cả thể loại">
      {genres.map((genre) => (
        <li key={genre.id} className="min-w-0">
          <GenreTile genre={genre} />
          {genre.description && <p className="mt-2 line-clamp-2 text-xs leading-5 text-zinc-400">{genre.description}</p>}
        </li>
      ))}
    </ul>
  )
}

// "Thể loại" from Home. The list comes from the app config, so it has no loading or error state.
export default function GenresPage() {
  return (
    <div className="pb-12">
      <PageHeader eyebrow="Trang chủ" title="Tất cả thể loại" description="Chọn một thể loại để nghe các bài hát thuộc thể loại đó." />
      <div className="px-5 sm:px-8">
        <GenreGrid genres={appGenres} />
      </div>
    </div>
  )
}
