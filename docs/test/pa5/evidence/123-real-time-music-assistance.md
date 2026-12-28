# PA5-05 · 123 Real-Time Music Assistance

The 2026-12-27 API and Chromium runs used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. The Host series began with `77002` playing and upcoming IDs `[77003,77008]`. `77001` and `77007` shared a title and had different artists. The expected play target was `77001`, and the expected queue add target was `77006`. [Feature 123 specification](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/spec.md), [quickstart](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/quickstart.md), [seed catalog](102-personalized-recommendations.md#test-data), [Host environment and automated checks](121-conversational-interface.md).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-120-003-01` | `PA5-RUN-120-003-01-01` | 10:41:14 | Live Gemini and Chromium. Requested PA5 Alpha Tone by PA5 Studio A. | Play `77001`, advance audio and preserve the upcoming tracks. | `thinking → plan → done` with `outcome:ready`. The metadata search supplied its first result to `player.play`. The player switched from `77002` to `77001`, requested `/api/v1/songs/77001/stream`, and advanced from 0.171 to 0.594 s. Upcoming IDs stayed `[77003,77008]`. | Pass |
| `PA5-TC-120-003-02` | `PA5-RUN-120-003-02-01` | 10:41:18 | Live Gemini and Chromium. Asked to add PA5 Queue Tone by PA5 Studio B. | Append one `77006` and keep playing `77001`. | `catalog.search → queue.add` carried the requested title and artist. The queue became `[77003,77008,77006]`. Playback of `77001` advanced from 0.601 to 4.329 s. | Pass |
| `PA5-TC-120-003-07` | `PA5-RUN-120-003-07-01` | 10:41:22 | Live Gemini and Chromium. Requested a queue clear and selected Cancel in preview. | Preserve order and occurrence IDs during preview and after Cancel. | `queue.clear` opened a preview. All three queue reads matched, and `77001` advanced from 4.340 to 7.859 s. A separate Chromium fixture also exercised confirmation. | Pass |
| `PA5-TC-120-003-10` | `PA5-RUN-120-003-10-01` | 10:34:36 and 10:41:23 | Isolated FastAPI fallback and Chromium. Asked `Bài đang phát là gì?` with a 0.01-second provider timeout. | One `done` with `local_fallback/timeout`, zero plans and continuous playback with the same queue. | HTTP 200 with `outcome:unavailable`. Chromium received `thinking → text → done` in 644 ms, zero plans and the expected source. `77001` advanced from 7.864 to 9.262 s with the same upcoming IDs and occurrence IDs. | Pass |

The play plan queried `PA5 Alpha Tone` and `PA5 Studio A` as separate fields and used the first `track_at` result. The add plan used the `tracks` output of the search for `PA5 Queue Tone` by `PA5 Studio B`. Both matched the browser readback. The resolved ID was checked on the player or queue after execution. [Workflow schema](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/contracts/workflow-v2.schema.json), [workflow runner](../../../../src/frontend/src/components/chat/agentWorkflowRunner.js), [PR #93](https://github.com/lecongminhnhut/AuraTune_G10/pull/93).

## Catalog IDs for demo and T085

| Catalog | IDs | Use |
| --- | --- | --- |
| `PA5-05-tone-v1` | Tracks `77001` to `77008` and artist `77102` in the listener signals | Synthetic catalog for the local M0 run. Tracks `77001` and `77007` share a title across different artists. |
| Earlier FE100 and FE120 | Tracks including `2`, `3`, `9`, `11`, `14` to `17` and `85106` | Observations from earlier catalogs. Interpret each ID with the snapshot for that run. |
| T085 Supabase proposal | Tracks `85101` to `85105` and `85111` to `85117`, plus playlist `85201` | Proposed records for quickstart cases 1, 3, 6 and 25. PA5-11 will confirm the actual IDs and migration order. |

FE100 and FE120 also used some of the proposed numbers, including `85101` and `85102`. Record the approved snapshot with the actual API string IDs for PA5-14 and PA5-24. The catalog reader casts PostgreSQL `bigint` IDs to text to preserve their values. [FE100 evidence](../../100_AI_Recommendations_evidence.md), [FE120 seed proposal](../../120_AI_Conversational_Agent_evidence.md#bộ-dữ-liệu-đề-xuất-cho-supabase-kiểm-thử), [catalog reader](../../../../src/backend/repositories/catalogRepository.js#L102).

The demo catalog needs at least 51 playable tracks, albums ordered by `track_number`, public artists and playlists, and hidden or restricted records for exclusion checks. Keep a same-title pair with different artists for the playback regression.

T085 needs playable positive, negative and unclassified records for both filters. For instrumental tracks these are `true`, `false` and `NULL` in `songs.is_instrumental`. For Indie Việt they are `matches = true`, `matches = false` and a missing `song_catalog_tags` row for `tag_key = 'indie-viet'`. The tone seed set `is_instrumental = true` for all eight tracks and supplied no Indie Việt classifications. [Filter migration](../../../../src/database/migrations/013_catalog_workflow_filters.sql).

The integration launcher's default migration list ends at `011_saved_albums.sql`. For PA5-11, confirm the catalog stack includes `012_playlist_workflows.sql`, `013_catalog_workflow_filters.sql`, `019_playable_catalog.sql` and `023_artist_names_and_album_track_order.sql` in dependency order. Migration `023` adds `songs.track_number` and updates the playable catalog view. [Integration launcher](../../../../src/backend/tests/integration/services/run-local.sh#L23), [migration 023](../../../../src/database/migrations/023_artist_names_and_album_track_order.sql), [migration order from PR #139](https://github.com/lecongminhnhut/AuraTune_G10/blob/b701fe877e9a066df3e4581879b6b122d0d4f98a/docs/test/pa5/audit/pa5-07-search-album-schema.md#L138-L183).

## Follow-up

The wrong-title/artist regression did not reproduce, and the run produced no confirmed product defect for PA5-19. T085 remains blocked on the approved catalog and the confirmed migration sequence. The remaining T086 release checks and the full 70-case run are pending. Repeat playback, the queue assertions and fallback on the pinned demo build. [Release tasks](../../../../specs/120-ai-conversational-agent/123-real-time-music-assistance/tasks.md).
