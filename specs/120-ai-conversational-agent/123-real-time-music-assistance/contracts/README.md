# Real-Time Music Assistance Contracts (Feature 123)

## Current and proposed interfaces

- [Workflow v2 schema](workflow-v2.schema.json) and [fixtures](workflow-v2.examples.json) define the new exchange. Each fixture array is keyed by the schema definition that validates it, including `PlaylistTrackAddRequest` for the Group 060 request body. These are Phase 1 contracts.
- [Legacy assistance OpenAPI](real-time-music-assistance-api.json) describes the earlier `POST /api/v1/agent/assistance/execute` and `client_actions` interface. The legacy chat and intent contracts remain usable. Legacy suggestions and acknowledgements are advisory for v2.

## Planning request and SSE

Authenticated `POST /api/v1/agent/chat` with `Accept: text/event-stream` continues to accept the legacy body. For v2, send `WorkflowRequest` with `protocolVersion: 2`, one `workflowId` for the listener action, a prompt, and optional bounded context. The prompt is trimmed and validated at Express. The Express-to-FastAPI request carries the version, correlation identity, and sanitized prompt with only allowlisted context. It omits cookies, tokens, private history and library contents. Current player metadata sent to the model must be verified public or omitted. Private refs are resolved by the executor using the current account after planning. Express derives identity from Group 013 and validates version, scope, and plan shape independently of FastAPI. Before SSE starts, return owning auth/validation HTTP errors with the existing error envelope.

Each v2 SSE frame uses `event: <type>` and one JSON `data:` payload matching `PlannerEvent`. Use strictly increasing per-stream `sequence` values starting at 1. Ignore exact duplicates. Reject conflicting values for the same sequence, mismatched workflow IDs, missing stream frames and invalid terminal transitions. Do not retransmit a POST automatically. Model protocol is limited to proposing fixed operations with typed args.

| Event | Meaning |
| --- | --- |
| `thinking` | Safe progress text for planning. |
| `text` | Delta for chatter, explanation or clarification. In an action turn it may describe the intended action. Mutation success is rendered only from verified executor results. |
| `plan` | One validated proposal. Buffer until a matching terminal `done` acknowledges this plan. V2 never treats a legacy `tool_call` as executable. |
| `done` | Ends planning. `ready` requires a matching `planId`. `reply`, `needs_clarification`, or `unavailable` contain no executable plan. |
| `error` | Ends planning with no new execution, including invalid proposals and incomplete upstream streams after output. |

Legacy `done` keeps its top-level metadata. V2 `done.source` preserves the same `provider`, `model`, `responseId` and `reason` semantics. `gemini` carries the returned model version or configured model and optional returned response ID. `local_fallback` or `backend_fallback` carries the actual reason and no Gemini model/response ID. Use `model_not_found` for a Gemini 404 and `timeout` for expiration. On provider failure discard every proposal from that attempt. The FastAPI fallback can make a fresh, allowlisted proposal only for a completely understood supported input. An Express transport fallback before any substantive output may reply without actions. After substantive upstream output, an interrupted stream emits a terminal error without fallback replay. EOF without `done` never authorizes a pending proposal.

## Step execution, controls and results

Feature 122 resolves the goal, explicit constraints and allowed effects from the original input, independently of the proposed plan. Express validates every step against that intent before emitting an executable plan. The browser validates the complete proposal before admitting it to the runner, including plans compiled by the local registry. Validate effects derived from both operation names and arguments. A read-only request authorizes no changes. A keep-playback instruction excludes changes to the current track or its playback state, including skip or collection playback. If any effect exceeds the accepted intent or confidence is insufficient, reject the entire plan before running any step. Use a validated replacement or ask for clarification. Validated intent never substitutes for live owner checks or approval.

The browser checks that each dependency and typed output reference points to an earlier step, and rejects duplicate IDs, unsupported operations and wrong output types. `track_at` requires a 1-based index against verified ordered results. Resolve `tracks` to an ordered list and `playlist_id` to the ID verified from the earlier create. Per-skill conditions are accepted for local registry plans only. A required read with zero matches or an inaccessible source stops dependent steps before any change.

For `$focus` with a playlist source, compile a `playlist.get` step with `selection` after resolving the authorized playlist. The adapter uses the existing authenticated Group 060 playlist detail API. Apply catalog eligibility, playability and any explicit filters in playlist order. Return the ordered eligible IDs as the verified `tracks` output of that step. Apply the requested count up to 20, defaulting to five. Queue addition consumes only that output. An unavailable, ambiguous or denied source follows its normal error or clarification path before any queue or player changes.

`WorkflowEvent` carries `step`, `preview` and terminal `workflow_end` in the browser. These events use the same correlation shape as SSE, with their own sequence scope, and are produced by the executor locally because it owns player verification and the ordered calls. They do not extend the planning SSE deadline. `StepResult` carries statuses, safe summary, optional readback and retryability. A workflow can finish partial or unverified. Preserve the journal and remaining step IDs. `WorkflowControl` covers confirm, cancel, retry, clarification choice and stop. UI does not send these to Gemini. A clarification received before execution can be answered as a new planning turn with scoped references. A pending step instead uses its current authorized choices and a fresh check. Stop takes precedence over pending work, and in-flight effects are reconciled separately.

