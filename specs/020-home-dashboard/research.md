# Research: Home Dashboard (Group 020)

Facts checked on the team Supabase project on 2026-12-02 (read only):
- `songs` has `song_id, title, duration, audio_url, album_id, genre, total_plays, image_url, lyrics`. `total_plays` is 0 for all 17 songs.
- `listening_history` has 7 rows: 1 in the last 24 hours, 5 in the last 7 days, 7 in the last 30 days.
- `albums` has 3 rows, all with `release_date = NULL` and `image_url = NULL`.
- `artists` has 3 rows. The Group 091 column `artist_visibility` and the view `artist_profile_public` are not on the shared project.
- `genre` values are `NULL`, `Soundtrack` and `Soul-RnB`. None matches the app taxonomy in `config/genres.js`.
- `GET /api/v1/playlists` (public playlists) returns an empty list.

## R1. Where play counts come from

**Decision**: Count rows of `listening_history`. A row is one recorded play (041-FR-014).

**Rationale**:
- No code writes `songs.total_plays`. Group 040 records plays in `listening_history` only. Ranking by `total_plays` gives every track 0 plays, so the order is whatever the database returns.
- `listening_history` is the platform's own record (024-FR-005) and has a timestamp, which a period chart needs.
- The table is readable only with the service role (migration 007). Counting in the backend keeps individual listening rows on the server. Only a total per track is sent.

**Alternatives considered**:
- Updating `songs.total_plays` on each play. Rejected: it changes Group 040's write path and the shared schema, and still cannot answer "plays this week".
- A database view or RPC that groups by `song_id`. Better for a large history, but it needs a migration on the shared project. The backend pages through at most 50,000 rows, which is far above the current size. Moving the count into the database is the next step if history grows.

## R2. Chart periods, ties and which tracks are ranked

