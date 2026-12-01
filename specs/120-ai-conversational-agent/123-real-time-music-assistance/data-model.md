# Data Model: Verified AI Host Workflows (Feature 123)

## Entities and ownership

| Entity | Fields and relationships | Authority and validation |
| --- | --- | --- |
| Workflow request | `protocolVersion`, client `workflowId`, prompt, optional minimal context, retained input/constraints after validation | Browser creates one ID per explicit Send. Server derives identity from Group 013, validates the 500-character prompt and context, and filters PII. Raw private context stays in its owning feature. |
| Workflow plan | Workflow/plan ID, source, ordered steps, origin intent constraints, available typed references | Immutable after acceptance. One bounded plan per successful planning attempt. Local commands/skills use the same shape. Step IDs are unique, and dependencies and output references point to earlier steps and matching output kinds. Every effect must be supported by the independently resolved listener intent before any step starts. |
| Workflow step | `stepId`, operation and typed args, dependencies, optional registered-skill condition, current state, attempt number | Operation registry chooses owner, policy and verification. No arbitrary URLs, code or provider-supplied approval policy. Resolve typed refs from verified results. Scoped to workflow and session. |
| Conversation reference | Ordered visible list of catalog IDs, entity kind, and display labels, or verified playlist ID and kind | Session memory. An ordinal binds to the displayed list, not to a new ranking. Check access and availability before execution. Reset on `/clear`, logout, account switch and reload. |
| Player/queue snapshot | Per-tab/session generation, manual intent generation, current song/occurrence and media transition generation, position/status, ordered upcoming occurrences, queue revision | Group 040/050. Song IDs are distinct from occurrence IDs. A position tick has no edit revision. Playback or queue changes affecting a pending action invalidate the corresponding precondition. Upgrade existing saved queues without clearing pending entries or assuming song identity is occurrence identity. |
| Approval preview | One-time `previewId`, workflow/step, target ID, canonical resolved effect, owning revision, relevant player/session generation, before/after display | Executor creates the preview after fresh scope checks. Accept only for the matching pending preview. No re-use after Cancel, Stop or relevant state change. Stale approval leaves state as read then requests review of an updated impact. |
| Execution journal and result | Per step attempts, verification status, matched target, order/presence evidence, localized summary, retryability, error category and affected IDs | Memory only. Mark completed after readback. On loss or ambiguity, preserve known state and record `unverified`. Store only results the active listener may read. |
| Playlist write receipt and revision | `userId`, original session binding, stable create key, canonical create input fingerprint, created playlist ID, creation timestamp and tombstone when removed, plus owning playlist revision | PostgreSQL/Supabase under Group 060. Create and receipt commit atomically. Account-scoped uniqueness, normal authorization on resume, and tombstones to prevent recreating a deleted target. Do not store prompt, tokens or transcript. For membership/order verification retain internal ordered IDs and expose only authorized projections. |

Catalog and playlist IDs are strings at API boundaries, including numeric database IDs. Queue-local occurrence IDs are separate opaque strings. Feature catalogs filter visibility at reads and during authorization. A filtered UI projection cannot prove a stored membership is missing. Owning backend membership checks must distinguish inaccessible from absent without leaking song details to the agent or model.

## Lifecycle

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> running
    pending --> waiting_for_clarification
    pending --> waiting_for_confirmation
    waiting_for_clarification --> pending: explicit choice
    waiting_for_confirmation --> pending: fresh explicit approval
    waiting_for_confirmation --> waiting_for_confirmation: replace stale preview
    running --> completed: verified effect
    running --> failed: verified failure
    running --> unverified: commit or result unknown
    failed --> pending: eligible Retry after reconciliation
    unverified --> completed: readback proves effect
    unverified --> pending: readback permits remaining work
    unverified --> waiting_for_clarification: conflicting or unknown target
    pending --> stopped
    waiting_for_confirmation --> stopped: Cancel or Stop
    waiting_for_clarification --> stopped: Stop
```

Pending steps stop when a predecessor fails, is unverified or is cancelled. A retry may reopen dependent steps only after reconciliation and a verified successful predecessor. An in-flight effect can finish after Stop. Record its actual outcome when readable, and keep all unstarted steps stopped. Account change invalidates both execution and rendering callbacks.

## Compatibility and recovery invariants

- Workflow identity, step ID and create key remain constant across auth refresh and Retry. Provider `responseId` and SSE sequence IDs identify transport or provenance only.
- Group 060 compares expected revision and current rights in the same transaction as a protected mutation. Every relevant writer advances the revision. Media effects use an equivalent synchronous state check and generation guard in the browser.
- A changed player generation invalidates late observations or restoration when the listener acted manually. A failed requested start keeps or restores the prior playable source and position when possible, otherwise reports the actual media state. A substitute requires an explicit listener choice.
- An unknown playlist create can be resolved by its receipt, followed by authenticated readback. Full append loss completes on readback. Partial additions insert only missing tracks under the current revision, preserving requested relative order and compatible manual edits. Removal/reordering conflicts require a listener choice. Retry cannot infer existence by title or create a new playlist key.
- A protected delete with a lost response stays `unverified` when owning readback cannot distinguish deletion from access loss. The executor waits for authoritative evidence and does not replay the delete automatically.
- Qualified listening history remains a 071 side effect of the owning player. The executor performs no independent write on playback start.
