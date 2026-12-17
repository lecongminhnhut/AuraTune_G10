import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import { PageHeader, LoginRequired, primaryButton, secondaryButton } from '../../components/common/ui.jsx'
import CoverArt from '../../components/playlist/CoverArt.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { playlistApi } from '../../services/playlistApi.js'
import { Link, useLocation } from '../../utils/navigation.jsx'

export default function PlaylistInvitationsPage() {
  const store = useStore()
  const { search } = useLocation()
  const token = new URLSearchParams(search).get('token')
  const [items, setItems] = useState([])
  const [preview, setPreview] = useState(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [message, setMessage] = useState('')
  useEffect(() => {
    if (!store.currentUser) return
    if (token) return
    playlistApi.invitations().then(setItems).catch(error => setMessage(error.message))
  }, [store.currentUser?.id, token])
  useEffect(() => {
    if (!store.currentUser || !token) return
    setLoadingPreview(true)
    playlistApi.invitationPreview(token).then(setPreview).catch(error => setMessage(error.message)).finally(() => setLoadingPreview(false))
  }, [store.currentUser?.id, token])
  const respond = async (inviteToken, accept) => {
    try {
      const result = await playlistApi.respondInvitation(inviteToken, accept)
      if (token && accept) window.location.assign(`/playlist/${encodeURIComponent(result.playlistId)}`)
      else if (token) setMessage('Lời mời đã được từ chối.')
      else setItems(current => current.filter(item => item.token !== inviteToken))
    } catch (error) { setMessage(error.message) }
  }
  if (!store.currentUser) return <LoginRequired description="Đăng nhập để xem và phản hồi lời mời playlist." />
  return <div className="px-5 pb-12 sm:px-8">
    <PageHeader eyebrow="Tài khoản" title="Thông báo" />
    {token ? <section className="mx-auto mt-8 max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-[#17171d] shadow-2xl shadow-black/30">
      <div className="relative isolate overflow-hidden bg-gradient-to-br from-violet-950 via-[#221c36] to-[#15151a] px-6 py-8 sm:px-10 sm:py-10">
        <div aria-hidden="true" className="absolute -right-16 -top-24 -z-10 h-72 w-72 rounded-full bg-violet-400/15 blur-3xl" />
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-violet-200">Lời mời cộng tác</p>
        {loadingPreview ? <p className="mt-8 text-sm text-zinc-300">Đang tải thông tin playlist…</p> : preview && <div className="mt-6 grid gap-7 sm:grid-cols-[192px_minmax(0,1fr)] sm:items-center">
          <CoverArt variant={preview.cover} coverArt={preview.coverUrl} title={preview.title} className="mx-auto aspect-square w-48 rounded-2xl shadow-xl shadow-black/40 sm:mx-0" />
          <div className="min-w-0">
            <p className="text-sm text-zinc-300">Bạn được mời tham gia playlist</p>
            <h2 className="mt-2 break-words text-3xl font-bold leading-tight text-white sm:text-4xl">{preview.title}</h2>
            <div className="mt-5 flex items-center gap-3 rounded-xl border border-white/10 bg-black/20 p-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-violet-300/20 text-sm font-bold text-violet-100">{preview.owner.slice(0, 1).toUpperCase()}</span>
              <div><p className="text-[11px] text-zinc-400">Chủ sở hữu</p><p className="mt-0.5 text-sm font-medium text-white">{preview.owner}</p></div>
            </div>
            {preview.description && <p className="mt-4 line-clamp-3 text-sm leading-6 text-zinc-300">{preview.description}</p>}
          </div>
        </div>}
      </div>
      {preview && <div className="flex flex-col-reverse gap-3 border-t border-white/[0.07] bg-[#121216] px-6 py-5 sm:flex-row sm:justify-end sm:px-10">
        <button className={secondaryButton} onClick={() => respond(token, false)}><X size={15}/> Từ chối</button>
        <button className={primaryButton} onClick={() => respond(token, true)}><Check size={15}/> Tham gia playlist</button>
      </div>}
      {message && <p role="status" className="px-6 pb-5 text-sm text-rose-300 sm:px-10">{message}</p>}
    </section> : <div className="mx-auto mt-6 max-w-3xl space-y-3">{message && <p role="status" className="text-sm text-zinc-400">{message}</p>}{!message && items.length === 0 && <p className="rounded-2xl border border-white/[0.08] bg-white/[0.035] px-5 py-8 text-center text-sm text-zinc-400">Không có thông báo</p>}{items.map(item => <div key={item.id} className="flex flex-col gap-4 rounded-2xl border border-white/[0.08] bg-white/[0.035] p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-white">{item.playlistTitle}</p><p className="mt-1 text-sm text-zinc-400">{item.invitedBy} mời bạn cộng tác</p></div><div className="flex flex-wrap gap-2"><button className={primaryButton} onClick={() => respond(item.token, true)}>Chấp nhận</button><button className={secondaryButton} onClick={() => respond(item.token, false)}>Từ chối</button><Link className={secondaryButton} to={`/playlist-invitations?token=${encodeURIComponent(item.token)}`}>Xem lời mời</Link></div></div>)}</div>}
  </div>
}
