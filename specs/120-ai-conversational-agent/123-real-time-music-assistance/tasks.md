---
description: "Actionable, dependency-ordered tasks for Feature 123: Real-Time Music Assistance"
---

# Tasks: Real-Time Music Assistance (Feature 123)

**Branch**: `feat/123-real-time-music-assistance` | **Group**: 120 – AI Conversational Agent (Owner: Lê Công Minh Nhựt)  
**Input**: Design documents from `specs/120-ai-conversational-agent/123-real-time-music-assistance/` (`plan.md`, `spec.md`, `data-model.md`, `research.md`, `quickstart.md`, `contracts/real-time-music-assistance-api.json`)  
**Prerequisites**: `plan.md` (required), `spec.md` (required for user stories), `data-model.md`, `research.md`, `contracts/real-time-music-assistance-api.json`, `quickstart.md`

For the AI Host expansion, use [Workflow v2](#workflow-v2--verified-ai-host-workflows) below. T001–T041 are the legacy implementation record.

---

## Format: `[ID] [P?] [Story] Description with file path`

- **Checkbox**: `- [ ]` markdown checkbox
- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story identifier (`[US1]`, `[US2]`, `[US3]`, `[US4]`, `[US5]`) for story-phase tasks; omitted for Setup, Foundational, and Polish phases
- **File Paths**: Explicit source file path included in every task

---

## Path Conventions

- **Backend**: `src/backend/` (Node.js / Express API server)
  - Config & Constants: `src/backend/config/`, `src/backend/constants/`
  - Controllers: `src/backend/controllers/`
  - Middleware: `src/backend/middleware/`
  - Routes: `src/backend/routes/`
  - Services: `src/backend/services/`
  - Utils & Helpers: `src/backend/utils/`
  - Tests: `src/backend/tests/`
- **Frontend**: `src/frontend/` (React 18 / Vite Client)
  - Components: `src/frontend/src/components/chat/`, `src/frontend/src/components/playlist/`
  - Context & Store: `src/frontend/src/context/`
  - Utilities: `src/frontend/src/utils/`
  - Tests: `src/frontend/tests/`

---

## Phase 1: Setup (Tool Schemas, Configuration & Mock Data)

**Purpose**: Initialize assistance environment thresholds, action type constants, response envelope formatters, and mock tool call fixtures.

- [X] T001 Configure assistance environment thresholds (`ASSISTANCE_DISPATCH_TIMEOUT_MS=1000`, `DOWNSTREAM_TIMEOUT_MS=3000`) in `src/backend/config/assistanceConfig.js`.
- [X] T002 [P] Define core tool action enumerations (`play_playlist`, `play_tracks`, `playback`, `set_volume`, `queue_add`, `clear_queue`, `like_track`, `navigate`) and action status codes in `src/backend/constants/assistanceConstants.js`.
- [X] T003 [P] Implement response envelope formatter in `src/backend/utils/assistanceResponse.js` enforcing schema `{ success, message, data: AssistancePlanData, error }` per `contracts/real-time-music-assistance-api.json`.
- [X] T004 [P] Create assistance mock fixtures in `src/frontend/src/utils/assistanceMockData.js` simulating tool directives (`play_tracks`, `set_volume`, `clear_queue` with confirmation prompt, and `embeddedWidget`) for offline demo and UI testing.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Catalog entity verification service, player context bridge, authentication guard, and router mounting that MUST be completed before ANY user story can begin.

**⚠️ CRITICAL**: No user story implementation can proceed until this phase is verified.

- [X] T005 Create assistance routing module in `src/backend/routes/assistanceRoutes.js` and mount `/api/v1/agent/assistance` in `src/backend/server.js`.
- [X] T006 [P] Verify and adapt JWT authentication middleware in `src/backend/middleware/authMiddleware.js` to protect `/api/v1/agent/assistance/execute`, rejecting unauthenticated requests with HTTP 401 (`UNAUTHORIZED`) per FR-005 and FR-011.
- [X] T007 [P] Implement catalog pre-flight verification service in `src/backend/services/catalogValidationService.js` checking existence and playability of `songId`, `playlistId`, `albumId`, and `artistId` against PostgreSQL catalog before generating execution directives (FR-006).
- [X] T008 [P] Implement player context bridge interface in `src/frontend/src/context/PlayerContext.jsx` exposing safe methods (`playCollection`, `togglePlayback`, `nextTrack`, `previousTrack`, `setVolume`, `addManyToQueue`, `clearUpcoming`, `playNext`) without mutating audio element on null inputs.
- [X] T009 [P] Implement client tool execution dispatcher in `src/frontend/src/components/chat/agentTools.js` accepting `(toolCall, context)` and returning `{ ok: boolean, output: string }` with global `try/catch` protection against audio crashes.

**Checkpoint**: Foundation ready — routing module, auth guard, catalog pre-flight validator, and safe player context bridges are established.

---

## Phase 3: User Story 1 - Real-time Playback and Audio Control Assistance (Priority: P1) 🎯 MVP

**Goal**: Execute core playback actions (`play_tracks`, `play_playlist`, `playback` [`pause`, `resume`, `next`, `previous`], and `set_volume`) directly through `PlayerContext` without leaving the chat, dispatching within 1,000ms.

**Independent Test**: Provide a validated playback intent (`play_music` targeting a specific song or artist), verify that the engine resolves the catalog track, dispatches `play_tracks` to `PlayerContext`, starts audio streaming within 1,000ms (SC-001), and returns confirming host response.

### Tests for User Story 1

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing services and controllers.**

- [X] T010 [P] [US1] Create unit test suite in `src/backend/tests/services/musicAssistancePlayback.test.js` validating translation of `play_music` intent into `play_tracks`, `play_playlist`, and `playback` control actions.
- [X] T011 [P] [US1] Create contract test suite in `src/backend/tests/contracts/assistancePlaybackContract.test.js` validating `POST /api/v1/agent/assistance/execute` schema compliance for playback commands per OpenAPI contract in `contracts/real-time-music-assistance-api.json`.
- [X] T012 [P] [US1] Create client unit test suite in `src/frontend/tests/components/chat/agentToolsPlayback.test.js` verifying `play_tracks`, `play_playlist`, `playback` (`pause`, `resume`, `next`, `previous`), and `set_volume` tool functions in `agentTools.js`.

### Implementation for User Story 1

- [X] T013 [US1] Implement playback action generator in `src/backend/services/musicAssistanceService.js` mapping resolved song IDs and control actions into `ToolCallDirective` objects (`id` with prefix `call_`, name matching whitelisted enum, required `label`).
- [X] T014 [US1] Implement controller handler `executeAssistancePlan` in `src/backend/controllers/assistanceController.js` validating `AssistanceRequestPayload` (`intentType`, `extractedEntities`) and returning assistance plan envelope within 1,000ms (SC-001).
- [X] T015 [US1] Register route handler `router.post('/execute', authenticateToken, assistanceController.executeAssistancePlan)` in `src/backend/routes/assistanceRoutes.js`.
- [X] T016 [P] [US1] Harden core playback handlers (`play_tracks`, `play_playlist`, `playback`, `set_volume`) in `src/frontend/src/components/chat/agentTools.js` ensuring volume clamps to `0–100` and unmuting occurs before volume assignment.

**Checkpoint**: User Story 1 complete as initial MVP milestone. Real-time audio playback and volume controls respond in < 1,000ms.

---

## Phase 4: User Story 2 - Queue Management and Discovery Stream Assistance (Priority: P1) 🎯 MVP

**Goal**: Manage playback queue (`queue_add`, `play_next`) and stream dynamic recommendations or search results into active player queue without interrupting current track audio.

**Independent Test**: Issue queue commands (`"thêm bài X vào hàng đợi"`, `"phát bài Y tiếp theo"`), verify the playback queue updates with the specified track in the correct position (`play_next` inserts at index 0 ahead of queue) while currently playing audio continues uninterrupted.

### Tests for User Story 2

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing queue directives.**

- [X] T017 [P] [US2] Create unit test suite in `src/backend/tests/services/musicAssistanceQueue.test.js` validating queue additions and priority next-play action generation from discovery streams.
- [X] T018 [P] [US2] Create client unit test suite in `src/frontend/tests/components/chat/agentToolsQueue.test.js` verifying `queue_add` and `play_next` append tracks into `PlayerContext` while preserving currently playing audio.

### Implementation for User Story 2

- [X] T019 [US2] Implement queue action generator in `src/backend/services/musicAssistanceService.js` handling `search_music` and discovery intents to output `queue_add` directives with resolved catalog tracks.
- [X] T020 [US2] Implement `playNext` priority insertion in `src/frontend/src/context/PlayerContext.jsx` placing specified tracks immediately after the active song at queue index 0.
- [X] T021 [US2] Harden `queue_add` in `src/frontend/src/components/chat/agentTools.js` filtering already-queued songs and returning accurate count feedback (`Đã thêm N bài vào hàng chờ` or `Các bài đã có sẵn trong hàng chờ`).
- [X] T022 [P] [US2] Implement sequential multi-tool chaining runner in `src/frontend/src/components/chat/AIHostChat.jsx` executing queue and volume actions in ordered sequence with real-time status transitions (`running` -> `ok`/`error`) (FR-014).

**Checkpoint**: User Story 2 complete. Queue management and recommendation stream insertion operate smoothly without audio pauses.

---

## Phase 5: User Story 3 - Real-time Library Interaction via Conversation (Priority: P2)

**Goal**: Perform personal library operations (`like_track`, `save_to_playlist`, `follow_artist`) within authenticated user's permission scope without navigating away from the chat dialogue.

**Independent Test**: Issue library commands (`"thích bài này"`, `"lưu vào playlist Yêu thích"`, `"theo dõi ca sĩ này"`), verify that the corresponding backend API (`PUT /songs/:id/like`, `POST /playlists/:id/songs`, `PUT /artists/:id/follow`) is triggered and UI reflects liked state.

### Tests for User Story 3

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing library operations.**

- [X] T023 [P] [US3] Create unit test suite in `src/backend/tests/services/musicAssistanceLibrary.test.js` verifying permission validation and action generation for `like_track`, playlist addition, and artist follows.
- [X] T024 [P] [US3] Create client unit test suite in `src/frontend/tests/components/chat/agentToolsLibrary.test.js` verifying `like_track` toggles store state for authenticated users and blocks unauthenticated guests.

### Implementation for User Story 3

- [X] T025 [US3] Implement library interaction service methods in `src/backend/services/musicAssistanceService.js` verifying playlist ownership (`is_collaborative` or `owner_id === req.user.id`) before issuing library modification directives (FR-005).
- [X] T026 [US3] Harden `like_track` tool handler in `src/frontend/src/components/chat/agentTools.js` verifying `store.currentUser`, synchronizing with `AppStore.jsx`, and triggering `PUT /api/v1/songs/:id/like`.
- [X] T027 [US3] Implement `save_to_playlist` tool handler in `src/frontend/src/components/chat/agentTools.js` invoking `POST /api/v1/playlists/:id/songs` and updating local store with user feedback.
- [X] T028 [P] [US3] Implement `follow_artist` tool handler in `src/frontend/src/components/chat/agentTools.js` invoking `PUT /api/v1/artists/:id/follow` and updating following status in `AppStore.jsx`.

**Checkpoint**: User Story 3 complete. Library curation actions execute securely within authenticated account scope.

---

## Phase 6: User Story 4 - Graceful Error Handling & Zero Audio Disruption Invariant (Priority: P2)

**Goal**: Provide clear, polite feedback and safe fallback behaviors when a requested song is missing, input details are incomplete, or downstream services fail, enforcing the **Zero Audio Disruption Invariant** (FR-008, SC-003).

**Independent Test**: Simulate catalog misses (non-existent song ID), invalid parameters, and downstream 503 service outages, verifying that the system returns friendly explanatory feedback and leaves active background audio 100% undisturbed (SC-003).

### Tests for User Story 4

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing error wrappers.**

- [X] T029 [P] [US4] Create audio continuity stress test suite in `src/frontend/tests/audio/audioContinuityStress.test.js` asserting `player.isPlaying === true` and audio stream stays uninterrupted across catalog misses, 503 downstream outages, and invalid tool arguments (SC-003).
- [X] T030 [P] [US4] Create backend resilience test suite in `src/backend/tests/services/assistanceErrorRecovery.test.js` validating catalog miss responses and smart default fallback for ambiguous inputs (SC-004).

### Implementation for User Story 4

- [X] T031 [US4] Implement smart default fallback engine in `src/backend/services/musicAssistanceService.js` resolving ambiguous requests (e.g., "bật nhạc đi") to top trending songs or mood discovery tracks with >= 95% success rate (FR-007, SC-004).
- [X] T032 [US4] Implement defensive error wrapper in `src/frontend/src/components/chat/agentTools.js` ensuring any catalog miss or network error returns `{ ok: false, output: '...' }` without calling `player.stop()` or muting audio (FR-008).
- [X] T033 [US4] Implement inline retry banner and alternative suggestions widget renderer in `src/frontend/src/components/chat/AIHostChat.jsx` for 503 service outage and catalog misses without blocking chat input (FR-004).

**Checkpoint**: User Story 4 complete. Zero audio disruption resilience invariant verified under all error conditions.

---

## Phase 7: User Story 5 - User Session Authorization and Playback Isolation (Priority: P1)

**Goal**: Enforce strict session token authorization and playback isolation per Vietnamese Decree 13/2023/NĐ-CP, guaranteeing that User A's conversational actions cannot control User B's player, queue, or personal library (FR-005, FR-011, SC-002).

**Independent Test**: Execute assistance actions across distinct user sessions, verifying 100% of actions validate against user authorization rules and 0 cross-account mutations occur (SC-002).

### Tests for User Story 5

> **NOTE: Write these tests FIRST and ensure they FAIL before implementing isolation checks.**

- [X] T034 [P] [US5] Create security test suite in `src/backend/tests/security/assistanceSessionIsolation.test.js` evaluating multi-tenant token isolation, blocking cross-account queue modifications, and ensuring 0 unauthorized library mutations (SC-002).
- [X] T035 [P] [US5] Create client session isolation test in `src/frontend/tests/components/chat/chatSessionIsolation.test.js` verifying unauthenticated guests are prompted to log in before executing personal library actions.

### Implementation for User Story 5

- [X] T036 [US5] Enforce strict session token checks and playlist ownership verification in `src/backend/controllers/assistanceController.js` rejecting cross-user mutation requests with HTTP 403 (`FORBIDDEN`) (FR-011, SC-002).
- [X] T037 [US5] Bind client tool dispatcher context in `src/frontend/src/components/chat/AIHostChat.jsx` to the active session user identity from `AppStore.jsx`, preventing state leakage across logouts/logins.

**Checkpoint**: User Story 5 complete. Session authorization and playback isolation verified across all user boundaries.

---

## Final Phase: Polish & Cross-Cutting Concerns

**Purpose**: Interactive destructive confirmation for `clear_queue`, rich `PlaylistCard` preview widget, automatic listening history hook, and full quickstart validation.

- [X] T038 Implement Destructive-Only Confirmation lifecycle in `src/frontend/src/components/chat/AIHostChat.jsx` with keyboard shortcuts (`y`, `n`, `Enter`, `Esc`), accessible focus trap, and Promise bridge `askConfirm` strictly reserved for `clear_queue` (FR-013).
- [X] T039 [P] Standardize embedded `PlaylistCard` rendering in `src/frontend/src/components/chat/AIHostChat.jsx` using `src/frontend/src/components/playlist/PlaylistCard.jsx` displaying artwork, track count, and active play/pause toggle when `embeddedWidget.type === 'playlist'` (FR-004).
- [X] T040 [P] Implement automatic listening history hook in `src/frontend/src/context/PlayerContext.jsx` dispatching `POST /api/v1/users/me/history` with `{ songId, listenedAt: ISO8601 }` upon assisted playback start (FR-010, SC-005).
- [X] T041 Execute and validate all 8 end-to-end verification scenarios in `specs/120-ai-conversational-agent/123-real-time-music-assistance/quickstart.md` ensuring 100% compliance with acceptance criteria.

---

## Dependencies & Execution Graph

```mermaid
flowchart TD
    Phase1["Phase 1: Setup<br/>(T001-T004)"] --> Phase2["Phase 2: Foundational<br/>(T005-T009)"]
    Phase2 --> Phase3["Phase 3: US1 - Playback & Audio Controls (P1 - MVP)<br/>(T010-T016)"]
    Phase2 --> Phase4["Phase 4: US2 - Queue & Discovery Stream (P1 - MVP)<br/>(T017-T022)"]
    Phase2 --> Phase5["Phase 5: US3 - Library Interactions (P2)<br/>(T023-T028)"]
    Phase2 --> Phase6["Phase 6: US4 - Zero Audio Disruption Resilience (P2)<br/>(T029-T033)"]
    Phase2 --> Phase7["Phase 7: US5 - Session Authorization & Isolation (P1)<br/>(T034-T037)"]
    Phase3 --> FinalPhase["Final Phase: Polish & Cross-Cutting<br/>(T038-T041)"]
    Phase4 --> FinalPhase
    Phase5 --> FinalPhase
    Phase6 --> FinalPhase
    Phase7 --> FinalPhase
```

### User Story Dependencies

- **User Story 1 (P1 - MVP)**: Can start immediately after Phase 2 (Foundational). Implements playback actions (`play_tracks`, `play_playlist`, `playback`, `set_volume`).
- **User Story 2 (P1 - MVP)**: Extends US1 with queue additions (`queue_add`) and priority insertion (`play_next`) without pausing active audio.
- **User Story 3 (P2)**: Builds upon authenticated session context to manage library operations (`like_track`, `save_to_playlist`, `follow_artist`).
- **User Story 4 (P2)**: Guarantees the Zero Audio Disruption Invariant (FR-008, SC-003) and smart defaults for ambiguous requests (SC-004).
- **User Story 5 (P1)**: Enforces strict session isolation per Decree 13/2023/NĐ-CP, preventing cross-tenant player control or library modification.
- **Final Polish**: Depends on all stories being completed. Validates interactive `[y/N]` confirmation for `clear_queue`, rich `PlaylistCard` rendering, listening history recording, and quickstart scenarios.

---

## Parallel Execution Examples

### User Story 1 Parallel Work

```bash
# Backend Developer A (Playback Action Generator & Controller):
Task: T010 [P] [US1] Unit test in src/backend/tests/services/musicAssistancePlayback.test.js
Task: T011 [P] [US1] Contract test in src/backend/tests/contracts/assistancePlaybackContract.test.js
Task: T013 [US1] Playback action generator in src/backend/services/musicAssistanceService.js

# Frontend Developer B (Client Tool Dispatcher & Hardening):
Task: T012 [P] [US1] Client unit test in src/frontend/tests/components/chat/agentToolsPlayback.test.js
Task: T016 [P] [US1] Harden playback handlers in src/frontend/src/components/chat/agentTools.js
```

### User Story 2 & 3 Parallel Work

```bash
# Developer A (User Story 2 - Queue Management & Chaining):
Task: T017 [P] [US2] Unit test in src/backend/tests/services/musicAssistanceQueue.test.js
Task: T019 [US2] Queue action generator in src/backend/services/musicAssistanceService.js
Task: T022 [P] [US2] Tool chaining runner in src/frontend/src/components/chat/AIHostChat.jsx

# Developer B (User Story 3 - Personal Library Interactions):
Task: T023 [P] [US3] Unit test in src/backend/tests/services/musicAssistanceLibrary.test.js
Task: T026 [US3] Harden like_track in src/frontend/src/components/chat/agentTools.js
```

---

## Implementation Strategy

### MVP First (User Story 1 + User Story 2)

1. Complete **Phase 1: Setup** (assistance config, action constants, response helper, mock fixtures).
2. Complete **Phase 2: Foundational** (routing, auth guard, catalog pre-flight validator, player context bridge).
3. Complete **Phase 3: User Story 1** (core playback commands & volume controls in < 1,000ms).
4. Complete **Phase 4: User Story 2** (queue additions & discovery stream without audio pauses).
5. **VALIDATE**: Run `quickstart.md` Scenario 1, 2, and 3. Verify real-time playback and queue controls operate seamlessly. Deploy MVP.

### Incremental Delivery

1. **Sprint 1 (Foundation + Core Playback MVP)**: Setup + Foundational + User Story 1 (Playback controls < 1,000ms).
2. **Sprint 2 (Queue & Session Isolation)**: User Story 2 (Queue management & multi-tool chaining) + User Story 5 (Session isolation per Decree 13/2023/NĐ-CP).
3. **Sprint 3 (Library & Resilience)**: User Story 3 (Library interactions `like_track`) + User Story 4 (Zero Audio Disruption resilience & smart defaults).
4. **Sprint 4 (Polish & Cross-Cutting)**: Interactive `[y/N]` confirmation for `clear_queue`, rich `PlaylistCard` preview, listening history hook (`POST /api/v1/users/me/history`), and quickstart validation.

---

## Scope Boundaries & Prohibitions (Rule Check)

- **Permitted Scope**: Client-side tool dispatching (`play_playlist`, `play_tracks`, `playback`, `set_volume`, `queue_add`, `clear_queue`, `like_track`, `navigate`), interactive destructive confirmation for `clear_queue`, embedded `PlaylistCard` rendering, listening history recording (`POST /api/v1/users/me/history`), and backend assistance action coordination endpoint `POST /api/v1/agent/assistance/execute`.
- **Prohibited Features**:
  - NO natural language understanding or intent extraction (strictly reserved for Feature 122).
  - NO raw chat shell rendering or message bubble styling from scratch (strictly reserved for Feature 121).
  - NO vector database search execution (strictly reserved for Group 030).
  - NO direct table creation in PostgreSQL for conversational message logs.
- **Safety & Performance Invariants**:
  - **Zero Audio Disruption Invariant**: Catalog misses, parameter errors, or AI service 503 outages MUST NEVER stop, mute, or disrupt currently playing audio (FR-008, SC-003).
  - **Destructive-Only Confirmation Policy**: Interactive `[y/N]` confirmation is strictly reserved for `clear_queue`; all other actions execute automatically (FR-013).
  - **Playback Latency**: Validated playback commands must be dispatched within **1,000ms** of intent parsing (SC-001).
  - **Listening History Recording**: 100% of assisted playback sessions must register listening events in `listening_history` (FR-010, SC-005).

---

## Workflow v2 — Verified AI Host Workflows

**Input**: [Plan 123](plan.md), [Spec 123](spec.md), [research](research.md), [data model](data-model.md), [v2 contracts](contracts/README.md), [quickstart](quickstart.md), and the integration sections of [Plan 121](../121-conversational-interface/plan.md) and [Plan 122](../122-music-intent-understanding/plan.md).

T001–T041 and the preceding deployment instructions record the legacy work. For the expansion, use T042 onward and the current plan, contract and quickstart. An unqualified FR or US in this section refers to 123. Paths under `src/` identify existing or proposed implementation locations. Complete the named prerequisites before starting a task. [P] marks work on disjoint files that can overlap after its prerequisites are complete.

| Concern | Legacy record | Workflow v2 |
| --- | --- | --- |
| Transport | Directives from legacy SSE `tool_call` or `/agent/assistance/execute`. | A v2 plan becomes eligible after a matching terminal `done`. Feature 123 selects the next step and verifies the owning state. Legacy clients retain their wire shape. |
| Confirm and Retry | Clear-queue-only prompt and legacy retry behavior. | Use the current operation matrix. Confirm binds to a single preview and current revision. Retry reconciles the same workflow and owning resource before changes. |
| Playback and history | Prior dispatch timing and history instructions in T013–T016 and T040. | Verify actual media after a requested change, keep the 1-second pause/resume target after validation, and use Group 071's normal qualification and single write. |
| Acceptance | T041 records the historical eight-case suite. | Use the current 28-case quickstart and the release checks in T086. |

### Phase 1 — Setup

- [X] T042 [P] Set up `src/backend/tests/contracts/agentWorkflowV2.contract.test.js` to validate the v2 examples against `contracts/workflow-v2.schema.json`. Verify each artifact type and reject unsupported operations, spoofed actor fields, missing approval identity and completed steps without readback (FR-001, FR-005, FR-009, FR-013). Depends on the checked-in schema and examples.
- [X] T043 [P] Set up test fixtures in `src/frontend/e2e/fixtures/agentWorkflowV2.js` for two isolated listeners, audible C with upcoming Q, ordered instrumental A/B plus a vocal candidate, five Indie Việt tracks, duplicate queue occurrences A/B/A, provider failure and lost feature responses. Verify faults can be injected without dropping the media stream (FR-005, FR-008, FR-013, FR-015). Depends on [quickstart setup](quickstart.md#prerequisites--environment-setup).

### Phase 2 — Foundational

- [X] T044 [P] Validate request, typed arguments, bounded plans and output-reference graphs in `src/backend/services/agentWorkflowPlan.js`. Apply “validates the 500-character prompt and context, and filters PII” across this validator and T046. Enforce “Step IDs are unique, and dependencies and output references point to earlier steps and matching output kinds.” Apply “No arbitrary URLs, code or provider-supplied approval policy,” a maximum of 24 steps, contract enums and a 1-based `track_at` index. Use Feature 122's independently resolved effects from the original input to check the whole plan before execution. Reject a read-only request with a queue mutation or a keep-playback request with a skip. Verify schema and intent separately with T042 and quickstart case 24 (FR-001–002, FR-007, FR-012, FR-014). Depends on T042.
- [X] T045 [P] Implement the v2 proposal/terminal path in `src/ai-service/agent.py` and `src/ai-service/main.py`, retaining the configured Gemini model and timeout. Preserve model provenance, discard proposals from a failed attempt, allow only a fresh fully understood local fallback and test 404/timeout/normal Gemini metadata in `src/ai-service/tests/test_agent_stream.py` (FR-001, FR-007, FR-008, FR-014, 122 FR-007, FR-010–011). Depends on T042.
- [X] T046 Require strict Group 013 session validation for v2 and shape the allowlisted provider payload in `src/backend/routes/agentRoutes.js`, `src/backend/middleware/authMiddleware.js` and `src/backend/services/piiSanitizerService.js`. Derive actor identity from the session, omit private context and credentials, and forward current track metadata only when verified public. Verify denied/missing sessions and inspect provider payloads with two-account and PII fixtures (FR-005, FR-011, 121 FR-001, FR-010, 122 FR-008–009). Depends on T044.
- [X] T047 Integrate `protocolVersion: 2` into `src/backend/controllers/agentController.js`, `src/backend/services/agentConversationService.js` and `src/backend/utils/sseResponse.js`. Emit at most one validated plan and matching terminal `done`, keep legacy payloads and `provider`, `model`, optional `responseId`, and fallback `reason`, and end on upstream failure after output without replay. Verify streaming and legacy regressions in `src/backend/tests/contracts/agentChatStreamingContract.test.js` (FR-001, FR-008, FR-012, FR-014, 122 FR-007, FR-010). Depends on T044, T045, T046.
- [X] T048 Extend `src/frontend/src/utils/agentService.js` to buffer plans until matching `done`, enforce sequence starting at 1 and workflow identity, and reject conflicting duplicates, gaps, terminal errors and EOF before completion. Verify exact duplicates are inert and a legacy `tool_call` never starts v2 execution in `src/frontend/tests/utils/agentWorkflowStream.test.js` (FR-001, FR-008, FR-014, 121 FR-004–005, FR-011). Depends on T047.
- [X] T049 Implement the session-memory workflow executor and journal in `src/frontend/src/components/chat/agentWorkflowRunner.js`. Enforce “Immutable after acceptance. One bounded plan per successful planning attempt” and “Mark completed after readback.” Reject the entire plan before any step runs when an effect exceeds the listener's independently resolved intent or explicit constraints. Resolve dependencies from verified outcomes, bind retries to the same step and run, report unknown results as `unverified`, and prevent later effects after Cancel/Stop or failed or unverified predecessors. Verify state transitions and late in-flight completion with fake owner adapters, including the browser check in case 24 (FR-001–002, FR-004, FR-006, FR-009, FR-011–012, FR-014–015). Depends on T042, T048.

### Phase 3 — User Story 5: User Session Authorization and Playback Isolation (P1)

**Goal**: Bind plans, pending work and owner calls to the active authenticated listener.

**Independent test**: Switch from listener A to B while an A step is pending. Verify no A effects run for B and neither A's results nor private references appear in B's chat.

- [X] T050 [US5] Bind the executor's session fence to `src/frontend/src/services/sessionApiClient.js` and `src/frontend/src/components/chat/AIHostChat.jsx`. Keep one active workflow, allow same-session token refresh with stable run/step identity, and discard stale async results on account change, sign-out or reload. Verify B cannot resume A's run and the audio owner stays mounted (FR-005, FR-008, FR-011, FR-014, 121 FR-008, FR-010–011). Depends on T046, T049.
- [X] T051 [US5] Verify the scope of owner dispatch in `src/frontend/tests/security/agentWorkflowSession.test.js` and `src/backend/tests/security/agentAuthIsolation.test.js` with guest, account switch and two-listener fixtures. Assert that locally compiled commands and verified owner operations use the active session, and that private/denied targets disclose neither contents nor effects. Repeat quickstart case 8 with real owner endpoints in T075 (FR-005, FR-011). Depends on T043, T050.

### Phase 4 — User Story 1: Real-Time Playback and Audio Control (P1)

**Goal**: Use the same executor for submitted quick commands and planned playback, with media-confirmed results.

**Independent test**: Select and submit `/pause` by keyboard. Confirm the same track is paused in the player, a repeated pause remains paused, and `/resume` continues from that position.

- [X] T052 [US1] Implement 122's deterministic registry and parsing in `src/frontend/src/utils/agentWorkflowRegistry.js`. Recognize eligible leading triggers, keep URLs/paths/currency and in-sentence tokens literal, validate command/skill inputs, preserve explicit constraints over defaults, and return useful unsupported or conflicting-input results. Verify via the 122 quickstart and v2 fixtures (FR-001, FR-007, FR-012, 122 FR-003–007, FR-013). Depends on T044, T051.
- [X] T053 [US1] Update `src/frontend/src/components/chat/AIHostChat.jsx` with accessible filtered menus for `/` and `$`, Up/Down and Enter/Tab selection, Escape precedence and send-only dispatch. Preserve local `/help`, `/clear`, reference reset and up to 30 distinct recent prompts. Verify the existing terminal command tests plus [121 quickstart](../121-conversational-interface/quickstart.md) keyboard and draft-only behavior (FR-012, 121 FR-002, FR-005, FR-008, FR-013–014, FR-016). Depends on T050, T052.
- [X] T054 [US1] Bridge direct playback of a verified track, desired pause/resume, next/previous and volume in `src/frontend/src/components/chat/agentPlayerAdapter.js`, `src/frontend/src/context/PlayerContext.jsx` and `src/frontend/src/hooks/useAudioPlayer.js`. Recheck player generation and compare real media state or volume after dispatch. Verify actual playback of the requested track and idempotent repeat pause, empty player responds safely, and pause/resume meets SC-001 under its stated conditions (FR-002–003, FR-006, FR-008–009). Depends on T049, T050 and Groups 040/045.
- [X] T055 [US1] Connect local and remote plans to the same runner in `src/frontend/src/components/chat/AIHostChat.jsx` and render typed progress/verified results, partial completion, Stop, clarification and Retry controls. Preserve the 121 feedback target and keep workflow progress across same-session panel close. Verify a mock ACK fails to yield a success result and unstarted steps stay stopped (FR-004, FR-009, FR-012, FR-014, 121 FR-004, FR-012, FR-015–016). Depends on T048, T053, T054.
- [X] T056 [US1] Verify keyboard submit, paused/resumed state and progress rendering in `src/frontend/tests/components/AIHostChatTerminalCommands.test.jsx` and `src/frontend/e2e/agentWorkflowPlayback.spec.js`, covering quickstart case 2, repeat pause, post-selection draft editing, and media/volume readback (FR-004, FR-008–009, FR-014, 121 FR-013–016). Depends on T043, T055.

### Phase 5 — User Story 2: Queue Management and Discovery (P1)

**Goal**: Find defensible catalog results and change the scoped upcoming queue while respecting explicit playback constraints.

**Independent test**: With C playing, add a distinct fixture track and verify position/order. Run `$focus nhạc không lời, giữ bài đang phát` and verify only A/B enter the queue while C keeps playing.

- [X] T057 [US2] Implement core catalog search in `src/frontend/src/components/chat/agentCatalogAdapter.js` using `src/frontend/src/services/searchApi.js`, `src/frontend/src/services/aiLyricsSearchApi.js` and `src/frontend/src/services/moodRecommendationService.js`. Use Group 030/103 ranking as candidates and check catalog provenance, playability and explicit filter evidence through the owning catalog, reusing `src/backend/services/catalogValidationService.js`. Verify order, exclusion of vocal tracks under the instrumental filter, and zero dependent writes when no suitable result or filter evidence exists (FR-002–003, FR-006–009). Depends on T043, T056 and Groups 030/103. Production evidence is checked in T085.
- [X] T058 [US2] Enable public discovery adapters in `src/frontend/src/components/chat/agentDiscoveryAdapter.js` using Group 021–025 Home/Explore/Charts, public playlists and current catalog. Verify genre, trending and new-release ordering against the owning views, and verify read-only results leave player, queue and library untouched. Keep account-specific discovery for T080 (FR-002–003, FR-006, FR-009). Depends on T057 and Groups 021–025.
- [X] T059 [US2] Implement Group 050 occurrence IDs, revisions and backward-compatible saved queue migration in `src/frontend/src/hooks/useAudioPlayer.js`, `src/frontend/src/components/player/QueuePanel.jsx` and `src/frontend/src/utils/playerStorage.js`. Enforce “Song IDs are distinct from occurrence IDs. A position tick has no edit revision.” Verify restored entries, pins/shuffle and duplicate occurrence identity in `src/frontend/src/utils/playerStorage.test.js` (FR-006, FR-009, FR-013, FR-016). Depends on T054, T056 and Group 050.
- [X] T060 [US2] Wire read, append, remove/move a single upcoming occurrence and Play Next through checked Group 050 operations in `src/frontend/src/components/chat/agentQueueAdapter.js`. Deduplicate ordinary appends by song ID, compare the expected revision at mutation, and reread the upcoming order and active occurrence. Verify insertion/order and audio continuity with the queue fixture (FR-002–003, FR-006, FR-008–009). Depends on T057, T059.
- [X] T061 [US2] Store and resolve scoped references in `src/frontend/src/components/chat/agentWorkflowReferences.js` and `src/frontend/src/components/chat/agentWorkflowRunner.js`. Apply “An ordinal binds to the displayed list, not to a new ranking” and recheck accessibility and availability before mutation. Use the verified created ID when available. Check 122 quickstart for “bài thứ hai”, stale selections, duplicate playlist names and reference reset (FR-001, FR-005–007, FR-011–012, 122 FR-004, FR-013–014). Depends on T050, T052, T057.
- [X] T062 [US2] Compile `$focus` and wire `/queue` in `src/frontend/src/utils/agentWorkflowRegistry.js`. With default 5 and maximum 20, honor an explicit keep-playback constraint, report a verified match shortfall, and add only eligible verified results. For a playlist source use the existing authorized Group 060 detail read in `src/frontend/src/services/playlistApi.js` via `playlist.get` with `selection`. Filter catalog eligibility and playability in playlist order and pass only the verified IDs to the queue. Verify quickstart cases 3 and 25 and the 122 skill input cases in `src/frontend/e2e/agentWorkflowQueue.spec.js` (FR-002, FR-005, FR-007–009, FR-014, 122 FR-013). Depends on T052, T057, T060, T061 and the existing Group 060 playlist detail read. Production evidence is checked in T085.

### Phase 6 — User Story 6: Verify a Goal from Search to Playback (P1)

**Goal**: Play precisely the first result after verified queue updates, preserving the other upcoming items.

**Independent test**: Start C with Q upcoming and search results A/B. Verify A actually starts and Q/B remain upcoming in that order. Repeat with an A media failure and with a manual choice of Q before the play step.

- [X] T063 [US6] Implement verified `player.play` for the natural-language search workflow in `src/frontend/src/components/chat/agentPlayerAdapter.js` and `src/frontend/src/hooks/useAudioPlayer.js`. Resolve the prior-result selector with `output: "track_at"` and `index: 1`, play that queue entry and preserve relative upcoming order. If the requested source fails, keep or restore the prior media state when possible and when its generation still owns playback. Verify real media and wait for an explicit choice of any substitute (FR-006, FR-008–009, FR-014, FR-016). Depends on T054, T057, T059–T061.
- [X] T064 [US6] Validate quickstart cases 1, 10, 18 and 23 in `src/frontend/e2e/agentWorkflowPlayback.spec.js`: search/add/play, queue then volume, failed requested start with both restoration paths, and a manual track change before a held step followed by Stop. Assert no stale media callback overrides the newer manual selection and remaining effects stay stopped (FR-006, FR-008–009, FR-014, FR-016). Depends on T043, T055, T060, T063.

### Phase 7 — User Story 7: Review Risky Changes Before Execution (P1)

**Goal**: Bind approval to the requested change and its latest state, including cleanup of later duplicate occurrences.

**Independent test**: Preview A/B/A and exercise Cancel and Confirm, retaining the first A. Repeat with an intervening edit and verify the old approval makes no change.

- [X] T065 [US7] Implement revision-bound preview and controls in `src/frontend/src/components/chat/agentWorkflowRunner.js` and `src/frontend/src/components/chat/AIHostChat.jsx`. Apply “Accept only for the matching pending preview. No re-use after Cancel, Stop or relevant state change.” Include the entries and before/after impact, focus Cancel by default, honor keyboard shortcuts and refresh a stale preview before requesting fresh approval. Verify with mocked resource revisions (FR-004, FR-006, FR-013–014, 121 FR-015–016). Depends on T049, T055, T059.
- [X] T066 [US7] Wire clear, bulk remove/reorder and `$clean-queue` in `src/frontend/src/components/chat/agentQueueAdapter.js` and `src/frontend/src/utils/agentWorkflowRegistry.js`. Compare revision and commit the approved occurrence changes together. Keep the exact first occurrence of each song and the current track. Verify an occurrence-level fixture also preserves retained order (FR-002–003, FR-006, FR-008–009, FR-013). Depends on T059, T060, T065 and Group 050 occurrence capability.
- [X] T067 [US7] Run quickstart cases 4, 5 and 21 in `src/frontend/e2e/agentWorkflowConfirmation.spec.js`. Verify duplicate cleanup and queue clear each have working Cancel and Confirm, pending approval changes nothing, and stale approval cannot apply an old change. Check actual queue IDs and continuous media (FR-006, FR-008–009, FR-013–014). Depends on T043, T066. Required for initial release.

### Phase 8 — User Story 8: Resume Partial Work Without Duplicates (P1)

**Goal**: Create, fill and verify one private playlist with safe continuation after a possible write. Apply User Story 7's approval policy to protected playlist edits.

**Independent test**: Let create commit, add I1 and fail, then Retry. Using persisted reads, verify one playlist ID and one occurrence of each I1–I5. Repeat for a lost ACK and manual changes.

- [X] T068 [US8] Implement atomic Group 060 creation and receipt persistence in `src/database/migrations/`, `src/backend/repositories/playlistRepository.js` and `src/backend/services/playlistService.js`. Use a stable `Idempotency-Key` bound to account/session and canonical payload. Enforce private creation, title 1–80 characters and description up to 300. Preserve the deletion tombstone and exclude prompt, tokens and transcript. Verify concurrent same-key creates, lost replies and 409 for different normalized input (FR-003, FR-005, FR-011, FR-015). Depends on T067 and Group 060.
- [X] T069 [US8] Implement Group 060 revisions and conditional writes in `src/database/migrations/`, `src/backend/services/playlistService.js`, `src/backend/repositories/playlistRepository.js` and `src/backend/routes/playlistRoutes.js`. Apply “Group 060 compares expected revision and current rights in the same transaction as a protected mutation. Every relevant writer advances the revision.” Return 412 on stale workflow `If-Match`, enforce owner/collaborator rules, and configure trusted-origin headers in `src/backend/server.js` where needed. Implement the additive `placements` request on playlist track adds. Validate the anchors and current rights and revision atomically, preserving the existing relative order. Verify competing manual and legacy edits, visibility/revocation changes and precondition failure without writes (FR-003, FR-005–006, FR-013, FR-015). Depends on T068.
- [X] T070 [US8] Add same-session receipt lookup and authorized readback in `src/backend/routes/playlistRoutes.js`, `src/backend/services/playlistService.js` and `src/frontend/src/services/playlistApi.js`. Apply “Catalog and playlist IDs are strings at API boundaries, including numeric database IDs.” Read actual ordered membership and ETag through the owner, respect visible projections, and distinguish inaccessible, absent and unverified effects. Verify authenticated receipt/details API, concealed membership and revocation cases (FR-005–006, FR-009, FR-011, FR-015). Depends on T068, T069.
- [X] T071 [US8] Implement `$playlist` and explicit single/batch authorized adds through `src/frontend/src/utils/agentWorkflowRegistry.js` and `src/frontend/src/components/chat/agentPlaylistAdapter.js`. Parse the name before the first unquoted comma and validate counts, search before create, use a verified private playlist ID for ordered adds and apply 060 readback. Keep the newly created playlist and its verified ID after an add failure. For additions to an existing playlist, apply the operation matrix. Verify create, initial add and readback with fixtures. Full retry and protected-edit checks run in T075 (FR-002–007, FR-009, FR-013–015, 122 FR-013). Depends on T057, T061, T065, T070.
- [X] T072 [US8] Implement playlist reconciliation in `src/frontend/src/components/chat/agentPlaylistAdapter.js` and `src/frontend/src/components/chat/agentWorkflowRunner.js`. Read the receipt and live membership before Retry and reuse the original key/ID. Complete already-committed effects from readback, and add only missing songs in order. Append when it preserves order. Use conditional placements for middle insertions that preserve compatible edits. Ask before restoring a verified removed track or overriding a reorder. Hold unknown, deleted or unauthorized targets for review. Verify quickstart cases 6, 7, 16, 17 and 26 (FR-005–006, FR-009, FR-011, FR-013–015). Depends on T049, T070, T071.
- [X] T073 [US8] Apply T065's policy to playlist deletion, visibility changes, track removal and bulk edits in `src/frontend/src/components/chat/agentPlaylistAdapter.js`. Use current target rights and ETag, confirm only the previewed effect, and verify visibility, true membership/order or authorized deletion evidence after committing. Keep a lost delete response `unverified` when owning readback cannot prove absence. Treat a 404 that may mean access loss as inconclusive and prevent automatic replay. Verify Cancel, Confirm, stale permission/ETag and the lost response in quickstart cases 14, 15 and 27 (FR-002–006, FR-009, FR-013). Depends on T065, T069–T072.
- [X] T074 [US8] Wire playlist metadata edit and list/open/play/queue to the allowed 061/063/052/131 paths in `src/frontend/src/components/chat/agentPlaylistAdapter.js` and `src/frontend/src/components/playlist/PlaylistCard.jsx`. Verify actual playlist identity, visible playable members and owner-controlled changes. Use verified readback for card/player state in quickstart case 11 and check “playlist vừa tạo” with its recorded ID (FR-002–007, FR-009, FR-012). Depends on T054, T060–T061, T070–T073.
- [X] T075 [US8] Validate quickstart cases 6–8, 11, 14–17, 22 and 26–27 in `src/frontend/e2e/agentWorkflowPlaylist.spec.js` and `src/backend/tests/playlistRepository.test.js`. Use scoped reads to verify one identity and no duplicates after lost replies, compatible/conflicting edits, middle insertion, same-key concurrency, denied private access and confirmed protected writes. Verify no false success or automatic second delete on an ambiguous 404. Observe that playlist/chat failures leave current audio playing (FR-005, FR-008–009, FR-011, FR-013–015). Depends on T043, T051, T071–T074.

### Phase 9 — User Story 3: Listener Library and Remaining Owning Adapters (P2)

**Goal**: Enable each additional listener action when its owning API can authorize, perform and verify the result.

**Independent test**: Verify like/save/follow membership after each request through the signed-in account's owning read. Exercise each remaining read/navigation independently with the matching feature available.

- [X] T076 [P] [US3] Wire like/unlike and public playlist bookmark with explicit desired state and same-account membership readback in `src/frontend/src/components/chat/agentLibraryPreferencesAdapter.js` and `src/frontend/src/services/playlistApi.js`. Verify liked/bookmarked state, idempotent repeat and denial using case 13 and authenticated Group 061/062 reads (FR-002–003, FR-005–006, FR-009, FR-011). Depends on T075 and verified Group 061/062 APIs.
- [X] T077 [P] [US3] Wire Group 081–083 album details/link, playable tracks, play/queue and save/unsave in `src/frontend/src/components/chat/agentAlbumAdapter.js` and `src/frontend/src/services/albumDetailsService.js`. Check track-by-track catalog visibility/playability and verify saved state from same-account `GET /users/me/saved-albums`. Exercise each album adapter through UI or owner API before enabling it (FR-002–003, FR-005–006, FR-009). Depends on T057, T063, T075 and verified Groups 081–083.
- [X] T078 [P] [US3] Wire Group 091/092 artist profile, published music, play/queue and follow/unfollow in `src/frontend/src/components/chat/agentArtistAdapter.js`, `src/frontend/src/services/artistProfileService.js` and `src/frontend/src/services/followArtistService.js`. Gate songs on an owning published-content route or a catalog lookup with verified artist identity, and verify follow state using a complete same-account read. Check hidden artist and unavailable route cases (FR-002–003, FR-005–006, FR-009). Depends on T057, T063, T075 and verified Groups 091/092.
- [X] T079 [US3] Combine verified playlist, liked-song, album and artist collections in `src/frontend/src/components/chat/agentLibraryReadAdapter.js` and refresh the corresponding `src/frontend/src/context/AppStore.jsx` view. Use real same-account results and expose unavailable owner reads explicitly. Compare output with the owner's scoped library and a second listener's distinct fixture (FR-002–003, FR-005, FR-009, FR-011). Depends on T076–T078.
- [X] T080 [P] [US3] Wire recent history/replay and private discovery in `src/frontend/src/components/chat/agentHistoryAdapter.js`, `src/frontend/src/services/historyApi.js`, `src/frontend/src/services/recommendationService.js` and `src/frontend/src/App.jsx`. Respect authenticated pagination, provenance and replay playability. Reuse normal Group 071 counting (30 seconds, or 90% for shorter tracks) without a separate agent write. Verify case 13 produces one qualified entry and another listener sees only their own data (FR-002–003, FR-005–006, FR-009–011). Depends on T057, T063, T075 and verified Groups 071/102/103.
- [X] T081 [US3] Implement listener-only navigation in `src/frontend/src/components/chat/agentNavigationAdapter.js` and `src/frontend/src/routes/AppRouter.jsx`. Map typed destinations and IDs to authorized listener routes, reject arbitrary URLs and Studio/Admin, and verify the committed page and entity while the active player stays mounted (FR-002–003, FR-005–006, FR-008–009, FR-011). Depends on T074, T077, T078, T080 and Group 131.
- [X] T082 [US3] Register only ready adapters in `src/frontend/src/components/chat/agentWorkflowRunner.js` and verify the owning-feature cases in `src/frontend/e2e/agentWorkflowListenerActions.spec.js`. Compare chat output against the real account's owning state for library, album, artist, history and navigation. Mark unavailable dependencies explicitly and verify that disabled operations never produce effects (FR-002–007, FR-009–012). Depends on T075–T081.

### Phase 10 — User Story 4: Errors, Missing Information and Service Recovery (P2)

**Goal**: Make failed planning and non-playback errors visible without replaying work or interrupting music.

**Independent test**: With C playing, inject Gemini 404, timeout or a chat/catalog failure. Verify accurate source/error and continuous C, with no mutation from the failed attempt.

- [X] T083 [US4] Finish user-visible failure mapping in `src/frontend/src/components/chat/AIHostChat.jsx` and `src/frontend/src/utils/agentService.js`. Keep provider metadata distinct from execution status, show clarification or unavailable on missing required input/evidence, preserve completed/remaining steps on failure, and isolate chat state from the audio owner. Implement the broad playback default in `src/frontend/src/components/chat/agentDiscoveryAdapter.js` using the existing scoped Group 102 personalized results and verified trending fallback, then confirm playback through the player adapter. Verify fallback, missing-catalog and unverified-effect cases against the contract (FR-004, FR-007–009, FR-012, FR-014, 121 FR-009, FR-011, FR-015, 122 FR-010). Depends on T047–T049, T055, T058, T064, T075 and Group 102 for the personalized fixture.
- [X] T084 [US4] Validate quickstart cases 9, 12, 19, 20, 24 and 28 in `src/frontend/e2e/agentWorkflowResilience.spec.js` and `src/ai-service/tests/test_agent_stream.py`. Compare Gemini success with 404/timeout fallback, inspect actual metadata, and assert exact duplicate frames execute once while incomplete/error streams execute zero effects. Run the SC-004 benchmark with two fixed cohorts of ten requests and require at least 19 verified starts out of 20. Check increasing audio position and no replay for delivery/catalog failures (FR-001–002, FR-007–009, FR-014, SC-004). Depends on T043, T056–T057, T064, T083.

### Final Phase — Cross-Cutting Acceptance

- [ ] T085 Verify production catalog evidence in `src/frontend/src/components/chat/agentCatalogAdapter.js` and `src/backend/services/catalogValidationService.js`. Use team-approved authoritative fields or tags for “không lời” and “indie Việt”. Check real positive and negative records using the specific official fields or tags confirmed by the catalog owner. Verify quickstart cases 1, 3, 6 and 25 against the approved data and record unavailable strict filters if evidence is absent (FR-006–009, 122 FR-013). Depends on T057, T062, T075 and the catalog owner decision below. Fixture work proceeds before this task.
- [ ] T086 Run the required [quickstart](quickstart.md) and linked 121/122 release checks and record UI/API evidence in `docs/test/120_AI_Conversational_Agent_evidence.md`. Verify release criteria below, playlist write uniqueness, account isolation, real versus fallback provenance, the 19/20 benchmark and continuous audio during unrelated failures. Record applicable stage-5 cases from T082, including history write uniqueness when enabled. Record any gated secondary adapter and its pending checks (FR-001–016, SC-001–006). Depends on T056, T062, T064, T067, T075, T084, T085 for the core checks. Stage-5 evidence depends on the applicable work in T076–T082.

### Dependencies and Parallel Work

```mermaid
flowchart TD
    Setup["Setup T042-T043"] --> Foundation["Foundation T044-T049"]
    Foundation --> US5["US5 Session"]
    US5 --> US1["US1 Composer and playback"]
    US1 --> US2["US2 Catalog and queue"]
    US2 --> US6["US6 Search to verified play"]
    US6 --> US7["US7 Preview and queue cleanup"]
    US7 --> US8["US8 Playlist and retry"]
    US8 --> US3["US3 Remaining listener operations"]
    US8 --> US4["US4 Degraded paths"]
    US8 --> Catalog["T085 Production filter evidence"]
    US3 -.-> Release["T086 Acceptance"]
    US4 --> Release
    Catalog --> Release
```

- **Setup and transport**: T042 (contract test) and T043 (browser fixtures) can start independently. After T042, T044 (Express validation) and T045 (FastAPI planning) can overlap. T047 joins those outputs with T046.
- **US5, US1, US2, US6, US7, US8**: Follow the named dependencies within each story. Shared executor, player or UI files require coordination at integration.
- **US3**: Once T075 and the relevant owners are ready, T076 (preferences), T077 (albums), T078 (artists) and T080 (history and private discovery) can each use their own files. T079 combines their scoped results and T082 enables the verified adapters.
- **US4**: After T075, degraded-path checks can proceed while US3 adapters are developed. Run T084 after T083 for UI evidence.

### Quickstart Traceability

| Cases in [123 quickstart](quickstart.md#validation-scenarios) | Verification tasks |
| --- | --- |
| 1, 10, 18, 23 — search, queue, actual media, manual change and Stop | T064 |
| 2 — repeat pause and resume | T056 |
| 3, 25 — focus results and authorized playlist order with current playback preserved | T062 |
| 4, 5, 21 — cleanup, stale approval and queue clear | T067 |
| 6–8, 11, 14–17, 22, 26–27 — playlist creation, retry, authorization, cards and protected edits | T075 |
| 9, 12, 19, 20, 24, 28 — service faults, Gemini provenance, stream replay, intent guard and default playback benchmark | T084 |
| 13 — same-account liked state and one qualified history entry | T076, T080, T082 |

### Delivery Strategy and Release Checks

1. Validate the first increment with `/pause` and v2 transport/authorization. Then exercise search → queue → verified play, `$focus`, and Group 050 confirmation using fixtures. Add private playlist create/append/Retry after Group 060's transactional work.
2. Initial release requires T067's exact-occurrence Group 050 cleanup with both Cancel and Confirm, the search/queue/player and playlist checks, verified scope, and fallback/replay/audio checks. Use T085 before claiming the strict filters work on the production catalog and T086 to record the actual release evidence.
3. Enable album, artist, library, history and navigation as their owning reads and readbacks pass. Artist Studio, Admin, custom skills, playlist collaboration administration and history deletion remain separate scope.

| Team decision | Affected work | Work that can start |
| --- | --- | --- |
| Which official catalog fields or tags establish “không lời” and “indie Việt” on real records? | T057/T062/T071 strict-filter integration and T085 production acceptance. | Seed explicit positive and negative fixtures. Keep affected production writes pending when authoritative evidence is missing. |

The limits for `$focus` and `$playlist` are confirmed at five tracks by default and 20 maximum. T052/T062/T071 and the fixture cases use those values.
