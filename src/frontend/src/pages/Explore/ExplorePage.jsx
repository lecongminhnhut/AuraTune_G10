import { useMemo } from 'react'
import SongTable from '../../components/song/SongTable.jsx'
import { GenreTile, SongCard } from '../../components/playlist/MediaCards.jsx'
import AuraCategoryArt, { genreArt } from '../../components/icons/AuraCategoryArt.jsx'
import AuraIcon from '../../components/icons/AuraIcon.jsx'
import { EmptyState, ErrorState, LoadingState, PageHeader, SectionHeading } from '../../components/common/ui.jsx'
import ExpandableChipList from '../../components/common/ExpandableChipList.jsx'
import { trackArtwork } from '../../components/song/TrackCover.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { genres } from '../../config/genres.js'
import { getQueryParam, useLocation } from '../../utils/navigation.jsx'
import { catalogGenreId, listCatalogGenres } from '../../utils/catalogGenres.js'

const UNCLASSIFIED = 'unclassified'
const featuredGenres = new Set(genres.map(({ id }) => id))
// Same genre rule as the "Tất cả thể loại" page, so every genre tile has its tracks here.
const normalizeGenre = catalogGenreId
const genreOf = (track) => normalizeGenre(track.genre) || UNCLASSIFIED

export default function ExplorePage() {
  const store = useStore()
  const player = usePlayer()
  const { search } = useLocation()
  const genreId = normalizeGenre(getQueryParam(search, 'genre'))
  const catalogTracks = useMemo(() => store.allTracks.filter((track) => store.trackStatus(track.id) === 'active'), [store.allTracks, store.trackStatus])
  const options = useMemo(() => {
    const chips = listCatalogGenres(catalogTracks).filter((item) => item.id !== UNCLASSIFIED).map(({ id, name }) => ({ id, name }))
    if (catalogTracks.some((track) => genreOf(track) === UNCLASSIFIED)) chips.push({ id: UNCLASSIFIED, name: 'Chưa phân loại' })
    return chips
  }, [catalogTracks])
  const genre = options.find((item) => item.id === genreId) ?? genres.find((item) => item.id === genreId)
  const filters = [{ id: '', label: 'Tất cả', href: '/explore' },
    ...options.filter(item => genreId || !featuredGenres.has(item.id)).map(item => ({
      id: item.id, label: item.name, href: `/explore?genre=${encodeURIComponent(item.id)}`,
    })),
  ]
  const genreArtwork = genres.find((item) => item.id === genreId)
  const genreTracks = useMemo(() => catalogTracks.filter((track) => !genreId || genreOf(track) === genreId), [catalogTracks, genreId])
  const hasPlayable = genreTracks.some((track) => track.isPlayable)
  const picks = useMemo(() => genreTracks.filter(track => track.isPlayable && trackArtwork(track)).slice(0, 4), [genreTracks])
  const play = (track, options) => player.playTrack(track, genreTracks, null, options)

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Khám phá"
        title={genre ? genre.name : 'Khám phá âm nhạc'}
        description={genreArtwork?.description ?? 'Duyệt và phát các bài hát đang có trong catalog AuraTune.'}
        artwork={genreId && <div className="artwork-genre-banner"><AuraCategoryArt category={genreArt(genreId)} className="aura-genre-banner-art" /></div>}
      >
        {store.catalogLoaded && !store.catalogError && hasPlayable && <button type="button" onClick={() => player.playCollection(genreTracks)} className="aura-play-button inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold transition"><AuraIcon name="play" size={16} /> Phát {genre?.name || 'danh mục'}</button>}
      </PageHeader>
      <div className="px-5 sm:px-8">
        {!genreId && (
          <section data-cinematic-stagger aria-label="Thể loại" className="artwork-genre-grid py-5">
            {genres.map(item => <GenreTile key={item.id} genre={item} />)}
          </section>
        )}
        <ExpandableChipList label="Lọc thể loại" items={filters} selected={genreId} />
        {!store.catalogLoaded ? <LoadingState title="Đang tải kho nhạc…" /> : store.catalogError
          ? <ErrorState title="Không tải được kho nhạc" onRetry={store.reloadCatalog} />
          : genreTracks.length ? <>
            {picks.length > 0 && (
              <section className="mt-6">
                <SectionHeading title="Nghe thử" />
                <div data-cinematic-stagger className="mt-3 grid auto-cols-[minmax(130px,42%)] grid-flow-col gap-3 overflow-x-auto px-1 pb-3 pt-1 scrollbar-thin sm:auto-cols-[minmax(0,23%)] lg:max-w-[880px]">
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
