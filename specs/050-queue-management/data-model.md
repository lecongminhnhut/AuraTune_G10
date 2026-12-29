# Data Model: Queue Management (Group 050)

No database change. The queue is frontend state owned by the player (`useAudioPlayer`).

## Queue state

| Field | Type | Notes |
| --- | --- | --- |
| `queue` | `Track[]` | `[played…, current, upcoming…]`; unique track ids; at most 50 entries |
| `track` | `Track` | The current track; `track.id` is `''` while idle |
| `pinnedNextIds` | `string[]` | Tracks chosen with Play Next, newest first; shuffle plays them first (054-FR-009) |

Derived values (`utils/queue.js`):

| Name | Meaning |
| --- | --- |
| `upcomingOf(queue, currentId)` | Tracks after the current one, in playback order (051-FR-003) |
| `visibleCount(queue, currentId)` | Current track + upcoming tracks; what the 50-track limit counts (R1) |
| `freeSlots(queue, currentId)` | `50 − visibleCount` |

## Operation results

| Operation | Result |
| --- | --- |
| `addTrack` | `added` · `duplicate` (already upcoming) · `playing` (current track) · `full` |
| `addTracks` | `{ added, skipped, overflow }`: `skipped` = already upcoming or playing, `overflow` = new tracks that did not fit |
| `playNextTrack` | `queued` · `playing` · `full` (a track already upcoming can always be moved) |
| `removeTrack`, `moveUpcoming` | the next queue, or `null` when nothing changes |

`App.jsx` shows one message for each result. Its wrappers return `true` / the number added, so existing callers keep working: track menus, album and playlist pages, and the AI agent tools.

## Stored data

| Key | Storage | Content | Lifetime |
| --- | --- | --- | --- |
| `auratune:player` | `localStorage` | Track id, queue ids, Play Next pins, position, starting-queue flag (Group 040) | Until replaced |
| `auratune:reopen-queue` | `sessionStorage` | `{ path, at }` written when a guest selects Save as Playlist | Removed when the panel reopens, when the guest goes to another page, or after 10 minutes |

## Saved playlist (Group 060)

Save as Playlist creates a playlist owned by the listener with `songIds` = playable current and upcoming track ids, in queue order. Group 060 rejects more than 100 ids, and the queue never has more than 50.
