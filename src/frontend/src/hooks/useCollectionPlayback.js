import { useStore } from '../context/AppStore.jsx'
import { usePlayer } from '../context/PlayerContext.jsx'
import { selectAlbumTracks } from '../utils/homeSections.js'

// Play an album or playlist card from the "see all" pages the same way the Home sections do.
export default function useCollectionPlayback() {
  const store = useStore()
  const player = usePlayer()
  const { findTrack, isPlayable } = store

  const playAlbum = (album) => {
    const tracks = selectAlbumTracks(album, { findTrack, isPlayable })
    if (!tracks.length) { store.toast(`Album “${album.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playAlbum(tracks)
  }
  const playPlaylist = (playlist) => {
    const tracks = selectAlbumTracks(playlist, { findTrack, isPlayable })
    if (!tracks.length) { store.toast(`Playlist “${playlist.title}” chưa có bài nào phát được.`, 'error'); return }
    player.playCollection(tracks, { playlistId: playlist.id })
  }
  const playCatalogMix = (playlist) => player.playCollection(playlist.songs || [])

  return { playAlbum, playPlaylist, playCatalogMix }
}
