# PA5-05 · 102 Personalized Recommendations

The 2026-12-27 run used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. Express loaded the catalog and listener signals from the disposable database. FastAPI ranked metadata through `/ai/recommend` with `catalog-affinity-v1`. [Feature 102 specification](../../../../specs/100-ai-recommendations/102-personalized-recommendations/spec.md), [quickstart](../../../../specs/100-ai-recommendations/102-personalized-recommendations/quickstart.md), [recommendation service](../../../../src/backend/services/recommendationService.js), [environment and automated checks](101-listening-history-analysis.md).

PR #79 switched the runtime path from demo IDs to Supabase catalog records. The PA5-05 run exercised that path with playable synthetic tracks. [PR #79](https://github.com/lecongminhnhut/AuraTune_G10/pull/79), [earlier Group 100 evidence](../../100_AI_Recommendations_evidence.md).

## Test data

| Track ID | Title | Artist | Stored `songs.genre` | Popularity |
| --- | --- | --- | --- | --- |
| `77001` | PA5 Alpha Tone | PA5 Studio A | `RnB` | 500 |
| `77002` | PA5 Quiet Tone | PA5 Studio A | `RnB` | 350 |
| `77003` | PA5 Focus Tone | PA5 Studio B | Soundtrack | 200 |
| `77004` | PA5 Threshold Tone | PA5 Studio B | Soundtrack | 400 |
| `77005` | PA5 Current Tone | PA5 Studio C | Pop | 900 |
| `77006` | PA5 Queue Tone | PA5 Studio B | Soundtrack | 600 |
| `77007` | PA5 Alpha Tone | PA5 Studio C | Pop | 700 |
| `77008` | PA5 Partner Tone | PA5 Studio A | `RnB` | 100 |

A liked `77001`. C0 had an empty listening history. The seed and local proxy capture record both listener histories and the exact signals sent to FastAPI. [Seed and API capture](runs/2026-12-27-api-and-seed.json).

B's three plays in the 27 December seed were all `Soundtrack` and totaled 150 seconds.

| Local date (UTC+7) | Track ID | Seconds |
| --- | --- | --- |
| 2026-12-26 | `77003` | 40 |
| 2026-12-25 | `77004` | 50 |
| 2026-12-23 | `77006` | 60 |

At 10:34:31.560, the proxy recorded B's `POST /ai/recommend` with `played_song_ids=[77003,77004,77006]`, `liked_song_ids=[77006]` and `followed_artist_ids=[77102]` (PA5 Studio B). FastAPI returned HTTP 200 with `catalog-affinity-v1` and `[77006,77004,77003]`. The API returned the same ordered IDs for B. [B's ranking payload](runs/2026-12-27-api-and-seed.json).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-100-002-01` | `PA5-RUN-100-002-01-01` | 10:34:31 and 10:41:06 | Live local API and Chromium. Asked for `type=song&limit=5` and opened the `77001` recommendation card. | A gets its personalized order and the selected ID plays. | A returned HTTP 200 with `is_fallback:false` and `[77001,77002,77008,77003,77006]`. B returned `[77006,77004,77003]`. The separate range request returned HTTP 206, and Chromium played `77001` to 0.249 s. | Pass |
| `PA5-TC-100-002-03` | `PA5-RUN-100-002-03-01` | 10:34:31 | Live local API. Compared A's 29- and 30-second rows with the `/ai/recommend` payload. | `77003/30s` contributes a listening signal. `77004/29s` stays outside the signal. | `played_song_ids=[77001,77002,77003]`. FastAPI returned HTTP 200 with `catalog-affinity-v1`. Track `77004` remained a catalog candidate outside the top five. | Pass |
| `PA5-TC-100-002-07` | `PA5-RUN-100-002-07-01` | 10:34:31 | Live local API. Requested personalized recommendations as C0. | The popular-track list with `COLD_START`. | HTTP 200 with `is_fallback:true`, `COLD_START` and `[77005,77007,77006,77001,77004]`. The proxy recorded ranking requests for A and B. | Pass |

## Follow-up

Check the cold-start badge and distinct A/B sessions on the demo UI. For PA5-14, assert `is_fallback: false` in the ranking success case and verify the exact IDs present in the FastAPI request near the 29/30-second boundary.
