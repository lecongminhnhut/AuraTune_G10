# PA5-07: Search, Album, and Schema Testing Audit

**Performed by:** Nguyễn Khánh Đăng (TV3)  
**Reviewed by:** Lê Công Minh Nhựt (pending review)  
**Edited by:** Nguyễn Khánh Đăng  

| Metadata | Value |
| --- | --- |
| **Task ID** | `PA5-07` · Milestone `M0` · Priority `P0` |
| **Rubric / Deliverables** | `A3` (`D-30`, `D-32`) |
| **Baseline Commit (HEAD)** | `394a502` (`Merge pull request #131`) |
| **Referenced PRs Audited** | `#99` (`9cf529e`), `#119` (`c27a38c`), `#120` (`17f228e`), `#121` (`0f58c94`) |
| **Scope** | Group `030` (`031`–`033`, 4 UCs, 40 planned cases) · Group `080` (`081`–`083`, 3 UCs, 30 planned cases) · Related schema & migrations |
| **Date** | 2026-12-28 (UTC+7) |

---

## 1. Purpose and Scope

This M0 baseline audit locks expectations for **Group 030 (Search)** and **Group 080 (Album Interaction)** before writing the 70 detailed PA5 test cases (`PA5-16`), building the disposable test catalog and migration sequence (`PA5-11`), and resolving confirmed defects (`PA5-21`).

Specifically, this document delivers:

1. A **Contract vs. Implementation Audit Matrix** with exact source lines, reproduction evidence, and proposed resolutions.
2. **Decision gates** requiring sign-off from Nhựt and Huy before test execution.
3. **Automated verification and reproduction logs** collected at commit `394a502`.
4. A standalone **SC-001 Evaluation Plan** for Feature `033` (≥ 100 queries, 1–5 relevance scale, ≥ 80% pass threshold), kept separate from the 70 UC test cases.
5. A **030/080 Test Case Inventory** reconciling PA3/PA4 Spec Kit quickstarts with the 70 planned `PA5-TC-*` cases (`Keep` / `Update` / `Add`).
6. A **Schema and Migration Dependency Audit** flagging duplicate numeric migration prefixes and `er-diagram.md` drift to unblock `PA5-11`.

---

## 2. Contract vs. Implementation Audit Matrix

