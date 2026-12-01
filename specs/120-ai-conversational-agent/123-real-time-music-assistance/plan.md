# Implementation Plan: Verified AI Host Workflows (Feature 123)

**Branch**: `fix/120-gemini-chat-streaming` | **Date**: 2026-11-30 | **Spec**: [123](spec.md)

**Input**: [Conversational Interface 121](../121-conversational-interface/spec.md), [Music Intent Understanding 122](../122-music-intent-understanding/spec.md), and [verified Gemini/SSE baseline](../../../docs/test/120_AI_Conversational_Agent_evidence.md).

## Summary

Extend AI Host from streaming individual directives to executing a validated, ordered workflow. Feature 121 owns submission, suggestions and progress. Feature 122 owns parsing and plan proposals. Feature 123 advances steps once dependencies are verified and delegates effects to the player or authorized feature APIs. Use the existing SSE endpoint for natural-language planning. Quick commands and built-in skills use the same execution contract with deterministic parsing. The initial catalog of actions is for authenticated listeners.

## Technical Context

| Area | Choice |
| --- | --- |
| Language and dependencies | React 18/Vite and fetch SSE on the web, Node.js 24/Express, Python 3.13/FastAPI and existing Gemini SDK integration. Keep the configurable model used in the [baseline](../../../docs/test/120_AI_Conversational_Agent_evidence.md). |
| Storage | Conversation and execution journal in browser session memory. PostgreSQL/Supabase owns persistent feature data and minimal creation receipts. Group 040/050 owns the versioned queue/player snapshot. |
| Testing | Existing Node test runners and Python pytest, contract fixtures, authenticated integration tests, and Chromium UI/media checks. See [quickstart](quickstart.md). |
| Platform and scale | AuraTune web, one active workflow per chat session, sequential steps, shipped commands/skills and the caps in spec 122. |
| Performance and fault isolation | Keep the 121 feedback target of 300 ms and 123 pause/resume target of 1 second after validation. Model timeout bounds planning only. Human confirmation and media verification have separate lifecycles. |
| Constraints | User-scoped APIs and backend authorization, PII minimization, additive SSE negotiation, independent persistent audio, and Group 050 occurrence-level cleanup as a release gate. |

## Constitution Check

The [repository constitution](../../../.specify/memory/constitution.md) is an unfilled template. Its sample principles do not establish project gates. The checks below use the approved specs, [Team Contract](../../../docs/management/team-contract.md) and [API conventions](../../../docs/design/api/api-conventions.md).

