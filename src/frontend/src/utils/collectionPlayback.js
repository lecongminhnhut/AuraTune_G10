import { selectAlbumTracks } from './homeSections.js'

// Play, Shuffle and card play buttons of playlists and albums start the music in the bottom player
// and keep the listener on the page they are browsing. The full-screen player opens only when a
// caller asks for it with { openPlayer: true }.

export function createCollectionPlayback({ player, isPlayable, getPlaylistTracks, openFullScreen, toast, maxQueueItems, trimmedMessage }) {
  const playCollection = (collectionTracks, { playlistId = null, shuffle = false, openPlayer = true } = {}) => {
    const playable = collectionTracks.filter((track) => isPlayable(track.id))
    if (!playable.length) { toast('Danh sách này chưa có bài hát nào để phát.', 'error'); return }
    player.playCollection(playable, { playlistId, shuffle })
    if (playable.length > maxQueueItems) toast(trimmedMessage)
    if (openPlayer) openFullScreen()
  }

  // 051-FR-013, UC-020-005 AF-04: say what did not fit: songs of a long album, or songs that were waiting.
  const tellTrimmed = ({ added, dropped }, wanted, which = 'đầu của album') => {
    const trimmed = [added < wanted && `chỉ ${added} bài ${which} được đưa vào`, dropped && `${dropped} bài chờ ở cuối đã được bỏ ra`].filter(Boolean)
    if (trimmed.length) toast(`Danh sách chờ giữ tối đa ${maxQueueItems} bài, nên ${trimmed.join(' và ')}.`)
  }

  const playAlbum = (collectionTracks, albumTracks = collectionTracks, { openPlayer = false } = {}) => {
    const playable = collectionTracks.filter((track) => isPlayable(track.id))
    const result = player.playAlbum(playable, albumTracks)
    if (!result.added) {
      toast('Album chưa có bài hát phát được.', 'error')
      return 0
    }
    tellTrimmed(result, playable.length)
    if (openPlayer) openFullScreen()
    return result.added
  }

  // A song row of an album page: the later playable songs of the album follow it.
  const playSelectedTrack = (track, albumTracks = [], { openPlayer = true } = {}) => {
    if (!track || !isPlayable(track.id)) {
      toast('This track is currently unavailable.', 'error')
      return 0
    }
    const later = albumTracks.slice(albumTracks.findIndex((item) => item.id === track.id) + 1)
      .filter((item) => item.isPlayable !== false && isPlayable(item.id))
    const result = player.playAlbumFrom(track, later, albumTracks)
    tellTrimmed(result, later.length + 1, 'của album, tính từ bài này,')
    if (openPlayer) openFullScreen()
    return result.added
  }

  const playPlaylist = (playlist, { shuffle = false, openPlayer = false } = {}) => {
    if (player.playlistId === playlist.id && !shuffle) {
      if (!player.isPlaying) player.togglePlayback()
      if (openPlayer) openFullScreen()
      return
    }
    playCollection(getPlaylistTracks(playlist), { playlistId: playlist.id, shuffle, openPlayer })
  }

  return { playCollection, playAlbum, playSelectedTrack, playPlaylist }
}

// Play buttons of album and playlist cards on the "see all" pages (/albums/new, /playlists/for-you).
// `player` is the PlayerContext value, whose playAlbum already stays in the bottom player.
export function createCardPlayback({ player, findTrack, isPlayable, toast }) {
  const tracksOf = (item) => selectAlbumTracks(item, { findTrack, isPlayable })

  const playAlbum = (album) => {
    const tracks = tracksOf(album)
    if (!tracks.length) { toast(`Album “${album.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playAlbum(tracks)
  }
  const playPlaylist = (playlist) => {
    const tracks = tracksOf(playlist)
    if (!tracks.length) { toast(`Playlist “${playlist.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playCollection(tracks, { playlistId: playlist.id, openPlayer: false })
  }
  const playCatalogMix = (playlist) => player.playCollection(playlist.songs || [], { openPlayer: false })

  return { playAlbum, playPlaylist, playCatalogMix }
}
