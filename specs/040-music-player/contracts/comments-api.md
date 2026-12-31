# Contract: Song Comments API (Group 040, Feature 046)

Base path: `/api/v1`. The routes follow the team API contract (`docs/analysis-and-design/api-contract.md`): `GET` and `POST /songs/:id/comments`, `GET /comments/:id/replies`, `DELETE /comments/:id`.

Storage: Supabase table `public.song_comments` (`comment_id`, `song_id` → `songs.song_id`, `user_id` → `users.user_id`, `content`, `created_at`), created by `src/database/migrations/009_song_comments.sql`. Replies (`parent_id`, one level, same song) come from `025_song_comment_replies.sql`; soft deletes (`deleted_at`), replies kept when their comment is deleted (`ON DELETE SET NULL (parent_id)`) and the `song_comment_reply_counts` / `song_comment_reply_previews` functions from `026_song_comment_replies_keep_on_delete.sql`. Row-level security is on and `anon`/`authenticated` have no access: only the backend (service role) reads and writes, and it checks the permissions (046-FR-012). There is no in-memory fallback.

Comments belong to Supabase catalog songs, whose ids are numbers. Demo tracks (`t1`…`t10`) keep the prototype comments in the browser.

Errors use the Group 040 envelope `{ "success": false, "error": "<code>", "message": "<Vietnamese text>" }`. A missing or invalid token on a protected route answers 401 with the authentication middleware's envelope (`error.code: "UNAUTHORIZED"`).

## Comment object

```json
{
  "id": "12",
  "song_id": "2",
  "content": "Giai điệu này thật tuyệt vời để lắng nghe vào buổi tối! 🎧",
  "created_at": "2026-11-25T08:15:00.000Z",
  "author": { "id": "c0ffee…", "name": "Minh Anh", "avatar_url": null },
  "parent_id": null,
  "deleted": false,
  "can_delete": true
}
```

- `parent_id` is the top-level comment a reply belongs to, or null for a top-level comment. Threads are one level deep.
- A top-level comment deleted after people replied keeps its place: `deleted: true`, `content: ""`, `author: null`, `can_delete: false`.
- In the list, a top-level comment also has `replies` (its oldest 3 replies, oldest first) and `reply_count` (all of its replies).

- `author.name` is the account's `display_name`, else its `name`, else "Người nghe AuraTune". E-mail addresses are never returned.
- `can_delete` is true when the request carries the token of the author or of an administrator (`users.role = 'admin'`). Guests always get false (046-FR-011).

## GET /api/v1/songs/:id/comments?limit=50&before=

Public (046-FR-006). A valid `Authorization: Bearer` token is optional; it only sets `can_delete`. An invalid token answers 401 instead of being treated as a guest.

**200**: `{ "success": true, "message": "Comments retrieved", "data": [Comment, …], "pagination": { "limit": 50, "has_more": false, "next_before": null } }`: top-level comments newest first, each with `replies` and `reply_count`. `limit` and `has_more` count top-level comments. When `has_more` is true, `next_before` is the value of `before` for the next (older) page; omit `before` for the newest page. A deleted comment without replies is not listed.

| Status | `error` | When |
| --- | --- | --- |
| 400 | `invalid_song_id` | `:id` is not a catalog id (`^\d{1,18}$`) |
| 400 | `invalid_limit` | `limit` is not an integer from 1 to 100 |
| 400 | `invalid_before` | `before` is not a comment id |
| 404 | `song_not_found` | No such song |
| 503 | `comments_unavailable` | The table does not exist yet (migration 009 not applied) or the database is not configured |
| 503 | `comment_storage_failed` / `song_lookup_failed` | Database error |

## POST /api/v1/songs/:id/comments

Signed-in users only (046-FR-008). Body: `{ "content": "…", "parent_id": "12" }`, `parent_id` optional: it makes the comment a reply. A reply to a reply is attached to its top-level comment. The content is trimmed and control characters other than line breaks and tabs are removed. It must then have 1 to 300 characters, counted as Unicode characters (046-FR-009). The table has the same check.

**201**: `{ "success": true, "message": "Comment created", "data": Comment }`.

| Status | `error` | When |
| --- | --- | --- |
| 400 | `invalid_comment` | Empty, whitespace-only, not a string, or longer than 300 characters |
| 400 | `invalid_song_id` | As above |
| 401 | (`UNAUTHORIZED`) | No token, invalid or expired token, revoked session, or banned account |
| 400 | `invalid_parent_id` | `parent_id` is not a comment id |
| 400 | `parent_song_mismatch` | `parent_id` is a comment of another song |
| 404 | `song_not_found` | No such song |
| 404 | `parent_not_found` | No such comment to reply to |
| 410 | `song_unavailable` | The song is inactive (moderated or removed) |
| 503 | `replies_unavailable` | A reply was sent but migration 025 is not applied |
| 503 | `comments_unavailable` / `comment_storage_failed` | As above |

## GET /api/v1/comments/:id/replies?after=&limit=50

Public, like the list. The replies of top-level comment `:id`, oldest first, after the reply id `after` (the last one the client has; omitted = from the first).

**200**: `{ "success": true, "message": "Replies retrieved", "data": [Comment, …], "pagination": { "limit": 50, "has_more": true } }`.

| Status | `error` | When |
| --- | --- | --- |
| 400 | `invalid_comment_id` / `invalid_after` / `invalid_limit` | Malformed parameter (`limit` 1 to 100) |
| 400 | `not_a_thread` | `:id` is a reply |
| 404 | `comment_not_found` | No such comment |
| 503 | `replies_unavailable` | Migration 025 is not applied |

## DELETE /api/v1/comments/:id

The comment's author or an administrator (046-FR-010). The check runs on the server, whatever the client shows (046-FR-012). Rights are per comment: deleting a top-level comment never deletes other people's replies. A top-level comment with replies is soft-deleted (shown as deleted, see above); once a deleted comment has no replies left, it is removed with its last reply.

**200**: `{ "success": true, "message": "Comment deleted", "data": { "id": "12", "soft_deleted": false, "removed_parent_id": null } }`. `soft_deleted` is true when the comment stays as deleted; `removed_parent_id` names the deleted comment removed with its last reply.

| Status | `error` | When |
| --- | --- | --- |
| 400 | `invalid_comment_id` | `:id` is not a number |
| 401 | (`UNAUTHORIZED`) | Not signed in |
| 403 | `forbidden` | Signed in, but neither the author nor an administrator |
| 404 | `comment_not_found` | No such comment, or it was already deleted |
| 503 | `replies_unavailable` | The comment has replies and migration 026 is not applied (nothing is deleted) |
| 503 | `comments_unavailable` / `comment_storage_failed` | As above |
