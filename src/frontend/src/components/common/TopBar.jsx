import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { BarChart3, Bell, ChartNoAxesColumn, Heart, LayoutDashboard, Library, LogOut, Mic2, Search, Settings, Sparkles, Users } from '../icons/index.jsx'
import Icon from './Icon.jsx'
import Logo from './Logo.jsx'
import UserAvatar from './UserAvatar.jsx'
import SemanticSearch from '../search/SemanticSearch.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { Link, navigate } from '../../utils/navigation.jsx'
import { VisualSettingsButton } from '../visuals/VisualSettings.jsx'
import { playlistApi } from '../../services/playlistApi.js'

const roleLabel = { user: 'Người nghe', artist: 'Nghệ sĩ', admin: 'Quản trị viên' }

export default function TopBar({ sidebarToggle, onOpenChat, chatOpen, onPlayTrack, onPlayPlaylist }) {
  const store = useStore()
  const [searchOpen, setSearchOpen] = useState(false)

  return (
    <header className="aura-topbar sticky top-0 z-20 flex shrink-0 flex-wrap items-center gap-3 border-b px-4 py-3.5 sm:h-[80px] sm:flex-nowrap sm:gap-4 sm:px-6">
      <Link to="/" aria-label="AuraTune — Trang chủ" className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 lg:hidden"><Logo variant="compact" decorative /></Link>
      <div className="hidden items-center gap-2 lg:flex">
        {sidebarToggle}
        <button aria-label="Quay lại" onClick={() => window.history.back()} className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-zinc-300 transition hover:bg-black/70 hover:text-white"><Icon name="arrowLeft" size={18} /></button>
        <button aria-label="Tiến tới" onClick={() => window.history.forward()} className="grid h-8 w-8 place-items-center rounded-full bg-black/40 text-zinc-300 transition hover:bg-black/70 hover:text-white"><Icon name="arrowRight" size={18} /></button>
      </div>

      <div className="hidden min-w-0 flex-1 md:block">
        <SemanticSearch onPlayTrack={onPlayTrack} onPlayPlaylist={onPlayPlaylist} />
      </div>

      <div className="ml-auto flex shrink-0 items-center gap-2 md:ml-0">
        <button type="button" onClick={() => setSearchOpen(true)} aria-label="Mở tìm kiếm" aria-expanded={searchOpen} className="grid h-9 w-9 place-items-center rounded-full border border-white/10 bg-white/[0.04] text-zinc-200 transition hover:border-white/30 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 md:hidden"><Search size={18} aria-hidden="true" /></button>
        {onOpenChat && <button type="button" onClick={onOpenChat} aria-label="Mở AuraTune AI Host" aria-expanded={chatOpen} aria-controls="ai-host-panel" title="AuraTune AI Host" className="relative grid h-9 w-9 place-items-center rounded-full border border-sky-300/20 bg-gradient-to-r from-sky-300/10 to-violet-300/10 text-sky-100 transition hover:border-sky-300/50 hover:bg-sky-300/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300">
          <Sparkles size={16} aria-hidden="true" /><span aria-hidden="true" className={`absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full ${store.aiAvailable ? 'bg-emerald-400' : 'bg-amber-400'}`} />
        </button>}
        <VisualSettingsButton />
        {store.currentUser ? <UserMenu /> : (
          <>
            <Link to="/register" className="hidden h-9 items-center rounded-full px-3 text-xs font-semibold text-zinc-300 transition hover:text-white xl:flex">Đăng ký</Link>
            <button onClick={() => navigate('/login')} aria-label="Đăng nhập" className="flex h-9 items-center justify-center gap-2 rounded-full border border-white/15 px-2.5 text-xs font-semibold text-zinc-200 transition hover:border-white/40 hover:bg-white/[0.06] xl:px-3.5">
              <Icon name="user" size={17} /><span className="hidden xl:inline">Đăng nhập</span>
            </button>
          </>
        )}
      </div>
      {searchOpen && <MobileSearch onClose={() => setSearchOpen(false)} onPlayTrack={onPlayTrack} onPlayPlaylist={onPlayPlaylist} />}
    </header>
  )
}