| Gate | Before Phase 0 | After Phase 1 |
| --- | --- | --- |
| Product scope and group ownership | Pass. 121/122/123 define listener scope and named feature owners. | Pass. The [adapter table](#actions-by-owning-feature) keeps owner APIs authoritative. |
| Account isolation and data handling | Pass. Reuse Group 013 and plan strict access checks. | Pass at design level. The contract binds the workflow to the session, excludes account content from provider context, and rechecks access before writes. |
| Compatibility and verification | Pass. Preserve the existing SSE behavior and reference live evidence. | Pass at design level. Protocol negotiation and the [quickstart](quickstart.md) distinguish planning, actual effects, and fault recovery. |

No constitution exception or additional project is required. Production readiness depends on the listed feature integration gates and future runtime acceptance.

## Project Structure

- [Research](research.md) records Phase 0 decisions and their alternatives.
- [Data model](data-model.md), [contracts](contracts/README.md), and [quickstart](quickstart.md) define Phase 1.
- Frontend integration uses `src/frontend/src/components/chat`, `utils/agentService.js`, `hooks/useAudioPlayer.js`, `context/AppStore.jsx` and existing feature services.
- Express integration uses `src/backend/routes/agentRoutes.js`, its controller/service, Group 013 session validation, and owning feature routers/services.
- AI integration uses `src/ai-service/agent.py` and the FastAPI stream endpoint. Group 060 persistence changes belong in its repositories and `src/database/migrations`.

## Request to verified result

```mermaid
sequenceDiagram
    actor Listener
    participant Chat as React AI Host 121
    participant Player as Group 040/050 state and media
    participant Express as Express session and agent service
    participant AI as FastAPI planner 122
    participant Gemini
    participant Owners as Catalog and owning feature APIs
    Listener->>Chat: Submit goal, command or skill
    Chat->>Player: Read current track, queue and revisions
    alt Natural-language goal
        Chat->>Express: POST agent/chat with protocolVersion 2
        Express->>Express: Verify session and minimize context
        Express->>AI: Request sanitized plan proposal
        AI->>Gemini: Ask for allowlisted operation plan
        Gemini-->>AI: Proposal and response metadata
        AI-->>Express: Valid proposal or supported fallback
        Express-->>Chat: SSE plan and terminal done with provenance
    else Quick command or built-in skill
        Chat->>Chat: Validate inputs and compile registered workflow
    end
    loop Next step whose dependencies are verified
        Chat->>Player: Re-read player/queue if relevant
        Chat->>Owners: Read required catalog or account state
        opt Protected change
            Chat-->>Listener: Preview exact change
            Listener->>Chat: Confirm or Cancel
        end
        alt Browser-owned operation
            Chat->>Player: Apply checked operation
            Player-->>Chat: Read actual state or media outcome
        else API-owned operation
            Chat->>Owners: Apply in listener scope with required conditions
            Owners-->>Chat: Read authoritative outcome
        end
        Chat-->>Listener: Step status and verified result
    end
```

Natural-language proposals contain operations and typed references. Derive allowed effects from the original listener goal and constraints independently of the proposed steps. Express validates the whole proposal against that intent, and the browser rechecks it before admission to the runner. A conflicting plan requires a valid replacement or clarification before any step runs. The executor then selects the next declared step after authoritative readback and resolves references from the actual predecessor outputs. A clean matching `done` is required before accepting a remote plan. The browser presents local executor results with the same progress envelope used for direct commands and skills. See the [wire contract](contracts/README.md).

### Composer and skills

121 filters menu entries only for eligible leading triggers. Up/Down highlights, Enter or Tab picks, and inserting a suggestion leaves it editable. A later Send starts work. Preserve local `/help` and `/clear`, thirty-prompt recall, Escape precedence and explicit consent controls. 122 parses arguments and rejects invalid entries before invoking an adapter. Registered skills provide defaults only for fields the listener left unspecified. `/pause` sets paused explicitly. `$focus` reads the player and searches before adding tracks. For a playlist source, use the authenticated Group 060 detail read and filter its tracks in their existing order. `$playlist` searches before creating and filling a private playlist. Both skills default to five tracks and accept up to 20. Keep the shipped registry under the 122/123 boundary and project its availability into 121.

### Execution and recovery

- Capture a session generation, player intent generation, and relevant queue or resource revision. Recheck them immediately before a change. A manual track change that invalidates a pending target holds it for clarification. Normal elapsed time does not invalidate it. A requested transition verifies media start for the target generation. If it fails, restore the previous playback when possible and wait for an explicit choice before playing another track.
- Preview targeted protected effects and bind approval to run, step, canonical args, target and revision. An outdated approval produces a fresh preview if still relevant. Cancel and Stop halt unstarted steps. A pending network mutation may already have committed. Reconcile its actual outcome and never start a later step after Stop.
- After a failure show completed, failed or unverified, and remaining steps. Retry holds the same run and operation identity and reads before resuming. Use a conditional Group 060 insert for a missing middle track when insertion preserves compatible edits. Ask before overriding edits. After a lost delete response, leave the result `unverified` unless Group 060 readback proves the deletion. Keep audio running on unrelated errors. See [data model](data-model.md) and [write contract](contracts/README.md#owning-api-writes).

## Actions by owning feature

Paths below use `/api/v1` for existing feature routes. **Run** follows input, state and permission checks. **Confirm** adds a preview bound to the current revision. Persistent mutation adapters re-read via the owner with a fresh request. The browser uses the current session for each authenticated call.

| Action and owner | Existing API or state to reuse and inputs | Permission and confirmation | Readback or dependency |
| --- | --- | --- | --- |
| Metadata search 031 | `GET /search` with `q,type,genre,sort` as applicable | Listener session, public visibility. Run | Ordered real catalog IDs and metadata. Hydrate and validate existing catalog provenance before later use. |
| Lyrics, semantic, mood 032/033/103 | `GET /search/lyrics`, `GET /search?mode=semantic`, `GET /recommendations/mood-context` and tags. Query and explicit filters | Current caller scope and search rules. Run | Verify filtered catalog evidence, accessible items and playable source separately from ranking. Required for strict instrumental and curated skill inputs. |
| Discovery 021–025/071/102/103 | Home/Explore/Charts catalog selections, personalized and mood recommendation APIs, recent plays via 071. Genre, activity or discovery kind | Public source or same-account personalized results. Run | Compare named ordered results with source and visible catalog. Defer private recommendations until auth and provenance verified. |
| Play, pause, resume, next, previous, volume 041/042/045 | `useAudioPlayer` through player adapter. Target song/occurrence, desired status or volume | Current browser session and fresh player generation. Run | Media playing/paused state, position and actual track or volume. Explicit play from queue uses preserving transition. Seek, mute toggle, shuffle and repeat stay later. |
| Queue read, add, single remove/move, Play Next 051–054 | Owning queue state and `addManyToQueue`, `playNext`, `moveInQueue`; occurrence-aware removal and selection. Song IDs or occurrence IDs and position | Current session and queue revision. Run | Ordered upcoming list, active occurrence and intended effect. Ordinary add deduplicates by song ID. |
| Clear, bulk reorder/remove and cleanup 052/053 | `clearUpcoming` or owning revision-checked batch mutation; `$clean-queue` selects later occurrences | Current session and queue revision. Confirm | Exact approved occurrences/order and unchanged current track. Group 050 occurrence support is required at release. |
| List/open/play/queue playlists 061/063/052/131 | `GET /users/me/playlists`, `GET /playlists/:id`. Playlist ID and desired operation | Viewer access checked by 060. Run | Playlist identity, visible playable members, page, media result or queue additions. |
| Create private playlist, edit metadata, add one or fill workflow-created playlist 061/062/065 | `POST /playlists`, `PUT /playlists/:id`, `POST /playlists/:id/songs`. Title/description, target and ordered song IDs | Create under caller. Metadata by owner, tracks by owner or authorized collaborator. Run | Create receipt and authenticated detail/membership read. Additional conditional write contract required. |
| Delete playlist, remove saved track, bulk edit existing playlist, visibility change 061/062/065 | `DELETE /playlists/:id`, `DELETE /playlists/:id/songs/:songId`, `PUT /playlists/:id/songs/order`, add endpoint, or playlist update with `status`. Target, change and expected revision | Owner for delete/visibility, track edit rights for tracks. Confirm | Approved membership/order or visibility and access. For delete, verify receipt or authoritative absence as authorized owner. Collaboration membership and standalone generator remain later. |
| Library list, like/unlike, bookmark 061/062/131 | `GET /users/me/playlists`, `GET /users/me/liked-songs`, `PUT/DELETE /songs/:songId/like`, `PUT /playlists/:id/bookmark`. Track/playlist ID | Current account and visible catalog/playlist. Run | Same-account lists. Aggregate library waits for album/follow reads and never substitutes demo data. |
| Album metadata, playable tracks, link, play/queue and save/unsave 081–083 | `GET /albums/:id`, `PUT/DELETE /albums/:id/save`, `GET /users/me/saved-albums`. Album ID and action | Public details within visibility. Signed-in save. Run | Verify album layout/link, hydrate each track from current catalog, verify player or queue. Enable saves after same-account reread is verified. |
| Artist profile, published tracks, play/queue, follow/unfollow 091/092 | `GET /artists/:id`, verified catalog by public artist ID, `PUT/DELETE /artists/:id/follow`, `GET /users/me/following-artists?artistId=…` | Public artist visibility and current account for follows. Run | Profile and catalog visibility, player/queue, or complete follow lookup. Published-song actions need a working owning adapter because the currently registered artist songs path has no content handler. |
| Recent history and replay 071/040 | Authenticated paginated `GET /users/me/history`, current song catalog and player. Selected history item ID | Same-account history only. Run | Verify actual list/replay. Existing 071 play counting records 30 seconds or 90% for shorter tracks once via AppShell. History delete and extended analytics stay later. |
| Listener navigation 131 and destination owner | AppRouter allowlisted listener destinations and typed resource IDs | Destination access via owner. Run | Verify committed route and actual entity; preserve active playback. Exclude Studio, Admin and arbitrary URLs. |

## Implementation order and requirement coverage

| Order | Deliverable and dependency | Requirements and acceptance |
| --- | --- | --- |
| 1 | Establish v2 request/schema, whole-plan intent validation, strict session and privacy boundary, legacy SSE regressions and fault fixtures. | 121 FR-001/005/008–011, 122 FR-006–011, 123 FR-001–003/005/007/011/012/014. Quickstart 8–9, 19–20 and 24. |
| 2 | Add 121 composer and progress, 122 parser/registry, verified player bridge and quick commands. Depends on 1 and Groups 040/045. | 121 FR-002–008/012–016, 122 FR-001–007/012–014, 123 FR-004/006–009/014. Quickstart 2 and linked 121/122 checks. |
| 3 | Add catalog steps, queue revisions and occurrences, preserving transition and confirmation. Playlist-sourced focus reuses the existing authorized Group 060 read. Depends on 2, Groups 030/040/050/103 and explicit catalog evidence. This includes the release gate. | 123 FR-002/006–009/013/014/016. Quickstart 1, 3–5, 10, 12, 18, 21 and 25. |
| 4 | Add playlist writes with conditional operations, creation receipts and reconciliation. Depends on 1–3 and Group 060 transactional support. | 123 FR-003–007/009/011/013–015. Quickstart 6–8, 11, 14–17, 22 and 26–27. |
| 5 | Enable remaining listener adapters as owning reads and verification pass. Depends on 1–4 and verified Group 061/071/081–083/091–092/131 availability. | 123 FR-002–006/009–011, including SC-005. Quickstart 13 and owning-feature checks. |

Run quickstart case 28 for SC-004 after the v2 planner, catalog, discovery and verified player paths are in place. [Research](research.md#team-decisions-and-affected-work) records the remaining catalog-owner decision. Catalog certification gates the affected production paths. Contract fixtures can validate those paths in parallel. Phase 1 ends with these documents.
