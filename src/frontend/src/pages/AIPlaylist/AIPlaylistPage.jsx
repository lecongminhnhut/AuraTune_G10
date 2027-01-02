import { useRef, useState } from 'react'
import { AlertTriangle, Loader2, RefreshCw, Sparkles } from '../../components/icons/index.jsx'
import SongTable from '../../components/song/SongTable.jsx'
import { LoginRequired, PageHeader, inputClass, primaryButton, secondaryButton } from '../../components/common/ui.jsx'
import { useStore } from '../../context/AppStore.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { navigate } from '../../utils/navigation.jsx'
import { playlistApi } from '../../services/playlistApi.js'
import { formatTime } from '../../utils/playback.js'
import { createRequestKeys } from '../../utils/playlistEditing.js'

const examples = ['Nhạc nhẹ nhàng để học bài buổi tối', 'Năng lượng cho buổi chạy bộ sáng', 'Indie Việt cho chuyến đi xa', 'Lofi chill khi trời mưa']

// AI Playlist (G06): mô tả một câu → AI đề xuất danh sách → người nghe xem lại, bỏ bớt, sắp xếp rồi lưu.
export default function AIPlaylistPage() {
  const store = useStore()
  const player = usePlayer()
  const [prompt, setPrompt] = useState('')
  const [status, setStatus] = useState('idle')
  const [proposal, setProposal] = useState(null)
  const [noMatchReason, setNoMatchReason] = useState('')
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [requestKeyFor] = useState(() => createRequestKeys('ai'))
  const promptTooLong = prompt.length > 200

  if (!store.currentUser) return <LoginRequired description="Đăng nhập để tạo và lưu playlist bằng AI." />

  const generate = async (event) => {
    event?.preventDefault()
    if (!prompt.trim()) return
    if (prompt.length > 200) return
    setStatus('loading')
    try {
      const result = await playlistApi.generate(prompt.trim())
      if (result.noMatch || !result.tracks?.length) { setProposal(null); setNoMatchReason(result.reason || ''); setStatus('no-match'); return }
      store.rememberTracks(result.tracks)
      const proposedTracks = result.tracks.map((song) => store.findTrack(song.song_id) || ({
        ...song, id: String(song.song_id), artist: song.artist || song.artist_name || '',
        duration: typeof (song.duration ?? song.duration_seconds) === 'number' ? formatTime(song.duration ?? song.duration_seconds) : (song.duration ?? song.duration_seconds), cover: 'aurora',
      }))
      setProposal({ prompt: prompt.trim(), title: result.title || prompt.trim().slice(0, 80), reason: result.reason || '', tracks: proposedTracks })
      setStatus('ready')
    } catch (error) {
      setStatus(error.status === 503 ? 'unavailable' : 'error')
      store.toast(error.message, 'error')
    }
  }

  const save = async () => {
    if (savingRef.current) return
    savingRef.current = true
    setSaving(true)
    try {
      // Saving the same proposal again returns the playlist saved first; an edited one is a new save.
      const content = { title: proposal.title, description: `Tạo bởi AI từ mô tả: “${proposal.prompt}”`, trackIds: proposal.tracks.map((track) => track.id), cover: 'violet' }
      const id = await store.createPlaylist({ ...content, requestKey: requestKeyFor(content) })
      store.toast('Đã lưu playlist AI vào thư viện.')
      navigate(`/playlist/${id}`)
    } catch (error) { store.toast(error.message, 'error') } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const move = (from, to) => setProposal((current) => {
    const next = [...current.tracks]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    return { ...current, tracks: next }
  })

  return (
    <div className="pb-12">
      <PageHeader eyebrow="AI Playlist" title="Tạo playlist bằng một câu" description="Mô tả dịp hoặc tâm trạng, AuraTune sẽ đề xuất danh sách từ những bài hát có thể phát ngay. Bạn xem lại và chỉnh sửa trước khi lưu." />
      <div className="px-5 sm:px-8">
        <form onSubmit={generate} className="rounded-2xl border border-sky-300/15 bg-gradient-to-br from-sky-300/[0.06] to-violet-400/[0.05] p-4 sm:p-5">
          <label className="block text-xs font-semibold text-sky-100">Bạn muốn playlist cho dịp nào?
            <textarea value={prompt} onChange={(event) => setPrompt(event.target.value)} rows={2} placeholder="VD: Nhạc nhẹ nhàng để học bài buổi tối" aria-invalid={promptTooLong} className={`${inputClass} h-auto resize-none py-2.5`} />
          </label>
          <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px]">
            {promptTooLong ? (
              <p role="alert" className="text-rose-300">Mô tả tối đa 200 ký tự.</p>
            ) : (
              <span />
            )}
            <span className={promptTooLong ? 'font-semibold text-rose-300' : 'text-zinc-500'}>{prompt.length}/200</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">{examples.map((example) => <button key={example} type="button" onClick={() => setPrompt(example)} className="rounded-full border border-white/10 px-2.5 py-1 text-[11px] text-zinc-400 transition hover:border-sky-300/30 hover:text-sky-100">{example}</button>)}</div>
          <div className="mt-4 flex justify-end">
            <button type="submit" disabled={!prompt.trim() || promptTooLong || status === 'loading'} className={primaryButton}>{status === 'loading' ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />} {proposal ? 'Tạo lại' : 'Đề xuất playlist'}</button>
          </div>
        </form>

        {status === 'unavailable' && (
          <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300/20 bg-amber-300/[0.06] px-4 py-3 text-xs text-amber-100">
            <span className="flex items-center gap-2"><AlertTriangle size={15} aria-hidden="true" /> AI Playlist tạm thời không khả dụng. Bạn vẫn có thể tạo playlist thủ công.</span>
            <button type="button" onClick={() => store.openCreatePlaylist()} className={secondaryButton}>Tạo thủ công</button>
          </div>
        )}

        {status === 'no-match' && <p role="status" className="mt-6 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-zinc-300">{noMatchReason || 'Chưa tìm thấy bài hát phù hợp.'} Hãy thử mô tả rộng hơn hoặc tạo playlist thủ công.</p>}
        {status === 'error' && <p role="alert" className="mt-6 text-sm text-rose-300">Không thể tạo đề xuất lúc này. Bạn có thể thử lại.</p>}

        {proposal && status !== 'loading' && (
          <section className="mt-8">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0 flex-1">
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-zinc-500">Tên playlist
                  <input value={proposal.title} onChange={(event) => setProposal((current) => ({ ...current, title: event.target.value }))} maxLength={80} className="mt-1 w-full bg-transparent text-2xl font-bold text-white outline-none focus:underline" />
                </label>
                <p className="mt-1 text-xs text-zinc-400">{proposal.reason} · {proposal.tracks.length} bài hát</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => generate()} className={secondaryButton}><RefreshCw size={14} /> Đề xuất khác</button>
                <button type="button" onClick={() => player.playCollection(proposal.tracks)} disabled={!proposal.tracks.length} className={secondaryButton}>Nghe thử</button>
                <button type="button" onClick={save} disabled={saving || !proposal.tracks.length || !proposal.title.trim()} aria-busy={saving} className={`${primaryButton} disabled:opacity-60`}>{saving ? 'Đang lưu…' : 'Lưu playlist'}</button>
              </div>
            </div>
            {proposal.tracks.length ? (
              <SongTable songs={proposal.tracks} onPlayTrack={(track, options) => player.playTrack(track, proposal.tracks, null, options)} onRemove={(track) => setProposal((current) => ({ ...current, tracks: current.tracks.filter((item) => item.id !== track.id) }))} removeLabel="Bỏ khỏi đề xuất" onMove={move} />
            ) : <p className="mt-6 text-sm text-zinc-500">Bạn đã bỏ hết bài hát. Hãy bấm “Đề xuất khác” để thử lại.</p>}
          </section>
        )}
      </div>
    </div>
  )
}
