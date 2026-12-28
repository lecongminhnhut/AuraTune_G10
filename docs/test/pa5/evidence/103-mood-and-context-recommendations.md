# PA5-05 · 103 Mood and Context Recommendations

The 2026-12-27 run used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. Express selected candidates and FastAPI ranked their metadata via `/ai/recommend/mood` with `catalog-mood-v1`. [Feature 103 specification](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/spec.md), [quickstart](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/quickstart.md), [mood service](../../../../src/backend/services/moodRecommendationService.js), [environment and Node suite](101-listening-history-analysis.md), [seed catalog](102-personalized-recommendations.md#test-data).

## How the seed matched each tag

The seed stored `RnB` on tracks `77001`, `77002` and `77008`. The mood selector normalizes it to `rnb`, which is in `MOOD_GENRES.chill`. `R&B` is the statistics display label and would normalize to `rb`, outside that list. `Soundtrack` normalizes to `soundtrack` and matches `focus`. [Genre matching](../../../../src/backend/repositories/moodCatalogRepository.js#L237), [statistics labels](../../../../src/backend/services/listeningAnalysisService.js#L7).

The test seeded `songs.genre` and used the genre match for both tags. The catalog reader passes through `mood_tags` when the field is present. The baseline and repository migrations at the tested SHA have no column definition for it. [Catalog reader](../../../../src/backend/repositories/catalogRepository.js#L132), [baseline](../../../../src/backend/tests/integration/services/supabase/baseline.sql), [migrations](../../../../src/database/migrations).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-100-003-01` | `PA5-RUN-100-003-01-01` | 10:34:31 and 10:41:38 | Live local API and Chromium. Selected `chill` as A and played the `77001` card. | The IDs match the `chill` catalog and the selected track plays. | HTTP 200 with `tag:chill` and `[77001,77002,77008]`. All three records returned genre `RnB`. Chromium played the synthetic media for `77001`. | Pass |
| `PA5-TC-100-003-02` | `PA5-RUN-100-003-02-01` | 10:34:31 and 10:41:28 | Live local API and Chromium. Switched to `focus`. | A different list containing the `focus` catalog IDs. | HTTP 200 with `tag:focus` and `[77006,77004,77003]`. All three records returned genre `Soundtrack`. Chromium showed the three corresponding cards. | Pass |
| `PA5-TC-100-003-05` | `PA5-RUN-100-003-05-01` | 10:41:36 | Chromium timing fixture. Held the real `chill` response, selected `focus`, then released `chill` after the `focus` cards appeared. | The selected tag and visible results stay on `focus`. | The same three `focus` cards appeared in the same order before and after the delayed response. | Pass |

## Follow-up

This run covered song results for `chill` and `focus`. Public playlists and six tags still need coverage on the demo build. The six tags are `energetic`, `melancholy`, `study_work`, `workout`, `late_night` and `travel_commute`. The license CSV has 17 tracks, including eight HoliznaCC0 rows with an empty `genre`. Those eight need genre or tag metadata before they can contribute to mood results. [Tag taxonomy](../../../../src/backend/constants/moodTaxonomy.js), [license CSV](../../../../src/database/seeds/license-records-uploaded.csv).

In PA5-11, confirm the genre normalization or `mood_tags` migration, which demo tags have playable tracks and a public playlist, and which tag stays empty for the alternative-chip case. Keep the delayed-response assertion in PA5-14 and repeat the checks with the approved catalog. [Mood UI](../../../../src/frontend/src/components/mood/MoodDiscoverySection.jsx), [earlier Group 100 evidence](../../100_AI_Recommendations_evidence.md).
