import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getDurationSeconds, pickAdjacentTrack, playThresholdSeconds } from '../utils/playback.js'
import { browserStorage, loadPlayerSnapshot, loadVolume, savePlayerSnapshot, saveReloadIntent, saveVolume, takeReloadIntent } from '../utils/playerStorage.js'
import { addTracks, fitQueueFromIndex, freeSlots, MAX_QUEUE_ITEMS, removeTrack, uniqueTracks } from '../utils/queue.js'
import { trackAudioUrl } from '../services/songApi.js'
import { checkPlayNext, verifyPlaybackStart } from '../services/playbackEligibility.js'

// Trình phát nhạc dùng chung (Group 040) phát âm thanh thật qua phần tử <audio>.
// Giữ nguyên giao diện của useMockPlayer cũ để mọi trang dùng PlayerContext không phải sửa,
// đồng thời bổ sung: duration, status, error, retry, playFrom, listened, playCounted.
//
// Nguyên tắc: state React là ý định của người nghe (bài nào, đang phát hay dừng, vị trí);
// mỗi thao tác tính state mới rồi `commit` đồng bộ phần tử <audio> theo state đó.
// Mỗi lần một bài bắt đầu phát từ đầu, playKey tăng lên để tạo một phiên nghe mới.

const idleTrack = { id: '', title: 'Chưa phát nhạc', artist: '', album: '', duration: 0, cover: 'aurora' }
const libraryQueue = []
const defaultFindTrack = () => null
const sessionKey = (state) => `${state.track?.id || ''}#${state.playKey}`
const activeIndex = state => state.queue.findIndex(entry =>
  state.currentOccurrenceId ? entry.occurrenceId === state.currentOccurrenceId : entry.id === state.track?.id)
