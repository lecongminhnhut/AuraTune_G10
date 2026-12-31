---
description: "Implementation tasks for Group 050 Queue Management"
---

# Tasks: Queue Management (Group 050)

**Input**: [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [quickstart.md](./quickstart.md).

**Tests**: `node --test`, as for Group 040 (`npm test` in `src/frontend`).

**Organization**: Phase 1 lists the queue work that was already on `main` before this branch. The later phases close the gaps found on 2026-12-02. `[X]` means done on branch `feature/050-queue-management`, or already on `main` for Phase 1.

## Phase 1: Already on `main`

- [X] T001 [US051] Queue panel with current and upcoming tracks, count, play now, clear all, empty state, close by button, queue control and Escape (051-FR-001..FR-010).
- [X] T002 [US051] Restore the queue after a reload, paused (`utils/playerStorage.js`, 051-FR-011).
- [X] T003 [US052] Add to queue from track menus and the full player; remove upcoming tracks (052-FR-001, FR-008..FR-011).
- [X] T004 [US053] Drag and drop with drag and drop-target marks (053-FR-001, FR-003).
- [X] T005 [US054] Play Next from track menus, placed after the current track, newest first, pinned for shuffle (054-FR-001..FR-010; shuffle in Group 040 T028).

## Phase 2: Queue rules and capacity

- [X] T006 [P] Add `src/frontend/src/utils/queue.js`: `fitQueue`, `startQueue`, `addTrack`, `addTracks`, `playNextTrack`, `removeTrack`, `moveUpcoming`, `clearUpcomingTracks`, capacity counted on the current and upcoming tracks (research R1).
- [X] T007 Switch the queue actions in `src/frontend/src/hooks/useAudioPlayer.js` to `utils/queue.js`. Return results (`added` / `duplicate` / `playing` / `full`, `queued`, `{ added, skipped, overflow }`). Fit the queue to 50 when starting a list, restoring and loading the catalog. Add `moveQueueTrack(trackId, toIndex)`.
- [X] T008 Show one message per result in `src/frontend/src/App.jsx`, all in Vietnamese. Tell the listener when a list longer than 50 is trimmed or the queue is full. Keep the `true` / count return values for existing callers (051-FR-013, 052-FR-004, FR-007, FR-012, 054-FR-007).
- [X] T009 [P] Add `src/frontend/src/utils/queue.test.js` (23 tests).

## Phase 3: Reorder with step controls (053)

- [X] T010 Add up and down buttons named after the track to each upcoming row in `src/frontend/src/components/player/QueuePanel.jsx`. Disable them at the ends (FR-002, FR-004, FR-009).
- [X] T011 Keep keyboard focus on the moved track's button. Announce the new position in a live region (SC-003, research R4).
- [X] T012 Drag and drop by track id at drop time (053 Edge Cases, research R2).

## Phase 4: Save as Playlist (051-FR-012)

- [X] T013 Add "Lưu thành playlist" and the `n/50 bài` count to the panel footer.
- [X] T014 Add `openSaveQueueAsPlaylist` to `src/frontend/src/context/AppStore.jsx`. `PlaylistFormDialog` accepts the queue's track ids, title and wording.
- [X] T015 Guests: close the panel, go to sign-in, and reopen the panel on the same page after signing in (`auratune:reopen-queue`, research R3).
- [X] T016 Fix `createPlaylist` so a new playlist shows its tracks right after creation (research R3, related fix).
- [X] T017 [P] Add `src/frontend/tests/components/QueuePanel.test.jsx` (7 tests).

## Phase 5: Verification

- [X] T018 Run `npm test` in `src/frontend` and `src/backend`, and `npx vite build`.
- [X] T019 Run [quickstart.md](./quickstart.md) rows 1–10 against the team Supabase project. Evidence: [docs/test/050_Queue_Management_evidence.md](../../docs/test/050_Queue_Management_evidence.md).
