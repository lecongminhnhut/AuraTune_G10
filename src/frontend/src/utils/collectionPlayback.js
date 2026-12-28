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

  const playAlbum = (collectionTracks, albumTracks = collectionTracks, { openPlayer = false } = {}) => {
    const playable = collectionTracks.filter((track) => isPlayable(track.id))
    const count = player.playAlbum(playable, albumTracks)
    if (!count) {
      toast('Album chưa có bài hát phát được.', 'error')
      return 0
    }
    // 051-FR-013, UC-020-005 AF-04: say how many songs of a long album fit in the queue.
    if (count < playable.length) toast(`Danh sách chờ giữ tối đa ${maxQueueItems} bài, nên chỉ ${count} bài đầu của album được đưa vào.`)
    if (openPlayer) openFullScreen()
    return count
  }

  const playPlaylist = (playlist, { shuffle = false, openPlayer = false } = {}) => {
    if (player.playlistId === playlist.id && !shuffle) {
      if (!player.isPlaying) player.togglePlayback()
      if (openPlayer) openFullScreen()
      return
    }
    playCollection(getPlaylistTracks(playlist), { playlistId: playlist.id, shuffle, openPlayer })
  }

  return { playCollection, playAlbum, playPlaylist }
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
