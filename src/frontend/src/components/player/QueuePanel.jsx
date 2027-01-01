import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, GripVertical, ListPlus, Play, Save, X } from '../icons/index.jsx'
import AuraIcon from '../icons/AuraIcon.jsx'
import TrackCover from '../song/TrackCover.jsx'
import ArtistCredits from '../song/ArtistCredits.jsx'
import { usePlayer } from '../../context/PlayerContext.jsx'
import { MAX_QUEUE_ITEMS } from '../../utils/queue.js'

// Bảng hàng chờ (Group 050): xem bài đang phát và các bài tiếp theo, phát ngay, thêm vào playlist,
// xóa, sắp xếp bằng kéo thả hoặc nút lên/xuống, và lưu cả hàng chờ thành playlist.
export default function QueuePanel({ isOpen, onClose, onAddToPlaylist, onSaveAsPlaylist }) {
  const player = usePlayer()
  if (!isOpen) return null
  return <QueueDialog player={player} onClose={onClose} onAddToPlaylist={onAddToPlaylist} onSaveAsPlaylist={onSaveAsPlaylist} />
}

// Nội dung bảng, tách riêng để kiểm thử mà không cần document.
export function QueueDialog({ player, onClose, onAddToPlaylist, onSaveAsPlaylist }) {
  // 051-FR-008: Escape closes the panel on a page. The full player handles its own Escape, and an open
  // menu, another dialog or a text field keeps the key for itself.
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open], [role="menu"]')) return
      const inPanel = event.target.closest?.('#playback-queue')
      if (!inPanel && event.target.closest?.('[role="dialog"], input, textarea, select')) return
      onClose()
      const toggles = [...document.querySelectorAll('[aria-controls="playback-queue"]')]
      if (inPanel) toggles.find((button) => button.getClientRects().length)?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])
  return (
    <section id="playback-queue" role="dialog" aria-labelledby="queue-title" className="playback-queue fixed flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#14151c] shadow-2xl shadow-black/40">
      <header className="flex shrink-0 items-center justify-between border-b border-white/[0.07] px-4 py-1 md:py-3">
        <h2 id="queue-title" className="flex items-center gap-2 text-[15px] font-bold text-white"><AuraIcon name="queue" size={18} /> Danh sách chờ</h2>
        <button type="button" onClick={onClose} aria-label="Đóng danh sách chờ" className="rounded-lg p-2 text-zinc-400 transition hover:bg-white/[0.06] hover:text-white"><X size={18} /></button>
      </header>
      <QueueContent player={player} onAddToPlaylist={onAddToPlaylist} onSaveAsPlaylist={onSaveAsPlaylist} />
    </section>
  )
}

