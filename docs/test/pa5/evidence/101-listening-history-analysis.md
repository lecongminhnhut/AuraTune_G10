# PA5-05 · 101 Listening History Analysis

The 2026-12-27 run used `docs/pa5-templates` at `f9d5a390dad747785bb4a8109c38317564753c6c`. All times are in UTC+7. The checkout, Express, FastAPI and browser build used the same SHA. These two cases exercised the API. [Feature 101 specification](../../../../specs/100-ai-recommendations/101-listening-history-analysis/spec.md), [quickstart](../../../../specs/100-ai-recommendations/101-listening-history-analysis/quickstart.md), [earlier Group 100 evidence](../../100_AI_Recommendations_evidence.md).

## Environment

| Component | Configuration or observation |
| --- | --- |
| Runtime | Windows, Node 24.13.1, Express 4.22.3, Python 3.13.3, FastAPI 0.162.2 and Uvicorn 0.54.0 |
| Database | Disposable Supabase stack with CLI 2.76.17, PostgreSQL 17.6 and the repository migrations including the CI baseline. PostgREST returned HTTP 200 in 558 ms during startup. |
| Express health | `GET /api/health` returned HTTP 200 and `ok` in 35 ms at 10:34:29. |
| Browser build | Vite 5.4.21 built `assets/index-CCPMo6Ru.js` at 10:40:58. Chromium 156.0.8078.4 and Playwright 1.64.1 ran the browser cases linked below. |
| Seed | `PA5-05-tone-v1` with eight synthetic WAV tracks and the account aliases A, B and C0. C0 was newly registered. |

A had `77001/60s` and `77002/41s` with stored genre `RnB`, then `77003/30s` and `77004/29s` with `Soundtrack`. The rows were seeded 1, 2, 3 and 10 days before the run. The raw SQL totals were 101 seconds over two `RnB` rows and 59 seconds over two `Soundtrack` rows. Applying the 30-second minimum gives 131 seconds over three eligible plays. The statistics API displays `RnB` as `R&B`. The `7` window ran from approximately 10:34 on 2026-12-20 until the request on 2026-12-27. The `all` window uses the repository's 365-day lookback. [History repository](../../../../src/backend/repositories/historyRepository.js#L59), [statistics labels](../../../../src/backend/services/listeningAnalysisService.js#L7).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-100-001-01` | `PA5-RUN-100-001-01-01` | 10:34:29–10:34:37 | Live local API. Called `GET /api/v1/users/me/stats/listening-analysis` for A with `range=all` and `range=7`. | 131 seconds and three eligible plays in both windows. | Both returned HTTP 200, 131 seconds, three plays and `2 phút`. B returned 150 seconds over three plays. C0 returned zero. | Pass |
| `PA5-TC-100-001-02` | `PA5-RUN-100-001-02-01` | Same run | Live local API. Compared A's `topGenres` with the seeded ledger. | R&B first with 101 seconds, Soundtrack second with 30 seconds. | Both responses returned `[[1,"R&B",101],[2,"Soundtrack",30]]`. | Pass |

## Automated checks

The following command ran from `src/backend` at 10:27:02. It exited 0 with 13 passed, 0 failed and 0 skipped. The tests used fixtures. The recommendation suite also accepted fallback on a `fetch failed` branch. The live ranking observations are in the 102 evidence. [Listening quickstart tests](../../../../src/backend/tests/integration/listeningQuickstartScenarios.test.js), [personalized ranking evidence](102-personalized-recommendations.md), [mood evidence](103-mood-and-context-recommendations.md).

```sh
node --test tests/integration/listeningQuickstartScenarios.test.js tests/integration/recommendationQuickstartScenarios.test.js tests/integration/moodQuickstartScenarios.test.js
```

The combined metadata-ranking and agent-stream suite ran from `src/ai-service` with project Python 3.13. It used a monkeypatched provider and exited 0 with 10 passed, 0 failed and 0 skipped.

```powershell
py -3.13 -B -m pytest -p no:cacheprovider -q tests/test_recommendations.py tests/test_agent_stream.py
```

## Date-window follow-up

On 27 December, the only row outside seven days lasted 29 seconds. Both windows returned 131 seconds, so the original seed could verify the duration threshold without isolating the date filter.

`PA5-RUN-100-001-03-01` ran the Express stats route against disposable Supabase PostgREST on 28 December at checkout `f112ba1`. The run re-created A's original four plays, then inserted `77004/35s` from 10 days earlier and `77005/45s` from 366 days earlier. SQL confirmed all six rows existed and totaled 240 seconds before the API filter.

| Range | Before the two controls | After the two controls |
| --- | --- | --- |
| `7` | HTTP 200, 131 seconds and 3 plays | HTTP 200, 131 seconds and 3 plays |
| `30` | Not called | HTTP 200, 166 seconds and 4 plays |
| `all` | HTTP 200, 131 seconds and 3 plays | HTTP 200, 166 seconds and 4 plays |

The 35-second control increased Soundtrack from 30 to 65 seconds for `all`. The 29-second and 366-day controls were excluded. `101-FR-013` covers all available eligible history. Feature 071 defines the available retention window as 365 days, and Feature 072 applies that rule to the all-time summary. Migration 010 schedules expired-history cleanup where supported. The read path applies the same limit even while an expired row is still present. [Live request and response](runs/2026-12-28-listening-window.json), [071 retention policy](../../../../specs/070-listening-history/071-listening-history/spec.md#functional-requirements), [072 analytics contract](../../../../specs/070-listening-history/072-listening-duration-analytics/contracts/listening-analytics.md), [retention migration](../../../../src/database/migrations/010_listening_history_retention_pagination.sql).

## Follow-up

Carry the date-window control into PA5-14 and repeat the statistics and genre assertions on the demo UI with approved listener history. Scenario 5 in the listening quickstart also covers the seven-day window, the 365-day limit and the duration threshold with a fixture. [Listening quickstart tests](../../../../src/backend/tests/integration/listeningQuickstartScenarios.test.js).
