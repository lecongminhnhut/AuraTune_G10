# PA5-05 test runs

## Original M0 run

`PA5-RUN-M0-20261227` used checkout and build SHA `f9d5a390dad747785bb4a8109c38317564753c6c`, with synthetic catalog `PA5-05-tone-v1`. The run IDs identify the representative-case records. A single case can use evidence from both the API and Chromium. The artifacts retain observed IDs, timings, status and mode. They omit keys, tokens, cookies, test account identifiers and chat text. [Seed and API observations](runs/2026-12-27-api-and-seed.json), [Host stream and player observations](runs/2026-12-27-host-sse.json).

| Feature | Unique cases | Pass | Fail | Observed mode |
| --- | --- | --- | --- | --- |
| [101](101-listening-history-analysis.md) | 2 | 2 | 0 | Live local statistics API |
| [102](102-personalized-recommendations.md) | 3 | 3 | 0 | Two live local catalog cases and one cold-start fallback on the same stack |
| [103](103-mood-and-context-recommendations.md) | 3 | 3 | 0 | Two live local catalog cases and one Chromium response-order fixture |
| [121](121-conversational-interface.md) | 3 | 3 | 0 | One live Gemini stream and two Chromium UI-only `/clear` checks |
| [122](122-music-intent-understanding.md) | 2 | 2 | 0 | Rule-based Tier 2 intent API |
| [123](123-real-time-music-assistance.md) | 4 | 4 | 0 | Three live Gemini workflows and one isolated timeout fallback |
| Total | 17 | 17 | 0 | Six features, with scope per case |

The original automated suites below have their own counts. Historical counts come from the recorded local review. The detailed console excerpts under the follow-up are from 28 December.

| Automated run | Suite and scope | Pass | Fail | Skip | Exit |
| --- | --- | --- | --- | --- | --- |
| `PA5-AUTO-20261227-01` | Node listening, personalized and mood quickstarts with fixtures | 13 | 0 | 0 | 0 |
| `PA5-AUTO-20261227-02` | Node intent quickstart and Host contracts | 22 | 0 | 0 | 0 |
| `PA5-AUTO-20261227-03` | Pytest metadata ranking and agent stream with provider stub | 10 | 0 | 0 | 0 |
| `PA5-AUTO-20261227-04` | Frontend terminal, parser and runner tests | 13 | 0 | 0 | 0 |
| `PA5-AUTO-20261227-05` | Chromium fixture rerun with a temporary selector loader | 4 | 0 | 0 | 0 |

The initial Chromium attempt exited 1 at the old greeting check. The four-case loader rerun above covered a subset. [Original fixture and automated checks](121-conversational-interface.md#automated-checks).

## Review follow-up

`PA5-RUN-100-001-03-01` used checkout `f112ba1` on 28 December. The live local API returned 131 seconds for `range=7` and 166 seconds for both `range=30` and `range=all` after the 35-second control was added ten days in the past. The expired 366-day row remained visible in PostgreSQL and was excluded from the summary. This was a separate API run for the date-window case. [Request and response](runs/2026-12-28-listening-window.json), [expected windows and retention](101-listening-history-analysis.md#date-window-follow-up).

The test changes are in `95d2593`. The Node fixture asserts the 7-day and 365-day windows. The shared Chromium fixture waits for the signed-in account button and allows time for Vite to open the page. In the six-file run before the navigation adjustment, 27 cases passed and one hit the 8-second load timeout. The two confirmation cases then passed on the updated fixture with no temporary loader. [Listening fixture](../../../../src/backend/tests/integration/listeningQuickstartScenarios.test.js), [Chromium fixture](../../../../src/frontend/e2e/fixtures/agentWorkflowBrowser.js), [sanitized console excerpts](runs/2026-12-28-automated-results.txt).

| Automated run | Suite and scope | Pass | Fail | Skip | Exit |
| --- | --- | --- | --- | --- | --- |
| `PA5-AUTO-20261228-01` | Node listening, personalized and mood quickstarts, including the date-window fixture | 14 | 0 | 0 | 0 |
| `PA5-AUTO-20261228-02` | Node intent rules and Host contracts | 22 | 0 | 0 | 0 |
| `PA5-AUTO-20261228-03` | Pytest metadata and provider stub | 10 | 0 | 0 | 0 |
| `PA5-AUTO-20261228-04` | Frontend terminal, parser and runner fixtures | 13 | 0 | 0 | 0 |
| `PA5-AUTO-20261228-05` | All six Chromium workflow files with the account selector and original navigation timeout | 27 | 1 | 0 | 1 |
| `PA5-AUTO-20261228-06` | Both Chromium confirmation cases after the navigation adjustment | 2 | 0 | 0 | 0 |

Keep these suite outcomes separate from the original 17 representative cases when compiling the Test Summary. Demo UI coverage, the approved PA5-11 catalog and T085/T086 are pending. [Catalog requirements](123-real-time-music-assistance.md#catalog-ids-for-demo-and-t085).
