# Playlist CRUD API Contract (Draft)

**Feature**: [061 Playlist CRUD](../spec.md)
**Shared conventions**: [API Contract](../../../../docs/analysis-and-design/api-contract.md), [API conventions](../../../../docs/design/api/api-conventions.md)

## Confirmed Behavior

- API root is `/api/v1`; ordinary JSON uses `{success,message,data,error}`.
- Create/list/bookmark require authenticated user. Public playlist detail may be anonymous. Private detail, update, and delete require owner access.
- Validation: name required and max 80 characters; description max 300; new status defaults private.
- Delete is permanent after client confirmation. Bookmark is a read-only reference.

## Implemented Endpoints

- `GET /users/me/playlists`, `POST /playlists`, `GET /playlists/:id`, `PUT /playlists/:id`, `DELETE /playlists/:id`.
- `POST /playlists` accepts `{ "title", "description", "cover", "songIds", "requestKey" }`. `songIds` (at most 100) creates the playlist with its songs in that order. Songs that are not in the catalog or no longer available are left out and the rest is saved; when none is left the answer is `422 SONG_NOT_IN_CATALOG`. The response lists the songs that were stored, so the client can report how many were left out.
- `requestKey` (`^[A-Za-z0-9:_-]{8,120}$`, optional) identifies one save. After a lost response the client repeats the request with the same key and gets the stored playlist back with `deduplicated: true`; nothing is created twice and songs removed since are not added again (migration `030_playlist_save_with_songs.sql`). `503 PLAYLIST_NOT_SAVED`, any other `5xx` and a lost response all mean that the save could not be confirmed: the write can fail before the commit, or reading the playlist back can fail after it. The client keeps the draft and sends the same body again with the same `requestKey`. If the first try was committed, the answer is that playlist (same `id`) with `deduplicated: true`. If it was not, the retry creates the playlist and answers with a new `id` and no `deduplicated` field. Both are a successful save (`201`), and one playlist with this key exists afterwards. The client takes the `id` and the ordered songs from this answer.
- `PUT /playlists/:id/bookmark` stores a duplicate-safe read-only reference; no unbookmark operation is exposed per Q-060-03.
- Responses use the shared JSON envelope. Private playlist reads return `404` to non-members; owner-only writes return `403` to other authenticated users.
- PostgreSQL migration `003_playlist_management.sql` uses `playlists.id`, `user_id_creator`, a private default and a cover key. Delete cascades playlist-owned memberships and references.
