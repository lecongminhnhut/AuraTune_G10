import { useEffect, useMemo, useState } from 'react'
import { BarChart3, Clock3, History, RefreshCw, Trash2 } from 'lucide-react'
import TrackCover from '../../components/song/TrackCover.jsx'
import { EmptyState, LoginRequired, Modal, PageHeader, chipClass, secondaryButton } from '../../components/common/ui.jsx'
import { formatTotalDuration, useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { Link } from '../../utils/navigation.jsx'
import { getListeningAnalysis } from '../../services/statsService.js'

const ranges = [
  { id: '7', label: '7 ngày', days: 7 },
  { id: '30', label: '30 ngày', days: 30 },
  { id: 'all', label: 'Toàn bộ', days: null },
]

const dayLabel = (iso) => {
  const date = new Date(iso)
  const today = new Date()
  const diff = Math.floor((new Date(today.toDateString()) - new Date(date.toDateString())) / 86400000)
  if (diff === 0) return 'Hôm nay'
  if (diff === 1) return 'Hôm qua'
  return date.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' })
}

/**
 * Feature 101: Listening History Analysis (Group 100 - AI Recommendations)
 * Feature 070: Listening History (Group 070)
 * Note: Feature 101 strictly owns Total Playback Duration and Ranked Top Genres.
 * Top Artists and Top Tracks are exclusively owned by Group 070 (FR-004, FR-011).
 */
export default function HistoryPage() {
  const store = useStore()
  const player = usePlayer()
  const [tab, setTab] = useState('history')
  const [range, setRange] = useState('all')
  const [confirmClear, setConfirmClear] = useState(false)
  const [statsData, setStatsData] = useState(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [statsError, setStatsError] = useState(null)
  const [statsRefresh, setStatsRefresh] = useState(0)
  const [deletingHistoryId, setDeletingHistoryId] = useState(null)

  const history = store.library?.history || []

  // Eligible history entries for the 'Lịch sử' tab
  const eligibleHistory = useMemo(() => {
    const days = ranges.find((item) => item.id === range)?.days
    const since = days ? Date.now() - days * 86400000 : 0
    return history
      .map((entry) => ({ entry, track: store.findTrack?.(entry.trackId) }))
      .filter(({ entry, track }) => track && new Date(entry.playedAt).getTime() >= since)
  }, [history, range, store])

  const grouped = useMemo(() => {
    return eligibleHistory.reduce((groups, item) => {
      const label = dayLabel(item.entry.playedAt)
      const group = groups.find((entry) => entry.label === label)
      if (group) group.items.push(item)
      else groups.push({ label, items: [item] })
      return groups
    }, [])
  }, [eligibleHistory])

  // Fetch listening analysis dynamically on tab switch or range filter change (FR-013)
  useEffect(() => {
    if (tab !== 'stats' || !store.currentUser) return

    let cancelled = false
    setLoadingStats(true)
    setStatsError(null)
    setStatsData(null)

    getListeningAnalysis(range)
      .then((res) => {
        if (cancelled) return
        if (res && res.success && res.data) {
          setStatsData(res.data)
        } else if (res && res.error) {
          setStatsError(res.message || 'Không thể tải thống kê.')
          store.toast?.(res.message || 'Thông tin phân tích tạm thời không khả dụng, vui lòng thử lại sau')
        }
      })
      .catch((err) => {
        if (cancelled) return
        console.error('Failed to load listening analysis:', err)
        setStatsError('Thông tin phân tích tạm thời không khả dụng, vui lòng thử lại sau')
        store.toast?.('Thông tin phân tích tạm thời không khả dụng, vui lòng thử lại sau')
      })
      .finally(() => {
        if (!cancelled) setLoadingStats(false)
      })

    return () => {
      cancelled = true
    }
  }, [tab, range, history, store.currentUser?.id, statsRefresh])

  // Guard unauthenticated visitors (FR-005, T026). It comes after every hook: the session is restored
  // asynchronously after a reload, and an early return would change the hook order between renders.
  if (!store?.currentUser) {
    return <LoginRequired description="Đăng nhập để xem lịch sử nghe và thống kê của bạn." />
  }

  const maxGenreSeconds = statsData?.topGenres?.[0]?.accumulatedSeconds || 1
  const dailyTrend = statsData?.dailyTrend || []
  const hasTrendActivity = dailyTrend.some((day) => day.durationSeconds > 0)

  return (
    <div className="pb-12">
      <PageHeader
        eyebrow="Của riêng bạn"
        title="Lịch sử nghe & Thống kê"
        description="Chỉ bạn mới thấy được dữ liệu này. Số liệu được tính lại mỗi khi bạn mở trang."
      >
        {history.length > 0 && (
          <button type="button" onClick={() => setConfirmClear(true)} className={secondaryButton}>
            <Trash2 size={14} /> Xóa lịch sử
          </button>
        )}
      </PageHeader>

      <div className="px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-start gap-3">
          <div className="flex gap-2" role="tablist" aria-label="Chế độ xem">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'history'}
              onClick={() => setTab('history')}
              className={`${chipClass(tab === 'history')} flex items-center gap-1.5`}
            >
              <History size={14} /> Lịch sử
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'stats'}
              onClick={() => setTab('stats')}
              className={`${chipClass(tab === 'stats')} flex items-center gap-1.5`}
            >
              <BarChart3 size={14} /> Thống kê
            </button>
          </div>
          <div className="flex gap-1.5" aria-label="Khoảng thời gian">
            {ranges.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={range === item.id}
                onClick={() => setRange(item.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  range === item.id ? 'bg-white/15 text-white' : 'text-zinc-500 hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setStatsRefresh((value) => value + 1)}
            disabled={tab !== 'stats'}
            aria-hidden={tab !== 'stats'}
            tabIndex={tab === 'stats' ? 0 : -1}
            className={`${secondaryButton} ml-auto ${tab === 'stats' ? '' : 'invisible pointer-events-none'}`}
          >
            <RefreshCw size={13} /> Làm mới
          </button>
        </div>

        {tab === 'history' ? (
          eligibleHistory.length === 0 ? (
            <div className="mt-8">
              <EmptyState
                icon={Clock3}
                title={history.length ? 'Không có lượt nghe trong khoảng thời gian này' : 'Chưa có đủ dữ liệu để phân tích'}
                description="Hãy nghe vài bài hát, AuraTune sẽ ghi lại lịch sử và tổng hợp thống kê cho bạn. Chúng tôi không tạo số liệu khi chưa có dữ liệu thật."
              >
                <Link to="/" className="rounded-full border border-white/20 px-5 py-2 text-xs font-semibold text-white transition hover:border-white/50">
                  Khám phá nhạc
                </Link>
              </EmptyState>
            </div>
          ) : (
            <div className="mt-6 space-y-7">
              {grouped.map((group) => (
                <section key={group.label}>
                  <h2 className="text-xs font-semibold uppercase tracking-[0.16em] text-zinc-500">{group.label}</h2>
                  <ol className="mt-2 space-y-1">
                    {group.items.map(({ entry, track }) => (
                      <li key={entry.id} className="flex items-center gap-1 rounded-lg transition hover:bg-white/[0.05]">
                        <button
                          type="button"
                          onClick={() => player.playTrack(track)}
                          className="flex min-w-0 flex-1 items-center gap-3 p-2 text-left"
                        >
                          <TrackCover track={track} className="h-11 w-11 shrink-0 rounded-md" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-medium text-white">{track.title}</span>
                            <span className="block truncate text-[11px] text-zinc-500">{track.artist}</span>
                          </span>
                          <span className="shrink-0 text-right text-[11px] text-zinc-500">
                            nghe lúc {new Date(entry.playedAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                            <span className="block">{track.duration || '--:--'}</span>
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label={`Xóa lượt nghe ${track.title}`}
                          title="Xóa lượt nghe"
                          disabled={deletingHistoryId === entry.id}
                          onClick={async () => {
                            setDeletingHistoryId(entry.id)
                            const deleted = await store.deleteHistoryEntry?.(entry.id)
                            if (deleted) store.toast?.('Đã xóa lượt nghe.')
                            setDeletingHistoryId(null)
                          }}
                          className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-zinc-500 transition hover:bg-rose-400/10 hover:text-rose-300 disabled:opacity-50"
                        >
                          <Trash2 size={15} />
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
              {store.remoteHistoryHasMore && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={() => store.loadMoreRemoteHistory?.()}
                    disabled={store.remoteHistoryLoadingMore}
                    className="rounded-full border border-white/15 px-5 py-2 text-xs font-semibold text-zinc-200 transition hover:border-white/40 disabled:opacity-50"
                  >
                    {store.remoteHistoryLoadingMore ? 'Đang tải…' : 'Tải thêm lịch sử'}
                  </button>
                </div>
              )}
            </div>
          )
        ) : (
          /* Tab: Thống kê */
          loadingStats && !statsData ? (
            <div className="mt-12 text-center text-sm text-zinc-500">Đang tải thống kê nghe nhạc...</div>
          ) : statsData && !statsData.hasSufficientData ? (
            <div className="mt-8 space-y-6">
              {hasTrendActivity ? (
                <>
                  <p className="text-sm text-zinc-400">Không có lượt nghe trong khoảng thời gian đã chọn.</p>
                  <DailyTrendChart days={dailyTrend} />
                </>
              ) : (
                <EmptyState
                  icon={Clock3}
                  title="Chưa có đủ dữ liệu để phân tích"
                  description="Hãy nghe vài bài hát, AuraTune sẽ ghi lại lịch sử và tổng hợp thống kê cho bạn. Chúng tôi không tạo số liệu khi chưa có dữ liệu thật."
                >
                  <Link to="/" className="rounded-full border border-white/20 px-5 py-2 text-xs font-semibold text-white transition hover:border-white/50">
                    Khám phá nhạc
                  </Link>
                </EmptyState>
              )}
            </div>
          ) : statsData ? (
            <div className="mt-6 space-y-6">
              <div className="grid gap-3 sm:grid-cols-3">
                <Stat label="Tổng thời gian nghe" value={statsData.formattedTotalDuration} />
                <Stat label="Số lượt nghe" value={statsData.totalPlays} />
                <Stat label="Bài hát khác nhau" value={statsData.uniqueTracksCount} />
              </div>

              <section className="rounded-2xl bg-white/[0.03] p-5">
                <h2 className="text-base font-bold text-white">Top thể loại</h2>
                <p className="mt-1 text-[11px] text-zinc-500">Xếp theo tổng thời lượng nghe</p>
                {statsData.topGenres && statsData.topGenres.length > 0 ? (
                  <ol className="mt-4 space-y-3">
                    {statsData.topGenres.map((item) => (
                      <li key={item.genreId || item.rank}>
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-zinc-200">
                            {item.rank}. {item.genreName}
                          </span>
                          <span className="text-zinc-500">{item.formattedDuration}</span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-violet-400 to-sky-300 transition-all duration-300"
                            style={{
                              width: `${Math.max(4, (item.accumulatedSeconds / maxGenreSeconds) * 100)}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-4 text-xs text-zinc-500">Chưa có bản ghi bài hát nào gắn thể loại trong khoảng thời gian này.</p>
                )}
              </section>

              <section className="grid gap-4 lg:grid-cols-2">
                <DailyTrendChart days={dailyTrend} />
                <div className="rounded-2xl bg-white/[0.03] p-5">
                  <h2 className="text-base font-bold text-white">Top nghệ sĩ</h2>
                  {(statsData.topArtists || []).length ? <ArtistRanking artists={statsData.topArtists} /> : <p className="mt-3 text-xs text-zinc-500">Chưa có nghệ sĩ gắn với các lượt nghe.</p>}
                </div>
              </section>

              <section className="rounded-2xl bg-white/[0.03] p-5">
                <h2 className="text-base font-bold text-white">Thể loại được nghe nhiều</h2>
                <ol className="mt-3 flex flex-wrap gap-2">{(statsData.genreDistribution || []).map((genre) => <li key={genre.genreName} className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-300">{genre.genreName} <span className="text-zinc-500">{genre.playsCount}</span></li>)}</ol>
              </section>

              <section className="rounded-2xl bg-white/[0.03] p-5">
                <h2 className="text-base font-bold text-white">Top bài hát</h2>
                {(statsData.topTracks || []).length ? <ol className="mt-3 space-y-1">{statsData.topTracks.map((track) => {
                  const playable = store.findTrack?.(track.songId)
                  return <li key={track.songId}><button type="button" disabled={!playable} onClick={() => playable && player.playTrack(playable)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-white/[0.05] disabled:opacity-60"><span className="w-5 text-xs text-zinc-500">{track.rank}</span><span className="min-w-0 flex-1 truncate text-xs text-zinc-200">{track.title || track.songId}<span className="ml-2 text-zinc-500">{track.artistName}</span></span><span className="text-xs text-zinc-500">{track.playsCount} lượt</span></button></li>
                })}</ol> : <p className="mt-3 text-xs text-zinc-500">Chưa có bài hát phù hợp.</p>}
              </section>
            </div>
          ) : statsError ? (
            <div className="mt-8 text-center text-rose-400">{statsError}</div>
          ) : null
        )}
      </div>

      {confirmClear && (
        <Modal
          title="Xóa lịch sử nghe?"
          description="Toàn bộ lịch sử và thống kê cá nhân sẽ bị xóa. Gợi ý cá nhân hóa có thể kém chính xác hơn."
          onClose={() => setConfirmClear(false)}
          labelledBy="clear-history-title"
        >
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setConfirmClear(false)} className={secondaryButton}>
              Hủy
            </button>
            <button
              type="button"
              onClick={async () => {
                setConfirmClear(false)
                const cleared = await store.clearHistory?.()
                if (cleared !== false) store.toast?.('Đã xóa lịch sử nghe.')
              }}
              className="inline-flex h-10 items-center rounded-full bg-rose-400 px-5 text-xs font-bold text-zinc-950 transition hover:bg-rose-300"
            >
              Xóa
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function ArtistRanking({ artists }) {
  const renderArtist = (artist) => (
    <li key={artist.artistKey || artist.artistId || artist.artistName} className="flex justify-between gap-3 text-xs">
      <span className="truncate text-zinc-200">
        {artist.rank}. {artist.artistId ? <Link to={'/artist/' + encodeURIComponent(artist.artistId)} className="hover:text-white">{artist.artistName}</Link> : artist.artistName}
      </span>
      <span className="shrink-0 text-zinc-500">{artist.formattedDuration} · {artist.playsCount} lượt</span>
    </li>
  )
  return (
    <>
      <ol className="mt-3 space-y-2">{artists.slice(0, 5).map(renderArtist)}</ol>
      {artists.length > 5 && (
        <details className="mt-3 text-xs text-zinc-400">
          <summary className="cursor-pointer hover:text-white">Xem thêm {artists.length - 5} nghệ sĩ</summary>
          <ol className="mt-2 space-y-2">{artists.slice(5).map(renderArtist)}</ol>
        </details>
      )}
    </>
  )
}

function DailyTrendChart({ days }) {
  const max = Math.max(1, ...days.map((day) => day.durationSeconds))
  return (
    <div className="rounded-2xl bg-white/[0.03] p-5">
      <h2 className="text-base font-bold text-white">Xu hướng nghe · 7 ngày</h2>
      <div className="mt-5 grid grid-cols-7 items-end gap-2" role="img" aria-label="Thời lượng nghe từng ngày trong 7 ngày gần nhất">
        {days.map((day) => {
          const height = day.durationSeconds ? Math.max(8, (day.durationSeconds / max) * 100) : 3
          return (
            <div key={day.date} className="flex min-w-0 flex-col items-center gap-2" title={`${day.date}: ${formatTotalDuration(day.durationSeconds)}`}>
              <div className="flex h-28 w-full items-end rounded-md bg-white/[0.04]">
                <div className="w-full rounded-md bg-gradient-to-t from-violet-500 to-sky-300" style={{ height: `${height}%` }} />
              </div>
              <span className="text-[9px] text-zinc-500">{day.date.slice(5)}</span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function Stat({ label, value }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-gradient-to-br from-violet-400/[0.08] to-sky-300/[0.04] p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
    </div>
  )
}
