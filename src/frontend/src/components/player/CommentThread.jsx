import { useEffect, useRef, useState } from 'react'
import { CornerDownRight, Loader2, RotateCw, Send, Trash2, X } from '../icons/index.jsx'
import { Link, loginPath } from '../../utils/navigation.jsx'
import { MAX_COMMENT_LENGTH } from '../../services/commentApi.js'
import { MAYBE_STORED } from '../../hooks/useTrackComments.js'
import { formatRelativeTime } from '../../utils/relativeTime.js'

const COUNTER_FROM = MAX_COMMENT_LENGTH - 50
// Replies shown under a comment before "Xem thêm phản hồi".
export const REPLY_PREVIEW_COUNT = 2

// The limit counts characters, as the server does. `maxLength` would count an emoji twice.
export const limitText = (value) => [...value].slice(0, MAX_COMMENT_LENGTH).join('')

export const initialOf = (name) => ([...String(name ?? '').trim()][0] ?? '?').toUpperCase()

// Profile picture, or the first letter of the name when there is none or it fails to load.
export function CommentAvatar({ url, name, small = false }) {
  const [failedSource, setFailedSource] = useState(null)
  const size = small ? 'h-6 w-6 text-[10px]' : 'h-7 w-7 text-[11px]'
  if (url && failedSource !== url) {
    return <img src={url} alt="" referrerPolicy="no-referrer" onError={() => setFailedSource(url)} className={`${size} shrink-0 rounded-full object-cover`} />
  }
  return <span aria-hidden="true" className={`grid ${size} shrink-0 place-items-center rounded-full bg-white/15 font-bold`}>{initialOf(name)}</span>
}

function CommentItem({ comment, small = false, onReply, onDelete, deletingId, now }) {
  if (comment.deleted) {
    // The comment was deleted after people replied: it keeps its place, without author or text.
    return (
      <div className="flex gap-2.5">
        <span aria-hidden="true" className={`${small ? 'h-6 w-6' : 'h-7 w-7'} shrink-0 rounded-full border border-dashed border-white/20`} />
        <p className="min-w-0 flex-1 self-center text-[12px] italic text-white/45">Bình luận đã bị xóa</p>
      </div>
    )
  }
  return (
    <div className="group flex gap-2.5">
      <CommentAvatar url={comment.avatarUrl} name={comment.author} small={small} />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] text-white/60"><span className="font-semibold text-white/90">{comment.author}</span> · <time dateTime={comment.createdAt}>{formatRelativeTime(comment.createdAt, now)}</time></p>
        <p className="mt-0.5 text-[13px] leading-5 text-white/85 [overflow-wrap:anywhere]">{comment.text}</p>
        {onReply && (
          <button type="button" onClick={onReply} aria-label={`Trả lời ${comment.author}`} className="mt-0.5 text-[11px] font-semibold text-white/50 transition hover:text-white">
            Trả lời
          </button>
        )}
      </div>
      {comment.canDelete && (
        <button
          type="button"
          onClick={() => onDelete(comment.id)}
          disabled={deletingId === comment.id}
          aria-label="Xóa bình luận"
          className="self-start rounded p-1 text-white/40 transition hover:text-rose-200 disabled:opacity-50 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-visible:opacity-100"
        >
          {deletingId === comment.id ? <Loader2 size={13} className="animate-spin" /> : <Trash2 size={13} />}
        </button>
      )}
    </div>
  )
}

