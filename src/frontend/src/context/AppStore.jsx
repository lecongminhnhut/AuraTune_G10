import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import {
  albumApi,
  authApi,
  configureAuthContext,
  currentAuthIdentity,
  sessionIdentity,
} from '../services/sessionApiClient.js'
import { useArtistFollowing } from '../hooks/useArtistFollowing.js'
import { getAlbumDetails, getArtistAlbums } from '../services/albumDetailsService.js'
import { logoutFirebase } from '../services/firebaseAuth.js'
import { validateDisplayName } from '../utils/profile.js'
import { formatTime, getDurationSeconds } from '../utils/playback.js'
import { playlistApi } from '../services/playlistApi.js'
import { DUPLICATE_SONG_MESSAGE, SAVE_UNCERTAIN_MESSAGE, createPendingGuard, describeAddResult, isUncertainFailure, mergeVisibleOrder, moveItem, newRequestKey, saveNewPlaylist } from '../utils/playlistEditing.js'
import { fromApiHistoryEntry, historyApi } from '../services/historyApi.js'
import { fetchCatalogSongs, fetchSongMetadata, isCatalogSongId } from '../services/songApi.js'

// Persist only local UI state; catalog and account data are loaded from the backend.
const STORAGE_KEY = 'auratune-state-v2'
export const LIKED_PLAYLIST_ID = 'liked'

// Hàm băm minh họa để không lưu mật khẩu dạng chữ thường trong localStorage.
// Không dùng cho môi trường thật: backend phải băm bằng bcrypt/Argon2 (spec 011 FR-006).
const emptyLibrary = () => ({ playlists: [], likedIds: [], savedAlbumIds: [], follows: [], history: [] })
const newHistoryEventId = () => globalThis.crypto?.randomUUID?.()

const createInitialState = () => ({
  version: 1,
  users: [],
  session: null,
  loginAttempts: {},
  libraries: {},
  comments: {},
  studioTracks: [],
  trackStatus: {},
  // Metadata bài hát được giữ trong bộ nhớ và tải lại từ API khi mở ứng dụng.
  knownTracks: {},
  aiAvailable: true,
})

const MAX_KNOWN_TRACKS = 300

// Signing out leaves nothing of the listener in this browser (UC-040-006 EF-02): the state is also
// what goes to localStorage, so the profile and the personal library go with the session.
export const withoutSession = (state) => {
  const userId = state.session?.userId
  if (!userId) return { ...state, session: null }
  const { [userId]: _library, ...libraries } = state.libraries
  return { ...state, session: null, users: state.users.filter((user) => user.id !== userId), libraries }
}

const FALLBACK_COVERS = ['aurora', 'night', 'ocean', 'rose', 'sunset', 'forest', 'violet']
const fallbackCoverFor = (id) => {
  let hash = 2166136261
  for (const character of String(id)) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619)
  return FALLBACK_COVERS[(hash >>> 0) % FALLBACK_COVERS.length]
}

// Chuẩn hóa bài hát từ API (search, history, songs) về dạng track của giao diện.
export const toCatalogTrack = (song) => {
  const id = String(song?.id ?? song?.song_id ?? '')
  if (!id) return null
  const seconds = song.duration_seconds ?? song.duration
  return {
    id,
    title: song.title ?? '',
    artist: song.artist ?? '',
    artistId: song.artistId ?? song.artist_id ?? null,
    artistCredits: song.artistCredits ?? song.artist_credits ?? [],
    album: song.album ?? '',
    albumId: song.albumId ?? song.album_id ?? null,
    genre: song.genre ?? null,
    trackNumber: song.trackNumber ?? song.track_number ?? null,
    isPlayable: song.isPlayable ?? song.is_playable ?? song.is_active ?? true,
    duration: typeof seconds === 'number' ? formatTime(seconds) : (seconds ?? '0:00'),
    cover: song.cover ?? fallbackCoverFor(id),
    coverUrl: song.coverUrl ?? song.cover_url ?? null,
    releaseDate: song.releaseDate ?? song.release_date ?? null,
    ...((song.audioUrl ?? song.audio_url) ? { audioUrl: song.audioUrl ?? song.audio_url } : {}),
    playCount: song.playCount ?? song.play_count ?? song.total_plays ?? 0,
  }
}

const normalizeSavedAlbum = (album) => ({
  ...album,
  id: String(album?.id ?? ''),
  cover: album?.cover ?? album?.coverArt ?? null,
  artistId: album?.artistId ?? album?.artist?.id ?? null,
  releaseDate: album?.releaseDate ?? (album?.releaseYear ? String(album.releaseYear) : ''),
})

// Ngày thêm bài vào playlist (added_at từ Supabase) theo kiểu của dữ liệu mẫu: "Hôm nay", "Hôm qua", "3 ngày trước"…
export const formatAddedAt = (iso, now = new Date()) => {
  const date = new Date(iso)
  if (!iso || Number.isNaN(date.getTime())) return ''
  const startOfDay = (value) => new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime()
  const days = Math.round((startOfDay(now) - startOfDay(date)) / 86400000)
  if (days <= 0) return 'Hôm nay'
  if (days === 1) return 'Hôm qua'
  if (days < 7) return `${days} ngày trước`
  if (days < 35) return `${Math.floor(days / 7)} tuần trước`
  return date.toLocaleDateString('vi-VN')
}

const loadState = () => {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY))
    if (saved?.version === 1) {
      delete saved.knownTracks
      return { ...createInitialState(), ...saved }
    }
  } catch {
    // Bỏ qua dữ liệu hỏng hoặc localStorage bị chặn.
  }
  return createInitialState()
}

const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
export const fromApiPlaylist = (playlist) => ({
  ...playlist,
  id: String(playlist.id),
  title: playlist.title || playlist.name || '',
  cover: playlist.cover || playlist.cover_key || 'aurora',
  coverUrl: playlist.coverUrl ?? playlist.cover_url ?? null,
  songs: (playlist.songs || []).map((song) => ({ ...song, id: String(song.song_id ?? song.id), artist: song.artist || song.artist_name || '', cover: song.cover || 'aurora', duration: typeof (song.duration ?? song.duration_seconds) === 'number' ? formatTime(song.duration ?? song.duration_seconds) : (song.duration ?? song.duration_seconds), added: song.added_at ? formatAddedAt(song.added_at) : (song.added ?? ''), addedByName: song.added_by?.display_name || (song.added_by_user_id ? 'Thành viên trước đây' : null) })),
  trackIds: playlist.trackIds || playlist.songs?.map((song) => String(song.song_id ?? song.id)) || [],
  collaborators: (playlist.collaborators || []).map((user) => typeof user === 'string' ? user : user.id),
  collaboratorDetails: (playlist.collaborators || []).filter((user) => typeof user === 'object'),
  duration: typeof playlist.duration === 'number' ? formatTotalDuration(playlist.duration) : playlist.duration,
  owner: playlist.owner || 'AuraTune listener',
  saved: Boolean(playlist.isBookmarked),
  label: playlist.isCollaborative ? 'PLAYLIST CỘNG TÁC' : 'PLAYLIST CỦA BẠN',
})
const normalizeEmail = (value) => value.trim().toLowerCase()
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
export const isStrongPassword = (value) => {
  if (!value || value.length < 8) return false
  const hasUpper = /[A-Z]/.test(value)
  const hasLower = /[a-z]/.test(value)
  const hasDigit = /\d/.test(value)
  const hasSpecial = /[^A-Za-z0-9]/.test(value)
  return hasUpper && hasLower && hasDigit && hasSpecial
}

