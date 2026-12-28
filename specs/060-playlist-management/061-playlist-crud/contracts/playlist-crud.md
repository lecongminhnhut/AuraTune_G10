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
- `requestKey` (`^[A-Za-z0-9:_-]{8,120}$`, optional) identifies one save. After a lost response the client repeats the request with the same key and gets the stored playlist back with `deduplicated: true`; nothing is created twice and songs removed since are not added again (migration `030_playlist_save_with_songs.sql`). `503 PLAYLIST_NOT_SAVED` means the save could not be confirmed. The write can fail before commit or the readback can fail after commit. Keep the draft and retry the same payload with the original `requestKey`. Verify the returned playlist ID and ordered song IDs before reporting success.
- `PUT /playlists/:id/bookmark` stores a duplicate-safe read-only reference; no unbookmark operation is exposed per Q-060-03.
- Responses use the shared JSON envelope. Private playlist reads return `404` to non-members; owner-only writes return `403` to other authenticated users.
- PostgreSQL migration `003_playlist_management.sql` uses `playlists.id`, `user_id_creator`, a private default and a cover key. Delete cascades playlist-owned memberships and references.
