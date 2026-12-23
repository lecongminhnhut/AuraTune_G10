import { useEffect, useMemo, useState } from 'react'
import SongTable from '../../components/song/SongTable.jsx'
import { PageHeader, chipClass } from '../../components/common/ui.jsx'
import { SectionEmpty, SectionError, SectionSkeleton } from '../../components/home/SectionStatus.jsx'
import { toCatalogTrack, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import useSectionData from '../../hooks/useSectionData.js'
import { fetchChartSongs } from '../../services/homeApi.js'
import { getQueryParam, navigate, useLocation } from '../../utils/navigation.jsx'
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

  const setFilter = (next) => {
    const params = new URLSearchParams(search)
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
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Kỳ xếp hạng">
          {CHART_PERIODS.map((item) => (
            <button key={item.id} type="button" role="radio" aria-checked={period === item.id} onClick={() => setFilter({ period: item.id })} className={chipClass(period === item.id)}>{item.label}</button>
          ))}
        </div>
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1 scrollbar-thin" role="tablist" aria-label="Lọc theo thể loại">
          <button type="button" role="tab" aria-selected={!genre} onClick={() => setFilter({ genre: '' })} className={chipClass(!genre)}>Tất cả</button>
          {genreOptions.map((item) => <button key={item.id} type="button" role="tab" aria-selected={selectedGenre === item.id} onClick={() => setFilter({ genre: item.id })} className={chipClass(selectedGenre === item.id)}>{item.name}</button>)}
        </div>
        <div aria-live="polite" aria-busy={chart.status === 'loading'}>
          {chart.status === 'loading' && <SectionSkeleton variant="rows" count={8} label="Đang tải bảng xếp hạng" />}
          {chart.status === 'error' && <SectionError message="Không tải được bảng xếp hạng." onRetry={chart.retry} />}
          {chart.status === 'ready' && rankedBy === 'total' && ranked.length > 0 && <p className="mt-4 text-xs text-zinc-400">Chưa có lượt nghe nào {periodInfo.phrase}{genre ? ` cho ${genreLabel}` : ''}, nên bảng đang xếp theo tổng lượt nghe.</p>}
          {chart.status === 'ready' && (ranked.length
            ? <div className="aura-chart-update"><SongTable songs={ranked} showPlays onPlayTrack={(track, options) => player.playTrack(track, ranked, null, options)} /></div>
            : <SectionEmpty>{genre ? `Chưa có bài hát thuộc ${genreLabel}.` : 'Chưa có bài hát nào để xếp hạng.'}</SectionEmpty>)}
        </div>
      </div>
    </div>
  )
}
