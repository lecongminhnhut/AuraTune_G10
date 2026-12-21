import { useMemo } from 'react'
import SongTable from '../../components/song/SongTable.jsx'
import { GenreTile, SongCard } from '../../components/playlist/MediaCards.jsx'
import CoverArt from '../../components/playlist/CoverArt.jsx'
import { EmptyState, ErrorState, LoadingState, PageHeader, SectionHeading, chipClass } from '../../components/common/ui.jsx'
import { trackArtwork } from '../../components/song/TrackCover.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { genres } from '../../config/genres.js'
import { Link, getQueryParam, useLocation } from '../../utils/navigation.jsx'
import { chartGenreOptions, genreKey } from '../../utils/homeSections.js'

const UNCLASSIFIED = 'unclassified'
const featuredGenres = new Set(genres.map(({ id }) => id))
const genreAliases = new Map(genres.flatMap(({ id, name }) => [[genreKey(id), id], [genreKey(name), id]]))
const normalizeGenre = (value) => {
  const key = genreKey(value)
  return genreAliases.get(key) ?? key
}
const genreOf = (track) => normalizeGenre(track.genre) || UNCLASSIFIED

export default function ExplorePage() {
  const store = useStore()
  const player = usePlayer()
  const { search } = useLocation()
  const genreId = normalizeGenre(getQueryParam(search, 'genre'))
  const catalogTracks = useMemo(() => store.allTracks.filter((track) => store.trackStatus(track.id) === 'active'), [store.allTracks, store.trackStatus])
  const options = useMemo(() => {
    const present = new Set(catalogTracks.map(genreOf))
    const chips = []
    for (const { id, name } of chartGenreOptions(genres, catalogTracks)) {
      const key = normalizeGenre(id)
      if (key !== UNCLASSIFIED && present.delete(key)) chips.push({ id: key, name })
    }
    if (present.has(UNCLASSIFIED)) chips.push({ id: UNCLASSIFIED, name: 'Chưa phân loại' })
    return chips
  }, [catalogTracks])
  const genre = options.find((item) => item.id === genreId) ?? genres.find((item) => item.id === genreId)
  const genreArtwork = genres.find((item) => item.id === genreId)
  const genreTracks = useMemo(() => catalogTracks.filter((track) => !genreId || genreOf(track) === genreId), [catalogTracks, genreId])
  const hasPlayable = genreTracks.some((track) => track.isPlayable)
  const picks = useMemo(() => genreTracks.filter(track => track.isPlayable && trackArtwork(track)).slice(0, 4), [genreTracks])
  const play = (track) => player.playTrack(track, genreTracks)

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Khám phá"
        title={genre ? genre.name : 'Khám phá âm nhạc'}
        description={genreArtwork?.description ?? 'Duyệt và phát các bài hát đang có trong catalog AuraTune.'}
        artwork={genreArtwork && <CoverArt kind="genre" entityId={genreArtwork.id} variant={genreArtwork.cover} coverArt={genreArtwork.artwork} accent={genreArtwork.accent} alt="" loading="eager" className="artwork-genre-banner" />}
      >
        {store.catalogLoaded && !store.catalogError && hasPlayable && <button type="button" onClick={() => player.playCollection(genreTracks)} className="rounded-full bg-violet-300 px-5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-violet-200">Phát {genre?.name || 'danh mục'}</button>}
      </PageHeader>
      <div className="px-5 sm:px-8">
        {!genreId && (
          <section aria-label="Thể loại" className="artwork-genre-grid py-5">
            {genres.map(item => <GenreTile key={item.id} genre={item} />)}
          </section>
        )}
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin" aria-label="Lọc thể loại">
          <Link to="/explore" className={chipClass(!genreId)} aria-current={!genreId ? 'page' : undefined}>Tất cả</Link>
          {options.filter(item => genreId || !featuredGenres.has(item.id)).map((item) => <Link key={item.id} to={`/explore?genre=${encodeURIComponent(item.id)}`} className={chipClass(item.id === genreId)} aria-current={item.id === genreId ? 'page' : undefined}>{item.name}</Link>)}
        </div>
        {!store.catalogLoaded ? <LoadingState title="Đang tải kho nhạc…" /> : store.catalogError
          ? <ErrorState title="Không tải được kho nhạc" onRetry={store.reloadCatalog} />
          : genreTracks.length ? <>
            {picks.length > 0 && (
              <section className="mt-6">
                <SectionHeading title="Nghe thử" />
                <div className="mt-3 grid auto-cols-[minmax(130px,42%)] grid-flow-col gap-3 overflow-x-auto px-1 pb-3 pt-1 scrollbar-thin sm:auto-cols-[minmax(0,23%)] lg:max-w-[880px]">
                  {picks.map(track => <SongCard key={track.id} track={track} onPlay={play} />)}
                </div>
              </section>
            )}
            <SongTable songs={genreTracks} showPlays onPlayTrack={play} />
          </>
            : <div className="mt-8"><EmptyState title={genre ? `Chưa có bài hát thuộc ${genre.name}` : genreId ? 'Không có bài hát theo bộ lọc' : 'Kho nhạc chưa có bài hát'} /></div>}
      </div>
    </div>
  )
}