// Ô tìm kiếm toàn chiều rộng cho điện thoại, mở từ nút kính lúp trên TopBar.
function MobileSearch({ onClose, onPlayTrack, onPlayPlaylist }) {
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Tìm kiếm" className="fixed inset-0 z-[55] md:hidden">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-[3px]" />
      <div className="mobile-search-panel relative flex items-center gap-2 border-b border-white/[0.06] bg-[#111113] px-3 py-3">
        <button type="button" onClick={onClose} aria-label="Đóng tìm kiếm" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-zinc-300 transition hover:bg-white/[0.06] hover:text-white"><Icon name="arrowLeft" size={20} /></button>
        <SemanticSearch autoFocus onDone={onClose} onPlayTrack={onPlayTrack} onPlayPlaylist={onPlayPlaylist} />
      </div>
    </div>,
    document.body,
  )
}

function UserMenu() {
  const store = useStore()
  const user = store.currentUser
  const [open, setOpen] = useState(false)
  const [invitations, setInvitations] = useState([])
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (event) => { if (!ref.current?.contains(event.target)) setOpen(false) }
    const onKey = (event) => { if (event.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', onKey) }
  }, [open])

  useEffect(() => {
    if (!open) return
    playlistApi.invitations().then(setInvitations).catch(() => setInvitations([]))
  }, [open])

  const links = [
    { label: 'Thông báo', icon: Bell, href: '/notifications', badge: invitations.length },
    { label: 'Thư viện', icon: Library, href: '/library' },
    { label: 'Bài hát đã thích', icon: Heart, href: '/playlist/liked' },
    { label: 'Nghệ sĩ đang theo dõi', icon: Users, href: '/following' },
    { label: 'Lịch sử & thống kê', icon: BarChart3, href: '/history' },
    { label: 'Cài đặt tài khoản', icon: Settings, href: '/settings/account' },
    user.role === 'artist' && { label: 'Bảng điều khiển nghệ sĩ', icon: ChartNoAxesColumn, href: '/studio/dashboard' },
    user.role === 'artist' && { label: 'Artist Studio', icon: Mic2, href: '/studio' },
    user.role === 'admin' && { label: 'Quản trị', icon: LayoutDashboard, href: '/admin' },
  ].filter(Boolean)

  const logout = async () => {
    setOpen(false)
    await store.logout()
    store.toast('Bạn đã đăng xuất thành công.')
    navigate('/login')
  }

  return (
    <div ref={ref} className="relative">
      <button type="button" onClick={() => setOpen((value) => !value)} aria-haspopup="menu" aria-expanded={open} aria-label={`Tài khoản: ${user.displayName}`} className="grid h-9 w-9 place-items-center overflow-hidden rounded-full ring-2 ring-transparent transition hover:ring-white/30">
        <UserAvatar
          name={user.displayName}
          avatarUrl={user.avatarUrl}
          className="h-9 w-9 rounded-full"
          fallbackClassName="aura-profile-fallback"
          fallback={<Icon name="profile" size={20} />}
        />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#1c1c22] p-1.5 shadow-2xl shadow-black/60">
          <div className="border-b border-white/[0.06] px-3 pb-3 pt-2">
            <p className="truncate text-sm font-semibold text-white">{user.displayName}</p>
            <p className="truncate text-[11px] text-zinc-500">{user.email}</p>
            <span className="mt-2 inline-flex rounded-full bg-violet-300/10 px-2 py-0.5 text-[10px] font-semibold text-violet-200">{roleLabel[user.role]}</span>
          </div>
          <div className="py-1">
            {links.map(({ label, icon: IconComponent, href, badge }) => (
              <Link key={href} to={href} role="menuitem" onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2 text-[13px] text-zinc-200 transition hover:bg-white/[0.08]"><IconComponent size={16} notified={badge > 0} /> <span className="flex-1">{label}</span>{badge > 0 && <span className="aura-alert-dot rounded-full px-1.5 text-[10px] font-bold text-white">{badge}</span>}</Link>
            ))}
          </div>
          <button type="button" role="menuitem" onClick={logout} className="flex w-full items-center gap-3 rounded-lg border-t border-white/[0.06] px-3 py-2.5 text-left text-[13px] text-rose-200 transition hover:bg-white/[0.08]"><LogOut size={15} /> Đăng xuất</button>
        </div>
      )}
    </div>
  )
}
