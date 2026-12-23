import { useStore } from '../context/AppStore.jsx'
import { usePlayer } from '../context/PlayerContext.jsx'
import { createCardPlayback } from '../utils/collectionPlayback.js'

// Play an album or playlist card from the "see all" pages the same way the Home sections do.
export default function useCollectionPlayback() {
  const { findTrack, isPlayable, toast } = useStore()
  return createCardPlayback({ player: usePlayer(), findTrack, isPlayable, toast })
}
