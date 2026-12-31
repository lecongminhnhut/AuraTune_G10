# Implementation Plan: Queue Management (Group 050)

**Branch**: `feature/050-queue-management` | **Date**: 2026-12-02 | **Specs**: [051](./051-view-queue/spec.md), [052](./052-add-and-remove-queue-items/spec.md), [053](./053-reorder-queue/spec.md), [054](./054-play-next/spec.md)

**Input**: Feature specifications 051–054 in `specs/050-queue-management/`.

## Summary

Most of the queue already worked on `main` before this branch, built together with the Group 040 audio engine:
- the queue panel;
- adding and removing tracks;
- drag to reorder;
- Play Next, including with shuffle on;
- restoring the queue after a reload.

This plan closes the remaining gaps found when every 051–054 requirement was checked against `main` on 2026-12-02:

| Gap | Requirement |
| --- | --- |
| No up and down controls, so the queue could not be reordered with a keyboard or on touch screens | 053-FR-002, FR-004, FR-009, SC-003 |
| No Save as Playlist action | 051-FR-012 |
| The 50-track limit applied only to adding several tracks at once and to playing an album. Adding one track, Play Next and playing a playlist or chart could all go past it | 051-FR-013, 052-FR-012 |
| Some queue messages were in English, and adding the playing track said "already in the queue" | 052-FR-004, 054-FR-007 |
| A drag compared positions, so a track change during the drag could move the wrong track | 053 Edge Cases |