export const formatTotalDuration = (seconds) => {
  const totalMinutes = Math.round(seconds / 60)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (!hours) return `${minutes} phút`
  return `${hours} giờ ${String(minutes).padStart(2, '0')} phút`
}

  const StoreContext = createContext(null)

  export function AppStoreProvider({ children }) {
    const [state, setState] = useState(loadState)
    const [sessionRestoring, setSessionRestoring] = useState(true)
    const [toasts, setToasts] = useState([])
    const [ui, setUi] = useState({ playlistDialog: null, addToPlaylistTrack: null, queueOpen: false })
    const [remotePlaylists, setRemotePlaylists] = useState(null)
    const [remoteLikedIds, setRemoteLikedIds] = useState(null)
    // 061 T010: trạng thái tải playlist từ backend để Thư viện hiển thị đang tải / lỗi có thể thử lại.
    const [playlistsStatus, setPlaylistsStatus] = useState('idle')
    // Lịch sử nghe lưu trên Supabase khi đăng nhập bằng tài khoản backend (Group 040, 041-FR-014).
    const [remoteHistory, setRemoteHistory] = useState(null)
    const [catalogTracks, setCatalogTracks] = useState([])
    const [catalogLoaded, setCatalogLoaded] = useState(false)
    // Group 020: the catalog load can fail; Home shows the error with "Thử lại" (021-FR-006..FR-008).
    const [catalogError, setCatalogError] = useState(null)
    const [catalogRequest, setCatalogRequest] = useState(null)
    const catalogGeneration = useRef(0)
    const [remoteHistoryOwnerId, setRemoteHistoryOwnerId] = useState(null)
    const [remoteHistoryCursor, setRemoteHistoryCursor] = useState(null)
    const [remoteHistoryLoadingMore, setRemoteHistoryLoadingMore] = useState(false)
    // Listener whose history could not be loaded; Home keeps saying so until a load succeeds (023-FR-010).
    const [historyFailedFor, setHistoryFailedFor] = useState(null)
    const historyServerIds = useRef(new Map())
    const historyLoadSequence = useRef(0)
    const [albumDetailsById, setAlbumDetailsById] = useState({})
    const albumRequestSequence = useRef(0)
    const albumRequestIds = useRef(new Map())
    const savedAlbumsRequestSequence = useRef(0)
    const [savedAlbumIdsByUser, setSavedAlbumIdsByUser] = useState({})
    const [savedAlbumDetailsByUser, setSavedAlbumDetailsByUser] = useState({})
    const [savedAlbumsLoading, setSavedAlbumsLoading] = useState(false)
    const [savedAlbumsError, setSavedAlbumsError] = useState(null)
    const stateRef = useRef(state)
    stateRef.current = state

    useEffect(() => {
      try {
        const persistedState = {
          ...state,
          session: state.session?.source === 'backend' ? null : state.session,
        }
        delete persistedState.knownTracks
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(persistedState))
      } catch {
        // localStorage có thể bị chặn ở chế độ riêng tư; ứng dụng vẫn chạy trong bộ nhớ.
      }
    }, [state])

    useEffect(() => {
      configureAuthContext({
        getAccessToken: () => stateRef.current.session?.token || null,
        getSessionIdentity: () => sessionIdentity(stateRef.current.session),
        refreshSession: async () => {
          const previousSession = stateRef.current.session
          const previousIdentity = sessionIdentity(previousSession)
          try {
            const response = await authApi.refresh()
            const accessToken = response.data?.access_token
            if (response.status !== 'success' || !accessToken) {
              return { ok: false, code: response.code, message: response.message }
            }

            if (previousIdentity && sessionIdentity({ ...previousSession, token: accessToken }) !== previousIdentity) {
              return { ok: false, message: 'Phiên đăng nhập đã thay đổi. Vui lòng đăng nhập lại.' }
            }

            const expiresIn = response.data.expires_in || 900
            setState((previous) => previousSession?.source === 'backend' && previous.session === previousSession
              ? {
                  ...previous,
                  session: {
                    ...previous.session,
                    token: accessToken,
                    expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString(),
                  },
                }
              : previous)

            return { ok: true, accessToken }
          } catch (error) {
            return { ok: false, code: error.code, message: error.message }
          }
        },
        onSessionRevoked: () => {
          setState(withoutSession)
        },
      })

      return () => configureAuthContext({})
    }, [])

  // Restore an authenticated backend session via HttpOnly cookie.
  useEffect(() => {
    let cancelled = false

    const restoreSession = async () => {
      const previousSession = stateRef.current.session
      try {
        const response = await authApi.restoreSession()

        if (cancelled) return

        if (
          response.status !== 'success' ||
          !response.data?.access_token ||
          !response.data?.user
        ) {
          return
        }

        const apiUser = response.data.user

        const user = {
          id: apiUser.id || apiUser.user_id,
          email: apiUser.email,
          displayName: apiUser.display_name,
          role: apiUser.role || 'user',
          avatarUrl: apiUser.avatar_url || null,
          linkedProviders: apiUser.linked_providers || [],
          hasLocalPassword: Boolean(apiUser.has_local_password),
          createdAt: apiUser.created_at,
          banned: false
        }

        setState((previous) => previous.session === previousSession ? {
          ...previous,
          users: [
            ...previous.users.filter((u) => u.id !== user.id),
            user
          ],
          libraries: previous.libraries[user.id]
            ? previous.libraries
            : {
                ...previous.libraries,
                [user.id]: emptyLibrary()
              },
          session: {
            source: 'backend',
            userId: user.id,
            token: response.data.access_token,
            expiresAt: new Date(
              Date.now() +
              (response.data.expires_in || 900) * 1000
            ).toISOString()
          }
        } : previous)
      } catch {
        if (!cancelled) {
          setState((previous) =>
            previousSession?.source === 'backend' && previous.session === previousSession
              ? { ...previous, session: null }
              : previous
          )
        }
      } finally {
        if (!cancelled) {
          setSessionRestoring(false)
        }
      }
    }

    restoreSession()

    return () => {
      cancelled = true
    }
  }, [])

  const toast = useCallback((message, tone = 'info') => {
    const id = uid('toast')
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }])
    window.setTimeout(() => setToasts((previous) => previous.filter((item) => item.id !== id)), 3200)
  }, [])

  const sessionValid = state.session && new Date(state.session.expiresAt).getTime() > Date.now()
  const currentUser = sessionValid ? state.users.find((user) => user.id === state.session.userId && !user.banned) ?? null : null
  const followingList = useArtistFollowing(
  currentUser ? currentAuthIdentity() : null
  )

  // Clear invalid sessions after restoration finishes.
  useEffect(() => {
    if (sessionRestoring) return

    if (state.session && !currentUser) {
      setState((previous) => {
        if (
          previous.session &&
          (
            new Date(previous.session.expiresAt).getTime() <= Date.now() ||
            !previous.users.some(
              (user) =>
                user.id === previous.session.userId &&
                !user.banned
            )
          )
        ) {
          return withoutSession(previous)
        }

        return previous
      })
    }
  }, [sessionRestoring, state.session, currentUser])

  const loadSavedAlbums = useCallback(async (userId) => {
    const requestId = ++savedAlbumsRequestSequence.current

    setSavedAlbumsError(null)
    if (!userId) {
      setSavedAlbumIdsByUser({})
      setSavedAlbumDetailsByUser({})
      setSavedAlbumsLoading(false)
      return
    }

    setSavedAlbumIdsByUser({})
    setSavedAlbumDetailsByUser({})
    setSavedAlbumsLoading(true)
    try {
      const response = await albumApi.getSavedAlbums()
      if (requestId !== savedAlbumsRequestSequence.current) return
      if (!response.success) throw new Error(response.message || 'Could not load saved albums.')
      const savedAlbumIds = Array.isArray(response.data?.savedAlbumIds) ? response.data.savedAlbumIds : []
      const albums = Array.isArray(response.data?.albums) ? response.data.albums.map(normalizeSavedAlbum) : []
      setSavedAlbumIdsByUser({ [userId]: savedAlbumIds.map(String) })
      setSavedAlbumDetailsByUser({ [userId]: albums })
    } catch (error) {
      if (requestId === savedAlbumsRequestSequence.current) {
        setSavedAlbumsError(error.message || 'Could not load saved albums.')
      }
    } finally {
      if (requestId === savedAlbumsRequestSequence.current) setSavedAlbumsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadSavedAlbums(currentUser?.id)
  }, [currentUser?.id, loadSavedAlbums])

  const refreshSavedAlbums = useCallback(() => loadSavedAlbums(currentUser?.id), [currentUser?.id, loadSavedAlbums])

  const storedLibrary =
    (currentUser && state.libraries[currentUser.id]) ||
    emptyLibrary()
  const library = {
    ...storedLibrary,
    history: state.session?.source === 'backend'
      ? (remoteHistoryOwnerId === currentUser?.id ? (remoteHistory ?? []) : [])
      : (remoteHistory ?? storedLibrary.history),
    savedAlbumIds: currentUser ? (savedAlbumIdsByUser[currentUser.id] ?? []) : [],
    savedAlbums: currentUser ? (savedAlbumDetailsByUser[currentUser.id] ?? []) : [],
  }

  const rememberTracks = useCallback((songs) => {
    const incoming = (songs || []).map(toCatalogTrack).filter((track) => track && isCatalogSongId(track.id))
    if (!incoming.length) return
    setState((previous) => {
      const known = { ...(previous.knownTracks || {}) }
      let changed = false
      for (const track of incoming) {
        if (JSON.stringify(known[track.id]) === JSON.stringify(track)) continue
        delete known[track.id]
        known[track.id] = track
        changed = true
      }
      if (!changed) return previous
      const ids = Object.keys(known)
      for (const id of ids.slice(0, Math.max(0, ids.length - MAX_KNOWN_TRACKS))) delete known[id]
      return { ...previous, knownTracks: known }
    })
  }, [])

  useEffect(() => {
    if (catalogRequest == null) return undefined
    const controller = new AbortController()
    const generation = catalogGeneration.current
    const isCurrent = () => !controller.signal.aborted && generation === catalogGeneration.current
    fetchCatalogSongs({ signal: controller.signal, includeUnavailable: true })
      .then((songs) => {
        if (!isCurrent()) return
        setCatalogTracks(songs.map(toCatalogTrack).filter(Boolean))
        setCatalogError(null)
        setCatalogLoaded(true)
      })
      .catch((error) => {
        if (isCurrent() && error.name !== 'AbortError') {
          console.error('Catalog could not be loaded:', error.message)
          setCatalogError(error.message || 'Không tải được kho nhạc.')
          setCatalogLoaded(true)
        }
      })
    return () => controller.abort()
  }, [catalogRequest])

  const ensureCatalog = useCallback(() => setCatalogRequest((request) => request ?? 0), [])

  const reloadCatalog = useCallback(() => {
    catalogGeneration.current++
    setCatalogLoaded(false)
    setCatalogError(null)
    setCatalogRequest((request) => (request ?? -1) + 1)
  }, [])

  const invalidateCatalog = useCallback((songId) => {
    if (songId) {
      setState((previous) => {
        const knownTracks = { ...previous.knownTracks }
        delete knownTracks[songId]
        return { ...previous, knownTracks }
      })
    }
    albumRequestIds.current.clear()
    setAlbumDetailsById({})
    catalogGeneration.current++
    setCatalogLoaded(false)
    setCatalogError(null)
    setCatalogRequest((request) => request == null ? null : request + 1)
  }, [])

  // Bài trong danh mục Supabase mà giao diện chưa biết (vd. bài đã thích từ Tìm kiếm): tải metadata một lần.
  const ensureTrackMetadata = useCallback((songIds) => {
    const unknown = [...new Set((songIds || []).map(String))]
      .filter((id) => isCatalogSongId(id) && !stateRef.current.knownTracks?.[id])
      .slice(0, 50)
    if (!unknown.length) return
    Promise.all(unknown.map(fetchSongMetadata)).then((songs) => rememberTracks(songs.filter(Boolean)))
  }, [rememberTracks])

  const refreshRemoteLibrary = useCallback(async () => {
    setPlaylistsStatus((current) => current === 'ready' ? current : 'loading')
    try {
      const [playlists, likedIds] = await Promise.all([playlistApi.list(), playlistApi.liked()])
      rememberTracks((playlists || []).flatMap((playlist) => playlist.songs || []))
      setRemotePlaylists((playlists || []).map(fromApiPlaylist))
      setRemoteLikedIds((likedIds || []).map(String))
      ensureTrackMetadata(likedIds)
      setPlaylistsStatus('ready')
      return true
    } catch (error) {
      setPlaylistsStatus((current) => current === 'ready' ? current : 'error')
      toast(error.message || 'Không tải được playlist.', 'error')
      return false
    }
  }, [toast, rememberTracks, ensureTrackMetadata])

  useEffect(() => {
    if (state.session?.source !== 'backend' || !currentUser) {
      setRemotePlaylists(null)
      setRemoteLikedIds(null)
      setPlaylistsStatus('idle')
      return
    }
    setPlaylistsStatus('loading')
    refreshRemoteLibrary()
  }, [state.session?.source, state.session?.userId, currentUser?.id, refreshRemoteLibrary])

  const refreshRemoteHistory = useCallback(async () => {
    const requestId = ++historyLoadSequence.current
    const ownerId = currentUser?.id
    try {
      const page = await historyApi.listPage({ limit: 50 })
      if (requestId !== historyLoadSequence.current || stateRef.current.session?.userId !== ownerId) return false
      const entries = page.entries
      rememberTracks((entries || []).map((entry) => entry.song).filter(Boolean))
      setRemoteHistory((entries || []).map(fromApiHistoryEntry))
      setRemoteHistoryCursor(page.nextCursor)
      setHistoryFailedFor(null)
      return true
    } catch (error) {
      if (requestId !== historyLoadSequence.current || stateRef.current.session?.userId !== ownerId) return false
      setHistoryFailedFor(ownerId) // plays recorded since the page opened stay in the list
      setRemoteHistoryCursor(null)
      toast(error.message || 'Không tải được lịch sử nghe.', 'error')
      return false
    }
  }, [currentUser?.id, rememberTracks, toast])

  const loadMoreRemoteHistory = useCallback(async () => {
    if (!remoteHistoryCursor || remoteHistoryLoadingMore) return false
    const requestId = ++historyLoadSequence.current
    const ownerId = currentUser?.id
    setRemoteHistoryLoadingMore(true)
    try {
      const page = await historyApi.listPage({ limit: 50, cursor: remoteHistoryCursor })
      if (requestId !== historyLoadSequence.current || stateRef.current.session?.userId !== ownerId) return false
      rememberTracks((page.entries || []).map((entry) => entry.song).filter(Boolean))
      setRemoteHistory((current) => [...(current || []), ...(page.entries || []).map(fromApiHistoryEntry)])
      setRemoteHistoryCursor(page.nextCursor)
      return true
    } catch (error) {
      if (requestId !== historyLoadSequence.current || stateRef.current.session?.userId !== ownerId) return false
      toast(error.message || 'Không tải thêm được lịch sử nghe.', 'error')
      return false
    } finally {
      setRemoteHistoryLoadingMore(false)
    }
  }, [currentUser?.id, remoteHistoryCursor, remoteHistoryLoadingMore, rememberTracks, toast])

  useEffect(() => {
    historyLoadSequence.current += 1
    historyServerIds.current = new Map()
    setHistoryFailedFor(null)
    if (state.session?.source !== 'backend' || !currentUser) {
      setRemoteHistory(null)
      setRemoteHistoryOwnerId(null)
      setRemoteHistoryCursor(null)
      return
    }
    setRemoteHistoryOwnerId(currentUser.id)
    setRemoteHistory([])
    refreshRemoteHistory()
  }, [state.session?.source, state.session?.userId, currentUser?.id, refreshRemoteHistory])

  const updateLibrary = useCallback((updater) => {
    setState((previous) => {
      const userId = previous.session?.userId
      if (!userId) return previous

      const current = previous.libraries[userId] ?? emptyLibrary()

      return {
        ...previous,
        libraries: {
          ...previous.libraries,
          [userId]: updater(current)
        }
      }
    })
  }, [])
  // ---------- Danh mục bài hát (gồm bài nghệ sĩ tải lên trong Studio) ----------
  const allTracks = catalogTracks
  const artists = useMemo(() => {
    const rows = new Map()
    for (const track of allTracks) {
      if (track.artistId && track.artist && !rows.has(track.artistId)) rows.set(track.artistId, { id: track.artistId, name: track.artist, isPublic: true, imageUrl: null })
    }
    return [...rows.values()]
  }, [allTracks])
  const albums = useMemo(() => {
    const rows = new Map()
    for (const track of allTracks) {
      if (track.albumId && track.album && !rows.has(track.albumId)) rows.set(track.albumId, { id: track.albumId, title: track.album, artistId: track.artistId, artistName: track.artist, releaseDate: track.releaseDate || '', coverArt: track.coverUrl || null, cover: track.coverUrl || null })
    }
    return [...rows.values()]
  }, [allTracks])
  const getArtist = useCallback((id) => artists.find((artist) => artist.id === String(id)) ?? null, [artists])
  const getAlbum = useCallback((id) => albums.find((album) => album.id === String(id)) ?? null, [albums])
  const trackStatus = useCallback((trackId) => state.trackStatus[trackId] ?? 'active', [state.trackStatus])
  const publicTracks = useMemo(() => allTracks.filter((track) => track.isPlayable && trackStatus(track.id) === 'active'), [allTracks, trackStatus])
  const findTrack = useCallback((id) => allTracks.find((track) => track.id === String(id)) ?? (isCatalogSongId(id) ? state.knownTracks?.[id] : null) ?? null, [allTracks, state.knownTracks])
  const isPlayable = useCallback((trackId) => isCatalogSongId(trackId) && trackStatus(trackId) === 'active' && Boolean(findTrack(trackId)?.isPlayable), [trackStatus, findTrack])

  const loadAlbumDetails = useCallback(async (albumId) => {
    const requestId = ++albumRequestSequence.current
    albumRequestIds.current.set(albumId, requestId)
    setAlbumDetailsById((previous) => ({
      ...previous,
      [albumId]: { ...previous[albumId], status: 'loading', error: null },
    }))

    try {
      const details = await getAlbumDetails(albumId)
      if (albumRequestIds.current.get(albumId) !== requestId) return { stale: true, data: details }

      setAlbumDetailsById((previous) => ({
        ...previous,
        [albumId]: { status: 'success', data: details, error: null },
      }))
      return { stale: false, data: details }
    } catch (error) {
      if (albumRequestIds.current.get(albumId) !== requestId) return { stale: true, error }

      if (error.name === 'AbortError') {
        setAlbumDetailsById((previous) => ({
          ...previous,
          [albumId]: { ...previous[albumId], status: 'idle', error: null },
        }))
        return { stale: true, error }
      }

      setAlbumDetailsById((previous) => ({
        ...previous,
        [albumId]: { data: error.code === 'NOT_FOUND' ? null : previous[albumId]?.data, status: 'error', error },
      }))
      throw error
    }
  }, [])

  const getAlbumDetailsCache = useCallback((albumId) => albumDetailsById[albumId]?.data ?? null, [albumDetailsById])
  const getAlbumDetailsStatus = useCallback((albumId) => albumDetailsById[albumId] ?? { status: 'idle', data: null, error: null }, [albumDetailsById])
  const loadArtistAlbums = useCallback((artistId) => getArtistAlbums(artistId), [])

  const userPlaylistsVisible = useMemo(() => {
    if (!currentUser) return []
    if (remotePlaylists) return remotePlaylists
    return Object.entries(state.libraries).flatMap(([ownerId, ownerLibrary]) => ownerLibrary.playlists
      .filter((playlist) => ownerId === currentUser.id || playlist.collaborators?.includes(currentUser.id))
      .map((playlist) => ({ ...playlist, ownerId })))
  }, [state.libraries, currentUser, remotePlaylists])

  const likedPlaylist = useMemo(() => currentUser ? ({
    id: LIKED_PLAYLIST_ID,
    title: 'Bài hát đã thích',
    description: 'Những bài hát bạn đã thả tim sẽ được lưu ở đây.',
    owner: currentUser.displayName,
    cover: 'violet',
    label: 'PLAYLIST',
    trackIds: [...(remoteLikedIds ?? library.likedIds)].reverse(),
    isLiked: true,
  }) : null, [currentUser, library.likedIds, remoteLikedIds])

  // Catalog metadata comes from findTrack; the membership (date added, contributor) from the playlist itself.
  const getPlaylistTracks = useCallback((playlist, { includeUnavailable = false } = {}) => (playlist?.trackIds ?? []).map((id) => {
    const member = playlist?.songs?.find((song) => String(song.id ?? song.song_id) === String(id))
    const known = findTrack(id)
    if (!known) return member
    return member ? { ...known, added: member.added || known.added, addedByName: member.addedByName ?? known.addedByName } : known
  }).filter((track) => track && (isPlayable(track.id) || (includeUnavailable && track.isPlayable === false && trackStatus(track.id) === 'active'))), [findTrack, isPlayable, trackStatus])

  const describePlaylist = useCallback((playlist) => {
    if (!playlist) return null
    const playlistTracks = getPlaylistTracks(playlist, { includeUnavailable: true })
    if (playlist.official || playlist.count) return playlist
    const seconds = playlistTracks.reduce((sum, track) => sum + getDurationSeconds(track.duration), 0)
    return { ...playlist, count: playlistTracks.length, duration: formatTotalDuration(seconds) }
  }, [getPlaylistTracks])

  const findPlaylistById = useCallback((id) => {
    if (id === LIKED_PLAYLIST_ID) return likedPlaylist ? describePlaylist(likedPlaylist) : null
    const playlist = userPlaylistsVisible.find((item) => item.id === id)
    return describePlaylist(playlist)
  }, [likedPlaylist, userPlaylistsVisible, describePlaylist])

  // ---------- Xác thực API / Backend (Spec 011, 012, 013) ----------
  const register = useCallback(async ({ email, password, displayName, termsAccepted = true }) => {
    const normalized = normalizeEmail(email)
    if (!EMAIL_PATTERN.test(normalized)) return { ok: false, field: 'email', error: 'Email không đúng định dạng.' }
    if (!isStrongPassword(password)) return { ok: false, field: 'password', error: 'Mật khẩu chưa đủ mạnh.' }
    if (!displayName?.trim()) return { ok: false, field: 'displayName', error: 'Vui lòng nhập tên hiển thị.' }

    try {
      const response = await authApi.register({ email: normalized, password, display_name: displayName.trim(), terms_accepted: termsAccepted })
      if (!response.success || !response.data?.user || !response.data?.session?.access_token) {
        return { ok: false, field: 'email', error: response.message || 'Đăng ký không thành công.' }
      }
      const apiUser = response.data.user
      const user = {
        id: apiUser.id || apiUser.user_id,
        email: apiUser.email,
        displayName: apiUser.display_name,
        role: apiUser.role || 'user',
        avatarUrl: apiUser.avatar_url,
        linkedProviders: apiUser.linked_providers || [],
        hasLocalPassword: Boolean(apiUser.has_local_password),
        createdAt: apiUser.created_at || new Date().toISOString(),
        banned: false,
      }
      setState((previous) => ({
        ...previous,
        users: [...previous.users.filter((item) => item.id !== user.id), user],
        libraries: previous.libraries[user.id] ? previous.libraries : { ...previous.libraries, [user.id]: emptyLibrary() },
        session: { source: 'backend', userId: user.id, token: response.data.session.access_token, expiresAt: new Date(Date.now() + (response.data.session.expires_in || 900) * 1000).toISOString() },
      }))
      return { ok: true, user }
    } catch (error) {
      return { ok: false, field: error.field, error: error.message || 'Không thể kết nối dịch vụ xác thực.' }
    }
  }, [])
  const login = useCallback(async ({ email, password, rememberMe = false }) => {
    const normalized = normalizeEmail(email)
    if (!EMAIL_PATTERN.test(normalized)) return { ok: false, error: 'Email không đúng định dạng.' }

    try {
      const response = await authApi.login({ email: normalized, password, remember_me: rememberMe })
      if (!response.success || !response.data?.user || !response.data?.session?.access_token) {
        return { ok: false, locked: response.remainingMinutes > 0, error: response.message || 'Email hoặc mật khẩu không chính xác.', remaining: response.remainingAttempts }
      }
      const apiUser = response.data.user
      const user = {
        id: apiUser.id || apiUser.user_id,
        email: apiUser.email,
        displayName: apiUser.display_name,
        role: apiUser.role || 'user',
        avatarUrl: apiUser.avatar_url,
        linkedProviders: apiUser.linked_providers || [],
        hasLocalPassword: Boolean(apiUser.has_local_password),
        createdAt: apiUser.created_at || new Date().toISOString(),
        banned: false,
      }
      setState((previous) => ({
        ...previous,
        users: [...previous.users.filter((item) => item.id !== user.id), user],
        libraries: previous.libraries[user.id] ? previous.libraries : { ...previous.libraries, [user.id]: emptyLibrary() },
        session: { source: 'backend', userId: user.id, token: response.data.session.access_token, expiresAt: new Date(Date.now() + (response.data.session.expires_in || 900) * 1000).toISOString() },
      }))
      return { ok: true, user }
    } catch (error) {
      return {
        ok: false,
        locked: error.status === 423,
        error: error.name === 'TypeError'
          ? 'Không thể kết nối tới máy chủ đăng nhập. Hãy kiểm tra backend rồi thử lại.'
          : error.message || 'Đăng nhập thất bại. Vui lòng thử lại.'
      }
    }
  }, [])
  const logout = useCallback(async () => {
    await Promise.race([
      Promise.allSettled([authApi.logout(), logoutFirebase()]),
      new Promise((resolve) => setTimeout(resolve, 1500)),
    ])
    setState(withoutSession)
    setUi(previous => ({ ...previous, playlistDialog: null, addToPlaylistTrack: null }))
  }, [])

  const logoutFromAllDevices = useCallback(async () => {
    const token = stateRef.current.session?.token
    if (token) {
      try {
        await authApi.logoutAll(token)
      } catch (error) {
        return {
          ok: false,
          // Only the server's own failure has a sentence for the listener. A lost connection says "Failed to fetch".
          error: (error.status >= 500 && error.message) || 'Không thể đăng xuất khỏi tất cả thiết bị lúc này. Vui lòng thử lại.',
        }
      }
    }
    await Promise.allSettled([logoutFirebase()])
    setState(withoutSession)
    setUi(previous => ({ ...previous, playlistDialog: null, addToPlaylistTrack: null }))
    return { ok: true }
  }, [])

  const getActiveSessions = useCallback(async () => {
    try {
      const token = stateRef.current.session?.token
      if (token) {
        const res = await authApi.getSessions(token)
        if (res.status === 'success' && res.data) return res.data
      }
    } catch {
      return []
    }
    return []
  }, [])

  // Firebase Authentication -> AuraTune Session
  const loginWithFirebase = useCallback(
    async ({ firebaseUser, termsAccepted = false, displayName }) => {
      try {
        if (!firebaseUser) {
          return {
            ok: false,
            error: 'Firebase user is required.'
          }
        }

        const firebaseIdToken = await firebaseUser.getIdToken()

        let response
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            response = await authApi.firebaseExchange(
              firebaseIdToken,
              termsAccepted,
              displayName
            )
            break
          } catch (error) {
            const retryable = error.name === 'TypeError' || error.status === 408 || error.status >= 500
            if (!retryable || attempt === 1) throw error
            await new Promise((resolve) => setTimeout(resolve, 700))
          }
        }

        if (!response.success || !response.data?.session?.access_token) {
          return {
            ok: false,
            code: response.code,
            error: response.message || 'Firebase login failed.'
          }
        }

        const apiUser = response.data.user

        const user = {
          id: apiUser.id || apiUser.user_id,
          email: apiUser.email,
          displayName: apiUser.display_name,
          role: apiUser.role || 'user',
          avatarUrl: apiUser.avatar_url || null,
          linkedProviders: apiUser.linked_providers || [],
          hasLocalPassword: Boolean(apiUser.has_local_password),
          createdAt: apiUser.created_at || new Date().toISOString(),
          banned: false
        }

        setState((previous) => ({
          ...previous,
          users: [
            ...previous.users.filter((u) => u.id !== user.id),
            user
          ],
          libraries: previous.libraries[user.id]
            ? previous.libraries
            : {
                ...previous.libraries,
                [user.id]: emptyLibrary()
              },
          session: {
            source: 'backend',
            userId: user.id,
            token: response.data.session.access_token,
            expiresAt: new Date(
              Date.now() +
                (response.data.session.expires_in || 900) * 1000
            ).toISOString()
          }
        }))

        return { ok: true, user }
      } catch (error) {
        return {
          ok: false,
          code: error.code || null,
          status: error.status || null,
          // Keep the error type: a TypeError here means the backend was unreachable
          // (server down or CORS), which the login page reports differently.
          name: error.name || null,
          error: error.message || 'Firebase Authentication failed.'
        }
      }
    },
    []
  )

  const loginWithOAuth = useCallback(async () => ({
    ok: false,
    error: 'Unverified OAuth profile callbacks are not accepted. Use Google or Facebook sign-in from the authentication page.',
  }), [])

  const linkFacebook = useCallback(async (firebaseUser) => {
    const user = stateRef.current.users.find((item) => item.id === stateRef.current.session?.userId)
    const accessToken = stateRef.current.session?.token
    if (!user || !accessToken) return { ok: false, error: 'Please sign in to AuraTune before linking Facebook.' }
    if (!firebaseUser) return { ok: false, error: 'Facebook authentication did not return a user.' }

    try {
      const firebaseIdToken = await firebaseUser.getIdToken(true)
      const response = await authApi.linkFacebook(firebaseIdToken, accessToken)
      if (!response.success) return { ok: false, code: response.code || null, error: response.message || 'Could not link Facebook.' }

      setState((previous) => ({
        ...previous,
        users: previous.users.map((item) => item.id === user.id
          ? { ...item, linkedProviders: Array.from(new Set([...(item.linkedProviders || []), 'facebook'])) }
          : item),
      }))
      return { ok: true, message: response.message }
    } catch (error) {
      return { ok: false, code: error.code || null, status: error.status || null, error: error.message || 'Could not link Facebook.' }
    }
  }, [])

  const unlinkOAuthProvider = useCallback(async (provider) => {
    const user = currentUser
    if (!user) return { ok: false, error: 'Not signed in.' }

    try {
      const token = stateRef.current.session?.token
      if (!token) return { ok: false, error: 'Your session has expired. Sign in again.' }
      const response = await authApi.oauthUnlink(provider, token)
      if (!response.success) return { ok: false, error: response.message || 'Could not unlink this provider.' }

      setState((previous) => ({
        ...previous,
        users: previous.users.map((item) => item.id === user.id
          ? { ...item, linkedProviders: (item.linkedProviders || []).filter((itemProvider) => itemProvider !== provider) }
          : item),
      }))
      return { ok: true, message: response.message }
    } catch (error) {
      return { ok: false, error: error.message || 'Could not connect to the authentication service.' }
    }
  }, [currentUser])

  const updateDisplayName = useCallback(async (rawName) => {
    const validation = validateDisplayName(rawName)
    if (!validation.ok) return { ok: false, error: validation.message }
    const session = stateRef.current.session
    const userId = session?.userId
    if (!userId) return { ok: false, error: 'Bạn chưa đăng nhập.' }

    let profile = { displayName: validation.displayName }
    if (session.source === 'backend') {
      try {
        const apiUser = await authApi.updateMe({ displayName: validation.displayName })
        profile = {
          displayName: apiUser.display_name || validation.displayName,
          avatarUrl: apiUser.avatar_url || null,
        }
      } catch (error) {
        if (error.name === 'AbortError') return { ok: false, error: 'Phiên đăng nhập đã thay đổi. Hãy thử lại.' }
        return {
          ok: false,
          error: error.name === 'TypeError'
            ? 'Không thể kết nối tới máy chủ. Hãy kiểm tra mạng rồi thử lại.'
            : error.message || 'Không thể cập nhật hồ sơ lúc này.',
        }
      }
    }

    setState((previous) => ({
      ...previous,
      users: previous.users.map((item) => item.id === userId ? { ...item, ...profile } : item),
    }))
    return { ok: true, displayName: profile.displayName, message: 'Đã cập nhật tên hiển thị.' }
  }, [])
  // ---------- Thư viện cá nhân ----------
  const isLiked = (trackId) => (remoteLikedIds ?? library.likedIds).includes(trackId)
  const toggleLike = useCallback((trackId) => {
    if (!stateRef.current.session) return false
    if (stateRef.current.session.source === 'backend') {
      const previousIds = remoteLikedIds ?? []
      const currentlyLiked = previousIds.includes(trackId)
      const next = currentlyLiked ? previousIds.filter((id) => id !== trackId) : [...previousIds, trackId]
      setRemoteLikedIds(next)
      playlistApi.setLiked(trackId, !currentlyLiked).then((ids) => { setRemoteLikedIds((ids || []).map(String)); ensureTrackMetadata(ids) }).catch((error) => {
        setRemoteLikedIds((current) => current?.includes(trackId) === !currentlyLiked ? previousIds : current)
        toast(error.message, 'error')
      })
      return true
    }
    updateLibrary((current) => ({
      ...current,
      likedIds: current.likedIds.includes(trackId) ? current.likedIds.filter((id) => id !== trackId) : [...current.likedIds, trackId],
    }))
    return true
  }, [updateLibrary, remoteLikedIds, toast, ensureTrackMetadata])

  const addGuard = useRef(createPendingGuard())

  // `requestKey` identifies one save, songs included: sending it again returns the playlist it
  // stored and changes nothing (backend createPlaylist).
  const createPlaylist = useCallback(async ({ title, description = '', trackIds = [], cover = 'aurora', isCollaborative = false, requestKey, onCreated }) => {
    if (stateRef.current.session?.source === 'backend') {
      // One request creates the playlist with its songs; it is never rolled back with DELETE,
      // because a lost response does not mean the save failed (see saveNewPlaylist).
      const body = { title, description, cover, requestKey: requestKey || newRequestKey('create'), ...(trackIds.length ? { songIds: trackIds.map(String) } : {}) }
      let playlist
      try {
        playlist = fromApiPlaylist(await saveNewPlaylist(playlistApi.create, body))
      } catch (error) {
        if (!isUncertainFailure(error)) throw error
        // Show whatever the server stored, then let the user save again with the same key.
        await refreshRemoteLibrary()
        throw Object.assign(new Error(SAVE_UNCERTAIN_MESSAGE), { status: error.status, code: error.code ?? 'SAVE_UNCERTAIN', cause: error })
      }
      // Keep the new playlist visible immediately, even if the follow-up library refresh fails.
      // Carry the requested track ids if the response lists no songs (051-FR-012 saves a whole queue).
      const created = trackIds.length && !playlist.trackIds.length ? { ...playlist, trackIds: trackIds.map(String) } : playlist
      setRemotePlaylists((current) => [created, ...(current ?? []).filter((item) => item.id !== created.id)])
      onCreated?.(created)
      await refreshRemoteLibrary()
      // A list request can race with playlist creation and return a stale snapshot.
      // Prefer the refreshed copy (it has the songs); retain the created item only when the refresh missed it.
      setRemotePlaylists((current) => ((current ?? []).some((item) => item.id === created.id) ? current : [created, ...(current ?? [])]))
      return playlist.id
    }
    const id = uid('pl')
    updateLibrary((current) => ({
      ...current,
      playlists: [{ id, title: title.trim(), description: description.trim(), trackIds, cover, label: 'PLAYLIST CỦA BẠN', owner: currentUser?.displayName ?? 'Bạn', isCollaborative, collaborators: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...current.playlists],
    }))
    return id
  }, [updateLibrary, currentUser, refreshRemoteLibrary])

  // Playlist cộng tác có thể thuộc thư viện của người khác, nên cập nhật theo chủ sở hữu.
  const updateOwnedPlaylist = useCallback((playlistId, updater) => {
    setState((previous) => {
      const entry = Object.entries(previous.libraries).find(([, ownerLibrary]) => ownerLibrary.playlists.some((playlist) => playlist.id === playlistId))
      if (!entry) return previous
      const [ownerId, ownerLibrary] = entry
      const nextPlaylists = ownerLibrary.playlists.flatMap((playlist) => {
        if (playlist.id !== playlistId) return [playlist]
        const next = updater(playlist)
        return next ? [{ ...next, updatedAt: new Date().toISOString() }] : []
      })
      return { ...previous, libraries: { ...previous.libraries, [ownerId]: { ...ownerLibrary, playlists: nextPlaylists } } }
    })
  }, [])

  const updatePlaylist = useCallback(async (playlistId, patch) => {
    if (stateRef.current.session?.source === 'backend') {
      if (typeof patch.isCollaborative === 'boolean') await playlistApi.setCollaboration(playlistId, patch.isCollaborative)
      const metadata = Object.fromEntries(['title', 'description', 'cover', 'coverUrl', 'status']
        .filter((field) => patch[field] !== undefined).map((field) => [field, patch[field]]))
      if (Object.keys(metadata).length) await playlistApi.update(playlistId, metadata)
      await refreshRemoteLibrary()
      return true
    }
    updateOwnedPlaylist(playlistId, (playlist) => ({ ...playlist, ...patch }))
    return true
  }, [updateOwnedPlaylist, refreshRemoteLibrary])
  const deletePlaylist = useCallback(async (playlistId) => {
    if (stateRef.current.session?.source === 'backend') {
      await playlistApi.remove(playlistId)
      setRemotePlaylists((items) => (items || []).filter((playlist) => playlist.id !== playlistId))
      return true
    }
    updateOwnedPlaylist(playlistId, () => null)
    return true
  }, [updateOwnedPlaylist])

  const bookmarkPlaylist = useCallback(async (playlistId) => {
    if (stateRef.current.session?.source === 'backend') {
      await playlistApi.bookmark(playlistId)
      await refreshRemoteLibrary()
      return true
    }
    updateLibrary((current) => ({ ...current, savedPlaylistIds: [...new Set([...(current.savedPlaylistIds || []), playlistId])] }))
    return true
  }, [refreshRemoteLibrary, updateLibrary])

  const addTrackToPlaylist = useCallback((playlistId, trackId) => {
    if (playlistId === LIKED_PLAYLIST_ID) {
      const likedIds = stateRef.current.session?.source === 'backend' ? (remoteLikedIds ?? []) : (stateRef.current.libraries[stateRef.current.session?.userId]?.likedIds ?? [])
      if (!likedIds.includes(trackId)) toggleLike(trackId)
      return true
    }
    if (stateRef.current.session?.source === 'backend') {
      // A second click while the first request is running joins it instead of sending another.
      return addGuard.current.run(`${playlistId}:${trackId}`, () => playlistApi.addSongs(playlistId, [trackId]).then((result) => {
        const outcome = describeAddResult(result)
        if (outcome === 'added') {
          const track = stateRef.current.knownTracks?.[trackId]
          setRemotePlaylists((items) => items?.map((playlist) => playlist.id === String(playlistId) && !playlist.trackIds.includes(String(trackId))
            ? { ...playlist, trackIds: [...playlist.trackIds, String(trackId)], songs: track ? [...(playlist.songs || []), track] : playlist.songs, count: (playlist.count || playlist.trackIds.length) + 1 }
            : playlist))
        }
        if (outcome === 'duplicate') toast(DUPLICATE_SONG_MESSAGE)
        return outcome === 'added'
      }).catch((error) => { toast(error.message, 'error'); return false }))
    }
    const existing = Object.values(stateRef.current.libraries).flatMap((ownerLibrary) => ownerLibrary.playlists).find((playlist) => playlist.id === playlistId)
    if (!existing) return false
    if (existing.trackIds.includes(trackId)) { toast(DUPLICATE_SONG_MESSAGE); return false }
    updateOwnedPlaylist(playlistId, (playlist) => playlist.trackIds.includes(trackId) ? playlist : { ...playlist, trackIds: [...playlist.trackIds, trackId] })
    return true
  }, [updateOwnedPlaylist, toggleLike, refreshRemoteLibrary, toast, remoteLikedIds])

  const removeTrackFromPlaylist = useCallback((playlistId, trackId) => {
    if (playlistId === LIKED_PLAYLIST_ID) return toggleLike(trackId)
    if (stateRef.current.session?.source === 'backend') return playlistApi.removeSong(playlistId, trackId).then(() => {
      setRemotePlaylists((items) => items?.map((playlist) => playlist.id === String(playlistId)
        ? { ...playlist, trackIds: playlist.trackIds.filter((id) => id !== String(trackId)), songs: (playlist.songs || []).filter((song) => song.id !== String(trackId) && String(song.song_id) !== String(trackId)), count: Math.max(0, (playlist.count || playlist.trackIds.length) - 1) }
        : playlist))
      return true
    }).catch((error) => { toast(error.message, 'error'); return false })
    updateOwnedPlaylist(playlistId, (playlist) => ({ ...playlist, trackIds: playlist.trackIds.filter((id) => id !== trackId) }))
    return true
  }, [updateOwnedPlaylist, toggleLike, refreshRemoteLibrary, toast])

  // Saves a new order of the tracks the page shows (`visibleIds`). Throws when the order cannot be
  // saved, so the caller can restore the previous order (see utils/playlistEditing persistReorder).
  // Members the page does not show keep their slots, on the server and in the local library.
  const reorderPlaylistTracks = useCallback(async (playlistId, visibleIds) => {
    const ids = visibleIds.map(String)
    if (stateRef.current.session?.source === 'backend') {
      await playlistApi.reorder(playlistId, ids)
      setRemotePlaylists((items) => items?.map((item) => {
        if (item.id !== String(playlistId)) return item
        const trackIds = mergeVisibleOrder(item.trackIds, ids.filter((id) => item.trackIds.includes(id))) ?? item.trackIds
        return { ...item, trackIds, songs: item.songs ? trackIds.map((id) => item.songs.find((song) => song.id === id)).filter(Boolean) : item.songs }
      }))
      refreshRemoteLibrary()?.catch?.(() => {})
      return true
    }
    const existing = Object.values(stateRef.current.libraries).flatMap((ownerLibrary) => ownerLibrary.playlists).find((playlist) => playlist.id === playlistId)
    const trackIds = existing && mergeVisibleOrder(existing.trackIds, ids)
    if (!trackIds) throw Object.assign(new Error('Playlist đã thay đổi. Hãy tải lại và thử lại.'), { code: 'PLAYLIST_CHANGED' })
    updateOwnedPlaylist(playlistId, (playlist) => ({ ...playlist, trackIds }))
    return true
  }, [updateOwnedPlaylist, refreshRemoteLibrary])

  const moveTrackInPlaylist = useCallback(async (playlistId, from, to, detail) => {
    const playlist = detail ?? (stateRef.current.session?.source === 'backend'
      ? remotePlaylists?.find((item) => item.id === playlistId)
      : Object.values(stateRef.current.libraries).flatMap((ownerLibrary) => ownerLibrary.playlists).find((item) => item.id === playlistId))
    if (!playlist) return false
    try {
      return await reorderPlaylistTracks(playlistId, moveItem(playlist.trackIds, from, to))
    } catch (error) {
      toast(error.message, 'error')
      return false
    }
  }, [remotePlaylists, reorderPlaylistTracks, toast])

  const addCollaborator = useCallback((playlistId, email) => {
    if (stateRef.current.session?.source === 'backend') return (async () => {
      const user = await playlistApi.invite(playlistId, email)
      await refreshRemoteLibrary()
      return { ok: true, user: { ...user, displayName: user.display_name } }
    })().catch((error) => ({ ok: false, error: error.message }))
    const user = stateRef.current.users.find((item) => item.email === normalizeEmail(email))
    if (!user) return { ok: false, error: 'Không tìm thấy người dùng AuraTune với email này.' }
    if (user.id === stateRef.current.session?.userId) return { ok: false, error: 'Bạn đã là chủ sở hữu playlist này.' }
    updateOwnedPlaylist(playlistId, (playlist) => ({ ...playlist, isCollaborative: true, collaborators: [...new Set([...(playlist.collaborators ?? []), user.id])] }))
    return { ok: true, user }
  }, [updateOwnedPlaylist, refreshRemoteLibrary])

  const removeCollaborator = useCallback((playlistId, userId) => {
    if (stateRef.current.session?.source === 'backend') return playlistApi.removeCollaborator(playlistId, userId).then(async () => {
      await refreshRemoteLibrary()
      return true
    }).catch((error) => { toast(error.message, 'error'); return false })
    updateOwnedPlaylist(playlistId, (playlist) => ({ ...playlist, collaborators: (playlist.collaborators ?? []).filter((id) => id !== userId) }))
    return true
  }, [updateOwnedPlaylist, refreshRemoteLibrary, toast])

  const saveAlbum = useCallback(async (albumId) => {
    const userId = stateRef.current.session?.userId
    if (!userId) return { ok: false, code: 'UNAUTHORIZED', error: 'Please sign in to save this album.' }
    const normalizedAlbumId = String(albumId)

    try {
      const response = await albumApi.saveAlbum(normalizedAlbumId)
      if (!response.success) return { ok: false, code: response.error?.code, error: response.message || 'Could not save this album.' }
      if (stateRef.current.session?.userId === userId) {
        setSavedAlbumIdsByUser((previous) => ({
          ...previous,
          [userId]: [...new Set([...(previous[userId] ?? []), normalizedAlbumId])],
        }))
        const album = albumDetailsById[normalizedAlbumId]?.data
        if (album) setSavedAlbumDetailsByUser((previous) => ({
          ...previous,
          [userId]: [...(previous[userId] ?? []).filter((item) => String(item.id) !== normalizedAlbumId), normalizeSavedAlbum(album)],
        }))
      }
      return { ok: true, message: response.message }
    } catch (error) {
      return { ok: false, error: error.message || 'Could not save this album.' }
    }
  }, [albumDetailsById])

  const removeSavedAlbum = useCallback(async (albumId) => {
    const userId = stateRef.current.session?.userId
    if (!userId) return { ok: false, code: 'UNAUTHORIZED', error: 'Please sign in to manage saved albums.' }
    const normalizedAlbumId = String(albumId)

    try {
      const response = await albumApi.removeSavedAlbum(normalizedAlbumId)
      if (!response.success) return { ok: false, code: response.error?.code, error: response.message || 'Could not remove this album.' }
      if (stateRef.current.session?.userId === userId) {
        setSavedAlbumIdsByUser((previous) => ({
          ...previous,
          [userId]: (previous[userId] ?? []).filter((id) => id !== normalizedAlbumId),
        }))
        setSavedAlbumDetailsByUser((previous) => ({
          ...previous,
          [userId]: (previous[userId] ?? []).filter((item) => String(item.id) !== normalizedAlbumId),
        }))
      }
      return { ok: true, message: response.message }
    } catch (error) {
      return { ok: false, error: error.message || 'Could not remove this album.' }
    }
  }, [])

  const isAlbumSaved = useCallback((albumId) => library.savedAlbumIds.includes(String(albumId)), [library.savedAlbumIds])

  // ---------- Theo dõi nghệ sĩ (spec 092) ----------
  // Mô phỏng một lời gọi mạng để giao diện có trạng thái "đang cập nhật".
  const setFollow = useCallback((artistId, follow) => new Promise((resolve, reject) => {
    window.setTimeout(() => {
      const userId = stateRef.current.session?.userId
      if (!userId) { reject(new Error('Bạn cần đăng nhập để theo dõi nghệ sĩ.')); return }
      const artist = getArtist(artistId)
      if (!artist || (!artist.isPublic && follow)) { reject(new Error('Không tìm thấy nghệ sĩ.')); return }
      setState((previous) => {
        const current = previous.libraries[userId] ?? emptyLibrary()
        const exists = current.follows.some((item) => item.artistId === artistId)
        const follows = follow
          ? (exists ? current.follows : [...current.follows, { artistId, followedAt: new Date().toISOString() }])
          : current.follows.filter((item) => item.artistId !== artistId)
        return { ...previous, libraries: { ...previous.libraries, [userId]: { ...current, follows } } }
      })
      resolve(follow)
    }, 450)
  }), [])

  const isFollowing = (artistId) => library.follows.some((item) => item.artistId === artistId)

  // ---------- Lịch sử nghe (G07 / spec 101) ----------
  // Listening history is persisted through the authenticated backend API.
  const recordPlay = useCallback((trackId, listenedSeconds = 0) => {
    if (!stateRef.current.session) return null
    const id = uid('h')
    const eventId = newHistoryEventId()
    if (!eventId) { toast('Không thể tạo mã phiên nghe an toàn.', 'error'); return null }
    const entry = { id, trackId, playedAt: new Date().toISOString(), listened: Math.round(listenedSeconds) }
    if (stateRef.current.session.source === 'backend') {
      setRemoteHistory((current) => [entry, ...(current ?? [])].slice(0, 500))
      const pending = historyApi.record(trackId, listenedSeconds, eventId)
        .then((saved) => {
          setRemoteHistory((current) => (current ?? []).map((item) => item.id === id ? { ...fromApiHistoryEntry(saved), listened: Math.max(item.listened, saved.listened_duration) } : item))
          return String(saved.id)
        })
        .catch(() => {
          setRemoteHistory((current) => (current ?? []).filter((item) => item.id !== id))
          return null
        })
      historyServerIds.current.set(id, pending)
      return id
    }
    updateLibrary((current) => ({ ...current, history: [entry, ...current.history].slice(0, 500) }))
    return id
  }, [updateLibrary, toast])

  const deleteHistoryEntry = useCallback(async (entryId) => {
    if (!entryId) return false
    if (stateRef.current.session?.source === 'backend') {
      try {
        const pending = historyServerIds.current.get(entryId)
        const serverId = pending ? await pending : String(entryId)
        if (!serverId) return false
        await historyApi.remove(serverId)
        historyServerIds.current.delete(entryId)
        setRemoteHistory((current) => (current ?? []).filter((entry) => entry.id !== String(entryId) && entry.id !== serverId))
        return true
      } catch (error) {
        toast(error.message, 'error')
        return false
      }
    }
    updateLibrary((current) => ({ ...current, history: current.history.filter((entry) => entry.id !== entryId) }))
    return true
  }, [updateLibrary, toast])

  const updateListened = useCallback((entryId, seconds) => {
    if (!entryId) return
    const listened = Math.round(seconds)
    const raise = (entry) => entry.id === entryId ? { ...entry, listened: Math.max(entry.listened, listened) } : entry
    if (stateRef.current.session?.source === 'backend') {
      const pending = historyServerIds.current.get(entryId)
      if (!pending) return
      pending.then((serverId) => {
        if (!serverId) return
        setRemoteHistory((current) => current?.map((entry) => entry.id === serverId ? { ...entry, listened: Math.max(entry.listened, listened) } : entry) ?? current)
        return historyApi.updateListened(serverId, listened)
      }).catch(() => {
        // Thời lượng nghe là thông tin bổ sung; lượt phát đã được lưu khi đạt ngưỡng.
      })
      setRemoteHistory((current) => current?.map(raise) ?? current)
      return
    }
    updateLibrary((current) => ({ ...current, history: current.history.map(raise) }))
  }, [updateLibrary])

  const clearHistory = useCallback(() => {
    if (stateRef.current.session?.source === 'backend') {
      return historyApi.clear()
        .then(() => { historyLoadSequence.current += 1; historyServerIds.current = new Map(); setHistoryFailedFor(null); setRemoteHistory([]); setRemoteHistoryCursor(null); return true })
        .catch((error) => { toast(error.message, 'error'); return false })
    }
    updateLibrary((current) => ({ ...current, history: [] }))
    return Promise.resolve(true)
  }, [updateLibrary, toast])

  // ---------- Bình luận ----------
  const addComment = useCallback((trackId, text) => {
    const user = stateRef.current.users.find((item) => item.id === stateRef.current.session?.userId)
    if (!user || !text.trim()) return false
    const comment = { id: uid('c'), trackId, userId: user.id, author: user.displayName, text: text.trim(), createdAt: new Date().toISOString() }
    setState((previous) => ({ ...previous, comments: { ...previous.comments, [trackId]: [...(previous.comments[trackId] ?? []), comment] } }))
    return true
  }, [])

  const deleteComment = useCallback((trackId, commentId) => setState((previous) => ({ ...previous, comments: { ...previous.comments, [trackId]: (previous.comments[trackId] ?? []).filter((comment) => comment.id !== commentId) } })), [])

  // ---------- Artist Studio ----------
  const uploadTrack = useCallback(({ title, albumTitle, genre, duration, fileName }) => {
    const user = stateRef.current.users.find((item) => item.id === stateRef.current.session?.userId)
    const artist = getArtist(user?.artistId)
    if (!artist) return null
    const track = {
      id: uid('st'), title: title.trim(), artist: artist.name, artistId: artist.id, album: albumTitle.trim() || 'Single', albumId: null,
      genre, duration, added: 'Vừa xong', cover: ['aurora', 'night', 'ocean', 'rose', 'sunset', 'forest', 'violet'][Math.floor(Math.random() * 7)],
      plays: '0', playCount: 0, releaseDate: new Date().toISOString().slice(0, 10), fileName, uploadedBy: user.id,
    }
    setState((previous) => ({ ...previous, studioTracks: [track, ...previous.studioTracks] }))
    return track
  }, [getArtist])

  const updateStudioTrack = useCallback((trackId, patch) => setState((previous) => ({ ...previous, studioTracks: previous.studioTracks.map((track) => track.id === trackId ? { ...track, ...patch } : track) })), [])
  const deleteStudioTrack = useCallback((trackId) => setState((previous) => ({
    ...previous,
    studioTracks: previous.studioTracks.filter((track) => track.id !== trackId),
    trackStatus: isCatalogSongId(trackId) ? { ...previous.trackStatus, [trackId]: 'removed' } : previous.trackStatus,
  })), [])

  const setTrackStatus = useCallback((trackId, status) => setState((previous) => ({ ...previous, trackStatus: { ...previous.trackStatus, [trackId]: status } })), [])

  // ---------- Quản trị ----------
  const setUserBanned = useCallback((userId, banned) => setState((previous) => ({ ...previous, users: previous.users.map((user) => user.id === userId ? { ...user, banned } : user) })), [])
  const setUserRole = useCallback((userId, role) => setState((previous) => ({ ...previous, users: previous.users.map((user) => user.id === userId ? { ...user, role, artistId: role === 'artist' ? (user.artistId ?? null) : user.artistId } : user) })), [])
  const setAiAvailable = useCallback((aiAvailable) => setState((previous) => ({ ...previous, aiAvailable })), [])
  const resetDemo = useCallback(() => setState(createInitialState()), [])

  // ---------- Hộp thoại dùng chung ----------
  const openCreatePlaylist = useCallback((initialTrackId = null) => setUi((previous) => ({ ...previous, playlistDialog: { mode: 'create', initialTrackId }, addToPlaylistTrack: null })), [])
  // 051-FR-012: hộp thoại tạo playlist với các bài của hàng chờ; đóng bảng hàng chờ để hộp thoại hiện rõ.
  const openSaveQueueAsPlaylist = useCallback((trackIds, title = '') => setUi((previous) => ({ ...previous, playlistDialog: { mode: 'create', source: 'queue', initialTrackIds: trackIds, initialTitle: title }, addToPlaylistTrack: null })), [])
  const openEditPlaylist = useCallback((playlist) => setUi((previous) => ({ ...previous, playlistDialog: { mode: 'edit', playlist } })), [])
  const closePlaylistDialog = useCallback(() => setUi((previous) => ({ ...previous, playlistDialog: null })), [])
  const openAddToPlaylist = useCallback((track) => setUi((previous) => ({ ...previous, addToPlaylistTrack: track })), [])
  const closeAddToPlaylist = useCallback(() => setUi((previous) => ({ ...previous, addToPlaylistTrack: null })), [])
  const setQueueOpen = useCallback((queueOpen) => setUi((previous) => ({ ...previous, queueOpen })), [])

  const value = {
    state, currentUser, library, toasts, ui, toast,
    artists, albums, getArtist, allTracks, publicTracks, catalogLoaded, catalogError, sessionRestoring, ensureCatalog, reloadCatalog, invalidateCatalog, findTrack, isPlayable, trackStatus,
    loadAlbumDetails, getAlbumDetailsCache, getAlbumDetailsStatus, loadArtistAlbums,
    likedPlaylist, userPlaylists: userPlaylistsVisible, findPlaylistById, getPlaylistTracks, playlistsStatus, refreshRemoteLibrary,
    register, login, loginWithFirebase, logout, logoutFromAllDevices, getActiveSessions, loginWithOAuth, linkFacebook, unlinkOAuthProvider, updateDisplayName,
    isLiked, toggleLike, createPlaylist, updatePlaylist, deletePlaylist, bookmarkPlaylist, addTrackToPlaylist, removeTrackFromPlaylist, moveTrackInPlaylist, reorderPlaylistTracks, addCollaborator, removeCollaborator,
    saveAlbum, removeSavedAlbum, savedAlbumsLoading, savedAlbumsError, refreshSavedAlbums, isAlbumSaved, getAlbum,
    setFollow, isFollowing, followingList,
    recordPlay, updateListened, deleteHistoryEntry, clearHistory, refreshRemoteHistory, loadMoreRemoteHistory,
    historyFailed: Boolean(currentUser) && historyFailedFor === currentUser.id,
    remoteHistoryHasMore: remoteHistoryOwnerId === currentUser?.id && Boolean(remoteHistoryCursor), remoteHistoryLoadingMore, rememberTracks,
    aiAvailable: state.aiAvailable,
    comments: state.comments, addComment, deleteComment,
    uploadTrack, updateStudioTrack, deleteStudioTrack, setTrackStatus,
    setUserBanned, setUserRole, setAiAvailable, resetDemo,
    openCreatePlaylist, openSaveQueueAsPlaylist, openEditPlaylist, closePlaylistDialog, openAddToPlaylist, closeAddToPlaylist, setQueueOpen,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useOptionalStore = () => useContext(StoreContext)

export function useStore() {
  const store = useOptionalStore()
  if (!store) throw new Error('useStore phải được dùng bên trong AppStoreProvider')
  return store
}
