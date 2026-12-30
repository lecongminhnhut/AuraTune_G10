import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import BottomPlayer from './components/player/BottomPlayer.jsx'
import FullScreenPlayer from './components/player/FullScreenPlayer.jsx'
import FullscreenPlayerRoot from './components/player/FullscreenPlayerRoot.jsx'
import QueuePanel from './components/player/QueuePanel.jsx'
import AIHostChat from './components/chat/AIHostChat.jsx'
import SidebarToggle from './components/common/SidebarToggle.jsx'
import Sidebar from './components/common/Sidebar.jsx'
import TopBar from './components/common/TopBar.jsx'
import MobileNav from './components/common/MobileNav.jsx'
import { Toaster } from './components/common/ui.jsx'
import { AddToPlaylistDialog, PlaylistFormDialog } from './components/playlist/PlaylistDialogs.jsx'
import AppRouter from './routes/AppRouter.jsx'
import useAudioPlayer from './hooks/useAudioPlayer.js'
import { AppStoreProvider, useStore } from './context/AppStore.jsx'
import { PlayerContext } from './context/PlayerContext.jsx'
import { isAuthPath, loginPath, navigate, useLocation } from './utils/navigation.jsx'
import { shareLink, shareMessage, trackSharePath } from './utils/share.js'
import { sessionIdentity } from './services/sessionApiClient.js'
import { playThresholdSeconds } from './utils/playback.js'
import { MAX_QUEUE_ITEMS } from './utils/queue.js'
import { createCollectionPlayback } from './utils/collectionPlayback.js'
import { isListenerPath } from './utils/listenerRoutes.js'
import VisualEnvironment from './components/visuals/VisualEnvironment.jsx'
import SceneTransition from './components/visuals/SceneTransition.jsx'
import { trackArtwork } from './components/song/TrackCover.jsx'

const UNAVAILABLE_MESSAGE = 'Bài hát này hiện không khả dụng.'
const QUEUE_FULL_MESSAGE = `Danh sách chờ đã đủ ${MAX_QUEUE_ITEMS} bài. Hãy xóa bớt bài rồi thêm lại.`
const QUEUE_TRIMMED_MESSAGE = `Danh sách chờ giữ tối đa ${MAX_QUEUE_ITEMS} bài, nên chỉ ${MAX_QUEUE_ITEMS} bài được đưa vào.`
// Khách chọn "Lưu thành playlist" được mời đăng nhập rồi quay lại bảng hàng chờ (051, Edge Cases).
const REOPEN_QUEUE_KEY = 'auratune:reopen-queue'
const REOPEN_QUEUE_TTL_MS = 10 * 60 * 1000

// Ghi trang cần quay về và thời điểm yêu cầu; sessionStorage bị chặn thì chỉ bỏ qua bước mở lại.
const reopenQueueRequest = {
  set: (path) => { try { window.sessionStorage.setItem(REOPEN_QUEUE_KEY, JSON.stringify({ path, at: Date.now() })) } catch { /* bỏ qua */ } },
  read: () => { try { return JSON.parse(window.sessionStorage.getItem(REOPEN_QUEUE_KEY) ?? 'null') } catch { return null } },
  clear: () => { try { window.sessionStorage.removeItem(REOPEN_QUEUE_KEY) } catch { /* bỏ qua */ } },
}

export default function App() {
  return (
    <AppStoreProvider>
      <AppShell />
    </AppStoreProvider>
  )
}

