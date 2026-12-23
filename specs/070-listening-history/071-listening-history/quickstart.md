# Quickstart: Listening History Validation

**Feature**: [071 Listening History](./spec.md)  
**Status**: Acceptance outline for the implemented API; database rollout and scenario execution remain.

## Prerequisites

- Install repository dependencies using the existing setup.
- Apply migrations 007, 010, and 021 to the controlled Supabase test database; prepare authenticated test accounts and safe catalog fixtures.
- Do not use production user history for validation.

Apply [022 public play events](../../../src/database/migrations/022_public_play_count_events.sql) after 021.
For a database that already applied the original 022, run the [event recovery script](../../../src/database/rollouts/recover_public_play_events.sql) to copy missing events that are still in personal history.
The recovery script can run before or after [025 public listener counts](../../../src/database/migrations/025_public_listener_and_follower_counts.sql) and can be repeated safely.

## Start Applications

```sh
npm run dev:backend
npm run dev:frontend
```

## Validation Scenarios

1. Play a track for 29 seconds and stop; verify no history event is recorded.
2. Play a normal track for 30 seconds; verify exactly one event is recorded for the authenticated listener.
3. Complete a track shorter than 30 seconds to >=90%; verify exactly one event is recorded.
4. Retry the same record request with the same event ID; verify the original event is returned and no duplicate row is created.
5. Replay the same track in a second session with a new event ID; verify it creates a distinct event.
6. Delete one history row; verify other rows remain and the deleted event is excluded from statistics and recommendations.
7. Attempt to delete another user's row and verify it is not removed.
8. Paginate through records with identical timestamps; verify stable ordering and no duplicate/missing entries.
9. Verify each row's track metadata, play time, duration, newest-first order, and playback action.
10. Verify empty history offers navigation to Home and retrieval failure has a clear retry state.
11. Cancel clear-all and verify data remains; confirm clear-all and verify history, stats, and recommendation inputs exclude cleared data.
12. Attempt cross-user access and verify denial.
13. Verify records older than 365 days are purged while records inside the retention window remain.
14. Simulate repeated progress callbacks, network interruption, request retry, and purge failure; verify behavior matches the approved idempotency and operational policies.

## Tooling Note

Run focused backend coverage with `node --test src/backend/tests/listeningHistory.test.js src/backend/tests/historyRepository.pagination.test.js src/backend/tests/services/listeningAnalysisService.test.js`. The root `npm run test:backend` is authentication smoke coverage and is not history-feature coverage.
