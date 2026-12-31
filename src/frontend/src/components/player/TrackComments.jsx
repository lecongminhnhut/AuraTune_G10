import { useStore } from '../../context/AppStore.jsx'
import { isCatalogSongId } from '../../services/songApi.js'
import useTrackComments from '../../hooks/useTrackComments.js'
import CommentThread from './CommentThread.jsx'

// Feature 046: comments on the song in the full player.
// Catalog songs use the backend; non-catalog items have no comment data source.
export default function TrackComments({ track, onNavigateAway, active = true }) {
  const store = useStore()
  const user = store.currentUser
  const remote = isCatalogSongId(track.id)
  const backendSession = store.state?.session?.source === 'backend'
  const thread = useTrackComments(remote ? String(track.id) : null, { enabled: remote && active, viewerKey: user?.id ?? null })

  const props = remote
    ? {
        comments: thread.comments,
        status: thread.status,
        error: thread.error,
        onRetry: thread.retry,
        canPost: Boolean(user && backendSession),
        posting: thread.posting,
        deletingId: thread.deletingId,
        loadingRepliesId: thread.loadingRepliesId,
        onLoadReplies: async (threadId) => {
          const error = await thread.loadReplies(threadId)
          if (error) store.toast(error, 'error')
        },
        onLoadOlder: thread.hasOlder ? async () => {
          const error = await thread.loadOlder()
          if (error) store.toast(error, 'error')
        } : null,
        loadingOlder: thread.loadingOlder,
        onSubmit: thread.post,
        onDelete: async (commentId) => {
          const error = await thread.remove(commentId)
          if (error) store.toast(error, 'error')
        },
      }
    : { comments: [], status: 'ready', canPost: false }

  return <CommentThread key={track.id} title={track.title} signedIn={Boolean(user)} viewerId={user?.id ?? null} onNavigateAway={onNavigateAway} {...props} />
}