| ID | Feature / Ref | Spec / Contract Expectation | Current Code Behavior (`394a502`) | Impact / Severity | Proposed Resolution |
| --- | --- | --- | --- | --- | --- |
| `DISC-01` | `032` · `FR-002` | `specs/030-search/032-ai-lyrics-search/spec.md` requires `POST /ai/search/lyrics` to perform **semantic analysis** against lyrics. | `src/ai-service/main.py` (lines 284–309) returns `meta.search_mode: "ai"`, but ranks solely by normalized exact-phrase match (`int(query in lyric)`) and word-overlap count (`len(words.intersection(lyric.split()))`), then `total_plays` and `song_id`. No embedding/vector step exists. | **High** (Spec vs. runtime mismatch; risk `R03`) | **DECIDED (`DG-1` · 2026-12-28): Option A — Upgrade to real semantic search.** Reuse the existing MiniLM + ChromaDB `songs_lyrics` collection (`semantic_engine.py`) in `POST /ai/search/lyrics` during `PA5-21`; keep normalized lexical matching strictly as automatic fallback when vector is unavailable or times out (> 3s), with honest `meta.search_mode` reporting. |
| `DISC-02` | `032` · Timeout & Assumptions | Clarification `2026-11-01` and `FR-008` specify a **3-second** unified timeout before automatic keyword fallback; `Assumptions` (line 149) still states **5 seconds**. | `src/backend/services/lyricsAiClient.js` (line 7) defaults to **`timeoutMs = 10000`** (10 seconds). | **High** (Runtime exceeds both 3s and 5s limits) | Update `lyricsAiClient.js` default to `3000` ms in `PA5-21` and fix stale `5-second` text in `spec.md` line 149. |
| `DISC-03` | `033` · Timeout Policy | `specs/030-search/033-semantic-vector-search/contracts/semantic-search.md` requires keyword fallback at **1,500 ms** (`FR-016` / `SC-003a`). | `src/backend/services/semanticAiClient.js` (line 5) defaults to `Number(process.env.SEMANTIC_AI_TIMEOUT_MS) \|\| 10000` (**10 seconds** when the env var is unset). | **High** (Fallback delayed by 8.5s when env var is omitted) | Set `1500` ms as the code default in `PA5-21` (or enforce `SEMANTIC_AI_TIMEOUT_MS=1500` in every environment and add a default test). |
| `DISC-04` | `033` · Access Control | `docs/requirements/use-case-model.md` (lines 152, 481) restricts `UC-030-003` to **Listener (`ACT-02`)** only; planned case `PA5-TC-030-003-05` expects guest rejection without calling the vector service. | `semantic-search.md`, `specs/030-search/033-semantic-vector-search/spec.md` (`Assumptions`, line 159), and `src/backend/controllers/searchController.js` (lines 14–34) allow **Public/Guest** access; `Authorization: Bearer` is optional and used only to load profile info for the Privacy Guard. | **High** (Auth boundary mismatch) | **DECIDED (`DG-2` · 2026-12-28): Require Listener login.** Enforce authentication on `GET /api/v1/search?mode=semantic` so guests are rejected without calling the vector service (`PA5-21`), keep `PA5-TC-030-003-05` as guest-rejection test (`PA5-16`), and update **both** `contracts/semantic-search.md` and `specs/030-search/033-semantic-vector-search/spec.md` (`Assumptions`, line 159) in `PA5-43`. |
| `DISC-05` | `033` · Validator Shape | Older PA3/PA4 references mention a boolean `valid` property. | Frontend `src/frontend/src/utils/semanticQuery.js` returns `{ query, error }`; backend `src/backend/utils/semanticQuery.js` returns `{ query, details }`. | **Low** (Doc drift only) | Update `PA5-16` test assertions to assert `error === null` (FE) and `details.length === 0` (BE). Already verified passing. |
| `DISC-06` | `033` · Quickstart Tooling | `specs/030-search/033-semantic-vector-search/quickstart.md` states no semantic-search test runner exists. | PR `#99` (`9cf529e`) added `src/ai-service/tests/test_semantic_search.py`, `src/backend/tests/semantic-ranking.test.js`, `src/backend/tests/semantic-search-route.test.js`, and `src/backend/evaluation/evaluate_semantic_relevance.py`. | **Low** (Stale quickstart) | Update `quickstart.md` references during `PA5-43` and map assertions in `PA5-16`. |
| `DISC-07` | `082` · `Play Album` Queue Policy | `UC-080-002` and `PA4-D03` (2026-11-20, `docs/requirements/use-cases/080-album-interaction/UC-080-002-album-tracklist.md`, lines 130–131) lock the rule: album tracks play first, **unrelated upcoming tracks remain after the album**, and repeating Play Album **rebuilds the album segment without duplicates**. (`082/spec.md` `US2-5`/`FR-004` still carry stale "replace queue" wording.) | At `394a502`: (1) `src/frontend/src/hooks/useAudioPlayer.js` (`playAlbum`, lines 242–259) sets `otherTracks = []` unless `previouslyQueued` is `true`, and interleaves `otherTracks.slice(0, insertAt)` *between* `albumSegment[0]` and `albumSegment.slice(1)` when `firstAlbumIndex > 0`. (2) On `src/frontend/src/pages/Album/AlbumPage.jsx` (line 161), clicking the main button while `albumIsActive` calls `player.togglePlayback()` (pause/resume) rather than re-triggering `playAlbum`. *(Note: reviewer reported PR `#140` subsequently aligns contiguous album playback with `PA4-D03`; active-album button behavior remains for Đăng to decide in `PA5-21`.)* | **High** (Queue behavior & replay mismatch vs. `PA4-D03` and `PA5-TC-080-002-04`) | **DECIDED (`DG-3` · `PA4-D03` standard):** Track PR `#140` for contiguous playback and resolve active-album replay trigger behavior in `PA5-21`; add explicit replay test case in `PA5-16`; update stale `FR-004`/`US2-5` text in `082/spec.md` during `PA5-43`. |
| `DISC-08` | `082` · Guest Playback Access | `docs/requirements/use-case-model.md` (lines 331, 524) assigns `UC-080-002` to **Listener (`ACT-02`)**. | `src/frontend/src/pages/Album/AlbumPage.jsx` allows unauthenticated visitors to trigger `player.playAlbum(...)`. | **Medium** (Actor mismatch; tracked by `PA5-TC-080-002-10`) | Confirm against Vision/approved policy with Nhựt & Huy during `PA5-16`. |
| `DISC-09` | `082` · `createCardPlayback` Signature | `useAudioPlayer.js` `playAlbum(collectionTracks, albumTracks)` calls `albumTracks.map(...)`. | **Closed — Verified non-issue (review 2026-12-28):** `App.jsx` (lines 265–270) passes the wrapped `playAlbum` from `createCollectionPlayback` (`src/frontend/src/utils/collectionPlayback.js`, lines 16–24) into `PlayerContext`, which already defaults `albumTracks = collectionTracks`. So `createCardPlayback.playAlbum(tracks)` passes both arguments through safely. | **None** (Removed from `PA5-21`) | No action needed in `PA5-21`. |
| `DISC-10` | `083` · Share Controls & Spec Duplication | `specs/080-album-interaction/083-save-and-share-album/spec.md` contains **two concatenated specs** (lines 1–82 describe the single Share button; line 83+ require Copy Link, Facebook, Instagram, X, and Zalo). `quickstart.md` line 48 also lists 5 destinations. | PR `#121` (`0f58c94`) intentionally standardized `AlbumPage.jsx` (`shareAlbum` lines 128–133, Share button line 164) to **one Share button** (`shareLink('/album/...')` using Web Share API with clipboard fallback). | **Medium** (Spec contradicts PR `#121`) | Deduplicate `083/spec.md` and update `083/quickstart.md` to match the approved single Share button in `PA5-43` (or confirm if 5 social destinations remain out of scope). |
| `DISC-11` | `030` / `080` · `use-case-model.md` Status | Lines 714 and 719 still note mock `utils/searchEngine.js` and pending review of `albumRoutes.js`. | Both `src/backend/routes/searchRoutes.js`, `lyricsSearchRoutes.js`, and `albumRoutes.js` are implemented and wired to Supabase repositories. | **Low** (Doc drift) | Refresh `use-case-model.md` implementation notes in `PA5-43`. |
| `DISC-12` | `033` · AI Offline Startup | Service should degrade gracefully to lexical mode without blocking startup when external model download is unavailable. | Importing `src/ai-service/main.py` triggers `SemanticEngine()`, which attempts `GET https://huggingface.co/.../paraphrase-multilingual-MiniLM-L12-v2/...` with 5 retries when offline, delaying startup/tests. | **Low / Operational** | Use `HF_HUB_OFFLINE=1` for offline CI/test runs and document model pre-caching requirement for `PA5-11` / `PA5-55`. |