**Decision**:
- Day, week and month are the last 24 hours, 7 days and 30 days before the request. Week is the default (024 clarification).
- Rank by plays in the period, highest first. Ties are ordered by song id, numerically. The same data gives the same order on every load (024-FR-004, SC-002).
- A track is ranked when it is active and has audio. Unavailable tracks are left out (024-FR-009).
- Every available track is ranked, including tracks with no plays in the period. A chart shorter than the limit means the catalog is shorter (024 Edge Cases: "Fewer tracks than the limit: all available tracks are shown").
- The backend reads the whole active catalog before ranking. It reads pages of 1,000 ordered by song id, up to 50,000 tracks (`listAllCatalogSongs`), and applies the limit only after ranking. The first version read the 200 songs with the highest `total_plays`. Since that column is always 0, a track could lead a period and still fall outside those 200 (review of PR #87).
- Home "Đang được yêu thích" is the top 5 of the week chart (024 clarification: week matches the Home wording).

**Rationale**:
- Rolling windows give the same length of history at any time of day. Calendar periods ("today since midnight") are nearly empty in the morning.
- With 7 plays in 30 days, a chart of played tracks only would show 1 to 4 tracks. Ranking every available track keeps the page useful and still puts played tracks first.

**Alternatives considered**: Only tracks with at least one play in the period. Rejected for the reason above. The empty state is still shown when a genre has no tracks (024 Edge Cases).

## R3. New albums

**Decision**:
- Read the `albums` table with the artist. Order by `release_date`, newest first. Albums without a date come last. Ties use the higher `album_id` first.
- The order and the limit are part of the query (`order=release_date.desc.nullslast,album_id.desc`), and the total comes from `count=exact`. One request returns at most 1,000 rows, so sorting after an unsorted read missed the newest album of a table with 1,001 albums (second review of PR #87).
- Each album lists the ids of its available tracks, ordered by song id. The schema has no track number, so the order is the order in which the tracks were inserted.
- The tracks are read after sorting and the limit, by album id, only for the albums listed (`listSongsByAlbumIds`). An album therefore keeps every track, wherever its tracks sit in the catalog.
- Playing from the card plays those tracks first in the queue; since 2026-12-29 the songs that were waiting follow them (025-FR-007, FR-008). With no playable track, a message is shown and playback does not change (025-FR-009).

**Rationale**:
- All team albums have no release date, so a stable fallback order is needed. A higher id is the album added most recently, which is the best "new" signal left.
- Listing albums from the `albums` table, not from the catalog songs, keeps an album with no playable track visible, so 025-FR-009 can be shown.

**Alternatives considered**: Grouping catalog songs by album in the frontend. Rejected: albums without playable tracks would disappear, and the artist name and cover would come from the first song.

## R4. Featured artists

**Decision**:
- Rank artists by the sum of plays of all their available tracks over the whole history. Ties use the artist id. The card shows the play count.
- Only artists in the view `artist_profile_public` (Group 091, migration 004) are ranked, with the name and image from that view. The view leaves out hidden profiles and artists whose linked account is banned.
- An artist also needs at least one available track.

**Rationale**:
- 021-FR-013 asks for the highest platform-wide play counts. Requiring an available track means every card leads to music that can be played.
- `/artists/featured` is public. Reading the `artists` table returned the name and image of a hidden profile to guests (review of PR #87). Changing only the source was not enough, because `rankArtists` also listed artists that had tracks but no profile row. It now drops every artist that is not in the view.

**Known gap**: The view is not on the shared project. Without it, `listPublicArtists` returns an empty list, as the public catalog (`catalogRepository`) does. Home then shows "Chưa có nghệ sĩ nổi bật." until Group 091 applies migration 004. The artist page fails there too: `GET /api/v1/artists/2` answers "Artist profile temporarily unavailable" (`INTERNAL_ERROR`).

## R5. Section loading, errors and retry

**Decision**:
- Each section calls its own endpoint through `useSectionData(load, key)`. The hook returns `loading`, `ready` or `error` and a `retry` function. A new key (for example a new chart period) starts a new request and cancels the old one.
- Loading shows placeholders, an error shows the message and "Thử lại", and an empty result shows a short text, never a blank block (021 Edge Cases).
- When the catalog and every Home section fail, Home shows one error with "Thử lại". That button reloads the catalog (`reloadCatalog`) and retries each failed section (021-FR-008).
- Charts, popular songs and new albums are cached for 60 seconds (`Cache-Control: public, max-age=60`). A 503 is not cached, so "Thử lại" always reaches the server.
- Featured artists are sent with `Cache-Control: no-store`. A profile that its artist has just hidden must not come back from the browser cache on the next load (second review of PR #87).

**Rationale**: One request per section keeps a slow or failed section from blocking the others (021-FR-006, 022-FR-009, 023-FR-010).

**Alternatives considered**: `GET /home` with all sections in one response (API contract section 2.2). Rejected for now: one failure would fail the whole page, which 021-FR-006 forbids.

## R6. Genre chips on the Charts page

**Decision**: The chips are the app taxonomy from `config/genres.js`, then any genre found in the catalog that the taxonomy does not name. The backend compares genres without case, accents, spaces or punctuation. The selected genre stays in the address, and it keeps its chip even before the catalog has loaded.

**Rationale**: The taxonomy file says the database text is not rewritten. The team songs use `Soundtrack` and `Soul-RnB`, which match no taxonomy id. Without the extra chips, every genre filter would be empty. Mapping `Soul-RnB` to `rnb` would be guessing the owner's intent.

## R7. Guest suggestions and curated playlists

**Decision**:
- Guests see public playlists (`GET /api/v1/playlists`) in the recommended section. The play button plays the playlist's available tracks, skipping unavailable ones, and shows a message when none can be played.
- With no public playlist, guests see the existing Group 100 popular fallback in `RecommendationFeed`.
- "Tuyển tập dành cho bạn" shows public playlists. When there are none, it shows the catalog mixes that PR #85 added: five random picks of catalog tracks, which open `/playlist/recommended`. The empty state remains for when the catalog has no tracks. The section no longer shows demo playlists, whose tracks cannot be played.
- Suggested shortcuts in the hero (guests and listeners with no history) use public playlists. With none, they show "Lịch sử nghe của bạn sẽ xuất hiện ở đây." (PR #85) instead of the demo playlists.

**Known gap**: The Group 100 guest fallback shows the first 5 catalog tracks, not the week's most played. It is labelled "Phổ biến". Changing it belongs to Group 100.