function AppShell() {
  const store = useStore()
  const catalogReady = store.catalogLoaded && !store.catalogError
  const player = useAudioPlayer({ findTrack: store.findTrack, isPlayable: store.isPlayable, catalogTracks: store.publicTracks, catalogReady,
    onUnavailable: (track) => store.toast(`“${track.title}” hiện không khả dụng.`, 'error') })
  const [catalogReadyForPlayback, setCatalogReadyForPlayback] = useState(false)
  useEffect(() => {
    // The player applies the catalog in its own effect. Publish readiness on the next render.
    setCatalogReadyForPlayback(catalogReady)
  }, [catalogReady])
  const activePlaylist = player.playlistId ? store.findPlaylistById(player.playlistId) : null
  const playlistContext = activePlaylist && activePlaylist.trackIds?.includes(player.track.id) ? activePlaylist.title : (player.playlistId ? 'Danh sách chờ' : null)
  const [chatOpen, setChatOpen] = useState(false)
  const [fullScreenOpen, setFullScreenOpen] = useState(false)
  const fullscreenRoot = useRef(null)
  const fullScreenOpener = useRef(null)
  const queueOpen = store.ui.queueOpen
  const closeChat = useCallback(() => setChatOpen(false), [])
  const closeFullScreen = useCallback(() => setFullScreenOpen(false), [])
  const closeQueue = useCallback(() => store.setQueueOpen(false), [store.setQueueOpen])
  const openFullScreen = () => {
    if (!fullScreenOpen) fullScreenOpener.current = document.activeElement
    setChatOpen(false)
    setFullScreenOpen(true)
  }
  const openChat = () => setChatOpen(true)
  const openQueue = () => store.setQueueOpen(true)
  const toggleQueue = () => store.setQueueOpen(!queueOpen)

  // Sau khi khách đăng nhập để lưu hàng chờ, mở lại bảng hàng chờ ở trang cũ.
  // Yêu cầu bị bỏ khi khách sang trang khác hoặc sau 10 phút. Trên đúng trang cũ, hiệu ứng chờ tới khi
  // phiên đăng nhập có hiệu lực, vì currentUser có thể cập nhật sau lần chuyển trang.
  const { pathname } = useLocation()
  const authPage = isAuthPath(pathname)
  const needsCatalog = !authPage && (isListenerPath(pathname) || pathname === '/ai-playlist' || chatOpen || fullScreenOpen || queueOpen)
  const { ensureCatalog } = store
  useEffect(() => { if (needsCatalog) ensureCatalog() }, [ensureCatalog, needsCatalog])
  useEffect(() => {
    if (!authPage) return
    closeFullScreen()
    closeChat()
  }, [authPage, closeFullScreen, closeChat])

  useEffect(() => {
    if (isAuthPath(pathname)) return
    const request = reopenQueueRequest.read()
    if (!request) return
    if (request.path !== pathname || !(Date.now() - request.at < REOPEN_QUEUE_TTL_MS)) { reopenQueueRequest.clear(); return }
    if (!store.currentUser) return
    reopenQueueRequest.clear()
    openQueue()
  }, [store.currentUser, pathname])

  // Group 071 owns qualified play counting. Recovery can return to a prior media key.
  const sessionRef = useRef(null)
  const countedPlays = useRef(new Map())
  const historyOwner = useRef({ scope: null, mediaKey: null, from: 0 })
  const userId = store.currentUser?.id
  const { recordPlay, updateListened, rememberTracks } = store
  const scope = sessionIdentity(store.state.session) ?? userId
  const playSessionKey = `${player.track.id}:${player.playKey}`

  useEffect(() => {
    const owner = historyOwner.current
    if (owner.scope !== scope) {
      historyOwner.current = { scope, mediaKey: playSessionKey, from: player.listened }
      countedPlays.current.clear()
      sessionRef.current = null
    } else if (owner.mediaKey !== playSessionKey) {
      historyOwner.current = { scope, mediaKey: playSessionKey, from: 0 }
    }
    const session = sessionRef.current
    if (session && session.key !== playSessionKey) {
      updateListened(session.entryId, session.listened)
      sessionRef.current = null
    }
    const listened = Math.max(0, player.listened - historyOwner.current.from)
    if (!userId || !player.playCounted || listened < playThresholdSeconds(player.duration)) return
    if (sessionRef.current) sessionRef.current.listened = listened
    else {
      const existing = countedPlays.current.get(playSessionKey)
      const entryId = existing ?? recordPlay(player.track.id, listened)
      countedPlays.current.set(playSessionKey, entryId)
      if (countedPlays.current.size > 40) countedPlays.current.delete(countedPlays.current.keys().next().value)
      sessionRef.current = { key: playSessionKey, entryId, listened }
    }
  }, [playSessionKey, scope, userId, player.playCounted, player.listened, player.duration, player.track.id, recordPlay, updateListened])

  // A queue that came from the listener's own playlist or liked songs must not stay for the next
  // person who uses this browser. Such a list is known only while its owner is signed in.
  const ownCollection = useRef(null)
  const { queueSources = [], leaveCollection } = player
  const known = userId ? queueSources.filter((id) => store.findPlaylistById(id)) : []
  if (known.length && (ownCollection.current?.userId ?? userId) === userId) ownCollection.current = { userId, ids: known }
  // Before the next paint: the guest never sees the songs of that list.
  useLayoutEffect(() => {
    const own = ownCollection.current
    if (!own || own.userId === userId) return
    ownCollection.current = null
    if (own.ids.some((id) => queueSources.includes(id))) leaveCollection(own.ids)
  }, [userId, queueSources, leaveCollection])

  // Bài từ danh mục Supabase (vd. phát từ Tìm kiếm) được ghi nhớ để Lịch sử và việc khôi phục trình phát nhận ra.
  useEffect(() => {
    if (player.track?.id && !store.findTrack(player.track.id)) rememberTracks([player.track])
  }, [player.track, store.findTrack, rememberTracks])

  useEffect(() => {
    const flush = () => { if (sessionRef.current) updateListened(sessionRef.current.entryId, sessionRef.current.listened) }
    if (!player.isPlaying) flush()
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [player.isPlaying, scope, updateListened])

  const requireLogin = (message = 'Bạn cần đăng nhập để dùng tính năng này.') => {
    closeFullScreen()
    closeChat()
    store.toast(message, 'error')
    navigate(loginPath())
  }

  // openPlayer: false keeps the listener on the current page (play buttons on song cards).
  const playTrack = (track, queue = null, playlistId = null, { openPlayer = true } = {}) => {
    if (!store.isPlayable(track.id)) { store.toast(UNAVAILABLE_MESSAGE, 'error'); return }
    const playable = queue?.filter((item) => store.isPlayable(item.id))
    player.playTrack(track, { queue: playable, playlistId })
    if (playable && playable.length > MAX_QUEUE_ITEMS) store.toast(QUEUE_TRIMMED_MESSAGE)
    if (openPlayer) openFullScreen()
  }

  // Playlist and album Play/Shuffle stay in the bottom player (see utils/collectionPlayback.js).
  const { playCollection, playAlbum, playSelectedTrack, playPlaylist } = createCollectionPlayback({
    player, isPlayable: store.isPlayable, getPlaylistTracks: store.getPlaylistTracks, openFullScreen,
    toast: store.toast, maxQueueItems: MAX_QUEUE_ITEMS, trimmedMessage: QUEUE_TRIMMED_MESSAGE,
  })

  const toggleFromBottomPlayer = () => {
    player.togglePlayback()
    if (!player.isPlaying) openFullScreen()
  }

  const toggleChatPlaylist = (playlist) => {
    if (player.playlistId === playlist.id && player.isPlaying) player.togglePlayback()
    else playPlaylist(playlist)
  }

  // Group 050: các thao tác hàng chờ trả về true/số bài đã thêm và luôn báo kết quả cho người nghe.
  const addToQueue = (track) => {
    if (!store.isPlayable(track.id)) {
      store.toast(UNAVAILABLE_MESSAGE, 'error')
      return false
    }
    const status = player.addToQueue(track)
    if (status === 'added') store.toast(`Đã thêm “${track.title}” vào danh sách chờ.`)
    else if (status === 'duplicate') store.toast(`“${track.title}” đã có trong danh sách chờ.`)
    else if (status === 'playing') store.toast(`“${track.title}” đang được phát.`)
    else store.toast(QUEUE_FULL_MESSAGE, 'error')
    return status === 'added'
  }

  // The queue stays as it is until the server confirms the song (054-FR-008).
  const playNext = async (track) => {
    if (!store.isPlayable(track.id)) {
      store.toast(UNAVAILABLE_MESSAGE, 'error')
      return false
    }
    const status = await player.playNextVerified(track)
    if (status === 'queued') store.toast(`“${track.title}” sẽ phát tiếp theo.`)
    else if (status === 'playing') store.toast('Bài hát này đang được phát.')
    else if (status === 'unavailable') store.toast(`“${track.title}” hiện không khả dụng.`, 'error')
    else if (status === 'dropped') return false // the listener cleared the queue, started another list or signed out meanwhile
    else if (status === 'unconfirmed') store.toast(`Chưa kiểm tra được “${track.title}”, danh sách chờ giữ nguyên. Hãy thử lại.`, 'error')
    else store.toast(QUEUE_FULL_MESSAGE, 'error')
    return status === 'queued'
  }

  const addManyToQueue = (items) => {
    const playable = items.filter((track) => store.isPlayable(track.id))
    if (!playable.length) {
      store.toast('Không có bài nào khả dụng để thêm vào danh sách chờ.', 'error')
      return 0
    }
    const { added, overflow } = player.addManyToQueue(playable)
    if (added && overflow) store.toast(`Đã thêm ${added} bài vào danh sách chờ. ${overflow} bài còn lại không được thêm vì danh sách chờ đã đủ ${MAX_QUEUE_ITEMS} bài.`)
    else if (added) store.toast(`Đã thêm ${added} bài vào danh sách chờ.`)
    else if (overflow) store.toast(QUEUE_FULL_MESSAGE, 'error')
    else store.toast('Các bài này đã có trong danh sách chờ.')
    return added
  }

  // 051-FR-012: lưu bài đang phát và các bài tiếp theo thành một playlist mới (Group 060).
  const saveQueueAsPlaylist = () => {
    if (!store.currentUser) {
      reopenQueueRequest.set(window.location.pathname)
      requireLogin('Đăng nhập để lưu danh sách chờ thành playlist.')
      return
    }
    const trackIds = [player.track, ...player.upcoming].filter((track) => track?.id && store.isPlayable(track.id)).map((track) => track.id)
    if (!trackIds.length) { store.toast('Danh sách chờ chưa có bài nào để lưu.', 'error'); return }
    store.openSaveQueueAsPlaylist(trackIds, `Danh sách chờ ${new Date().toLocaleDateString('vi-VN')}`)
  }

  const requestAddToPlaylist = (track) => {
    if (!store.currentUser) { requireLogin('Đăng nhập để thêm bài hát vào playlist.'); return }
    store.openAddToPlaylist(track)
  }

  const share = async (path, title) => {
    const result = await shareLink(path, title)
    if (result !== 'cancelled') store.toast(shareMessage(result), result === 'failed' ? 'error' : 'info')
  }

  const toggleCurrentLike = () => {
    if (!store.toggleLike(player.track.id)) requireLogin('Đăng nhập để lưu bài hát yêu thích.')
  }

  const playerValue = {
    ...player,
    catalogReadyForPlayback: catalogReady && catalogReadyForPlayback,
    playTrack, playCollection, playAlbum, playSelectedTrack, playPlaylist, addToQueue, playNext, addManyToQueue,
    requestAddToPlaylist, share, requireLogin, openQueue,
  }

  const modalOpen = !authPage && fullScreenOpen
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    try { return window.localStorage.getItem('auratune.sidebar') !== 'hidden' }
    catch { return true }
  })
  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen)
    try { window.localStorage.setItem('auratune.sidebar', sidebarOpen ? 'hidden' : 'visible') }
    catch { /* Keep the preference for this session. */ }
  }
  const sidebarToggle = <SidebarToggle expanded={sidebarOpen} onToggle={toggleSidebar} />
  const playlistDialogOpen = Boolean(store.ui.playlistDialog || store.ui.addToPlaylistTrack)
  const artwork = player.track.id ? trackArtwork(player.track) : null
  const queue = <QueuePanel isOpen={!authPage && queueOpen} onClose={closeQueue} onAddToPlaylist={requestAddToPlaylist} onSaveAsPlaylist={saveQueueAsPlaylist} />
  const playerOverlays = <>
    {store.ui.playlistDialog && <PlaylistFormDialog key={store.ui.playlistDialog.playlist?.id ?? 'new'} />}
    {store.ui.addToPlaylistTrack && <AddToPlaylistDialog />}
    <Toaster />
  </>

  return (
    <PlayerContext.Provider value={playerValue}>
      <VisualEnvironment artwork={artwork} playing={player.isPlaying && !player.isBuffering}
        fullscreen={modalOpen} fullscreenRoot={fullscreenRoot}
        data-sidebar-hidden={!sidebarOpen || undefined}
        data-queue={!authPage && queueOpen && !modalOpen ? 'page' : undefined}>
        <div className="aura-player-underlay h-full" inert={modalOpen ? '' : undefined}>
          <div className={`page-shell flex gap-2 p-2 pb-0 ${authPage ? 'h-[calc(100%-3.5rem)] lg:h-full' : 'h-[calc(100%-7.75rem)] md:h-[calc(100%-9rem)] lg:h-[calc(100%-5.5rem)]'}`}>
            <Sidebar />
            <main className="aura-main relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-xl">
              <TopBar sidebarToggle={sidebarToggle} onOpenChat={authPage ? undefined : openChat} chatOpen={chatOpen} onPlayTrack={(track) => playTrack(track)} onPlayPlaylist={playPlaylist} />
              <SceneTransition scrollSuspended={modalOpen}>
                <AppRouter />
              </SceneTransition>
            </main>
          </div>
          <div hidden={modalOpen}>
            <MobileNav onOpenChat={authPage ? undefined : openChat} chatOpen={chatOpen} />
            {!authPage && <BottomPlayer
              player={player}
              playlistContext={playlistContext}
              liked={store.isLiked(player.track.id)}
              onToggleLike={toggleCurrentLike}
              onOpenChat={openChat}
              chatOpen={chatOpen}
              onExpand={openFullScreen}
              fullScreenOpen={fullScreenOpen}
              onTogglePlayback={toggleFromBottomPlayer}
              onOpenQueue={toggleQueue}
              queueOpen={queueOpen}
            />}
            <AIHostChat isOpen={!authPage && chatOpen} onClose={closeChat} onPlayPlaylist={toggleChatPlaylist} currentPlaylistId={player.playlistId} isPlaying={player.isPlaying} />
          </div>
        </div>
        {!modalOpen && <>{queue}{playerOverlays}</>}
        <FullscreenPlayerRoot dialogRef={fullscreenRoot} isOpen={modalOpen} artwork={artwork} openerRef={fullScreenOpener} onClose={closeFullScreen}
          queueOpen={queueOpen} onCloseQueue={closeQueue} playlistDialogOpen={playlistDialogOpen}>
          <FullScreenPlayer
            isOpen={modalOpen}
            inert={playlistDialogOpen}
            onClose={closeFullScreen}
            tracks={store.publicTracks}
            player={player}
            playlistContext={playlistContext}
            liked={store.isLiked(player.track.id)}
            onToggleLike={toggleCurrentLike}
            onAddToPlaylist={requestAddToPlaylist}
            onAddToQueue={addToQueue}
            onSaveQueueAsPlaylist={saveQueueAsPlaylist}
            onShare={(track) => share(trackSharePath(track), `${track.title} · ${track.artist}`)}
          />
          {modalOpen && <>
            {queueOpen && <div inert={playlistDialogOpen ? '' : undefined}>{queue}</div>}
            {playerOverlays}
          </>}
        </FullscreenPlayerRoot>
      </VisualEnvironment>
    </PlayerContext.Provider>
  )
}
