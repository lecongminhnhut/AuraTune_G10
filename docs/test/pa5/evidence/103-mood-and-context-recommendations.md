# PA5-05 · 103 Mood and Context Recommendations

The 2026-12-27 run used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. Express selected the candidate catalog records by tag, and FastAPI ranked their metadata via `/ai/recommend/mood` with `catalog-mood-v1`. In this seed, `chill` maps to R&B and `focus` maps to Soundtrack. [Feature 103 specification](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/spec.md), [quickstart](../../../../specs/100-ai-recommendations/103-mood-and-context-recommendations/quickstart.md), [mood service](../../../../src/backend/services/moodRecommendationService.js), [environment and Node suite](101-listening-history-analysis.md), [seed catalog](102-personalized-recommendations.md#test-data).

## Representative cases

| Case | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- |
| `PA5-TC-100-003-01` | 10:34:31 and 10:41:38 | Live local API and Chromium. Selected `chill` as A and played the `77001` card. | The IDs match the `chill` catalog and the selected track plays. | HTTP 200 with `tag:chill` and `[77001,77002,77008]`. Chromium played the synthetic media for `77001`. | Pass |
| `PA5-TC-100-003-02` | 10:34:31 and 10:41:28 | Live local API and Chromium. Switched to `focus`. | A different list containing the `focus` catalog IDs. | HTTP 200 with `tag:focus` and `[77006,77004,77003]`. Chromium showed the three corresponding cards. | Pass |
| `PA5-TC-100-003-05` | 10:41:36 | Chromium timing fixture. Held the real `chill` response, selected `focus`, then released `chill` after the `focus` cards appeared. | The selected tag and visible results stay on `focus`. | The same three `focus` cards appeared in the same order before and after the delayed response. | Pass |

## Follow-up

Keep the response-order assertion in PA5-14 and repeat the catalog and playback checks with the approved demo tags and playable IDs. The browser fixture supplied the timing for this run. [Mood UI](../../../../src/frontend/src/components/mood/MoodDiscoverySection.jsx), [earlier Group 100 evidence](../../100_AI_Recommendations_evidence.md).