export function QueueContent({ player, onAddToPlaylist, onSaveAsPlaylist, suggestions = [], onAddSuggestion, embedded = false }) {
  const { track, upcoming } = player
  const hasCurrent = Boolean(track?.id)
  const total = (hasCurrent ? 1 : 0) + upcoming.length

  return (
    <div className={`flex min-h-0 flex-1 flex-col ${embedded ? 'now-playing-queue-content rounded-2xl border border-white/10 bg-black/15' : ''}`}>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 scrollbar-thin">
        <p className="px-2 text-[11px] font-semibold uppercase tracking-[0.16em] text-zinc-500">Đang phát</p>
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-violet-300/[0.08] p-2.5">
          <TrackCover track={track} className="h-12 w-12 shrink-0 rounded-md" />
          <div className="min-w-0">
            <p className="truncate text-[13px] font-semibold text-violet-100">{track.title}</p>
            <p className="truncate text-[11px] text-zinc-400"><ArtistCredits track={track} linkArtists={false} /></p>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between px-2">
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-zinc-500">Tiếp theo · {upcoming.length}</p>
          {upcoming.length > 0 && <button type="button" onClick={player.clearUpcoming} className="text-xs font-semibold text-zinc-400 transition hover:text-white">Xóa tất cả</button>}
        </div>

        {upcoming.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs leading-5 text-zinc-500">Chưa có bài nào trong hàng chờ. Chọn “Thêm vào danh sách chờ” ở menu “…” của một bài hát.</p>
        ) : (
          <UpcomingList upcoming={upcoming} player={player} onAddToPlaylist={onAddToPlaylist} />
        )}

        {embedded && <section className="mt-6 border-t border-white/[0.08] pt-4" aria-labelledby="queue-suggestions-title">
          <h3 id="queue-suggestions-title" className="px-2 text-sm font-semibold uppercase tracking-[0.1em] text-white/70">Gợi ý bài hát</h3>
          {suggestions.length ? (
            <ul className="mt-2 space-y-1.5">
              {suggestions.map((item) => <li key={item.id} className="flex min-w-0 items-center gap-3 rounded-xl p-2.5 transition hover:bg-white/[0.05]">
                <TrackCover track={item} className="h-12 w-12 shrink-0 rounded-md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-zinc-100">{item.title}</p>
                  <p className="truncate text-xs text-zinc-500"><ArtistCredits track={item} linkArtists={false} /></p>
                </div>
                <button type="button" onClick={() => onAddSuggestion?.(item)} aria-label={`Thêm ${item.title} vào danh sách chờ`} title="Thêm vào danh sách chờ" className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-zinc-300 transition hover:bg-violet-300/10 hover:text-violet-200">
                  <ListPlus size={20} aria-hidden="true" />
                </button>
              </li>)}
            </ul>
          ) : <p className="mt-3 px-2 text-xs text-zinc-500">Chưa có bài hát gợi ý phù hợp.</p>}
        </section>}
      </div>

      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.07] px-4 py-1 md:py-3">
        <p className="text-[11px] text-zinc-500">{total}/{MAX_QUEUE_ITEMS} bài</p>
        <button type="button" onClick={onSaveAsPlaylist} disabled={!hasCurrent} className="inline-flex items-center gap-2 rounded-full bg-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-100 transition hover:bg-white/[0.14] disabled:cursor-not-allowed disabled:opacity-40">
          <Save size={14} aria-hidden="true" /> Lưu thành playlist
        </button>
      </footer>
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
              <TrackCover track={item} className="h-12 w-12" />
                <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition group-hover:opacity-100"><Play size={14} fill="currentColor" /></span>
              </button>
              <div className="min-w-0 flex-1 pl-1">
                <p className="truncate text-sm font-medium text-zinc-100">{item.title}</p>
                <p className="truncate text-xs text-zinc-500"><ArtistCredits track={item} linkArtists={false} /></p>
              </div>
              <div className="flex shrink-0 items-center">
                <button type="button" data-step="up" onClick={() => move(item, index - 1, 'up')} disabled={index === 0} aria-label={`Đưa ${item.title} lên trên`} title="Lên trên" className="rounded p-1 text-zinc-500 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-zinc-500"><ChevronUp size={18} /></button>
                <button type="button" data-step="down" onClick={() => move(item, index + 1, 'down')} disabled={index === upcoming.length - 1} aria-label={`Đưa ${item.title} xuống dưới`} title="Xuống dưới" className="rounded p-1 text-zinc-500 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:text-zinc-500"><ChevronDown size={18} /></button>
                <button type="button" onClick={() => onAddToPlaylist?.(item)} aria-label={`Thêm ${item.title} vào playlist`} title="Thêm vào playlist" className="rounded p-1 text-zinc-500 transition hover:text-violet-300"><ListPlus size={18} /></button>
                <button type="button" onClick={() => item.occurrenceId ? player.removeUpcomingOccurrence(item.occurrenceId) : player.removeFromQueue(item.id)} aria-label={`Xóa ${item.title} khỏi danh sách chờ`} title="Xóa khỏi danh sách chờ" className="rounded p-1 text-zinc-500 transition hover:text-rose-300"><X size={17} /></button>
              </div>
            </li>
          )
        })}
      </ol>
      <p className="sr-only" aria-live="polite">{announcement}</p>
    </>
  )
}
