import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, GripVertical, ListMusic, ListPlus, Play, Save, X } from 'lucide-react'
import TrackCover from '../song/TrackCover.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import useSwipeDown from '../../hooks/useSwipeDown.js'
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js'

// Bảng hàng chờ (Group 050): xem bài đang phát và các bài tiếp theo, phát ngay, thêm vào playlist,
// xóa, sắp xếp bằng kéo thả hoặc nút lên/xuống, và lưu cả hàng chờ thành playlist.
export default function QueuePanel({ isOpen, onClose, onAddToPlaylist, onSaveAsPlaylist }) {
  const player = usePlayer()
  const panelRef = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const swipeDown = useSwipeDown(onClose)

  useEffect(() => {
    if (!isOpen) return undefined
    const previousFocus = document.activeElement
    panelRef.current?.querySelector('button')?.focus({ preventScroll: true })
    const onKeyDown = (event) => { if (event.key === 'Escape') closeRef.current() }
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true })
    }
  }, [isOpen])

  if (!isOpen) return null
  return <QueueDialog panelRef={panelRef} player={player} swipeDown={swipeDown} onClose={onClose} onAddToPlaylist={onAddToPlaylist} onSaveAsPlaylist={onSaveAsPlaylist} />
}

// Nội dung bảng, tách riêng để kiểm thử mà không cần document.
export function QueueDialog({ panelRef, player, swipeDown = {}, onClose, onAddToPlaylist, onSaveAsPlaylist }) {
  const { track, upcoming } = player
  const hasCurrent = Boolean(track?.id)
  const total = (hasCurrent ? 1 : 0) + upcoming.length

  return (
    <div className="fixed inset-0 z-50">
      <div aria-hidden="true" onClick={onClose} className="absolute inset-0 bg-black/45 backdrop-blur-[2px]" />
      <section ref={panelRef} role="dialog" aria-modal="true" aria-labelledby="queue-title" className="ai-host-panel absolute inset-x-0 bottom-0 flex h-[85dvh] flex-col overflow-hidden rounded-t-2xl border-t border-white/10 bg-[#14151c] shadow-2xl shadow-black/60 md:inset-x-auto md:bottom-[152px] md:right-2 md:top-2 md:h-auto md:w-[calc(100%-1rem)] md:max-w-[380px] md:rounded-2xl md:border lg:bottom-[96px]">
        <header {...swipeDown} className="relative flex shrink-0 items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-white/20 md:hidden" />
          <h2 id="queue-title" className="flex items-center gap-2 text-[15px] font-bold text-white"><ListMusic size={18} aria-hidden="true" className="text-violet-300" /> Danh sách chờ</h2>
          <button type="button" onClick={onClose} aria-label="Đóng danh sách chờ" className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"><X size={18} /></button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
          <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Đang phát</p>
          <div className="mt-2 flex items-center gap-3 rounded-xl bg-violet-300/[0.08] p-2.5">
            <TrackCover track={track} className="h-11 w-11 shrink-0 rounded-md" />
            <div className="min-w-0">
              <p className="truncate text-[13px] font-semibold text-violet-100">{track.title}</p>
              <p className="truncate text-[11px] text-zinc-400"><ArtistCredits track={track} linkArtists={false} /></p>
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between px-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Tiếp theo · {upcoming.length}</p>
            {upcoming.length > 0 && <button type="button" onClick={player.clearUpcoming} className="text-[11px] font-semibold text-zinc-400 transition hover:text-white">Xóa tất cả</button>}
          </div>

          {upcoming.length === 0 ? (
            <p className="mt-3 rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs leading-5 text-zinc-500">Chưa có bài nào trong hàng chờ. Chọn “Thêm vào danh sách chờ” ở menu “…” của một bài hát.</p>
          ) : (
            <UpcomingList upcoming={upcoming} player={player} onAddToPlaylist={onAddToPlaylist} />
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.07] px-5 py-3">
          <p className="text-[11px] text-zinc-500">{total}/{MAX_QUEUE_ITEMS} bài</p>
          <button type="button" onClick={onSaveAsPlaylist} disabled={!hasCurrent} className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-40">
            <Save size={14} aria-hidden="true" /> Lưu thành playlist
          </button>
        </footer>
      </section>
    </div>
  )
}

// Các bài tiếp theo: kéo thả (053-FR-001/003) và nút lên/xuống (053-FR-002/004/009).
const queueItemId = (item) => item.occurrenceId ?? item.id

function UpcomingList({ upcoming, player, onAddToPlaylist }) {
  const listRef = useRef(null)
  const [dragId, setDragId] = useState(null)
  const [overId, setOverId] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const pendingFocusRef = useRef(null)

  // Giữ tiêu điểm bàn phím trên nút vừa bấm sau khi danh sách đổi chỗ, để bấm tiếp được ngay.
  // Khi bài đã tới đầu/cuối (nút bị vô hiệu), chuyển tiêu điểm sang nút còn lại.
  useEffect(() => {
    const pending = pendingFocusRef.current
    if (!pending || !listRef.current) return
    pendingFocusRef.current = null
    const row = listRef.current.querySelector(`[data-occurrence-id="${CSS.escape(pending.id)}"]`)
    const find = (direction) => row?.querySelector(`[data-step="${direction}"]`)
    const target = find(pending.direction)
    const fallback = find(pending.direction === 'up' ? 'down' : 'up')
    ;(target && !target.disabled ? target : fallback)?.focus({ preventScroll: true })
  }, [upcoming])

  const move = (item, toIndex, direction) => {
    const id = queueItemId(item)
    pendingFocusRef.current = direction ? { id, direction } : null
    if (player.moveQueueTrack(id, toIndex) === false) {
      pendingFocusRef.current = null
      return
    }
    setAnnouncement(`Đã chuyển “${item.title}” tới vị trí ${toIndex + 1} trên ${upcoming.length}.`)
  }

  const endDrag = () => { setDragId(null); setOverId(null) }
  const drop = (targetId) => {
    // Dùng ID của mục hàng chờ lúc thả, kể cả khi nhiều mục có cùng bài hát.
    const dragged = upcoming.find((item) => queueItemId(item) === dragId)
    const toIndex = upcoming.findIndex((item) => queueItemId(item) === targetId)
    if (dragged && toIndex >= 0 && dragId !== targetId) move(dragged, toIndex)
    endDrag()
  }

  return (
    <>
      <ol ref={listRef} className="mt-2 space-y-1">
        {upcoming.map((item, index) => {
          const id = queueItemId(item)
          return (
            <li
              key={id}
              data-occurrence-id={id}
              draggable
              onDragStart={(event) => { setDragId(id); event.dataTransfer.effectAllowed = 'move' }}
              onDragOver={(event) => { event.preventDefault(); setOverId(id) }}
              onDragEnd={endDrag}
              onDrop={(event) => { event.preventDefault(); drop(id) }}
              className={`group flex items-center gap-1.5 rounded-xl p-2 transition hover:bg-white/[0.05] ${dragId === id ? 'opacity-40' : ''} ${overId === id && dragId !== id ? 'ring-1 ring-violet-300/50' : ''}`}
            >
              <span className="hidden cursor-grab text-zinc-600 group-hover:text-zinc-300 sm:inline" title="Kéo để sắp xếp"><GripVertical size={15} aria-hidden="true" /></span>
              <button type="button" onClick={() => player.playFromQueue(id)} aria-label={`Phát ngay ${item.title}`} className="relative shrink-0 overflow-hidden rounded-md">
                <TrackCover track={item} className="h-10 w-10" />
                <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100"><Play size={14} fill="currentColor" /></span>
              </button>
              <div className="min-w-0 flex-1 pl-1">
                <p className="truncate text-[13px] font-medium text-zinc-100">{item.title}</p>
                <p className="truncate text-[11px] text-zinc-500"><ArtistCredits track={item} linkArtists={false} /></p>
              </div>
              <div className="flex shrink-0 items-center">
                <button type="button" data-step="up" onClick={() => move(item, index - 1, 'up')} disabled={index === 0} aria-label={`Đưa ${item.title} lên trên`} title="Lên trên" className="rounded p-1 text-zinc-500 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-zinc-500"><ChevronUp size={16} /></button>
                <button type="button" data-step="down" onClick={() => move(item, index + 1, 'down')} disabled={index === upcoming.length - 1} aria-label={`Đưa ${item.title} xuống dưới`} title="Xuống dưới" className="rounded p-1 text-zinc-500 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-zinc-500"><ChevronDown size={16} /></button>
                <button type="button" onClick={() => onAddToPlaylist?.(item)} aria-label={`Thêm ${item.title} vào playlist`} title="Thêm vào playlist" className="rounded p-1 text-zinc-500 transition hover:text-violet-300"><ListPlus size={16} /></button>
                <button type="button" onClick={() => item.occurrenceId ? player.removeUpcomingOccurrence(item.occurrenceId) : player.removeFromQueue(item.id)} aria-label={`Xóa ${item.title} khỏi danh sách chờ`} title="Xóa khỏi danh sách chờ" className="rounded p-1 text-zinc-500 transition hover:text-rose-300"><X size={15} /></button>
              </div>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </>
  )
}