// Feature 046: comment list and input of the full player. It receives the comments and the
// actions from TrackComments, so it renders the same way for backend and prototype comments.
// Comments are top-level threads with one level of `replies`; `onSubmit(text, { parentId })`
// posts a reply when `parentId` is set. A thread has `replyCount` replies, of which the first
// ones are loaded; `onLoadReplies(threadId)` reads the next page of a thread.
export default function CommentThread({
  title,
  comments,
  status = 'ready',
  error = null,
  onRetry,
  signedIn,
  viewerId = null,
  canPost,
  posting = false,
  deletingId = null,
  onSubmit,
  onDelete,
  onNavigateAway,
  onLoadReplies = null,
  loadingRepliesId = null,
  onLoadOlder = null,
  loadingOlder = false,
  now = Date.now(),
  // Initial UI state, used by server-rendered tests: thread ids shown with all replies, and the reply target.
  initialExpanded = [],
  initialReplyTo = null,
}) {
  const [text, setText] = useState('')
  const [postError, setPostError] = useState(null)
  const [replyTo, setReplyTo] = useState(initialReplyTo) // { parentId, author }
  const [expanded, setExpanded] = useState(() => new Set(initialExpanded))
  const inputRef = useRef(null)
  const latestText = useRef(text)
  latestText.current = text
  // The draft survives an expired session for the listener who wrote it, never for someone else
  // who signs in on the same browser.
  const [draftOwner, setDraftOwner] = useState(null)
  useEffect(() => {
    if (!viewerId || viewerId === draftOwner) return
    if (draftOwner) { setText(''); setReplyTo(null); setPostError(null) }
    setDraftOwner(viewerId)
  }, [viewerId, draftOwner])
  const length = [...text].length
  // The thread being answered may have been deleted meanwhile.
  const activeReply = replyTo && comments.some((comment) => comment.id === replyTo.parentId) ? replyTo : null

  const setThreadExpanded = (threadId, open) => setExpanded((previous) => {
    const next = new Set(previous)
    if (open) next.add(threadId)
    else next.delete(threadId)
    return next
  })

  // Answering a reply joins the thread of its top-level comment and mentions the reply's author.
  const startReply = (thread, target) => {
    setReplyTo({ parentId: thread.id, author: target.author })
    setPostError(null)
    if (target.id !== thread.id) {
      const mention = `@${target.author} `
      setText((previous) => (previous.startsWith(mention) ? previous : `${mention}${previous}`))
    }
    inputRef.current?.focus()
  }

  const cancelReply = () => {
    setReplyTo(null)
    inputRef.current?.focus()
  }

  const submit = async (event) => {
    event.preventDefault()
    const value = text.trim()
    if (!value || posting) return
    setPostError(null)
    const target = activeReply
    const failure = await onSubmit(value, target ? { parentId: target.parentId } : undefined)
    if (failure) {
      setPostError(failure) // FR-013: the text stays in the input.
      if (target && failure === MAYBE_STORED) setThreadExpanded(target.parentId, true) // show the reply it is about
      return
    }
    if (target) setThreadExpanded(target.parentId, true) // the new reply is the last one of the thread
    // What was typed while the comment was on its way stays, with the comment it answers.
    if (latestText.current.trim() !== value) return
    setText('')
    setReplyTo((current) => (current === target ? null : current))
  }

  return (
    <div className="now-playing-comments mb-6 flex max-h-[340px] min-h-[220px] flex-col rounded-2xl border border-white/10 bg-black/15 p-3 lg:mb-8">
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-1 scrollbar-thin" aria-label={`Bình luận về ${title}`} aria-busy={status === 'loading' || undefined}>
        {status === 'loading' && comments.length === 0 && (
          <p role="status" className="flex items-center justify-center gap-2 py-8 text-xs text-white/60"><Loader2 size={14} className="animate-spin" aria-hidden="true" /> Đang tải bình luận…</p>
        )}
        {status === 'error' && (
          <div role="alert" className="py-6 text-center text-xs text-white/70">
            <p>{error || 'Không tải được bình luận.'}</p>
            {onRetry && <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 font-semibold text-white transition hover:bg-white/25"><RotateCw size={12} aria-hidden="true" /> Thử lại</button>}
          </div>
        )}
        {status === 'ready' && comments.length === 0 && <p className="py-8 text-center text-xs text-white/50">Chưa có bình luận nào. Hãy là người đầu tiên chia sẻ cảm nhận!</p>}
        {status !== 'error' && comments.map((comment) => {
          const replies = comment.replies ?? []
          const open = expanded.has(comment.id)
          const shown = open ? replies : replies.slice(0, REPLY_PREVIEW_COUNT)
          // Replies not loaded yet are read from the server when the thread is opened further.
          const unloaded = onLoadReplies && !comment.repliesComplete ? Math.max((comment.replyCount ?? 0) - replies.length, 0) : 0
          const hidden = replies.length - shown.length + unloaded
          const loadingReplies = loadingRepliesId === comment.id
          const showMore = () => {
            setThreadExpanded(comment.id, true)
            if (unloaded > 0 && !loadingReplies) onLoadReplies(comment.id)
          }
          return (
            <div key={comment.id}>
              <CommentItem
                comment={comment}
                onReply={canPost && !comment.deleted ? () => startReply(comment, comment) : null}
                onDelete={onDelete}
                deletingId={deletingId}
                now={now}
              />
              {(replies.length > 0 || hidden > 0) && (
                <div className="ml-[38px] mt-2 space-y-2.5 border-l border-white/10 pl-3" aria-label={comment.deleted ? 'Phản hồi bình luận đã bị xóa' : `Phản hồi bình luận của ${comment.author}`}>
                  {shown.map((reply) => (
                    <CommentItem
                      key={reply.id}
                      comment={reply}
                      small
                      onReply={canPost ? () => startReply(comment, reply) : null}
                      onDelete={onDelete}
                      deletingId={deletingId}
                      now={now}
                    />
                  ))}
                  {hidden > 0 && (
                    <button type="button" onClick={showMore} disabled={loadingReplies} aria-busy={loadingReplies || undefined} className="flex items-center gap-1 text-[11px] font-semibold text-white/60 transition hover:text-white disabled:opacity-60">
                      {loadingReplies
                        ? <><Loader2 size={12} className="animate-spin" aria-hidden="true" /> Đang tải phản hồi…</>
                        : <><CornerDownRight size={12} aria-hidden="true" /> Xem thêm phản hồi ({hidden})</>}
                    </button>
                  )}
                  {open && replies.length > REPLY_PREVIEW_COUNT && (
                    <button type="button" onClick={() => setThreadExpanded(comment.id, false)} className="text-[11px] font-semibold text-white/50 transition hover:text-white">
                      Ẩn bớt phản hồi
                    </button>
                  )}
                </div>
              )}
            </div>
          )
        })}
        {status === 'ready' && onLoadOlder && (
          <button type="button" onClick={onLoadOlder} disabled={loadingOlder} aria-busy={loadingOlder || undefined} className="mx-auto flex items-center gap-1 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/70 transition hover:text-white disabled:opacity-60">
            {loadingOlder ? <><Loader2 size={12} className="animate-spin" aria-hidden="true" /> Đang tải bình luận…</> : 'Xem bình luận cũ hơn'}
          </button>
        )}
      </div>
      {canPost ? (
        <form onSubmit={submit} className="mt-3">
          {activeReply && (
            <div className="mb-1.5 flex items-center justify-between gap-2 px-1 text-[11px] text-white/60" aria-live="polite">
              <span className="min-w-0 truncate">Đang trả lời <span className="font-semibold text-white/90">{activeReply.author}</span></span>
              <button type="button" onClick={cancelReply} aria-label="Hủy trả lời" className="rounded p-0.5 text-white/50 transition hover:text-white"><X size={12} /></button>
            </div>
          )}
          <div className="flex items-center gap-2 rounded-xl bg-white/10 p-1.5 pl-3">
            <input
              ref={inputRef}
              value={text}
              onChange={(event) => { setText(limitText(event.target.value)); if (postError) setPostError(null) }}
              onKeyDown={(event) => { if (event.key === 'Escape' && activeReply) { event.preventDefault(); setReplyTo(null) } }}
              placeholder={activeReply ? `Trả lời ${activeReply.author}…` : 'Viết bình luận…'}
              aria-label={activeReply ? `Trả lời ${activeReply.author}` : 'Viết bình luận'}
              aria-invalid={postError ? true : undefined}
              aria-describedby={postError ? 'comment-post-error' : undefined}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-white outline-none placeholder:text-white/40"
            />
            {length >= COUNTER_FROM && <span className="shrink-0 text-[10px] tabular-nums text-white/50" aria-live="polite">{length}/{MAX_COMMENT_LENGTH}</span>}
            <button type="submit" disabled={!text.trim() || posting} aria-label={activeReply ? 'Gửi phản hồi' : 'Gửi bình luận'} className="grid h-8 w-8 place-items-center rounded-lg bg-white text-zinc-900 transition disabled:bg-white/20 disabled:text-white/40">
              {posting ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
            </button>
          </div>
          {postError && <p id="comment-post-error" role="alert" className="mt-1.5 px-1 text-[11px] text-rose-200">{postError}</p>}
        </form>
      ) : (
        <p className="mt-3 text-center text-xs text-white/60">
          <Link to={loginPath()} onClick={onNavigateAway} className="font-semibold text-white underline underline-offset-4">Đăng nhập</Link>
          {signedIn ? ' bằng tài khoản AuraTune để bình luận.' : ' để bình luận.'}
        </p>
      )}
    </div>
  )
}