Protected actions include clear/bulk queue edits, `$clean-queue`, persistent track removal, bulk edits of existing playlists, visibility changes and deletion. Canonical args and a fresh revision determine confirmation, regardless of model output. Toggling existing user preferences uses an explicit target state. Confirm binds to the pending preview and is consumed once. If approval is stale, show a new preview. Focus Cancel by default, support the existing `y` and `n` shortcuts when the composer is empty, and reserve Enter for the focused control. Stop and account changes invalidate pending approvals. No subsequent effects can start after denial.

## Owning API writes

These are proposed additive changes for Group 060 on existing authenticated REST routes. Browser requests carry the normal auth context. No request may set the acting user or supply trusted ownership flags.

| Operation | Protocol and readback |
| --- | --- |
| Create a private playlist | `POST /api/v1/playlists` with normal title/description body and `Idempotency-Key` for workflow callers. Same original authenticated account/session, key and normalized input return the same created playlist ID. Reusing the key for different args returns 409. Commit receipt and create in one transaction. Keep a tombstone on deletion under the owner so a valid replay cannot recreate it. |
| Read a creation result after a lost reply | Proposed `GET /api/v1/users/me/playlist-creation-receipts/:key` under the original active session; returns only status and owned result ID when applicable. For a confirmed existing receipt read `GET /api/v1/playlists/:id`. For an authoritative unrecorded key after a lost reply, an explicit Retry can resend the same key through the transactional create endpoint. Network uncertainty, revoked rights and deleted targets hold for review. Never guess by title or mint another key on Retry. |
| Conditional playlist changes | Owning read supplies an opaque revision (ETag) and authorized view. Workflow writes send `If-Match` on the existing playlist metadata, visibility, membership, order or delete route. Evaluate permission and revision in the write transaction. Stale returns HTTP 412 without applying the write. Permission errors follow the owning endpoint and do not disclose private data. Legacy callers still advance revisions. If using separate frontend/API origins, allow `Idempotency-Key` and `If-Match` on trusted origins and expose ETag. |
| Verify and retry ordered additions | Re-read authorized membership and order. The owning service checks exact membership because the visible detail projection may hide unavailable tracks. Full effect means complete. Send only missing eligible IDs in `songIds` under `If-Match`. Use append when it preserves the requested order. For a middle insertion, send optional `placements` with one entry per song in `songIds`, in the same order. Each entry has `songId` and `beforeSongId` (an existing eligible track or `null` for the end). Group 060 validates anchors, rights and revision and applies membership and ordering atomically, preserving existing relative order and compatible manual edits. On 412, read and recompute. Ask before restoring a manually removed verified track or overriding a conflicting order. Requests without placements retain append behavior. |
| Timeout of a protected mutation | Reconcile through the owning state and reauthorize. A change that cannot be proved remains `unverified`. A 404 that may reflect access loss cannot establish deletion, even if the listener was authorized before sending the request. After a lost delete response, wait for authoritative evidence and do not automatically issue another delete. If a further protected change is needed, use a fresh preview. |

Browser-owned operations use the same logical preconditions with player intent generations and queue revision. Pause and play success require matching actual media state, not only a state setter acknowledgement. A failed requested start waits for explicit user choice before starting any different track.

## Examples and input rules

The [fixtures](workflow-v2.examples.json) show the exact wire shapes. Registered commands accept no extra arguments in v1. Only an eligible leading trigger enters the registry. In-sentence slashes/dollars, recognized paths, URLs, and currency text remain literal.

| Submitted input | Plan and observation |
| --- | --- |
| `/pause` | Local command sets the active track to paused explicitly, then verifies the same track and media paused state. Already paused is a verified no-op. An empty player gets an explanation. |
| `/resume`, `/next`, `/queue` | Resume requests a playing state for the loaded track. Next uses the player rule for the next track and verifies the media outcome. Queue reads current track and ordered upcoming entries separately. |
| `$focus nhạc không lời, giữ bài đang phát` | Local skill reads player and queue, searches a maximum of five qualified tracks by default, and adds verified results. It omits a start step when the listener says to keep the current track, even if no current track is loaded. |
| `$focus từ playlist Học bài, nhạc không lời, giữ bài đang phát` | The authorized detail read supplies the ordered source. Filter for playable instrumental tracks, then add eligible results in playlist order without changing the active track. |
| `$playlist Đi làm, 5 bài indie Việt` | Local skill validates title/number, searches, creates one private playlist using a stable creation key, then adds through the verified created ID. Retry keeps the same run and resource. |
| `$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên` | Local skill identifies later duplicate occurrence IDs and presents the effect before applying it. Confirm against the current revision and verify exact retained occurrence IDs and unchanged active playback. |
| `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu` | v2 natural-language proposal binds the play step to search result index 1 and preserves the relative order of other upcoming items. |
| `/help`, `/clear` | Composer-local behavior. Help renders the guide. Clear resets the banner and references and retains prompt recall. Neither sends a planner request. |