All four features share one queue inside the player, so one plan covers the group. [Requirement Coverage](#requirement-coverage) traces each requirement to code and tests.

## Technical Context

**Language/Version**: JavaScript ES modules, React 18.3.1 and Vite 5.4.11 in the frontend.

**Primary Dependencies**: No new packages. Save as Playlist uses the existing Group 060 API (`POST /api/v1/playlists`, `POST /api/v1/playlists/:id/songs`).

**Storage**: No backend change. The queue lives in the player state and in the existing `localStorage` snapshot `auratune:player` (045-FR-012, 051-FR-011). A short `sessionStorage` entry, `auratune:reopen-queue`, reopens the panel after a guest signs in to save the queue.

**Testing**: `node --test`, as for Group 040.
- Queue rules: `src/frontend/src/utils/queue.test.js`.
- Panel markup: `src/frontend/tests/components/QueuePanel.test.jsx`, rendered with `renderToStaticMarkup`.

**Constraints**:
- Do not change Group 040 playback behaviour.
- Do not change the Group 060 API.
- Queue changes never interrupt playback (051-FR-009, 052-FR-011, 053-FR-008, 054-FR-010).

## Project Structure

### Documentation

```text
specs/050-queue-management/
├── plan.md          # This file
├── research.md      # Decisions R1–R4
├── data-model.md    # Queue state, capacity and results
├── quickstart.md    # Run, tests and manual checks
├── tasks.md         # Task list
└── 051-… 054-…/     # Feature specifications
```

### Source Code

```text
src/frontend/src/
├── utils/queue.js                        # NEW: pure queue rules (capacity, add, play next, remove, move)
├── utils/queue.test.js                   # NEW
├── hooks/useAudioPlayer.js               # Queue actions call utils/queue.js and return a result
├── App.jsx                               # Messages for each result, Save as Playlist, reopen after sign-in
├── components/player/QueuePanel.jsx      # Step controls, drag by track id, capacity count, Save as Playlist
├── components/playlist/PlaylistDialogs.jsx  # Create dialog accepts the queue's tracks
└── context/AppStore.jsx                  # openSaveQueueAsPlaylist; createPlaylist keeps the added tracks visible
src/frontend/tests/components/QueuePanel.test.jsx  # NEW
```

## Technical Approach

1. **Pure queue rules.** `utils/queue.js` holds each queue operation as a function from the current queue to the next queue and a result. Examples of results: `added`, `duplicate`, `playing`, `full`, `queued`. `useAudioPlayer` applies the next queue and returns the result. `App.jsx` turns the result into a message. This makes the rules testable without React or an `<audio>` element.
2. **Capacity on what the listener sees.** The 50-track limit counts the current track and the upcoming tracks, which is what the panel shows. Played tracks are kept only for Previous. When the array would pass 50, the oldest played tracks are dropped first (R1).
3. **Moves by track id.** Step controls and drag and drop both call `moveQueueTrack(trackId, toIndex)`. The track is found by id when the action runs, so a track change during a drag cannot move the wrong one (R2).
4. **Keyboard reordering.** Each upcoming track has up and down buttons. Their names include the track title. The first track's up button and the last track's down button are disabled. Focus stays on the pressed button after the list changes. When the track reaches the top or bottom, focus moves to the other button. A polite live region announces the new position.
5. **Save as Playlist.**
   - A guest is sent to sign-in and comes back to the same page with the panel open.
   - A signed-in listener gets the create-playlist dialog, with a default name and the current and upcoming tracks in queue order.
   - The playlist is created through Group 060, and the app opens it (R3).

## Requirement Coverage

| Requirement | Implementation | Test or check |
| --- | --- | --- |
| 051-FR-001, FR-008, FR-009 open and close without stopping playback | `QueuePanel` (already on `main`) | quickstart 1 |
| 051-FR-002, FR-003, FR-010 current and upcoming tracks with count | `QueueDialog` | `QueuePanel.test.jsx`; quickstart 1 |
| 051-FR-004 a started collection becomes the queue | `startQueue` in `playTrack` and `playCollection` | `queue.test.js` |
| 051-FR-005 play an upcoming track now | `playFromQueue` (already on `main`) | quickstart 1 |
| 051-FR-006, FR-007 clear all; empty state without clear | `clearUpcomingTracks`, `QueueDialog` | `queue.test.js`, `QueuePanel.test.jsx` |
| 051-FR-011 restore after reload | `playerStorage.js` (already on `main`); restored queue is fitted to 50 | `playerStorage.test.js`; quickstart 8 |
| 051-FR-012 Save as Playlist; guests asked to sign in and returned to the queue | `saveQueueAsPlaylist`, `openSaveQueueAsPlaylist`, `PlaylistFormDialog` | `QueuePanel.test.jsx`; quickstart 9–10 |
| 051-FR-013, 052-FR-012 at most 50 tracks, listener told | `fitQueue`, `freeSlots`, `addTrack`, `addTracks`, `playNextTrack`, `startQueue`; messages in `App.jsx`; panel shows `n/50 bài` | `queue.test.js` |
| 052-FR-001, FR-002 add from track menus and the full player, confirmed | `addToQueue` in `App.jsx` | quickstart 3 |
| 052-FR-003, FR-004 no duplicates; told when already upcoming or playing | `addTrack` results `duplicate` and `playing` | `queue.test.js`; quickstart 3 |
| 052-FR-005 a played track added again moves to the end | `addTrack` | `queue.test.js`; quickstart 3 |
| 052-FR-006 unavailable tracks refused | `store.isPlayable` checks in `App.jsx` | quickstart 3 |
| 052-FR-007 add several; report the count; only what fits | `addTracks` (`added`, `skipped`, `overflow`) | `queue.test.js` |
| 052-FR-008, FR-009, FR-010 remove upcoming, never the current track | `removeTrack` | `queue.test.js`, `QueuePanel.test.jsx` |
| 053-FR-001, FR-003 drag and drop with marks | `UpcomingList` drag handlers (track ids) | quickstart 6 |
| 053-FR-002, FR-004, FR-009, SC-003 step controls, disabled at the ends, named after the track, keyboard only | `UpcomingList` step buttons, focus handling | `QueuePanel.test.jsx`; quickstart 4–5 |
| 053-FR-005, FR-006 current track cannot move; same position changes nothing | `moveUpcoming` returns `null` | `queue.test.js` |
| 053-FR-007 later playback uses the new order | queue array order and `pickAdjacentTrack` | quickstart 5 |
| 054-FR-001..FR-007 Play Next placement, no duplicate, order kept, newest first, confirmed, playing track unchanged | `playNextTrack` | `queue.test.js`; quickstart 3 |
| 054-FR-008 unavailable tracks refused, queue unchanged until the server confirms | `store.isPlayable` in `App.jsx`, `playNextVerified` in `useAudioPlayer.js`, `checkPlayNext` | `useAudioPlayer.recovery.test.js`, `playbackEligibility.test.js`, `pa5-050-queue-add.spec.js` |
| 054-FR-009 next even with shuffle | `pinnedNextIds` and `pickAdjacentTrack` (Group 040, T028) | `playback.test.js` |

## Open Items and Dependencies

- **Capacity cannot be reached in the live catalog:** it has 17 songs. The 50-track limit is covered by `queue.test.js` only.
- **Drag and drop in the desktop app's browser pane:** the pane cannot start a native drag with its mouse. The live check dispatched the drag events directly (quickstart 6). Step controls were checked with the keyboard.
- **Group 080:** the album page's "Add all to queue" label and its album playback messages are still in English. They are in the album page and in `playAlbum` / `playSelectedTrack`, which belong to Group 080.
