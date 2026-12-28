# PA5-05 · 121 Conversational Interface

The 2026-12-27 API and Chromium runs used commit `f9d5a390dad747785bb4a8109c38317564753c6c` and seed `PA5-05-tone-v1`. Times are in UTC+7. The build entry was `assets/index-CCPMo6Ru.js`. This evidence covers `UC-120-001` and the `/clear` flow in `UC-120-004`. [Feature 121 specification](../../../../specs/120-ai-conversational-agent/121-conversational-interface/spec.md), [quickstart](../../../../specs/120-ai-conversational-agent/121-conversational-interface/quickstart.md), [clear conversation use case](../../../requirements/use-cases/120-ai-conversational-agent/UC-120-004-clear-conversation-history.md), [environment](101-listening-history-analysis.md#environment).

## Service and provider checks

| Endpoint | Observation at 10:34:29 |
| --- | --- |
| Express `GET /api/v1/agent/health` | HTTP 200 and `online` in 4 ms. Response field `latencyMs` was 5 ms. |
| FastAPI `GET /ai/health` | HTTP 200 and `online` in 3 ms. The configured chat model was `gemini-2.5-flash`. |
| Isolated timeout FastAPI `GET /ai/health` | HTTP 200 and `online` in 3 ms. Its chat timeout was set to 0.01 seconds. |

The successful streamed turn confirmed the provider path. Both the API and Chromium reported `done.source.provider=gemini` and `done.source.model=gemini-3.5-flash-lite`. [Agent conversation service](../../../../src/backend/services/agentConversationService.js), [earlier Group 120 evidence](../../120_AI_Conversational_Agent_evidence.md), [PR #93](https://github.com/lecongminhnhut/AuraTune_G10/pull/93).

## Representative cases

These records belong to [PA5-RUN-M0-20261227](pa5-05-test-runs.md#original-m0-run).

| Case | Run ID | Time | Mode and action | Expected | Observed | Status |
| --- | --- | --- | --- | --- | --- | --- |
| `PA5-TC-120-001-02` | `PA5-RUN-120-001-02-01` | 10:34:31–10:34:33 and 10:41:11 | Live Gemini over the SSE API and Chromium. Asked for a multi-line reply with `77002` playing and `[77003,77008]` queued. | Text appears before the single `done`. The current track and queue keep the same IDs and order. | API returned eight `text` frames, first at 1974 ms, and one `done` at 2209 ms. Chromium returned six `text` frames, first at 2042 ms, and one `done` at 2214 ms. Chat grew before `done`, and `77002` advanced from 0.593 to 3.806 s with the queue unchanged. | Pass |
| `PA5-TC-120-004-01` | `PA5-RUN-120-004-01-01` | 10:43:19 | Chromium UI on the live local stack. Ran `/clear` after a workflow and `/help`. | Clear the visible transcript and restore the welcome view while playback continues. | Visible workflows went from one to zero and the welcome view returned. The command sent zero chat POSTs. `77002` advanced from 6.098 to 8.493 s and the queue kept its order and occurrence IDs. | Pass |
| `PA5-TC-120-004-03` | `PA5-RUN-120-004-03-01` | 10:43:19 | Chromium UI on the live local stack. Recalled commands with ArrowUp, dismissed the suggestions with Escape and continued from the start of the input. | Recall `/clear`, `/help` and the preceding prompt after clearing the transcript. | All three entries were recalled. When suggestions were open, ArrowUp navigated the suggestion list and kept `/clear` in the input. | Pass |

## Automated checks

| Directory | Mode | Exit | Passed | Failed | Skipped |
| --- | --- | --- | --- | --- | --- |
| `src/backend` | Rule-based intent, SSE fixtures and contracts at 10:27:10 | 0 | 22 | 0 | 0 |
| `src/ai-service` | Metadata ranking and agent stream with monkeypatched provider | 0 | 10 | 0 | 0 |
| `src/frontend` | Terminal, stream parser and workflow runner tests at 10:41:32 | 0 | 13 | 0 | 0 |
| `src/frontend` | Four Chromium fixture cases at 10:43:02, using the temporary selector adjustment described below | 0 | 4 | 0 | 0 |

From `src/backend`

```sh
node --test tests/integration/intentQuickstartScenarios.test.js tests/contracts/agentHealthContract.test.js tests/contracts/agentChatStreamingContract.test.js tests/contracts/agentWorkflowV2.contract.test.js
```

The combined Python command is recorded with the shared ranking run. [FastAPI automated checks](101-listening-history-analysis.md#automated-checks).

From `src/frontend`

```sh
node --import ./tests/register-loader.js --test tests/components/AIHostChatTerminalCommands.test.jsx tests/utils/agentWorkflowStream.test.js tests/components/chat/agentWorkflowRunner.test.js
```

The original Chromium run of `agentWorkflowResilience.spec.js`, `agentWorkflowPlayback.spec.js` and `agentWorkflowConfirmation.spec.js` exited 1 at 10:28:38 at the shared fixture's `Chào Workflow listener` check. The current home view showed an account button after sign-in. A temporary loader waited for `Tài khoản: Workflow listener` and reran the cases matched by `chat renders each text delta`, `chat, catalog and Gemini failures`, `clear queue requires consent` and `a natural workflow`. All four passed. [Common fixture](../../../../src/frontend/e2e/fixtures/agentWorkflowBrowser.js#L161), [Chromium resilience tests](../../../../src/frontend/e2e/agentWorkflowResilience.spec.js).

## Follow-up

The shared Chromium fixture now waits for the account button with the test listener's name. PA5-14 can use the normal browser suite and keep separate assertions for transcript clearing and command recall. Repeat the live-provider case on the pinned demo build. The historical provider 404 scenario still needs a dedicated live run. The old single-frame symptom did not reproduce on the tested local build. [Official sign-in fixture](../../../../src/frontend/e2e/fixtures/agentWorkflowBrowser.js), [test run index](pa5-05-test-runs.md).
