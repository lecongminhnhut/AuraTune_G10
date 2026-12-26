import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp } from '../icons/index.jsx'
import Icon from '../common/Icon.jsx'
import SongRow, { artistSongColumns } from './SongRow.jsx'

const DRAG_TYPE = 'application/x-auratune-track'

// onMove(from, to): cho phép kéo thả hàng, dùng phím mũi tên trên tay nắm hoặc menu "…" để sắp xếp.
// reorderBusy: đang lưu thứ tự trước đó, tạm khóa thao tác sắp xếp để không gửi chồng yêu cầu.
export default function SongTable({ songs, onPlayTrack, showPlays = false, onRemove, removeLabel, onMove, reorderBusy = false, layout, listId }) {
  const [dragIndex, setDragIndex] = useState(null)
  const [overIndex, setOverIndex] = useState(null)
  const artistLayout = layout === 'artist'
  const [announcement, setAnnouncement] = useState('')
  const dragIndexRef = useRef(null)
  const focusAfterMove = useRef(null)
  const container = useRef(null)
  const canMove = Boolean(onMove) && !reorderBusy

  const move = (from, to, { keyboard = false } = {}) => {
    if (!canMove || from === to || to < 0 || to >= songs.length) return
    const track = songs[from]
    if (keyboard) focusAfterMove.current = track?.id ?? null
    setAnnouncement(`Đã chuyển “${track?.title ?? ''}” tới vị trí ${to + 1} trên ${songs.length}.`)
    onMove(from, to)
  }

  // Giữ focus trên tay nắm của bài vừa di chuyển bằng bàn phím sau khi danh sách được vẽ lại.
  useEffect(() => {
    const id = focusAfterMove.current
    if (!id || !container.current) return
    const handle = [...container.current.querySelectorAll('[data-drag-handle]')].find((element) => element.dataset.dragHandle === String(id))
    if (handle) { handle.focus(); focusAfterMove.current = null }
  }, [songs])

  const resetDrag = () => {
    dragIndexRef.current = null
    setDragIndex(null)
    setOverIndex(null)
  }

  const moveItems = (index) => onMove ? [
    index > 0 && { label: 'Di chuyển lên', icon: ArrowUp, action: () => move(index, index - 1) },
    index < songs.length - 1 && { label: 'Di chuyển xuống', icon: ArrowDown, action: () => move(index, index + 1) },
  ].filter(Boolean) : undefined

  return (
    <div ref={container} aria-busy={reorderBusy || undefined} className={artistLayout ? 'mt-4 rounded-2xl border border-white/[0.07] bg-violet-400/[0.035] p-1.5 sm:p-2' : 'mt-8'}>
      {artistLayout ? <div className={`hidden ${artistSongColumns} items-center gap-3 border-b border-white/[0.07] px-3 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 md:grid`}>
        <span>#</span><span>Bài hát</span><span>Lượt nghe</span><span className="flex justify-end pr-9" aria-label="Thời lượng"><Icon name="clock" size={15} /></span>
      </div> : <div className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-3 border-b border-white/10 px-3 pb-3 text-[11px] uppercase tracking-wider text-zinc-500 md:grid-cols-[28px_minmax(0,1.8fr)_minmax(120px,1fr)_minmax(90px,.8fr)_132px]">
        <span>#</span><span>Tiêu đề</span><span className="hidden md:block">Album</span><span className="hidden md:block">{showPlays ? 'Lượt nghe' : 'Ngày thêm'}</span><span className="flex justify-end pr-9"><Icon name="clock" size={15} /></span>
      </div>}
      <div id={listId} className={artistLayout ? 'space-y-0.5 md:mt-1' : 'mt-2'}>
        {songs.map((track, index) => (
          <SongRow
            key={track.id}
            track={track}
            index={index}
            onPlay={onPlayTrack}
            showPlays={showPlays}
            layout={layout}
            onRemove={onRemove ? () => onRemove(track) : undefined}
            removeLabel={removeLabel}
            menuItems={moveItems(index)}
            dragHandleProps={onMove ? {
              tabIndex: 0,
              role: 'button',
              'data-drag-handle': track.id,
              'aria-disabled': reorderBusy || undefined,
              'aria-label': `Sắp xếp ${track.title}, vị trí ${index + 1} trên ${songs.length}. Dùng phím mũi tên lên hoặc xuống để di chuyển`,
              onKeyDown: (event) => {
                if (event.key === 'ArrowUp' && index > 0) { event.preventDefault(); move(index, index - 1, { keyboard: true }) }
                if (event.key === 'ArrowDown' && index < songs.length - 1) { event.preventDefault(); move(index, index + 1, { keyboard: true }) }
              },
            } : undefined}
            rowProps={onMove ? {
              draggable: canMove,
              onDragStart: (event) => {
                dragIndexRef.current = index
                setDragIndex(index)
                setOverIndex(null)
                event.dataTransfer.effectAllowed = 'move'
                // Firefox chỉ bắt đầu kéo khi dataTransfer có dữ liệu.
                event.dataTransfer.setData(DRAG_TYPE, String(track.id))
                event.dataTransfer.setData('text/plain', track.title ?? String(track.id))
              },
              onDragEnter: () => {
                if (dragIndexRef.current !== null) setOverIndex(index)
              },
              onDragOver: (event) => {
                if (dragIndexRef.current === null) return
                event.preventDefault()
                event.dataTransfer.dropEffect = 'move'
              },
              onDragEnd: resetDrag,
              onDrop: (event) => {
                const from = dragIndexRef.current
                if (from === null) return
                event.preventDefault()
                move(from, index)
                resetDrag()
              },
              className: `${dragIndex === index ? 'opacity-40' : ''} ${overIndex === index && dragIndex !== null && dragIndex !== index ? (dragIndex < index ? 'shadow-[inset_0_-2px_0_0_rgb(196_181_253)]' : 'shadow-[inset_0_2px_0_0_rgb(196_181_253)]') : ''} ${reorderBusy ? 'cursor-progress' : ''}`,
            } : undefined}
            disabled={track.isPlayable === false}
            disabledReason={track.unavailableReason}
          />
        ))}
      </div>
      {onMove && <p className="sr-only" role="status" aria-live="polite">{announcement}</p>}
    </div>
  )
}
