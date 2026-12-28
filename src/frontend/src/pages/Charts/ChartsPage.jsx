import { useEffect, useMemo, useRef, useState } from 'react'
import SongTable from '../../components/song/SongTable.jsx'
import { ArtistAvatar } from '../../components/playlist/MediaCards.jsx'
import { PageHeader, SectionHeading } from '../../components/common/ui.jsx'
import ExpandableChipList from '../../components/common/ExpandableChipList.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { toCatalogTrack, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import useSectionData from '../../hooks/useSectionData.js'
import { fetchChartArtists, fetchChartSongs } from '../../services/homeApi.js'
import { Link, getQueryParam, navigate, useLocation } from '../../utils/navigation.jsx'
import { CHART_LIMIT, CHART_PERIODS, DEFAULT_CHART_PERIOD, chartGenreChips, parseChartPeriod, selectChartTracks } from '../../utils/homeSections.js'

// Group 020 Charts (024): AuraTune's own plays in the selected period, top 20. When nothing in
// the period was played, the server ranks by all-time plays and the page says so.
// The period and genre live in the address (?period=day&genre=…) so the page can be shared and
// the Back button restores the previous filter. Genre chips come from the chart API, so only
// genres with tracks are offered.
export default function ChartsPage() {
  const store = useStore()
  const player = usePlayer()
  const { search } = useLocation()
  const period = parseChartPeriod(getQueryParam(search, 'period'))
  const genre = getQueryParam(search, 'genre') || ''
  const periodInfo = CHART_PERIODS.find((item) => item.id === period)

  const chart = useSectionData((options) => fetchChartSongs({ period, genre, limit: CHART_LIMIT, ...options }), `${period}|${genre}`)
  const artistChart = useSectionData((options) => fetchChartArtists({ period, limit: CHART_LIMIT, ...options }), period)
  const artists = artistChart.data?.items ?? []
  const { rememberTracks, findTrack, isPlayable } = store
  useEffect(() => { if (chart.data?.items?.length) rememberTracks(chart.data.items) }, [chart.data, rememberTracks])

  const rankedBy = chart.data?.ranked_by === 'total' ? 'total' : 'period'
  const ranked = useMemo(() => selectChartTracks(chart.data?.items, { toTrack: toCatalogTrack, findTrack, isPlayable, rankedBy }), [chart.data, findTrack, isPlayable, rankedBy])
  // The last genre list stays on screen while another period or genre loads.
  const [apiGenres, setApiGenres] = useState([])
  useEffect(() => { if (Array.isArray(chart.data?.genres)) setApiGenres(chart.data.genres) }, [chart.data])
  // The server answers with the genre id the address resolved to ("Soul-RnB" -> "rnb").
  const selectedGenre = (chart.status === 'ready' && chart.data?.genre) || genre
  const genreOptions = useMemo(() => chartGenreChips(apiGenres, selectedGenre), [apiGenres, selectedGenre])
  const genreLabel = genreOptions.find((item) => item.id === selectedGenre)?.name ?? genre

  // "Xem thêm" of the featured artists on Home opens the artist ranking of this page.
  const artistSection = useRef(null)
  const showArtists = getQueryParam(search, 'view') === 'artists'
  const chartsSettled = chart.status !== 'loading' && artistChart.status !== 'loading'
  useEffect(() => { if (showArtists && chartsSettled) artistSection.current?.scrollIntoView({ block: 'start' }) }, [showArtists, chartsSettled])

  const setFilter = (next) => {
    const params = new URLSearchParams(search)
    params.delete('view')
    for (const [key, value] of Object.entries(next)) {
      if (!value || (key === 'period' && value === DEFAULT_CHART_PERIOD)) params.delete(key)
      else params.set(key, value)
    }
    const query = params.toString()
    navigate(`/charts${query ? `?${query}` : ''}`, { replace: true })
  }

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Bảng xếp hạng" title="Top bài hát AuraTune" description={`Xếp hạng theo lượt nghe được ghi nhận trên AuraTune ${periodInfo.phrase}.`}>
        <button type="button" onClick={() => player.playCollection(ranked)} disabled={!ranked.length} className="rounded-full bg-violet-300 px-5 py-2.5 text-xs font-bold text-zinc-950 transition hover:bg-violet-200 disabled:cursor-not-allowed disabled:opacity-50">Phát bảng xếp hạng</button>
      </PageHeader>
      <div className="px-5 sm:px-8">
        <ExpandableChipList label="Kỳ xếp hạng" optionRole="radio" items={CHART_PERIODS} selected={period} onSelect={id => setFilter({ period: id })} />
        <ExpandableChipList className="mt-3" label="Lọc theo thể loại" optionRole="tab" selected={selectedGenre}
          items={[{ id: '', label: 'Tất cả' }, ...genreOptions.map(item => ({ id: item.id, label: item.name }))]}
          onSelect={id => setFilter({ genre: id })} />
        <div aria-live="polite" aria-busy={chart.status === 'loading'}>
          {chart.status === 'loading' && <SectionSkeleton variant="rows" count={8} label="Đang tải bảng xếp hạng" />}
          {chart.status === 'error' && <SectionError message="Không tải được bảng xếp hạng." onRetry={chart.retry} />}
          {chart.status === 'ready' && rankedBy === 'total' && ranked.length > 0 && <p className="mt-4 text-xs text-zinc-400">Chưa có lượt nghe nào {periodInfo.phrase}{genre ? ` cho ${genreLabel}` : ''}, nên bảng đang xếp theo tổng lượt nghe.</p>}
          {chart.status === 'ready' && (ranked.length
            ? <div className="aura-chart-update"><SongTable songs={ranked} showPlays onPlayTrack={(track, options) => player.playTrack(track, ranked, null, options)} /></div>
            : <SectionEmpty>{genre ? `Chưa có bài hát thuộc ${genreLabel}.` : 'Chưa có bài hát nào để xếp hạng.'}</SectionEmpty>)}
        </div>
        <section ref={artistSection} className="mt-10" aria-busy={artistChart.status === 'loading'}>
          <SectionHeading title="Top nghệ sĩ AuraTune" subtitle={`Lượt nghe ${periodInfo.phrase} trên tất cả thể loại`} />
          {artistChart.status === 'loading' && <SectionSkeleton variant="rows" count={5} label="Đang tải xếp hạng nghệ sĩ" />}
          {artistChart.status === 'error' && <SectionError message="Không tải được xếp hạng nghệ sĩ." onRetry={artistChart.retry} />}
          {artistChart.status === 'ready' && (artists.length ? (
            <ol className="mt-3 divide-y divide-white/10 rounded-xl bg-white/[0.03]">
              {artists.map((artist, index) => (
                <li key={artist.id}>
                  <Link to={`/artist/${encodeURIComponent(artist.id)}`} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-white/[0.06] focus-visible:outline focus-visible:outline-violet-300 sm:gap-3">
                    <span className="text-zinc-400 tabular-nums">{index + 1}</span>
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <ArtistAvatar artist={artist} className="h-9 w-9 shrink-0" />
                      <span className="truncate">{artist.name}</span>
                    </span>
                    <span className="text-zinc-300 tabular-nums">{artist.play_count == null ? '—' : `${artist.play_count.toLocaleString('vi-VN')} lượt nghe`}</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : <SectionEmpty>Chưa có nghệ sĩ để xếp hạng.</SectionEmpty>)}
        </section>
      </div>
    </div>
  )
}