---

## 3. Decision Gates Required Before `PA5-16` / `PA5-21`

1. **DG-1 (`032` FR-002 Semantic Lyrics — DECIDED 2026-12-28):** **Option A — Upgrade to real semantic search** (confirmed by Nguyễn Khánh Đăng; pending Nhựt's review confirmation).
   - `PA5-21`: integrate `POST /ai/search/lyrics` with the existing MiniLM + ChromaDB `songs_lyrics` index (`src/ai-service/semantic_engine.py`), enforce the 3s timeout (`DISC-02`), keep normalized lexical matching only as fallback (`vector_enabled=False`, error, or timeout), and ensure `meta.search_mode` reflects the actual execution mode.
   - `PA5-16`: keep `PA5-TC-030-002-02` testing low-lexical-overlap paraphrases against real semantic mode and verify rank + actual mode separately from fallback.
   - `PA5-43`: align `specs/030-search/032-ai-lyrics-search/spec.md` (`Assumptions` 5s → 3s) and contract notes on semantic vs. fallback mode.
2. **DG-2 (`033` Guest vs. Listener Access — DECIDED 2026-12-28):** **Require Listener login** (confirmed by Nguyễn Khánh Đăng; pending Nhựt's review confirmation).
   - `PA5-21`: enforce auth middleware / `401` rejection on `GET /api/v1/search?mode=semantic` for unauthenticated requests **before** invoking Privacy Guard or the vector service, and update frontend UX + backend route tests accordingly.
   - `PA5-16`: keep `PA5-TC-030-003-05` asserting Guest cannot invoke semantic vector search.
   - `PA5-43`: update **both** `specs/030-search/033-semantic-vector-search/contracts/semantic-search.md` and `specs/030-search/033-semantic-vector-search/spec.md` (`Assumptions`, line 159) to match `UC-030-003` (Listener only).
3. **`DG-3` (`082` Album Queue Preservation — DECIDED via `PA4-D03`):** **Use `PA4-D03` (`UC-080-002`, lines 130–131) as the authoritative baseline:**
   - Unrelated upcoming tracks stay **after** the album segment, and re-playing the album rebuilds its segment **without duplicates**.
   - `PA5-16`: include explicit test cases for both (a) fresh Play Album keeping unrelated tracks after the album and (b) re-playing on the Album Page (noting `AlbumPage.jsx` line 161 currently calls `player.togglePlayback()` when `albumIsActive`).
   - `PA5-21`: align `useAudioPlayer.playAlbum` and the Album Page replay action with `PA4-D03`.
   - `PA5-43`: update stale queue-replacement wording (`FR-004` / `US2-5`) in `specs/080-album-interaction/082-album-tracklist/spec.md`.

---

## 4. Verified Baseline Checks & Discrepancy Reproduction

### 4.1 Automated Test Suites Executed at `394a502`

| Suite | Command | Result |
| --- | --- | --- |
| **Backend `030` Search / Lyrics / Semantic** | `node --test src/backend/tests/search.test.js src/backend/tests/lyricsSearch.integration.test.js src/backend/tests/lyrics-search-visibility.test.js src/backend/tests/semantic-ranking.test.js src/backend/tests/semantic-fallback.test.js src/backend/tests/semantic-search-route.test.js src/backend/tests/semanticPrivacy.test.js src/backend/tests/semanticPrivacyBoundary.test.js` | **36 passed, 0 failed** (duration `6.6 s`) |
| **Frontend `030` / `080` Search, Playback, Queue, Share** | `node --import ./src/frontend/tests/register-loader.js --test src/frontend/tests/search/metadata-search.test.js src/frontend/src/utils/searchHistory.test.js src/frontend/src/services/aiLyricsSearchApi.test.js src/frontend/src/utils/lyricsFallbackSearch.test.js src/frontend/src/utils/semanticSearchAdapter.test.js src/frontend/src/utils/__tests__/semanticQuery.test.js src/frontend/src/components/search/__tests__/SemanticSearch.test.jsx src/frontend/src/pages/Search/__tests__/SearchPage.test.jsx src/frontend/src/components/player/AlbumSongs.test.jsx src/frontend/src/utils/collectionPlayback.test.js src/frontend/src/utils/cardPlayback.test.js src/frontend/src/utils/queue.test.js src/frontend/src/utils/share.test.js src/frontend/src/hooks/useAudioPlayer.reload.test.js` | **66 passed, 0 failed** (duration `5.5 s`) |
| **AI Service (`033`) Python Tests** | `$env:HF_HUB_OFFLINE="1"; .venv\Scripts\python.exe -m pytest src/ai-service/tests/test_semantic_search.py -q` | **18 passed, 0 failed** (`42.55 s`, 2 FastAPI `on_event` deprecation warnings; note `HF_HUB_OFFLINE=1` avoids Hugging Face retry delays when offline, see `DISC-12`) |

> Note: Existing test runs verified baseline assertions pass, including metadata normalization, semantic 30/40/30 ensemble and re-normalization, privacy guard blocking email/PII, client abort handling, fallback mode propagation, queue capacity (50 items), reload resume, and single-share-link fallback.

### 4.2 Targeted Discrepancy Probes

1. **`032` FR-002 Lexical-Only Reproduction** (exact `_normalize_lyrics` + overlap logic from `src/ai-service/main.py` lines 295–309):
   - Lyric sample: `"Thanh pho ngu chi con tieng mua roi ben khung cua"`
   - Query `"tieng mua roi"` → `exact=1, matched_words=3, returned=True, reported_mode=ai`
   - Paraphrased query `"canh dem co don buon ba"` (0 overlapping words) → `exact=0, matched_words=0, returned=False, reported_mode=ai`
2. **`033` Validator Contract & Timeout Probe**:
   - Frontend `validateSemanticQuery('lofi chill de code')` → `{ query: 'lofi chill de code', error: null }`
   - Frontend `validateSemanticQuery('   ')` → `{ query: '', error: 'Enter a meaningful search description.' }`
   - Backend `validateSemanticQuery('   ')` → `{ query: '', details: [{ field: 'q', issue: 'Must contain at least one meaningful alphanumeric token' }] }`
   - `lyricsAiClient.js` default timeout: **`timeoutMs = 10000`** (spec `032` requires `3000` ms)
   - `semanticAiClient.js` default timeout: **`Number(process.env.SEMANTIC_AI_TIMEOUT_MS) || 10000`** (contract `033` requires `1500` ms); `SEMANTIC_AI_TIMEOUT_MS` was `<unset>` in the shell environment.
3. **`082` Album Track Ordering Probe** (`compareAlbumTracks` from `src/backend/services/homeChartService.js`):
   - Input: `[{id:'10', n:null}, {id:'2', n:null}, {id:'30', n:2}, {id:'5', n:1}]`
   - Output: `[{id:'5', n:1}, {id:'30', n:2}, {id:'2', n:null}, {id:'10', n:null}]` — matches `track_number ASC NULLS LAST`, tie-broken numerically by `song_id`.
4. **`081` Race-Condition Guard Inspection** (`src/frontend/src/context/AppStore.jsx`, lines 595–629):
   - Verified `albumRequestSequence` + `albumRequestIds.current.get(albumId) !== requestId` prevents stale responses for the *same* `albumId` from overwriting newer requests. Switching album A → B renders keyed by `albumDetailsById[albumId]`, so late responses for A cannot overwrite B's entry. (Confirm via controlled UI test in `PA5-TC-080-001-08`.)
5. **`081`/`082`/`083` Verified Non-Issues (checked during audit & review)**:
   - `albumRepository.js` returns `artist.is_public`, and `albumDetailsService.js` (line 24) maps it cleanly to `isPublic` consumed by `AlbumPage.jsx`.
   - `App.jsx` (lines 265–270) supplies `PlayerContext` with `createCollectionPlayback.playAlbum`, which defaults `albumTracks = collectionTracks`, so `createCardPlayback.playAlbum(tracks)` is safe (`DISC-09` closed).
   - `AlbumPage.jsx` enforces a single Share button (PR `#121`) and persists album saves through `public.user_saved_albums` (migration `011`, RLS enabled, `service_role` only).

---

## 5. SC-001 Evaluation Plan (`033` Semantic Vector Search)

Kept **strictly separate** from the 70 UC test cases (`PA5-16` / `PA5-30`):

| Parameter | Baseline Decision |
| --- | --- |
| **Runner Script** | `src/backend/evaluation/evaluate_semantic_relevance.py` (added in PR `#99`). Currently defaults to 10 sample queries and a 6-song fallback catalog. |
| **Catalog Snapshot & Checksum Formula** | Pin the disposable Supabase catalog prepared in `PA5-11` (≥ 51 playable songs across Vietnamese/English moods, genres, sparse metadata, and hidden/restricted controls) as an approved snapshot manifest JSON (`snapshot_id` as a non-empty **string**, 64-hex `sha256`, `song_count >= 51`, `approved: true`). Compute `sha256` with `evaluate_semantic_relevance._catalog_sha256()` over **every field read by `semantic_engine.py`**: `song_id`, `title`, `artist`, `album`, `genre`, `lyrics`, `total_plays`, and all 14 `AUDIO_FIELDS` (`tempo`, `bpm`, `key`, `mode`, `energy`, `valence`, `danceability`, `acousticness`, `instrumentalness`, `speechiness`, `loudness`, `liveness`, `time_signature`, `duration`). Sort rows by `song_id`; canonicalize numeric values (`100 == 100.0 == "100"`, `0 != None`); serialize with `json.dumps(..., ensure_ascii=False, sort_keys=True, separators=(",", ":"), allow_nan=False)` and hash UTF-8 bytes with SHA-256. Pass `--approved-snapshot <manifest.json>` for **both** report generation and `--score-report`; arbitrary `--snapshot-id` values, non-string IDs, and `DEFAULT_SAMPLE_CATALOG` never produce `approved: true`. |
| **Query Set** | Expand to **≥ 100 unique PII-free mood/context queries** covering: Vietnamese mood/context (diacritics + no diacritics), English mood/context, instrumental/duration intent, and low-lexical-overlap paraphrases. Keep negative/out-of-domain probes in a **separate** set outside the SC-001 ≥ 100 denominator (aligned with review PR `#139`). Store newline-delimited under version control (no user emails/names). `load_queries()` no longer caps input at 100 lines before filtering, so runs with fallback queries still retain ≥ 100 eligible semantic queries after filtering. |
| **Vector Index & Actual Mode** | Run with real MiniLM (`paraphrase-multilingual-MiniLM-L12-v2`) + ChromaDB. Record **per-query `search_mode`** (sourced from `engine.last_search_mode` in `semantic_engine.py`, lines 591–607) alongside `vector_enabled`, because `vector_enabled` can remain `true` even after an individual query falls back to `keyword_fallback`. |
| **Scoring Scale** | Human rating `1–5` per query based on top-5 results (`4` = clearly relevant, `5` = strong match satisfying stated intent; multiple valid interpretations allowed). Queries with empty or invalid `top_results` (e.g., `[]`, `[{}]`, missing `id`/`score`) are **always counted as not relevant** in the denominator regardless of `human_score_1_to_5` (including `null`). |
| **Pass Threshold & Guard** | **≥ 80.0%** of unique scored semantic queries with at least one valid result and rating **≥ 4**, evaluated **only when**: (1) the report snapshot matches the `--approved-snapshot` `PA5-11` manifest (`source` non-empty string and not `"sample_default"`, `approved: true`, `snapshot_id` non-empty string matching manifest, valid 64-hex `sha256` over all ranking fields, integer `song_count >= 51`), (2) mode filtering (`search_mode == "semantic"`) and query deduplication run **before** inspecting scores, yielding **≥ 100 unique semantic queries**, and (3) **no** unique semantic query with valid results is left unscored (`INCOMPLETE`). Covered by `src/ai-service/tests/test_evaluate_semantic_relevance.py`. |
| **Proposed Evaluators** | Primary: **Nguyễn Khánh Đăng** · Cross-check sample (≥ 20 queries): **Lê Công Minh Nhựt** (to confirm before `PA5-16`). |

---

## 6. Test Case Inventory & Spec Kit Reconciliation (7 UCs · 70 Planned Cases)

| UC | Feature | Planned Wave & IDs | Spec Kit / Quickstart Source | Reconciliation Decision (`Keep` / `Update` / `Add`) |
| --- | --- | --- | --- | --- |
| `UC-030-001` | `031` Metadata Search | Wave 1 · `PA5-TC-030-001-01..10` | `specs/030-search/031-metadata-search/quickstart.md` (API + UI 1–6) | **Keep** title/artist/album/playlist, filter, sort, pagination, empty & error states. **Add** explicit minimum-length boundary, deduplicated pagination fixture, and stale-data prevention when search service disconnects (`-06`, `-08`, `-10`). |
| `UC-030-002` | `032` AI Lyrics Search | Wave 2 · `PA5-TC-030-002-01..10` | `specs/030-search/032-ai-lyrics-search/quickstart.md` (Scenarios 1–10) | **Update** timeout reference from 5s → 3s (`-09`); **Update** expectation notes for `DG-1` Option A (`-02`: low-lexical-overlap paraphrase must be validated against real vector ranking + actual `search_mode`, never mode label alone). **Add** 200/201-char trim boundary, >20 items + restricted song exclusion, and out-of-order response guard (`-05`, `-07`, `-10`). |
| `UC-030-003` | `033` Semantic Vector Search | Wave 2 · `PA5-TC-030-003-01..10` | `specs/030-search/033-semantic-vector-search/quickstart.md` (Scenarios 1–13) | **Update** validator assertions from legacy `valid` to `error`/`details` (`-06`); **Keep** guest-rejection/Listener-only check (`-05`, locked by `DG-2`). **Keep** 1,500 ms fallback, malformed response, Vietnamese mood + emoji, sparse metadata, dedupe/visibility filter (`-01..04`, `-07..10`). **Separate** `SC-001` 100-query evaluation into Section 5. |
| `UC-030-004` | `031` Local Search History | Wave 1 · `PA5-TC-030-004-01..10` | `specs/030-search/031-metadata-search/spec.md` (`FR-019`), `quickstart.md` (UI 4) | **Keep** save, dedupe/recency, replay, single delete, clear all, reload persistence. **Add** browser-context isolation, invalid/empty rejection, 10-item cap eviction, and LocalStorage write-failure resilience (`-07..10`). |
| `UC-080-001` | `081` View Album Details | Wave 1 · `PA5-TC-080-001-01..10` | `specs/080-album-interaction/081-album-details/quickstart.md` (Walkthrough 1–6) | **Keep** catalog open, direct URL, empty album, missing cover/metadata, 404, retry, race condition. **Add** hidden-track ordering verification (`track_number` + `song_id`), Back navigation restore, and progressive track loading (`-05`, `-06`, `-09`). |
| `UC-080-002` | `082` Play Album Tracklist | Wave 2 · `PA5-TC-080-002-01..10` | `specs/080-album-interaction/082-album-tracklist/quickstart.md` (Walkthrough 1–10) | **Update** queue preservation expectation to match **`PA4-D03`** (`-04`: unrelated upcoming tracks stay after album); **Add** explicit album **re-play** check (`PA4-D03`: rebuild album segment without duplicates — note `AlbumPage.jsx` line 161 currently calls `togglePlayback()` when `albumIsActive`). **Update** guest playback expectation pending `DISC-08` (`-10`). **Keep** play all, middle track, add all, skip unavailable, empty album, mid-queue revocation, >50 queue limit, reload resume (`-01..03`, `-05..09`). |
| `UC-080-003` | `083` Save and Share Album | Wave 2 · `PA5-TC-080-003-01..10` | `specs/080-album-interaction/083-save-and-share-album/quickstart.md` (Walkthrough 1–8) | **Update** share control check from 5 social buttons to the **single Share button** per PR `#121` (`-06`). **Keep** save/unsave persistence via migration `011`, cross-account isolation, guest login gate, share link opening album, unavailable link, API failure rollback, and clipboard fallback (`-01..05`, `-07..10`). |

---

## 7. Schema and Migration Dependency Audit (Handoff to `PA5-11`)

### 7.1 Migrations Directly Governing `030` / `080`

```mermaid
flowchart LR
    M001["001_auth_tables.sql"] --> M011["011_saved_albums.sql"]
    M003["003_artist_visibility.sql"] --> M004["004_artist_profile_read_policy.sql"]
    M004 --> M005["005_artist_follows.sql"]
    M004 --> M006["006_artist_studio_reads.sql"]
    M005 --> M006
    M008["008_playlist_schema_alignment.sql"] --> M014["014_artist_profile_content.sql"]
    M004 --> M014
    M006 --> M014
    M014 --> M019["019_playable_catalog.sql"]
    M019 --> M020["020_public_song_credits.sql"]
    M021ID["021_listening_history_event_idempotency.sql"] --> M022EV["022_public_play_count_events.sql"]
    M022EV --> M029["029_song_total_plays.sql"]
    M020 --> M022CR["022_catalog_song_artist_roles.sql"]
    M021FT["021_song_featured_artist.sql"] --> M022CR
    M022CR --> M023["023_artist_names_and_album_track_order.sql"]
    M023 --> API["albumRepository / searchRepository / semantic_catalog"]
    M029 --> API
    M011 --> SAVE["savedAlbumRepository (user_saved_albums)"]
```

| Migration File | Schema Object(s) | Dependency / Note |
| --- | --- | --- |
| `004_artist_profile_read_policy.sql` | View `public.artist_profile_public` (`security_barrier = true`) | Requires `users`/`artists` schema and `003_artist_visibility.sql`; **strict prerequisite** for `006`, `014`, `019_playable_catalog.sql`, and `022_catalog_song_artist_roles.sql`. |
| `006_artist_studio_reads.sql` | `songs.management_artist_id`, `songs.artist_preference`, `songs.admin_restricted`, `songs.deleted_at` | Requires `003`, `004`, and `005_artist_follows.sql`; **strict prerequisite** for `014` and `019_playable_catalog.sql` moderation/visibility filters. |
| `011_saved_albums.sql` | `public.user_saved_albums` (`user_id text`, `album_id text`) | References `public.users(id)` `ON DELETE CASCADE`; RLS enabled; `service_role` only. |
| `014_artist_profile_content.sql` | Table `public.artist_song_credits` (`artist_id`, `song_id`), **`songs.release_date`**, `albums.artist_profile_public`, `artist_official_playlists` | Requires `003`/`004`, `006`, and `008_playlist_schema_alignment.sql`; **strict prerequisite** for **`019_playable_catalog.sql`** (so `SELECT s.*` captures `s.release_date`) and `020_public_song_credits.sql`. |
| `019_playable_catalog.sql` | View `public.playable_catalog_songs` (`security_invoker = true`) | Must run **after** `014_artist_profile_content.sql` (which adds `songs.release_date`; `019` expands `SELECT s.*` at creation time, otherwise `020` fails with `column s.release_date does not exist`). Also relies on `004` and `006`. |
| `020_public_song_credits.sql` | Functions `catalog_song_artist_credits`, `artist_profile_song_candidates` | Must run **after** `014` (`artist_song_credits`, `songs.release_date`) and `019` (`playable_catalog_songs`); prerequisite for `022_catalog_song_artist_roles.sql` and `023`. |
| `021_song_featured_artist.sql` | `songs.featured_artist_id bigint` (FK `artists.artist_id`) | **Strict prerequisite** for `022_catalog_song_artist_roles.sql` and `023_artist_names_and_album_track_order.sql` (`catalog_song_artist_credit_roles`). |
| `022_catalog_song_artist_roles.sql` | Creates `catalog_song_artist_credit_roles` (uses `u.display_name`) and updates `catalog_song_artist_credits` | Must run **after** `004`, `014`, `020`, `021_song_featured_artist.sql`, and **before** `023_artist_names_and_album_track_order.sql` (otherwise `022` overwrites `023`'s `a.name::text` fix with `u.display_name`). |
| `021_listening_history_event_idempotency.sql` + `022_public_play_count_events.sql` | `public.public_play_events` | Strict prerequisite for `029_song_total_plays.sql` (explicit `RAISE EXCEPTION` guard if `022` is missing). |
| `023_artist_names_and_album_track_order.sql` | `songs.track_number integer`, updates `playable_catalog_songs`, overrides `catalog_song_artist_credit_roles` (`a.name::text`) & `artist_profile_song_candidates` | Must run **after** `019`, `020`, `021_song_featured_artist.sql`, and `022_catalog_song_artist_roles.sql`; required for deterministic album ordering (`PR #120`). |
| `029_song_total_plays.sql` | Trigger `public_play_events_count_song_play` on `songs.total_plays` | Drives `total_plays` tie-breaking in `031`, `032`, `033`, and album play counts (`PR #119`). |

> When building a fresh catalog in `PA5-11`, apply `003 → 004 → 005 → 006`, `008 + 004 + 006 → 014 → 019 → 020`, and `020 + 021_song_featured_artist.sql → 022_catalog_song_artist_roles.sql → 023` in exact order (alongside `021_listening_history_event_idempotency.sql → 022_public_play_count_events.sql → 029`), or verify and document that the starting snapshot already includes those objects. *(See also review PR `#139` targeting `docs/pa5-07`.)*

### 7.2 Duplicate Numeric Migration Prefixes (Risk `R05`)

Ten numeric prefixes appear more than once in `src/database/migrations/`. Any automated runner sorting purely by prefix must use the **full filename and explicit dependency manifest** in `PA5-11`:

- `003`: `003_artist_visibility.sql`, `003_playlist_management.sql`
- `009`: `009_playlist_collaboration_preserve_visibility.sql`, `009_song_comments.sql`
- `012`: `012_artist_studio_metadata.sql`, `012_playlist_collaboration_reorder_serialization.sql`, `012_playlist_workflows.sql`
- `013`: `013_artist_studio_lifecycle.sql`, `013_catalog_workflow_filters.sql`
- `019`: `019_admin_platform_statistics.sql`, `019_playable_catalog.sql`
- `021`: `021_listening_history_event_idempotency.sql`, `021_playlist_idempotent_saves.sql`, `021_song_featured_artist.sql`
- `022`: `022_catalog_song_artist_roles.sql`, `022_public_play_count_events.sql`
- `023`: `023_artist_names_and_album_track_order.sql`, `023_playlist_invitations.sql`
- `024`: `024_artist_profile_track_list.sql`, `024_playlist_invitation_and_history_retry_fixes.sql`
- `025`: `025_public_listener_and_follower_counts.sql`, `025_song_comment_replies.sql`

### 7.3 `docs/design/database/er-diagram.md` Drift

`er-diagram.md` requires updates in `PA5-43` because it:

1. Lists `users.user_id`, whereas `011_saved_albums.sql` references `public.users(id)`.
2. Omits `user_saved_albums` (`011`), `playable_catalog_songs` (`019`/`023`), `artist_profile_public`, `artist_song_credits`, `public_play_events` (`022`), `songs.track_number` (`023`), and `songs.total_plays` (`029`).

---

## 8. Handoff Checklist

- [ ] **Lê Công Minh Nhựt (Reviewer):** Review this audit, confirm `DG-1` (`032` Option A: semantic `songs_lyrics` upgrade) and `DG-2` (`033` Listener-only), both locked by Đăng, and confirm evaluator support for `SC-001`.
- [ ] **Nguyễn Thanh Huy:** Use `PA4-D03` as the locked baseline for `DG-3` (`082` `playAlbum` queue preservation & replay) and incorporate baseline conditions into `PA5-13` Test Plan.
- [ ] **Thái Hoàng (Jira):** Link `PA5-07` evidence (`394a502`) and open/track follow-up items for `PA5-21` (`DISC-01`, `DISC-02`, `DISC-03`, `DISC-04` auth enforcement, `DISC-07`) and `PA5-43` (`DISC-06`, `033/spec.md` line 159 + `semantic-search.md`, `032/spec.md`, `082/spec.md` `FR-004`, `DISC-10`, `DISC-11`, ER diagram).
- [ ] **Next for Đăng:** Execute `PA5-11` using the updated migration dependency graph (`003→004→005→006`, `008+004+006→014→019→020`, `020+021_song_featured_artist→022_catalog_song_artist_roles→023`, `021_listening_history_event_idempotency→022_public_play_count_events→029`, Section 7.1) and duplicate-prefix warnings (Section 7.2); draft 70 detailed cases in `docs/test/pa5/cases/dang.md` (`PA5-16`, including explicit `082` album replay check) and implement `DG-1`/`DG-2`/`DG-3` (active-album replay button decision) fixes in `PA5-21`.
