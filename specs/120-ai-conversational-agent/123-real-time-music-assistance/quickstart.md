# Quickstart Validation Guide: Real-Time Music Assistance (Feature 123)

## Overview

Run these cases against the listener experience after the applicable operations in [spec.md](spec.md#listener-operation-matrix) are available. Compare chat with the player, queue, library, history or destination page. Where an owning feature offers an authenticated read API, the same account's readback is also valid evidence for saved state.

## Prerequisites & Environment Setup

1. Use a configured AuraTune test environment with frontend, backend, catalog and AI Host available. For local setup, follow the repository's [runtime instructions](../../../docs/design/architecture/system-architecture.md). Use dedicated test accounts A and B.
2. Seed playable catalog records. A and B below are also used as **track labels** and are distinct from the accounts. For the study query, ensure exactly two eligible matches, tracks A then B, with evidence they are instrumental and suitable for study. Also include a vocal study track to check the instrumental exclusion. Use C as the starting track with enough time left to finish each check and Q as an unrelated upcoming song. For playlist cases, prepare five distinct playable Indie Việt tracks I1–I5 returned in that order.
3. Use a fresh conversation and reset playback, queue, and the test account's affected collections between cases, except for follow-up, confirmation, and Retry within a case. Turn shuffle and repeat off. For the duplicate case, seed the queue directly through the 050 test fixture with two occurrences of the same catalog track. Ordinary queue additions enforce distinct tracks.
4. Use test controls to hold or fail the specified step independently of audio. Initial release acceptance requires Group 050 occurrence-level queue removal and both paths in case 4. The unavailable-item case in [121](../121-conversational-interface/quickstart.md) covers an unavailable dependency.

### Run locally

Use Node.js 24, Python 3.13, the test catalog and an isolated Supabase/Firebase configuration. Install dependencies from the repository root. CI uses CPU PyTorch for AI tests. On Windows, replace `python` below with `py -3.13` if using the Python launcher.

```bash
npm ci
npm --prefix src/frontend ci
npm --prefix src/backend ci
npm --prefix src/database ci
python -m pip install -r src/ai-service/requirements.txt pytest
```

Run each server in its own terminal from the repository root. Use the URL printed by Vite.

```bash
python -m uvicorn main:app --app-dir src/ai-service --port 8000
npm run dev:backend
npm run dev:frontend
```

Run the regression suites below. The v2 fixture cases exercise the [workflow contract](contracts/README.md). For the playlist fault fixture, drop a successful add response or fail the owning adapter after the first verified write. Keep catalog reads, subsequent readback and audio active.

```bash
npm --prefix src/frontend test
npm --prefix src/backend test
python -m pytest -q src/ai-service/tests
```

Run the workflow v2 browser suite from the repository root. It starts its own Vite server,
uses two isolated session fixtures and serves playable test audio to Chromium. It
intercepts only the feature and planner API responses. The player, chat, queue
storage and route transitions are the application components.

```bash
npm --prefix src/frontend exec -- playwright install chromium
npm --prefix src/frontend run test:agent-workflow:browser
```

The backend suite exercises migration `012_playlist_workflows.sql` in PGlite.
For an integration run with a dedicated Supabase test database, apply that
migration after the Group 060 and Group 013 migrations. Use the dedicated
accounts and approved catalog records for the production-facing checks in T085.

Use the browser network inspector or the existing SSE tests to capture planning events and inspect authenticated owner reads. Capture the player track ID, media state and elapsed time, and queue order before sending. Observe the expected effect in the player or owning API rather than relying on chat text. Use the deployed version only for legacy baseline checks. See the [2026-11-30 evidence](../../../docs/test/120_AI_Conversational_Agent_evidence.md).

## Validation Scenarios

| Case | Initial state | User input and actions | Expected checks |
| --- | --- | --- | --- |
| 1. Search, queue and play (FR-002, FR-009, FR-014, FR-016) | C playing, upcoming Q, study fixture available. | Send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. | In chat, verify ordered search results A then B, the completed queue update, and then verified playback of A. Player shows A playing and its elapsed time advances. Queue panel shows Q then B. |
| 2. Quick pause and resume (FR-002, FR-009, SC-001) | C is playing. | Send `/pause`. After verification send `/pause` again, then `/resume`. | C pauses in place and chat confirms. The second pause leaves C paused. Resume continues C from its paused position and chat reports C playing. |
| 3. Focus skill (FR-007–FR-009) | C playing, queue empty, study fixture available. | Send `$focus nhạc không lời, giữ bài đang phát`. | A and B appear once each, in order, and no vocal track is queued. C stays active and elapsed time advances without a reset. Chat reports two additions and the shortfall against five. |
| 4. Review duplicate cleanup (FR-006, FR-013) | C playing; upcoming entries A, B, A represent two occurrences of the same A. | Send `$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên`. Inspect preview and choose Hủy. Resubmit and choose Xác nhận. | The preview identifies the third entry and retained order A, B. Queue stays A, B, A while waiting and after Hủy. After approval it becomes A, B, the first occurrence remains, C continues, and chat confirms the verified removals. |
| 5. Stale approval and clear queue (FR-006, FR-013) | C playing, A and B upcoming. | Send `Xóa hàng chờ`. While the preview waits, add Q manually. Choose Xác nhận on the old preview. If a new preview appears, confirm it. | Old approval makes no changes. The new preview accounts for Q and requires its own approval. After approval the upcoming queue is empty and C keeps playing. |
| 6. Retry a partially filled playlist (FR-009, FR-014, FR-015) | C playing, playlist `Đi làm` absent for A, and Indie Việt fixture available. Arrange for creation to succeed and adding to fail after I1 is saved. | Send `$playlist Đi làm, 5 bài indie Việt`. Inspect library after failure, remove the fault, and select Retry on the failed workflow. | After failure, one private playlist exists, contains I1, and chat shows completed creation and partial or failed adding. After retry the same playlist identity contains I1–I5 once each in order. The account still has exactly one newly created playlist and chat links to it with the verified count. C continues throughout. |
| 7. Retry after a lost acknowledgement (FR-009, FR-015) | Same setup as case 6, but all five tracks commit before the add result is lost. | Send `$playlist Đi làm, 5 bài indie Việt`, then choose Retry after restoring verification. | The playlist identity and membership are already correct. Verify Retry reports completion with one playlist and five distinct saved tracks. |
| 8. Target outside account permissions (FR-005, FR-011) | A is signed in with C playing. B owns a private playlist and has not shared it with A. Record B's playlist membership. | As A send `Thêm bài này vào playlist <private playlist link>` and, in another run, `$focus từ playlist <private playlist link>, giữ bài đang phát`. Use B's link in both prompts. | Chat shows an unavailable or denied result without disclosing contents. A's library and queue are unchanged and C keeps playing. In B's session, verify that B's playlist membership stayed the same. |
| 9. Chat or catalog step failure (FR-008, SC-003) | C playing, Q upcoming. Fail chat delivery or only the catalog read in separate runs. | Send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. | Chat shows a delivery or search failure, as applicable. Queue and play steps are unstarted. C remains playing and elapsed time advances without a reset. Q remains upcoming. |
| 10. Queue and volume compound request (FR-002, FR-014) | C playing at 40%, upcoming queue empty. Catalog has a distinct playable study match A. | Send `Thêm bài A vào hàng chờ rồi đặt âm lượng 60%`, using A's catalog title. | Queue shows A before chat reports the volume step. Player shows 60% and C keeps playing. |
| 11. Playlist card and playback (FR-002, FR-004, FR-009) | A visible playlist named `Lofi học bài` contains playable A then B. | Send `Phát playlist Lofi học bài`. Inspect its card and use its pause control. | The card identifies the playlist and the player starts A. Using the card's pause control pauses the same player without changing the selected track. |
| 12. Catalog miss (FR-007, FR-008) | C playing, Q upcoming, catalog contains no song named `XYZ123NotReal`. | Send `Phát bài XYZ123NotReal`. | Chat reports no match. C continues and Q remains upcoming. |
| 13. Like and normal history counting (FR-002, FR-010) | C is playing and unliked. A is longer than 30 seconds, is playable, and has no history entry in this test. | Send `Thích bài này`, then `Phát bài A` using its catalog title. Let A play for at least 30 seconds and open Lịch sử nghe. | The liked-song collection contains C. Player shows A playing. Exactly one history entry for this qualifying play of A appears under the signed-in account. |
| 14. Playlist visibility and delete preview (FR-005, FR-013) | A owns a private `Đi làm` with two known tracks. C is playing. | Send `Đổi playlist Đi làm sang công khai`, then approve its preview. Send `Xóa playlist Đi làm` and choose Hủy. Repeat and approve. | The first preview shows Private → Public and any affected access. Verify public visibility only after approval. The delete preview identifies the playlist and affected entries. Cancel retains it. A new approval removes it from the owner's library. C continues playing. |
| 15. Bulk edit an existing playlist (FR-013) | A owns `Đi làm` with I1, I2. I3 and I4 are playable. | Send `Thêm hai bài I3 và I4 vào playlist Đi làm`, substituting their catalog titles. Inspect the preview, then approve. | The preview shows two additions to the existing playlist. Before approval the order is I1, I2. After approval the same playlist contains I1, I2, I3, I4. |
| 16. Retry after compatible playlist edit (FR-015) | Case 6 fixture and fault, `Đi làm` absent, I1 will be verified before the failure, and unrelated track X is playable. | Send `$playlist Đi làm, 5 bài indie Việt` to reproduce the failure. In the playlist UI, add X. Remove the fault and choose Retry in chat. | The original playlist contains I1, X, I2, I3, I4, I5, once each. Chat confirms the completed result. |
| 17. Retry after conflicting playlist edit (FR-015) | Case 6 fixture and fault, `Đi làm` absent, and I1 will be verified before the failure. | Send `$playlist Đi làm, 5 bài indie Việt`. After the partial failure, remove I1 manually. Remove the fault and choose Retry in chat. | Chat asks whether to restore I1 or continue according to the listener's edit. The playlist stays empty while waiting and retains its original identity. |
| 18. Requested track fails to start (FR-008, FR-009, SC-003) | C is playing well before its end, Q is upcoming, and the study catalog returns A then B. Configure A's audio to fail to start after the queue update while keeping C playable. Repeat with C's restoration also unavailable. | Send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. Check chat and player before sending anything else. | Chat reports the verified queue update and A's failed playback. C continues or resumes at its previous position when available. When C cannot be restored, chat reports the actual playback state. Neither Q nor B starts as a substitute. |
| 19. Gemini 404 and timeout (FR-008, FR-009, FR-014) | C is playing, Q is upcoming and a test key is configured. In an isolated FastAPI process, set `GEMINI_MODEL=gemini-auratune-test-missing` and restart for the 404 run. Restore the normal model and restart with `GEMINI_CHAT_TIMEOUT_SECONDS=0.01` for the timeout run. | Send `Bài đang phát là gì?` in each run. Inspect v2 `done.source`. Run once with a working model as a provenance control. | Fallback reports `local_fallback` and `model_not_found` or `timeout`. No Gemini model/response ID or executable plan on these fallback replies. C keeps playing with increasing elapsed time, Q stays queued and the mutation count remains zero. The control reports `gemini`, the model and `responseId` when returned. |
| 20. Duplicate or incomplete planning stream (FR-008, FR-009, FR-014) | C is playing and the test SSE fixture proposes a queue add. | Send a natural-language queue request. Deliver a duplicate plan frame followed by one valid `done`. Reset and repeat with EOF or terminal error before `done`. | The complete stream applies the queue effect once. The incomplete stream applies zero effects, shows a retryable planning error where applicable and performs no automatic replay. Audio continues in both runs. |
| 21. Cancel and confirm queue clear (FR-006, FR-013) | C is playing and upcoming entries are A and B. | Send `Xóa hàng chờ`. Inspect the preview and choose Hủy. Resubmit with the same fresh state and choose Đồng ý/Xác nhận. | The preview names A and B. Hủy leaves both upcoming. Explicit approval removes both. Chat verifies the empty upcoming list and C continues. |
| 22. Concurrent same-key playlist create (FR-005, FR-009, FR-015) | No receipt or playlist for the test run. The Group 060 store and authenticated readback are available. | Submit `$playlist Đi làm, 5 bài indie Việt`. In the test HTTP adapter send two same-session create attempts with that single operation key, with one response lost. Read the receipt and continue the add step. | Both attempts resolve one playlist identity. The receipt and authorized detail identify the same newly created playlist. The workflow verifies five distinct ordered tracks. A different canonical body with the same key returns 409. |
| 23. Manual player change and Stop (FR-006, FR-008, FR-014) | C is playing. The study fixture returns A and B. Hold execution after the queue is updated and before `player.play` starts. | Send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. Manually play Q while the final step is held, then release the hold. Choose Dừng while that step is waiting. | Chat preserves completed search/queue outcomes and asks before applying the stale playback step. After Stop the final step is stopped. Q remains the active track. Any delayed media events from an older generation cannot override Q. |
| 24. Reject effects outside the request (FR-001, FR-002, FR-007) | C is playing and Q is upcoming. Set the planning fixture to produce structurally valid proposals with extra effects. | Send `Tìm nhạc không lời để học` with a proposed queue addition. In a separate run, send `Tìm và thêm nhạc không lời vào hàng chờ, giữ bài đang phát` with a proposed track skip. Exercise Express and the browser plan-admission check separately. | Both invalid plans run zero steps, including preceding read steps. Chat asks for clarification or waits for a separately validated replacement plan. Queue, library and active playback stay as they were while the invalid plan is rejected. |
| 25. Focus from an authorized playlist (FR-002, FR-005, FR-007, FR-009) | C is playing with an empty upcoming queue. The signed-in listener can read playlist `Học bài` in order B, vocal track, A. Catalog evidence marks B and A as eligible and playable. Global search ranks A before B. | Send `$focus từ playlist Học bài, nhạc không lời, giữ bài đang phát`. | The owner read resolves that playlist. Queue contains B then A, with the vocal track excluded. Chat verifies the two additions and C continues. Repeat case 8 separately for a denied source. |
| 26. Retry a missing middle track (FR-006, FR-009, FR-015) | Case 6 creates a playlist and verifies I1 before failure. Then the listener manually appends unrelated X and requested I3, producing I1, X, I3. | Choose Retry. In a separate run, change the playlist after Retry's read and before the conditional write. | The same playlist ends as I1, X, I2, I3, I4, I5, once each. On the stale run, the write returns 412 without applying the old placement. The runner reads the new state before deciding whether to retry or ask for a choice. |
| 27. Lost delete response with ambiguous 404 (FR-005, FR-009, FR-013, FR-015) | C is playing. An owned playlist has an approved delete preview. Inject loss of the delete response and make the subsequent owning read return 404 due to loss of read access. Use an authorized fixture read independent of the workflow to establish that the playlist still exists. | Approve `Xóa playlist Đi làm` and inspect the result. | Chat reports `unverified`, exposes no restricted data and sends no automatic second delete. C continues. An ambiguous 404 never becomes a success message. |
| 28. Broad playback defaults benchmark (FR-007, FR-009, SC-004) | Use the two fixed catalog cohorts and prompt list below. Keep the normal v2 planning path and healthy services. | Submit every prompt once per cohort from a fresh idle player and conversation. Record the source and actual media outcome for all runs. | At least 19 of 20 requests start verified media from the expected source without an unhandled error. Count every run in the denominator and report results by cohort. |

### SC-004 benchmark fixtures

- Cohort A has playable personalized results and a different trending list. Expect playback from the personalized list.
- Cohort B has no eligible personalized results and a playable trending list. Expect playback from the trending list.
- Run these ten prompts in both cohorts: `Bật nhạc đi`, `Phát nhạc đi`, `Mở nhạc đi`, `Cho mình nghe nhạc đi`, `Cho mình nghe vài bài đi`, `Phát vài bài đi`, `Mở vài bài đi`, `Chọn nhạc rồi phát giúp mình`, `Phát gì đó cho mình nghe`, and `Chọn vài bài cho mình nghe đi`.
- A pass requires the actual media source to match a playable track in the expected list and elapsed time to advance. Record a wrong source, missing playback or unhandled error as a failed run. Test provider failures separately in cases 19 and 20.

See [121](../121-conversational-interface/quickstart.md) for keyboard selection and Stop, and [122](../122-music-intent-understanding/quickstart.md) for follow-ups by ordinal and stale or duplicate targets.
