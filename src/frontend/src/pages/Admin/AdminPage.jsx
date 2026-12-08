import { useMemo, useState } from 'react'
import { BarChart3, Music2 } from 'lucide-react'
import TrackCover from '../../components/song/TrackCover.jsx'
import { Forbidden, LoginRequired, PageHeader, chipClass } from '../../components/common/ui.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { normalizeText } from '../../utils/textNormalization.js'

const format = (value) => new Intl.NumberFormat('vi-VN').format(value)

// Read-only admin overview backed by the live music catalog.
export default function AdminPage() {
  const store = useStore()
  const [tab, setTab] = useState('overview')
  const [query, setQuery] = useState('')
  const needle = normalizeText(query.trim())
  const tracks = store.allTracks

  const totalPlays = useMemo(() => tracks.reduce((sum, track) => sum + track.playCount, 0), [tracks])

  if (!store.currentUser) return <LoginRequired description="Đăng nhập bằng tài khoản quản trị để tiếp tục." />
  if (store.currentUser.role !== 'admin') return <Forbidden description="Chỉ tài khoản quản trị đã được xác thực mới truy cập được trang này." />

  const filteredTracks = tracks.filter((track) => !needle || normalizeText(`${track.title} ${track.artist}`).includes(needle))
  const tabs = [
    { id: 'overview', label: 'Tổng quan', icon: BarChart3 },
    { id: 'content', label: 'Catalog bài hát', icon: Music2 },
  ]

  return (
    <div className="pb-12">
      <PageHeader eyebrow="Quản trị" title="Bảng điều khiển AuraTune" description="Tổng quan dữ liệu catalog hiện có trên AuraTune." />
      <div className="px-5 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-thin" role="tablist" aria-label="Khu vực quản trị">
            {tabs.map(({ id, label, icon: IconComponent }) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`${chipClass(tab === id)} flex items-center gap-1.5`}><IconComponent size={14} /> {label}</button>)}
          </div>
          {tab === 'content' && <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm kiếm…" aria-label="Tìm kiếm" className="h-9 w-full rounded-lg border border-white/10 bg-white/[0.04] px-3 text-xs text-white outline-none focus:border-violet-300/50 sm:w-60" />}
        </div>

        {tab === 'overview' && (
          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <AdminStat label="Nghệ sĩ trong catalog" value={format(store.artists.length)} hint="Tổng hợp từ bài hát trong database" />
            <AdminStat label="Album trong catalog" value={format(store.albums.length)} hint="Tổng hợp từ bài hát trong database" />
            <AdminStat label="Bài hát" value={format(tracks.length)} hint="Catalog đã tải từ database" />
            <AdminStat label="Tổng lượt nghe" value={format(totalPlays)} hint="Theo số liệu bài hát trong catalog" />
          </div>
        )}

        {tab === 'content' && (
          <section className="mt-6 overflow-hidden rounded-2xl border border-white/[0.06]">
            {filteredTracks.map((track) => <div key={track.id} className="flex items-center gap-3 border-b border-white/[0.04] px-4 py-3 last:border-0">
              <TrackCover track={track} className="h-10 w-10 shrink-0 rounded-md" />
              <div className="min-w-0 flex-1"><p className="truncate text-[13px] font-semibold text-white">{track.title}</p><p className="truncate text-[11px] text-zinc-500">{track.artist} · {format(track.playCount)} lượt nghe</p></div>
            </div>)}
          </section>
        )}


      </div>
    </div>
  )
}

function AdminStat({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-white/[0.06] bg-gradient-to-br from-violet-400/[0.08] to-sky-300/[0.04] p-5">
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-bold text-white">{value}</p>
      <p className="mt-1 text-[11px] text-zinc-500">{hint}</p>
    </div>
  )
}