const upcomingOf = state => state.queue.slice(activeIndex(state) + 1)
const visibleQueue = state => state.queue.slice(Math.max(0, activeIndex(state)))
export const makeOccurrence = track => ({ ...track, occurrenceId: crypto.randomUUID?.() ?? 'occ-' + Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-') })
const withOccurrences = items => {
  const seen = new Set()
  return items.map(item => {
    const entry = item.occurrenceId && !seen.has(item.occurrenceId) ? item : makeOccurrence(item)
    seen.add(entry.occurrenceId)
    return entry
  })
}
const clampVolume = (value) => Math.max(0, Math.min(100, Math.round(Number(value) || 0)))

const ERROR_MESSAGES = {
  1: 'Đã dừng tải bài hát.',
  2: 'Mất kết nối mạng.',
  3: 'Tệp âm thanh bị lỗi.',
  4: 'Không tải được bài hát.',
}

function initialState(options) {
  const state = {
    track: idleTrack, queue: libraryQueue, playlistId: null, elapsed: 0,
    shuffle: false, repeatMode: 'off', pinnedNextIds: [],
    ...loadPlayerSnapshot(browserStorage(), options),
    isPlaying: false, playKey: 0, generation: 0, queueRevision: 0,
  }
  return { ...state, queue: fitQueueFromIndex(state.queue, activeIndex(state)) }
}

// After a refused album song: start `track` and keep the songs that were passed over waiting behind it.
function withPassedSongsAfter(state, track, refusedIds) {
  const from = activeIndex(state) + 1
  const to = state.queue.indexOf(track)
  if (to <= from) return state
  const passed = state.queue.slice(from, to)
  return { ...state, queue: [...state.queue.slice(0, from), ...passed.filter((item) => refusedIds.has(item.id)), track,
    ...passed.filter((item) => !refusedIds.has(item.id)), ...state.queue.slice(to + 1)] }
}

// Bắt đầu một bài từ đầu, giữ nguyên trạng thái phát/dừng trừ khi được ghi đè.
// `albumScope` holds the album songs that may replace this one when it cannot start (082-FR-014). It lasts
// until this song has played, so "Thử lại" stays inside the album, and any other start drops it.
const startTrack = (state, track, overrides = {}) => ({
  ...state, track, elapsed: 0, playKey: state.playKey + 1, albumScope: null,
  currentOccurrenceId: track.occurrenceId ?? null,
  pinnedNextIds: state.pinnedNextIds.filter((id) => id !== track.id),
  ...overrides,
})

export function createEngine({ refs, setState, setStatus, setError, setListen, setMediaDuration, verifyStart = verifyPlaybackStart, checkNext = checkPlayNext, onUnavailable = () => {} }) {
  const { stateRef, optionsRef, durationRef, listenRef, loadedKeyRef, loadedTrackRef, pendingSeekRef, ignorePauseUntilRef } = refs
  const audio = typeof Audio === 'undefined' ? null : new Audio()
  if (audio) audio.preload = 'metadata'
  // Session whose playback is still waiting for its eligibility result. While set, nothing
  // in that session may reach audio.play(): a seek restarts the check instead.
  let awaitingVerification = null
  // Where the listener was before a seek that has not finished yet (UC-040-003 EF-02).
  let seekOrigin = null
  // The latest thing the listener asked to hear. A "play now" choice in the queue panel that is
  // still being checked is dropped once this moves on; a song that ends by itself does not move it.
  let choice = 0
  let checking = null
  // "Phát tiếp theo" choices are applied in the order they were made, whichever answer comes first (054-FR-005).
  let lastPlayNext = Promise.resolve()
  // Choices whose song is still being checked. Clearing the queue, removing that song, starting another list or
  // signing out comes later than the choice, so the late answer must not bring the song back.
  const pendingNext = new Set()
  const dropPendingNext = (match = () => true) => { for (const wish of pendingNext) if (match(wish.id)) pendingNext.delete(wish) }

  const resetListen = (state) => {
    listenRef.current = { key: sessionKey(state), seconds: 0, reported: 0, last: state.elapsed, counted: false }
    setListen({ seconds: 0, counted: false })
  }

  const rememberSeekOrigin = () => {
    if (loadedKeyRef.current === sessionKey(stateRef.current)) seekOrigin ??= stateRef.current.elapsed
  }

  const applySeek = (seconds) => {
    listenRef.current.last = seconds
    if (audio.readyState > 0) audio.currentTime = seconds
    else pendingSeekRef.current = seconds
  }

  // Nạp nguồn âm thanh cho phiên nghe hiện tại (chỉ khi cần phát, tránh tải trước lúc mở trang).
  const loadSource = (state) => {
    if (!state.track?.id) return
    const key = sessionKey(state)
    if (loadedKeyRef.current === key && !audio.error) return
    const url = new URL(trackAudioUrl(state.track), window.location.href).href
    if (loadedTrackRef.current === state.track.id && audio.src === url && !audio.error) {
      applySeek(state.elapsed) // phát lại cùng bài: lặp một bài, bấm Trước sau 3 giây, phát lại khi đã hết
    } else {
      pendingSeekRef.current = state.elapsed > 0 ? state.elapsed : null
      ignorePauseUntilRef.current = performance.now() + 1000
      audio.src = url
      setError(null)
      setStatus('loading')
    }
    loadedKeyRef.current = key
    loadedTrackRef.current = state.track.id
  }

  const commit = (next, { seekTo = null, forceMedia = false, unavailableIds = new Set(), eligibilityChecked = false, preserveGeneration = false, skipUnavailable = true, keepDefault = false } = {}) => {
    const previous = stateRef.current
    const keyChanged = sessionKey(previous) !== sessionKey(next)
    const changedPlayback = keyChanged || previous.isPlaying !== next.isPlaying || seekTo !== null
    // `listId` is the playlist a song was started from. An album keeps the songs that were waiting, so
    // `playlistId` alone does not say that some of them belong to a private list (see leaveCollection).
    const entries = withOccurrences(next.queue).map((entry) => (
      entry.listId === undefined ? { ...entry, listId: (keyChanged && next.playlistId) || null } : entry))
    let index = entries.findIndex(entry => entry.occurrenceId === next.currentOccurrenceId && entry.id === next.track.id)
    if (index === -1) index = entries.findIndex(entry => entry.id === next.track.id)
    const currentOccurrenceId = entries[index]?.occurrenceId ?? null
    const queue = fitQueueFromIndex(entries, index)
    const changedQueue = previous.queue.length !== queue.length ||
      previous.queue.some((entry, index) => entry.occurrenceId !== queue[index]?.occurrenceId) ||
      currentOccurrenceId !== previous.currentOccurrenceId ||
      previous.pinnedNextIds.join('|') !== next.pinnedNextIds.join('|')
    next = { ...next, queue, currentOccurrenceId,
      defaultQueue: Boolean(next.defaultQueue && (keepDefault || (!changedQueue && !next.isPlaying && !keyChanged))),
      resumeBlocked: !changedPlayback && previous.resumeBlocked,
      generation: previous.generation + Number(!preserveGeneration && (changedPlayback || forceMedia)),
      queueRevision: previous.queueRevision + Number(changedQueue),
    }
    stateRef.current = next
    setState(next)
    if (keyChanged) {
      resetListen(next)
      setError(null)
      setStatus('idle')
      seekOrigin = null
    }
    if (!audio || !changedPlayback && !forceMedia) return

    if (next.isPlaying && next.track?.id) {
      // A paused media session keeps its buffer, but every new playback intent (including a
      // resume) re-checks eligibility first: the tab's catalog can be stale after moderation.
      const canResume = !previous.isPlaying && !keyChanged && !forceMedia &&
        loadedKeyRef.current === sessionKey(next) && !audio.error && !audio.ended &&
        audio.readyState >= 2 && optionsRef.current.isPlayable(next.track.id)
      const newStart = (!previous.isPlaying && !canResume) || keyChanged || forceMedia ||
        loadedKeyRef.current !== sessionKey(next)
      const verificationPending = awaitingVerification === sessionKey(next)
      if((newStart||canResume||verificationPending)&&!eligibilityChecked) {
        if(!audio.paused){ignorePauseUntilRef.current=performance.now()+1000;audio.pause()}
        const generation=next.generation
        setStatus('loading')
        const verifiedKey=sessionKey(next)
        awaitingVerification=verifiedKey
        return verifyStart(next.track).then(allowed=>{
          if(stateRef.current.generation!==generation)return false
          if(awaitingVerification===verifiedKey)awaitingVerification=null
          if(allowed)return commit(stateRef.current,{seekTo,forceMedia:true,eligibilityChecked:true,preserveGeneration:true})
          // 041-FR-008: say it once, however many songs are skipped after this one.
          if(skipUnavailable&&!unavailableIds.size)onUnavailable(next.track)
          unavailableIds.add(next.track.id)
          // 082-FR-014: the replacement for an album song is the next one in album order, also with shuffle on.
          const {albumScope}=stateRef.current
          const order=albumScope?{...stateRef.current,shuffle:false}:stateRef.current
          const candidate=skipUnavailable && pickAdjacentTrack(order,1,{...optionsRef.current,isPlayable:id=>!unavailableIds.has(id)&&(!albumScope||albumScope.has(id))&&optionsRef.current.isPlayable(id)})
          if(candidate&&!unavailableIds.has(candidate.id))return commit(startTrack(albumScope?withPassedSongsAfter(stateRef.current,candidate,unavailableIds):stateRef.current,candidate,{isPlaying:true,albumScope}),{unavailableIds})
          commit({...stateRef.current,isPlaying:false},{preserveGeneration:true})
          setError('Bài hát không khả dụng. Không thể bắt đầu phát.');setStatus('error')
          return false
        })
      }
      loadSource(next)
      if (seekTo !== null) applySeek(seekTo)
      if (audio.paused) {
        const intendedGeneration = next.generation
        return audio.play()?.then(() => true, (reason) => {
          if (reason?.name === 'NotAllowedError' && stateRef.current.generation === intendedGeneration) {
            stateRef.current = { ...stateRef.current, isPlaying: false, resumeBlocked: true }
            setState(stateRef.current)
            setStatus('idle')
          }
          // AbortError: nguồn vừa đổi; NotSupportedError: sự kiện 'error' sẽ báo cho người nghe.
          return false
        })
      }
    } else {
      if (!audio.paused) audio.pause()
      if (seekTo !== null && loadedKeyRef.current === sessionKey(next)) applySeek(seekTo)
    }
  }

  const stopAtEnd = (state) => commit({ ...state, isPlaying: false, elapsed: durationRef.current })

  const actions = {
    togglePlayback() {
      const state = stateRef.current
      if (!state.track?.id) return
      if (state.isPlaying) return commit({ ...state, isPlaying: false })
      if (state.elapsed >= durationRef.current - 0.5) return commit({ ...state, elapsed: 0, isPlaying: true, playKey: state.playKey + 1 })
      return commit({ ...state, isPlaying: true })
    },

    // 041-FR-009: thử tải lại bài đang lỗi từ vị trí đang dừng.
    retry() {
      loadedKeyRef.current = null
      commit({ ...stateRef.current, isPlaying: true }, { forceMedia: true })
    },

    // 042-FR-003/004: tua trong khoảng [0, thời lượng].
    seek(seconds) {
      const target = Math.max(0, Math.min(durationRef.current, Number(seconds) || 0))
      rememberSeekOrigin()
      commit({ ...stateRef.current, elapsed: target }, { seekTo: target })
    },

    // 044-FR-012: chạm vào một dòng lời để tua tới đó và tiếp tục phát.
    playFrom(seconds) {
      const target = Math.max(0, Math.min(durationRef.current, Number(seconds) || 0))
      rememberSeekOrigin()
      commit({ ...stateRef.current, elapsed: target, isPlaying: true }, { seekTo: target })
    },

    nextTrack() {
      const state = stateRef.current
      const next = pickAdjacentTrack(state, 1, optionsRef.current)
      return next ? commit(startTrack(state, next)) : stopAtEnd(state)
    },

    // 041-FR-009: "Bỏ qua" on a playback error starts the next song. The error had stopped playback,
    // so nextTrack() alone would only show the next title.
    skipTrack() {
      const state = stateRef.current
      const next = pickAdjacentTrack(state, 1, optionsRef.current)
      return next ? commit(startTrack(state, next, { isPlaying: true })) : stopAtEnd(state)
    },

    previousTrack() {
      const state = stateRef.current
      if (state.elapsed > 3) return commit({ ...state, elapsed: 0, playKey: state.playKey + 1 })
      const previous = pickAdjacentTrack(state, -1, optionsRef.current)
      return commit(previous ? startTrack(state, previous) : { ...state, elapsed: 0, playKey: state.playKey + 1 })
    },

    toggleShuffle() {
      const state = stateRef.current
      commit({ ...state, shuffle: !state.shuffle })
    },

    cycleRepeat() {
      const state = stateRef.current
      commit({ ...state, repeatMode: { off: 'all', all: 'one', one: 'off' }[state.repeatMode] })
    },

    playTrack(track, { queue, playlistId = null } = {}) {
      const state = stateRef.current
      if (queue?.length) dropPendingNext()
      const baseQueue = queue?.length ? uniqueTracks(queue) : (state.queue.some((item) => item.id === track.id) ? state.queue : libraryQueue)
      const nextQueue = baseQueue.some((item) => item.id === track.id) ? baseQueue : [track, ...baseQueue]
      const pinned = queue?.length ? [] : state.pinnedNextIds.filter((id) => nextQueue.some((item) => item.id === id))
      commit(startTrack({ ...state, pinnedNextIds: pinned }, track, { isPlaying: true, playlistId, queue: nextQueue }))
    },

    // 043-FR-012: bắt đầu một danh sách ở chế độ ngẫu nhiên mà không xáo thứ tự hiển thị (043-FR-003).
    // 051-FR-013: hàng chờ giữ tối đa 50 bài tính từ bài bắt đầu.
    playCollection(collectionTracks, { playlistId = null, shuffle = false } = {}) {
      const queue = uniqueTracks(collectionTracks)
      if (!queue.length) return
      dropPendingNext()
      const state = stateRef.current
      const first = shuffle ? queue[Math.floor(Math.random() * queue.length)] : queue[0]
      commit(startTrack(state, first, { isPlaying: true, playlistId, queue, shuffle: shuffle || state.shuffle, pinnedNextIds: [] }))
    },

    playAlbum(collectionTracks, albumTracks) {
      const album = uniqueTracks(collectionTracks)
      if (!album.length) return { added: 0, dropped: 0 }
      const state = stateRef.current
      const albumIds = new Set(albumTracks.map((track) => track.id))
      const inAlbum = (track) => albumIds.has(track.id) || (album[0].albumId != null && track.albumId === album[0].albumId)
      const upcoming = upcomingOf(state)
      // PA4-D03: the album plays through and the other queued songs follow it. The catalog that fills
      // the queue on a first visit was not chosen by the listener, so the album replaces it.
      const others = state.defaultQueue ? [] : upcoming.filter((track) => !inAlbum(track))
      // Songs chosen with "Phát tiếp theo" keep their place right after the first song (054-FR-009).
      const chosenNext = others.filter((track) => state.pinnedNextIds.includes(track.id))
      const rest = others.filter((track) => !chosenNext.includes(track))
      // 082-SC-002, 082-FR-015: when 50 places are not enough, the album keeps them and the songs at the end leave.
      const albumSegment = album.slice(0, MAX_QUEUE_ITEMS - chosenNext.length)
      const queue = [albumSegment[0], ...chosenNext, ...albumSegment.slice(1), ...rest].slice(0, MAX_QUEUE_ITEMS)
      const pinnedNextIds = state.pinnedNextIds.filter((id) => chosenNext.some((track) => track.id === id))
      // 082-FR-014: a withdrawn album song is followed by the next song of the album, never by an unrelated one.
      commit(startTrack(state, queue[0], { isPlaying: true, playlistId: null, queue, shuffle: false, pinnedNextIds, albumScope: albumIds }))
      return { added: albumSegment.length, dropped: albumSegment.length + others.length - queue.length }
    },

    // 082-FR-006: a row of an album starts that song; the later album songs go right after it and before the
    // songs that were waiting. The listener did not choose them with "Phát tiếp theo", so they are not pinned.
    playAlbumFrom(track, following = [], albumTracks = [track, ...following]) {
      const state = stateRef.current
      const album = uniqueTracks([track, ...following]).slice(0, MAX_QUEUE_ITEMS)
      const startIds = new Set(album.map((item) => item.id))
      const pinned = new Set(state.pinnedNextIds)
      const earlierIds = new Set(albumTracks.slice(0, Math.max(0, albumTracks.findIndex((item) => item.id === track.id))).map((item) => item.id))
      const upcoming = state.defaultQueue ? [] : upcomingOf(state)
      const played = state.defaultQueue ? [] : state.queue.slice(0, activeIndex(state) + 1)
      // When the row itself was waiting, the earlier album songs in front of it count as played, so Previous
      // reaches them. A "Phát tiếp theo" choice is never passed over.
      const own = upcoming.findIndex((item) => item.id === track.id)
      const passed = upcoming.filter((item, index) => index < own && earlierIds.has(item.id) && !pinned.has(item.id))
      const before = [...played.filter((item) => !startIds.has(item.id)), ...passed]
      const waiting = upcoming.filter((item) => !startIds.has(item.id) && !passed.includes(item))
      const rest = waiting.slice(0, MAX_QUEUE_ITEMS - album.length)
      const queue = [...before, ...album, ...rest]
      const pinnedNextIds = state.pinnedNextIds.filter((id) => rest.some((item) => item.id === id))
      commit(startTrack(state, album[0], { isPlaying: true, playlistId: null, queue, pinnedNextIds, albumScope: startIds }))
      return { added: album.length, dropped: waiting.length - rest.length }
    },

    setCatalog(catalogTracks, resume = null) {
      const state = stateRef.current
      const valid = new Map(catalogTracks.map((track) => [track.id, track]))
      const restored = loadPlayerSnapshot(browserStorage(), optionsRef.current)
      const currentIsValid = state.track?.id && valid.has(state.track.id)
      const track = currentIsValid ? { ...state.track, ...valid.get(state.track.id) } : (restored?.track || catalogTracks[0] || idleTrack)
      const queue = currentIsValid
        ? state.queue.filter((item) => valid.has(item.id)).map((item) => ({ ...item, ...valid.get(item.id) }))
        : (restored?.queue?.length ? restored.queue : catalogTracks)
      const nextQueue = track.id && !queue.some((item) => item.id === track.id) ? [track, ...queue] : queue
      const resumePlaying = resume && state.generation === 0 && restored?.track.id === resume.trackId &&
        track.id === resume.trackId && valid.has(track.id)
      const elapsed = currentIsValid ? state.elapsed : (restored?.elapsed ?? 0)
      commit({ ...state, track, queue: nextQueue, albumScope: currentIsValid ? state.albumScope : null,
        defaultQueue: currentIsValid ? state.defaultQueue : (restored?.defaultQueue ?? true),
        currentOccurrenceId: currentIsValid ? state.currentOccurrenceId : restored?.currentOccurrenceId,
        playlistId: currentIsValid ? state.playlistId : (restored?.playlistId ?? null),
        // 054-FR-009: a Play Next choice is part of the queue and survives F5; shuffle and repeat do not (043).
        pinnedNextIds: currentIsValid ? state.pinnedNextIds : (restored?.pinnedNextIds ?? []),
        elapsed: resumePlaying && Math.floor(resume.elapsed) === elapsed ? Number(resume.elapsed) : elapsed,
        isPlaying: Boolean(resumePlaying || (currentIsValid && state.isPlaying)) }, { skipUnavailable: !resumePlaying, keepDefault: true })
    },

    // ---------- Hàng chờ (Group 050) ----------
    // Trả về 'added' | 'playing' | 'duplicate' | 'full'.
    addToQueue(track) {
      const state = stateRef.current
      if (track.id === state.track.id) return 'playing'
      const { added, overflow } = actions.addManyToQueue([track])
      return added ? 'added' : overflow ? 'full' : 'duplicate'
    },

    // Trả về { added, skipped, overflow }.
    addManyToQueue(items) {
      const state = stateRef.current
      const { queue, ...result } = addTracks(visibleQueue(state), state.track.id, items)
      if (result.added) {
        const addedIds = new Set(queue.slice(-result.added).map(item => item.id))
        const played = state.queue.slice(0, Math.max(0, activeIndex(state))).filter(item => !addedIds.has(item.id))
        commit({ ...state, queue: [...played, ...queue] })
      }
      return result
    },

    // Trả về 'queued' | 'playing' | 'full'.
    playNext(track) {
      const state = stateRef.current
      if (track.id === state.track.id) return 'playing'
      const existing = upcomingOf(state).find(item => item.id === track.id)
      if (!existing && !freeSlots(visibleQueue(state), state.track.id)) return 'full'
      const rest = existing ? state.queue.filter(item => item !== existing) : state.queue.filter(item => item.id !== track.id)
      rest.splice(activeIndex({ ...state, queue: rest }) + 1, 0, existing ?? track)
      commit({ ...state, queue: rest, pinnedNextIds: [track.id, ...state.pinnedNextIds.filter((id) => id !== track.id)] })
      return 'queued'
    },

    // 054-FR-008: the server is asked first and the queue changes only after it confirms the song.
    // Resolves to the result of playNext, 'unavailable', 'unconfirmed' when no answer came in time, or 'dropped'.
    playNextVerified(track) {
      if (track.id === stateRef.current.track.id) return Promise.resolve('playing')
      const answer = checkNext(track)
      const wish = { id: track.id }
      pendingNext.add(wish)
      const turn = lastPlayNext.then(() => answer).then((result) => {
        if (!pendingNext.delete(wish)) return 'dropped'
        return result === 'available' ? actions.playNext(track) : result
      })
      lastPlayNext = turn.catch(() => {}) // one failed choice does not hold up the next
      return turn
    },

    removeFromQueue(trackId) {
      const state = stateRef.current
      dropPendingNext((id) => id === trackId)
      const next = removeTrack(state.queue, state.track.id, state.pinnedNextIds, trackId)
      if (next) commit({ ...state, ...next })
    },

    // Đưa một bài tiếp theo tới vị trí `toIndex` trong phần "tiếp theo" (kéo thả và nút lên/xuống).
    moveQueueTrack(entryId, toIndex) {
      const state = stateRef.current
      const upcoming = upcomingOf(state)
      const occurrenceIndex = upcoming.findIndex(item => item.occurrenceId === entryId)
      const fromIndex = occurrenceIndex >= 0 ? occurrenceIndex : upcoming.findIndex(item => item.id === entryId)
      if (fromIndex < 0 || !Number.isInteger(toIndex) || toIndex < 0 || toIndex >= upcoming.length || fromIndex === toIndex) return false
      const [moved] = upcoming.splice(fromIndex, 1)
      upcoming.splice(toIndex, 0, moved)
      return actions.replaceUpcoming(state.queueRevision, upcoming)
    },

    // from/to là vị trí trong phần "tiếp theo" (không tính bài đang phát).
    moveInQueue(from, to) {
      const entry = upcomingOf(stateRef.current)[from]
      return entry ? actions.moveQueueTrack(entry.occurrenceId ?? entry.id, to) : false
    },

    // UC-040-006 EF-02: at sign-out the current public song stays and the songs of the listener's own lists
    // (`listIds`) leave; public songs that were waiting may stay.
    leaveCollection(listIds) {
      const state = stateRef.current
      dropPendingNext()
      const [current, ...upcoming] = visibleQueue(state)
      const queue = [current && { ...current, listId: null }, ...upcoming.filter((entry) => !listIds.includes(entry.listId))].filter(Boolean)
      commit({ ...state, playlistId: null, queue, pinnedNextIds: state.pinnedNextIds.filter((id) => queue.some((entry) => entry.id === id)) })
    },

    clearUpcoming() {
      const state = stateRef.current
      actions.replaceUpcoming(state.queueRevision, [], { clear: true })
    },

    playFromQueue(trackId) {
      const state = stateRef.current
      const track = state.queue.find(item => item.occurrenceId === trackId) ?? state.queue.find(item => item.id === trackId)
      if (!track) return undefined
      // UC-040-001 EF-01: a song that was withdrawn meanwhile is refused and the current one plays on.
      const mine = checking = ++choice
      return verifyStart(track).then((allowed) => {
        if (checking === mine) checking = null
        if (mine !== choice) return false
        if (!allowed) { onUnavailable(track); return false }
        const current = stateRef.current
        const target = current.queue.find(item => item.occurrenceId === track.occurrenceId)
        if (!target) return false
        commit(startTrack(current, target, { isPlaying: true }), { eligibilityChecked: true })
        return true
      })
    },

    // `clear` marks "remove everything", which also drops the Play Next choices still being checked. Taking out
    // single songs drops only the choices of those songs, also when nothing is left waiting.
    replaceUpcoming(expectedRevision, upcoming, { pinId, clear = false } = {}) {
      const state = stateRef.current
      const index = activeIndex(state)
      if (expectedRevision !== state.queueRevision || upcoming.length + Number(index >= 0) > MAX_QUEUE_ITEMS) return false
      const head = state.queue.slice(0, index + 1)
      const queue = [...head, ...upcoming]
      if (new Set(queue.map(item => item.occurrenceId)).size !== queue.length) return false
      dropPendingNext((id) => clear || (upcomingOf(state).some(item => item.id === id) && !upcoming.some(item => item.id === id)))
      const pins = state.pinnedNextIds.filter(id => id !== pinId && upcoming.some(item => item.id === id))
      commit({ ...state, queue, pinnedNextIds: pinId ? [pinId, ...pins] : pins })
      return true
    },

    removeUpcomingOccurrence(occurrenceId) {
      const state = stateRef.current
      return actions.replaceUpcoming(state.queueRevision, upcomingOf(state).filter(item => item.occurrenceId !== occurrenceId))
    },

    readAgentPlayer() {
      const state = stateRef.current
      const loaded = Boolean(audio && loadedKeyRef.current === sessionKey(state))
      return {
        track: state.track.id ? state.track : null,
        occurrenceId: state.currentOccurrenceId, upcoming: upcomingOf(state), pinnedNextIds: state.pinnedNextIds,
        generation: state.generation, revision: state.queueRevision, choice,
        status: !state.track.id ? 'idle' : audio?.error && loadedTrackRef.current === state.track.id ? 'error' : !audio ? 'unverified' :
          loaded && !audio.paused && audio.readyState >= 2 && audio.currentSrc === audio.src ? 'playing' :
            audio.paused && !state.isPlaying ? 'paused' : 'unverified',
        elapsed: loaded ? audio.currentTime : state.elapsed,
        volume: audio ? Math.round(audio.volume * 100) : null,
        muted: audio?.muted,
      }
    },
  }

  actions.controlAgentPlayback = async ({ expectedGeneration, expectedChoice = choice, action, track, occurrenceId, preserve = true, collection, playlistId = null, assertSession }) => {
    const state = stateRef.current
    // A song chosen in the queue panel after this command was given is newer, even while it is being checked.
    if (!audio || state.generation !== expectedGeneration || (checking === choice && choice > expectedChoice)) return { stale: true }
    const before = actions.readAgentPlayer()
    const previousListen = { ...listenRef.current }
    if (action === 'pause' || action === 'resume') {
      if (!state.track.id) return { before, after: before, empty: true }
      const playing = action === 'resume'
      const next = playing && state.elapsed >= durationRef.current - 0.5 && durationRef.current > 0
        ? { ...state, elapsed: 0, playKey: state.playKey + 1, isPlaying: true }
        : { ...state, isPlaying: playing }
      choice += 1
      if (before.status === (playing ? 'playing' : 'paused')) return { before, after: before }
      const pending = commit(next, { forceMedia: true, skipUnavailable: false })
      const generation = stateRef.current.generation
      await waitForMedia(pending, generation, playing)
      const after = actions.readAgentPlayer()
      return { before, after, stale: after.generation !== generation && after.status !== 'error' }
    }
    let next
    if (action === 'play') {
      const target = occurrenceId ? upcomingOf(state).find(item => item.occurrenceId === occurrenceId)
        : upcomingOf(state).find(item => item.id === track?.id) ?? track
      if (!target) return { before, after: before, empty: true }
      const head = state.queue.slice(0, activeIndex(state) + 1)
      const selected = target.occurrenceId ? target : makeOccurrence(target)
      const rest = upcomingOf(state).filter(item => item.occurrenceId !== selected.occurrenceId)
      const queue = preserve ? [...head, selected, ...rest] : [selected, ...(collection || []).filter(item => item.id !== selected.id)]
      next = startTrack(state, selected, { isPlaying: true, queue, playlistId })
    } else {
      if (!state.track.id) return { before, after: before, empty: true }
      const target = action === 'previous' && state.elapsed > 3 ? state.track
        : pickAdjacentTrack(state, action === 'previous' ? -1 : 1, optionsRef.current)
      if (!target) return { before, after: before, empty: true }
      next = startTrack(state, target, { isPlaying: state.isPlaying })
    }
    choice += 1
    const pending = commit(next, { skipUnavailable: false })
    const applied = stateRef.current
    await waitForMedia(pending, applied.generation, next.isPlaying)
    assertSession?.()
    let after = actions.readAgentPlayer()
    if (after.generation !== applied.generation) return { before, after, stale: true }
    if (after.track?.id === next.track.id && after.status === (next.isPlaying ? 'playing' : 'paused')) {
      return { before, after, targetId: next.track.id }
    }
    const latest = stateRef.current
    const revertQueue = latest.queueRevision === applied.queueRevision
    const restored = commit({ ...state, ...(revertQueue ? {} : { queue: latest.queue, pinnedNextIds: latest.pinnedNextIds }),
      elapsed: before.elapsed }, { forceMedia: true, skipUnavailable: false, keepDefault: revertQueue })
    if (before.track && previousListen.key === sessionKey(state)) {
      listenRef.current = { ...previousListen, last: before.elapsed }
      setListen({ seconds: previousListen.reported, counted: previousListen.counted })
    }
    await waitForMedia(restored, stateRef.current.generation, state.isPlaying)
    after = actions.readAgentPlayer()
    return { before, after, targetId: next.track.id, failed: true }
  }

  function waitForMedia(pending, generation, playing) {
    if (!playing) return Promise.resolve()
    const settled = () => stateRef.current.generation !== generation ||
      !stateRef.current.isPlaying || actions.readAgentPlayer().status !== 'unverified'
    if (settled()) return Promise.resolve()
    const events = ['playing', 'canplay', 'seeked', 'timeupdate', 'error']
    let timer
    let observe
    const observation = new Promise(resolve => {
      observe = () => { if (settled()) resolve() }
      events.forEach(event => audio.addEventListener(event, observe))
      if (pending) void pending.then(observe)
      timer = setTimeout(resolve, 5000)
      observe()
    })
    return observation.finally(() => {
      clearTimeout(timer)
      events.forEach(event => audio.removeEventListener(event, observe))
    })
  }

  // Each of these is a newer wish than a queue choice still being checked, unless it changed nothing.
  for (const name of ['togglePlayback', 'retry', 'playFrom', 'nextTrack', 'skipTrack', 'previousTrack', 'playTrack', 'playCollection', 'playAlbum', 'playAlbumFrom']) {
    const run = actions[name]
    actions[name] = (...args) => {
      const before = stateRef.current
      const result = run(...args)
      if (stateRef.current !== before) choice += 1
      return result
    }
  }

  // ---------- Sự kiện của phần tử <audio> ----------
  const handlers = {
    timeupdate() {
      if (pendingSeekRef.current !== null) return // đang chờ tua tới vị trí khôi phục, bỏ qua mốc 0 tạm thời
      const time = audio.currentTime
      const session = listenRef.current
      if (session.key === loadedKeyRef.current) {
        // Chỉ cộng thời gian phát liên tục: tua tới không được tính, tạm dừng giữ nguyên số đã nghe.
        const delta = time - session.last
        if (!audio.seeking && delta > 0 && delta < 2) session.seconds += delta
        session.last = time
        const counted = session.counted || session.seconds >= playThresholdSeconds(durationRef.current)
        if (counted !== session.counted || Math.floor(session.seconds) !== session.reported) {
          session.counted = counted
          session.reported = Math.floor(session.seconds)
          setListen({ seconds: session.reported, counted })
        }
      }
      const current = stateRef.current
      if (loadedKeyRef.current === sessionKey(current) && Math.floor(time) !== Math.floor(current.elapsed)) {
        stateRef.current = { ...current, elapsed: time }
        setState(stateRef.current)
      }
    },
    durationchange() {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setMediaDuration({ trackId: loadedTrackRef.current, seconds: audio.duration })
    },
    loadedmetadata() {
      handlers.durationchange()
      if (pendingSeekRef.current === null) return
      const target = Math.min(pendingSeekRef.current, Math.max(0, audio.duration - 0.5))
      pendingSeekRef.current = null
      listenRef.current.last = target
      audio.currentTime = target
    },
    waiting: () => setStatus('buffering'),
    seeking() {
      listenRef.current.last = audio.currentTime
      // A failed load can leave `seeking` true: the error message must stay.
      window.setTimeout(() => { if (audio.seeking && !audio.error) setStatus('buffering') }, 150)
    },
    seeked() {
      seekOrigin = null
      setStatus((status) => (status === 'buffering' ? 'ready' : status))
    },
    canplay: () => setStatus((status) => (status === 'error' ? status : 'ready')),
    playing() {
      setStatus('ready')
      const current = stateRef.current
      if (current.albumScope && loadedKeyRef.current === sessionKey(current)) stateRef.current = { ...current, albumScope: null }
    },
    ended() {
      const state = stateRef.current
      // 043-FR-009: lặp một bài được ưu tiên hơn ngẫu nhiên khi bài kết thúc.
      if (state.repeatMode === 'one') return commit({ ...state, elapsed: 0, isPlaying: true, playKey: state.playKey + 1 })
      const next = pickAdjacentTrack(state, 1, optionsRef.current)
      return next ? commit(startTrack(state, next, { isPlaying: true })) : stopAtEnd(state)
    },
    error() {
      if (!audio.error || !audio.getAttribute('src') || loadedKeyRef.current !== sessionKey(stateRef.current)) return
      loadedKeyRef.current = null
      setError(ERROR_MESSAGES[audio.error?.code] ?? ERROR_MESSAGES[4])
      setStatus('error')
      // The position asked for never loaded: show, and retry from, the one before the seek.
      const elapsed = seekOrigin ?? stateRef.current.elapsed
      seekOrigin = null
      if (stateRef.current.isPlaying || elapsed !== stateRef.current.elapsed) {
        stateRef.current = { ...stateRef.current, isPlaying: false, elapsed }
        setState(stateRef.current)
      }
    },
    // Đồng bộ khi trình duyệt/hệ điều hành tự tạm dừng hoặc phát (tai nghe, phím media...).
    pause() {
      if (audio.ended || performance.now() < ignorePauseUntilRef.current) return
      if (!stateRef.current.isPlaying) return
      choice += 1
      commit({ ...stateRef.current, isPlaying: false })
    },
    play() {
      const current = stateRef.current
      if (!current.isPlaying && loadedKeyRef.current === sessionKey(current)) commit({ ...current, isPlaying: true })
    },
  }

  return { audio, actions, handlers }
}

export default function useAudioPlayer({ findTrack, isPlayable, catalogTracks = [], catalogReady = true, onUnavailable } = {}) {
  const notifyUnavailable = useRef(onUnavailable)
  notifyUnavailable.current = onUnavailable
  const options = { findTrack: findTrack ?? defaultFindTrack, isPlayable: isPlayable ?? (() => true), catalogTracks }
  const [state, setState] = useState(() => initialState(options))
  const [status, setStatus] = useState('idle') // idle | loading | buffering | ready | error
  const [error, setError] = useState(null)
  const [listen, setListen] = useState({ seconds: 0, counted: false })
  const [mediaDuration, setMediaDuration] = useState({ trackId: null, seconds: 0 })
  const [savedSound] = useState(loadVolume)
  const [volume, setVolumeState] = useState(savedSound.volume)
  const [muted, setMuted] = useState(savedSound.muted)

  const duration = mediaDuration.trackId === state.track.id ? mediaDuration.seconds : getDurationSeconds(state.track.duration)

  const refs = {
    stateRef: useRef(state),
    optionsRef: useRef(options),
    durationRef: useRef(duration),
    listenRef: useRef({ key: sessionKey(state), seconds: 0, reported: 0, last: state.elapsed, counted: false }),
    loadedKeyRef: useRef(null),
    loadedTrackRef: useRef(null),
    pendingSeekRef: useRef(null),
    ignorePauseUntilRef: useRef(0),
  }
  refs.optionsRef.current = options
  refs.durationRef.current = duration

  const [engine] = useState(() => createEngine({ refs, setState, setStatus, setError, setListen, setMediaDuration, onUnavailable: (track) => notifyUnavailable.current?.(track) }))
  const { audio, actions, handlers } = engine

  const firstCatalog = useRef(true)
  useEffect(() => {
    if (!catalogReady) return
    const resume = firstCatalog.current ? takeReloadIntent() : null
    firstCatalog.current = false
    actions.setCatalog(catalogTracks, resume)
  }, [catalogTracks, catalogReady])

  useEffect(() => {
    if (!audio) return undefined
    Object.entries(handlers).forEach(([event, handler]) => audio.addEventListener(event, handler))
    return () => {
      Object.entries(handlers).forEach(([event, handler]) => audio.removeEventListener(event, handler))
      audio.pause()
    }
  }, [audio, handlers])

  // 042-FR-006..010: âm lượng 0–100, tắt tiếng giữ nguyên mức cũ, giữ qua các bài và sau F5.
  useEffect(() => {
    if (!audio) return
    audio.volume = volume / 100
    audio.muted = muted
    saveVolume(volume, muted)
  }, [audio, volume, muted])

  // 045-FR-012: lưu bài, hàng chờ và vị trí (làm tròn 5 giây) để khôi phục sau khi tải lại trang.
  const elapsedBucket = Math.floor(state.elapsed / 5)
  useEffect(() => {
    if (!catalogReady) return
    savePlayerSnapshot(browserStorage(), refs.stateRef.current)
  }, [catalogReady, state.track, state.queue, state.playlistId, state.pinnedNextIds, state.defaultQueue, elapsedBucket])

  useEffect(() => {
    if (!catalogReady) return undefined
    const save = () => {
      const current = refs.stateRef.current
      const loaded = audio && refs.loadedKeyRef.current === sessionKey(current) && refs.pendingSeekRef.current === null
      const snapshot = loaded ? { ...current, elapsed: audio.currentTime } : current
      savePlayerSnapshot(browserStorage(), snapshot)
      saveReloadIntent(snapshot, audio)
    }
    window.addEventListener('pagehide', save)
    return () => window.removeEventListener('pagehide', save)
  }, [catalogReady])

  // Phím media và điều khiển trên màn hình khóa của hệ điều hành.
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaSession || typeof window.MediaMetadata !== 'function') return
    const { track } = state
    if (!track?.id) { navigator.mediaSession.metadata = null; return }
    navigator.mediaSession.metadata = new window.MediaMetadata({
      title: track.title, artist: track.artist, album: track.album ?? '',
      artwork: track.artwork ? [{ src: track.artwork }] : [],
    })
  }, [state.track])

  useEffect(() => {
    if (typeof navigator !== 'undefined' && navigator.mediaSession) navigator.mediaSession.playbackState = state.isPlaying ? 'playing' : 'paused'
  }, [state.isPlaying])

  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaSession) return undefined
    const session = navigator.mediaSession
    const bindings = {
      play: () => { if (!refs.stateRef.current.isPlaying) actions.togglePlayback() },
      pause: () => { if (refs.stateRef.current.isPlaying) actions.togglePlayback() },
      previoustrack: actions.previousTrack,
      nexttrack: actions.nextTrack,
      seekto: (details) => actions.seek(details.seekTime),
    }
    Object.entries(bindings).forEach(([action, handler]) => { try { session.setActionHandler(action, handler) } catch { /* không hỗ trợ */ } })
    return () => Object.keys(bindings).forEach((action) => { try { session.setActionHandler(action, null) } catch { /* không hỗ trợ */ } })
  }, [actions])

  const upcoming = useMemo(() => upcomingOf(state), [state])

  // Lời bài hát đồng bộ: state.elapsed chỉ đổi mỗi giây (tránh render lại cả trình phát), nên giao
  // diện cần độ chính xác cao hơn đọc thẳng vị trí của phần tử <audio>. Khi âm thanh của bài hiện tại
  // chưa được nạp (hoặc còn chờ tua tới vị trí khôi phục) thì dùng vị trí trong state.
  const readPosition = useCallback(() => {
    const current = refs.stateRef.current
    const loaded = audio && refs.loadedKeyRef.current === sessionKey(current) && refs.pendingSeekRef.current === null
    if (!loaded || !Number.isFinite(audio.currentTime)) return current.elapsed
    // Bắt đầu phát từ lúc đang dừng (ví dụ chạm một dòng lời) phải chờ kiểm tra quyền phát rồi mới
    // tua; trong lúc đó vị trí mới chỉ có trong state. Khi dừng bình thường hai giá trị lệch dưới 1 giây.
    if (audio.paused && Math.abs(audio.currentTime - current.elapsed) >= 1) return current.elapsed
    return audio.currentTime
  }, [audio])

  // Báo ngay khi vị trí phát nhảy (tua, nạp bài mới) để giao diện cập nhật không cần chờ khung hình kế tiếp.
  const subscribePosition = useCallback((listener) => {
    if (!audio) return () => {}
    const events = ['seeking', 'seeked', 'loadedmetadata', 'emptied']
    events.forEach((event) => audio.addEventListener(event, listener))
    return () => events.forEach((event) => audio.removeEventListener(event, listener))
  }, [audio])

  const setVolume = (value) => {
    const next = clampVolume(value)
    if (audio) {
      audio.volume = next / 100
      audio.muted = false
    }
    setVolumeState(next)
    setMuted(false) // 042-FR-009: kéo thanh âm lượng thì bỏ tắt tiếng
  }

  const queueSources = useMemo(() => [...new Set(state.queue.map((entry) => entry.listId).filter(Boolean))], [state.queue])

  return {
    ...state,
    queueSources,
    duration,
    status,
    error,
    isBuffering: status === 'buffering' || (state.isPlaying && status === 'loading'),
    listened: listen.seconds,
    playCounted: listen.counted,
    upcoming,
    volume,
    setVolume,
    muted,
    setMuted,
    readPosition,
    subscribePosition,
    ...actions,
  }
}
