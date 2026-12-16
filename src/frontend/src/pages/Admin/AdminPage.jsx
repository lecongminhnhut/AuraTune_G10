import { useState } from 'react'
import { BarChart3, Music2, Users } from 'lucide-react'
import AdminUsersPanel from './AdminUsersPanel.jsx'
import AdminSongsPanel from './AdminSongsPanel.jsx'
import AdminStatsPanel from './AdminStatsPanel.jsx'
import { currentAuthIdentity } from '../../services/sessionApiClient.js'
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


  if (!store.currentUser) return <LoginRequired description="Đăng nhập bằng tài khoản quản trị để tiếp tục." />
  if (store.currentUser.role !== 'admin') return <Forbidden description="Chỉ tài khoản quản trị đã được xác thực mới truy cập được trang này." />

  const filteredTracks = tracks.filter((track) => !needle || normalizeText(`${track.title} ${track.artist}`).includes(needle))
  const tabs = [
    { id: 'users', label: 'Người dùng', icon: Users },
    { id: 'moderation', label: 'Kiểm duyệt', icon: Music2 },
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

        {tab === 'users' && <AdminUsersPanel key={currentAuthIdentity() || store.currentUser.id} />}
        {tab === 'moderation' && <AdminSongsPanel key={currentAuthIdentity() || store.currentUser.id} />}
        {tab === 'overview' && <AdminStatsPanel key={currentAuthIdentity() || store.currentUser.id} />}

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
