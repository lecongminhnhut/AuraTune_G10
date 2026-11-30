# Research: Verified AI Host Workflows (Feature 123)

**Date**: 2026-11-30 | **Phase**: 0 | **Inputs**: [Spec 123](spec.md), [121](../121-conversational-interface/spec.md), [122](../122-music-intent-understanding/spec.md), and the [live Gemini/SSE evidence](../../../docs/test/120_AI_Conversational_Agent_evidence.md).

## R1. Planning transport and provider

**Decision**: Keep React → authenticated Express `POST /api/v1/agent/chat` → FastAPI `POST /ai/agent/stream` → Gemini. Negotiate workflow protocol 2 in the request. For natural language, validate an allowlisted proposed plan and accept it only after the planning stream finishes successfully. Keep the deployed default `gemini-2.5-flash` configurable with `GEMINI_MODEL`, and preserve the existing provider timeout configuration and provenance. Deterministically compile quick commands and built-in skills in the browser. Feature 122 owns the shared input and intent rules. Use existing 122 rules only for bounded fallback when semantics are known.

**Rationale**: The existing live path reports `provider`, `model` and optional `responseId`. Existing error handling discards Gemini proposals before model fallback and avoids fallback replay after forwarded output. V2 makes a clean terminal `done` the point at which a validated plan becomes eligible. Model fields describe planning provenance. Verified outcomes come from the executor and owning features. See [Express service](../../../src/backend/services/agentConversationService.js), [FastAPI agent](../../../src/ai-service/agent.py), and [browser streaming client](../../../src/frontend/src/utils/agentService.js).

**Alternatives considered**: Dispatch streamed `tool_call` events directly, or let Gemini trigger feature APIs. Either makes authorization, confirmation, and reconciliation depend on a provider attempt.

## R2. Execution boundary and privacy

**Decision**: Use one browser workflow controller for both provider and locally compiled plans. It resolves a bounded ordered list against verified step outputs, while player/queue and feature APIs retain authority. Keep active plans and conversation references in session memory. Verify the Group 013 session for workflow planning and authenticated writes, including the existing agent-route compatibility exception. Shape model context in Express through an allowlist and PII filtering. Keep session credentials, private playlist contents, and raw personal histories in their owning features.

**Rationale**: Browser state owns the player and media element. The owning API is responsible for saved permissions and resource changes. Search ordinals need stable IDs from the list the listener saw. Session generation fences late callbacks without pausing audio. See [auth middleware](../../../src/backend/middleware/authMiddleware.js), [session client](../../../src/frontend/src/services/sessionApiClient.js), and [API conventions](../../../docs/design/api/api-conventions.md).

**Alternatives considered**: Run a durable server job or forward complete browser state to the model. Both require additional session coordination and data sharing for interactive player operations.

## R3. Player and queue correctness

**Decision**: Extend Group 040/050's owning state with stable occurrence IDs, queue revision and player generation. Adopt a backward-compatible snapshot upgrade and audit manual selection, pinned-next and shuffle semantics. Use a verified target transition that retains other upcoming entries in their relative order. Treat the media element as the source for verified pause/play status. On failed start, keep or restore the previous track and eligible position if the same user intent still owns the transition. Never auto-select a substitute for the failed request.

**Rationale**: Current `removeFromQueue(trackId)` can remove every duplicate, current `playFromQueue` can advance past unrelated entries, and optimistic `isPlaying` does not prove media start. Ordinary additions still deduplicate by song ID. Stage the next source where feasible, or restore the prior source/position after failure if its generation remains current. Preserve normal history accounting across failed transitions. See [player hook](../../../src/frontend/src/hooks/useAudioPlayer.js), [queue UI](../../../src/frontend/src/components/player/QueuePanel.jsx), and [player storage](../../../src/frontend/src/utils/playerStorage.js).

**Alternatives considered**: Filter a song ID and re-add the first occurrence, or replace the queue by calling `playCollection`. Both lose either occurrence identity or unrelated queue state.

## R4. Playlist recovery and protected writes

**Decision**: Reuse separate Group 060 create, add and read APIs. Add a server-side creation receipt keyed by authenticated account and a stable operation key, written in the same transaction as playlist creation. Use owning API conditional writes with a revision enforced in the transaction for membership, metadata, visibility and deletion. Compare all writes that affect a preview, including manual and collaborator changes. Read before retry and after each mutation.

**Rationale**: The current composite store create helper can delete a playlist after an add failure. A title lookup cannot distinguish concurrent or same-name playlists. The existing playlist repository deduplicates songs during normal additions, but a separate max-sort read and write can race. A commit acknowledgement alone does not prove contents. See [playlist routes](../../../src/backend/routes/playlistRoutes.js), [service](../../../src/backend/services/playlistService.js), [repository](../../../src/backend/repositories/playlistRepository.js), and [AppStore](../../../src/frontend/src/context/AppStore.jsx).

**Alternatives considered**: Browser-only request IDs or replaying the complete prompt. Both can create another playlist after a lost response. Destructive blind retries could also apply a stale approval.

## R5. Catalog filters and feature readiness

**Decision**: Use metadata search for direct names and semantic or mood endpoints for candidate ranking. Hydrate with authoritative catalog records before offering results that will enter a workflow. Keep ranked result order and enforce hard user filters independently of ranking. If required evidence is unavailable, report that and block dependent mutations. Enable lower-priority feature adapters after same-account authoritative reads and write verification are demonstrated.

**Rationale**: `/search?mode=semantic` accepts a narrower query than metadata search. Semantic and mood fallback can rank related genres without proving a recording is instrumental. Existing genre names and fixture values are useful for validation after the owning team confirms the supported catalog attributes. See [search controller](../../../src/backend/controllers/searchController.js), [semantic catalog repository](../../../src/backend/services/semanticCatalogRepository.js), and [mood catalog](../../../src/backend/repositories/moodCatalogRepository.js).

**Alternatives considered**: Infer absence of vocals from blank lyrics or trust the model's description. Both can violate an explicit filter.

## Team decisions and affected work

| Question | Affected work | Baseline until confirmed |
| --- | --- | --- |
| Which owning catalog fields or curated tags establish “không lời” and “indie Việt” for production data? | Strict catalog filter in the search adapter, the search-to-play and `$focus` slice, and the `$playlist` fixture and production sign-off. | Require evidence. Use fixtures with explicit labels for contract verification. Show unavailability and keep dependent writes pending when evidence is absent. |
| Should the default and maximum for `$focus` and `$playlist` remain 5 and 20? | Registry validation and quickstart expected counts. | Use the values already recorded in spec 122. |

The initial design does not require selecting scope for Studio, Admin, custom skills, collaboration management, or history deletion. Those decisions belong to later scope reviews.
