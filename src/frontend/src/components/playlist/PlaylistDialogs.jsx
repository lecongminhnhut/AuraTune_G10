import { useRef, useState } from 'react'
import { Check, Heart, Plus } from '../icons/index.jsx'
import CoverArt from './CoverArt.jsx'
import PlaylistArtwork from './PlaylistArtwork.jsx'
import { Modal, inputClass, primaryButton, secondaryButton } from '../common/ui.jsx'
import { LIKED_PLAYLIST_ID, useStore } from '../../context/AppStore.jsx'
import { navigate } from '../../utils/navigation.jsx'
import { createRequestKeys } from '../../utils/playlistEditing.js'

const coverOptions = ['aurora', 'night', 'ocean', 'rose', 'sunset', 'forest', 'violet']

export function PlaylistFormDialog() {
  const store = useStore()
  const dialog = store.ui.playlistDialog
  const editing = dialog?.mode === 'edit' ? dialog.playlist : null
  // Bài được thêm sẵn khi tạo: một bài (menu "Thêm vào playlist") hoặc cả hàng chờ (051-FR-012).
  const fromQueue = !editing && dialog?.source === 'queue'
  const initialTrackIds = editing ? [] : (dialog?.initialTrackIds ?? (dialog?.initialTrackId ? [dialog.initialTrackId] : []))
  const [title, setTitle] = useState(editing?.title ?? dialog?.initialTitle ?? '')
  const [description, setDescription] = useState(editing?.description ?? '')
  const [cover, setCover] = useState(editing?.cover ?? 'aurora')
  const [status, setStatus] = useState(editing?.status ?? 'Private')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  // A ref closes the gap before React re-renders the disabled button; the request key lets the
  // server return the same playlist if the same form is still submitted twice.
  const submittingRef = useRef(false)
  const [requestKeyFor] = useState(() => createRequestKeys('create'))
  const descriptionTooLong = description.trim().length > 300

  const submit = async (event) => {
    event.preventDefault()
    if (submitting || submittingRef.current) return
    if (!title.trim()) { setError('Vui lòng đặt tên cho playlist.'); return }
    if (title.trim().length > 80) { setError('Tên playlist tối đa 80 ký tự.'); return }
    if (descriptionTooLong) { setError('Mô tả playlist tối đa 300 ký tự.'); return }
    submittingRef.current = true
    setSubmitting(true)
    try {
      await save()
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  const save = async () => {
    if (editing) {
      try {
        await store.updatePlaylist(editing.id, { title: title.trim(), description: description.trim(), cover, status })
        store.toast('Đã cập nhật playlist.')
      } catch (submitError) { setError(submitError.message); return }
    } else {
      try {
        const content = { title: title.trim(), description: description.trim(), cover, trackIds: initialTrackIds }
        // The server leaves out songs that were withdrawn meanwhile: report what it stored (UC-050-007 EF-04).
        let saved = initialTrackIds.length
        const id = await store.createPlaylist({ ...content, requestKey: requestKeyFor(content), onCreated: (playlist) => { saved = playlist.trackIds.length } })
        const skipped = initialTrackIds.length - saved
        store.toast(fromQueue
          ? `Đã lưu ${saved} bài từ danh sách chờ vào “${title.trim()}”.${skipped > 0 ? ` ${skipped} bài không còn khả dụng nên không được lưu.` : ''}`
          : initialTrackIds.length ? `Đã tạo “${title.trim()}” và thêm bài hát.` : `Đã tạo playlist “${title.trim()}”.`)
        navigate(`/playlist/${id}`)
      } catch (submitError) { setError(submitError.message); return }
    }
    store.closePlaylistDialog()
  }

  return (
    <Modal
      title={editing ? 'Chỉnh sửa playlist' : fromQueue ? 'Lưu danh sách chờ thành playlist' : 'Tạo playlist mới'}
      description={editing ? 'Đổi tên, mô tả hoặc ảnh bìa.' : fromQueue ? `${initialTrackIds.length} bài đang phát và tiếp theo sẽ được thêm theo đúng thứ tự trong danh sách chờ.` : 'Đặt tên và mô tả để dễ tìm lại sau này.'}
      onClose={store.closePlaylistDialog}
      labelledBy="playlist-form-title"
    >
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-xs font-semibold text-zinc-200">
          Tên playlist
          <input value={title} onChange={(event) => { setTitle(event.target.value); setError('') }} placeholder="VD: Nhạc học bài cuối tuần" className={inputClass} aria-invalid={Boolean(error) && !descriptionTooLong} />
        </label>
        <label className="block text-xs font-semibold text-zinc-200">
          Mô tả <span className="font-normal text-zinc-500">(không bắt buộc)</span>
          <textarea value={description} onChange={(event) => { setDescription(event.target.value); setError('') }} rows={3} aria-invalid={Boolean(error) && descriptionTooLong} placeholder="Playlist này dành cho…" className={`${inputClass} h-auto resize-none py-2.5`} />
        </label>
        {editing && <label className="flex items-center justify-between gap-3 rounded-xl bg-white/[0.04] px-4 py-3 text-sm text-zinc-200">
          <span><span className="block font-semibold">Công khai playlist</span><span className="mt-0.5 block text-xs font-normal text-zinc-500">{status === 'Public' ? 'Mọi người có thể xem playlist.' : 'Chỉ bạn và cộng tác viên có thể xem.'}</span></span>
          <input type="checkbox" checked={status === 'Public'} onChange={(event) => setStatus(event.target.checked ? 'Public' : 'Private')} className="h-4 w-4 accent-violet-300" aria-label="Công khai playlist" />
        </label>}
        <fieldset>
          <legend className="text-xs font-semibold text-zinc-200">Tông màu ảnh dự phòng</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {coverOptions.map((option) => (
              <button key={option} type="button" onClick={() => setCover(option)} aria-label={`Chọn ảnh bìa ${option}`} aria-pressed={cover === option} className={`relative overflow-hidden rounded-lg ring-2 transition ${cover === option ? 'ring-violet-300' : 'ring-transparent hover:ring-white/30'}`}>
                <CoverArt kind="playlist" entityId={editing?.id} variant={option} title={title} description={description} className="h-11 w-11" />
                {cover === option && <span className="absolute bottom-0.5 right-0.5 grid h-4 w-4 place-items-center rounded-full bg-zinc-950/80" aria-hidden="true"><Check size={11} /></span>}
              </button>
            ))}
          </div>
        </fieldset>
        {error && <p role="alert" className="text-xs text-rose-300">{error}</p>}
        <div className="flex justify-end gap-2 pt-1">
          <button type="button" onClick={store.closePlaylistDialog} className={secondaryButton}>Hủy</button>
          <button type="submit" disabled={submitting} aria-busy={submitting} className={`${primaryButton} disabled:cursor-wait disabled:opacity-60`}>{submitting ? 'Đang lưu…' : editing ? 'Lưu thay đổi' : fromQueue ? 'Lưu playlist' : 'Tạo playlist'}</button>
        </div>
      </form>
    </Modal>
  )
}

export function AddToPlaylistDialog() {
  const store = useStore()
  const track = store.ui.addToPlaylistTrack
  const editable = store.userPlaylists.filter((playlist) => playlist.ownerId === store.currentUser?.id || playlist.collaborators?.includes(store.currentUser?.id))
  const liked = store.isLiked(track.id)
  const [pendingId, setPendingId] = useState(null)

  // One request at a time; the store reports "Bài hát đã có trong playlist." for a duplicate.
  const add = async (playlist) => {
    if (pendingId) return
    if (playlist.id === LIKED_PLAYLIST_ID && liked) {
      store.toast(`“${track.title}” đã có trong ${playlist.title}.`)
      store.closeAddToPlaylist()
      return
    }
    setPendingId(playlist.id)
    try {
      const added = await store.addTrackToPlaylist(playlist.id, track.id)
      if (added) store.toast(`Đã thêm “${track.title}” vào ${playlist.title}.`)
      store.closeAddToPlaylist()
    } finally {
      setPendingId(null)
    }
  }

  return (
    <Modal title="Thêm vào playlist" description={`${track.title} · ${track.artist}`} onClose={store.closeAddToPlaylist} labelledBy="add-to-playlist-title">
      <div className="space-y-1.5">
        <button type="button" onClick={() => store.openCreatePlaylist(track.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-white/[0.06]">
          <span className="grid h-11 w-11 place-items-center rounded-md bg-white/10"><Plus size={18} /></span>
          <span className="text-sm font-semibold text-white">Playlist mới</span>
        </button>
        <button type="button" disabled={Boolean(pendingId)} onClick={() => add({ id: LIKED_PLAYLIST_ID, title: 'Bài hát đã thích' })} className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-white/[0.06]">
          <span className="grid h-11 w-11 place-items-center rounded-md bg-gradient-to-br from-violet-500 to-fuchsia-800"><Heart size={18} className="fill-current" /></span>
          <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-white">Bài hát đã thích</span><span className="text-[11px] text-zinc-500">{store.likedPlaylist?.trackIds.length ?? store.library.likedIds.length} bài hát</span></span>
          {liked && <Check size={16} className="text-violet-300" aria-label="Đã có" />}
        </button>
        {editable.map((playlist) => {
          const contains = playlist.trackIds.includes(track.id)
          return (
            <button key={playlist.id} type="button" disabled={Boolean(pendingId)} aria-busy={pendingId === playlist.id || undefined} onClick={() => add(playlist)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition hover:bg-white/[0.06]">
              <PlaylistArtwork playlist={playlist} className="h-11 w-11 shrink-0 rounded-md" />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-white">{playlist.title}</span><span className="text-[11px] text-zinc-500">{playlist.trackIds.length} bài hát{playlist.isCollaborative ? ' · Cộng tác' : ''}</span></span>
              {contains && <Check size={16} className="text-violet-300" aria-label="Đã có" />}
            </button>
          )
        })}
        {!editable.length && <p className="px-2 pt-2 text-xs text-zinc-500">Bạn chưa có playlist riêng. Tạo playlist mới để bắt đầu.</p>}
      </div>
    </Modal>
  )
}
