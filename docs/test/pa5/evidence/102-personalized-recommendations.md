# PA5-05 · 102 Personalized Recommendations

The 2026-12-27 run used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. Express loaded the catalog and listener signals from the disposable database. FastAPI ranked metadata through `/ai/recommend` with `catalog-affinity-v1`. [Feature 102 specification](../../../../specs/100-ai-recommendations/102-personalized-recommendations/spec.md), [quickstart](../../../../specs/100-ai-recommendations/102-personalized-recommendations/quickstart.md), [recommendation service](../../../../src/backend/services/recommendationService.js), [environment and automated checks](101-listening-history-analysis.md).

The PA4 status at `7ce8ca3` recorded demo IDs. PR #79 moved the runtime path onto Supabase catalog records. This run verified that path with a playable synthetic catalog. [PA4 status](../../../PA/feature-status-by-member.md), [PR #79](https://github.com/lecongminhnhut/AuraTune_G10/pull/79), [earlier Group 100 evidence](../../100_AI_Recommendations_evidence.md).

## Test data

| Track ID | Title | Artist | Genre | Popularity |
| --- | --- | --- | --- | --- |
| `77001` | PA5 Alpha Tone | PA5 Studio A | R&B | 500 |
| `77002` | PA5 Quiet Tone | PA5 Studio A | R&B | 350 |
| `77003` | PA5 Focus Tone | PA5 Studio B | Soundtrack | 200 |
| `77004` | PA5 Threshold Tone | PA5 Studio B | Soundtrack | 400 |
| `77005` | PA5 Current Tone | PA5 Studio C | Pop | 900 |
| `77006` | PA5 Queue Tone | PA5 Studio B | Soundtrack | 600 |
| `77007` | PA5 Alpha Tone | PA5 Studio C | Pop | 700 |
| `77008` | PA5 Partner Tone | PA5 Studio A | R&B | 100 |

A liked `77001`. B had eligible plays on `77003`, `77004` and `77006`, liked `77006`, and followed PA5 Studio B (`77102`). C0 had an empty listening history. A local proxy captured the candidate IDs and listener signals sent to FastAPI.

## Representative cases

| Case | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- |
| `PA5-TC-100-002-01` | 10:34:31 and 10:41:06 | Live local API and Chromium. Asked for `type=song&limit=5` and opened the `77001` recommendation card. | A gets its personalized order and the selected ID plays. | A returned HTTP 200 with `is_fallback:false` and `[77001,77002,77008,77003,77006]`. B returned `[77006,77004,77003]`. The separate range request returned HTTP 206, and Chromium played `77001` to 0.249 s. | Pass |
| `PA5-TC-100-002-03` | 10:34:31 | Live local API. Compared A's 29- and 30-second rows with the `/ai/recommend` payload. | `77003/30s` contributes a listening signal. `77004/29s` stays outside the signal. | `played_song_ids=[77001,77002,77003]`. FastAPI returned HTTP 200 with `catalog-affinity-v1`. Track `77004` remained a catalog candidate outside the top five. | Pass |
| `PA5-TC-100-002-07` | 10:34:31 | Live local API. Requested personalized recommendations as C0. | The popular-track list with `COLD_START`. | HTTP 200 with `is_fallback:true`, `COLD_START` and `[77005,77007,77006,77001,77004]`. The proxy recorded ranking requests for A and B. | Pass |

## Follow-up

Check the cold-start badge and distinct A/B sessions on the demo UI. For PA5-14, assert `is_fallback: false` in the ranking success case and verify the exact IDs present in the FastAPI request near the 29/30-second boundary.
