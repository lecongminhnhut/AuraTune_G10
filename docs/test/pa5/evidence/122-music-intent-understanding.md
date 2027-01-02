# PA5-05 · 122 Music Intent Understanding

The 2026-12-27 API run used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and listener A from `PA5-05-tone-v1`. `POST /api/v1/agent/intent/analyze` took `rawPrompt` and used the rule-based Tier 2 analyzer on this setup. The live Gemini chat runs are recorded with the workflow evidence. [Feature 122 specification](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/spec.md), [intent service](../../../../src/backend/services/intentUnderstandingService.js), [Host environment and automated checks](121-conversational-interface.md), [live workflows](123-real-time-music-assistance.md).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time (UTC+7) | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-120-002-01` | `PA5-RUN-120-002-01-01` | 10:40:46 | Live local rule-based API. Requested PA5 Alpha Tone by PA5 Studio A. | `play_music`, `complete`, with both named entities. | HTTP 200 in 14 ms with the expected intent and completeness, both entities and `controlAction:play`. | Pass |
| `PA5-TC-120-002-05` | `PA5-RUN-120-002-05-01` | 10:40:46 | Live local rule-based API. Sent `Bật nhạc lên`. | `play_music`, `missing_parameters`, with default `personalized_or_trending`. | HTTP 200 in 14 ms with the expected intent, completeness and default. | Pass |

The `Pass` for `PA5-TC-120-002-01` applies to the rule-based API run. The live Gemini run for this case is still pending in PA5-28. Run the play request through Gemini and record the intent, song title, artist, and provider.

A setup request using `prompt` returned HTTP 400. The two case results use the contract field `rawPrompt`. [Intent API contract](../../../../specs/120-ai-conversational-agent/122-music-intent-understanding/contracts/music-intent-understanding-api.json), [quickstart tests](../../../../src/backend/tests/integration/intentQuickstartScenarios.test.js).

## Follow-up

For PA5-14, label the direct intent cases as rule-based API checks and record Gemini chat as its own execution mode.
