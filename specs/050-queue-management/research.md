# Research: Queue Management (Group 050)

## R1. What the 50-track limit counts

**Decision**: The limit counts the current track and the upcoming tracks. When the queue array would pass 50, the oldest played tracks are dropped first, then the end of the list.

**Rationale**:
- The player keeps one array: `[played…, current, upcoming…]`.
- Played tracks are not shown in the panel, so counting them would make "the queue is full" appear while the panel shows fewer than 50 tracks.
- Dropping the oldest played tracks first keeps Previous working for recent tracks and keeps the array, and the `localStorage` snapshot, at most 50 entries.
- Starting a list of more than 50 tracks keeps 50, starting from the chosen track, and tells the listener.

**Alternatives considered**:
- Counting the whole array, which the old `addManyToQueue` wrapper did. Rejected because the panel and the limit disagree.
- Refusing to start lists longer than 50. Rejected because charts, search results and playlists can be longer, and playing them should still work.

## R2. Moving tracks by id instead of position

**Decision**: Every move goes through `moveQueueTrack(trackId, toIndex)`, and the track is looked up by id when the action runs.

**Rationale**: The current track can end during a drag (053, Edge Cases). Positions taken when the drag started then point one place off. Looking up the dragged track by id at drop time moves the right track.

**Alternatives considered**: Keeping `moveInQueue(from, to)` with positions. It is still exported for existing callers, but it now resolves the id first.

## R3. Save as Playlist

**Decision**:
- The dialog is the existing Group 060 create dialog, opened with the queue's track ids and a default name, "Danh sách chờ dd/mm/yyyy".
- `createPlaylist` creates the playlist, then adds the songs in queue order (`sort_order` follows the request order).
- Only playable catalog tracks are included. The idle placeholder track is left out.
- Guests are sent to sign-in. A `sessionStorage` entry `{ path, at }` reopens the panel when they come back to the same page, signed in, within 10 minutes. Leaving for another page cancels it.

**Rationale**:
- Reusing the dialog lets the listener rename the playlist and pick a cover, and keeps one creation path.
- The return entry waits for the session to become valid instead of being read once. A first version read it once, and the panel did not reopen because the signed-in user can appear one render after the redirect.

**Related fix**: after creation, `createPlaylist` put the create response, which has no songs, back over the refreshed list. A new playlist therefore showed "0 bài hát" until reload. It now keeps the refreshed copy and only falls back to the created item, carrying the added track ids, when the refresh missed it. This also fixes "Thêm vào playlist mới" with one track.

## R4. Keyboard and screen reader support for step controls

**Decision**:
- Each upcoming track has two buttons, "Đưa {tên bài} lên trên" and "Đưa {tên bài} xuống dưới".
- The first track's up button and the last track's down button are disabled.
- After a move, focus returns to the same button on the moved track. When that button became disabled, focus goes to the other one.
- A polite live region says "Đã chuyển “…” tới vị trí n trên m."

**Rationale**:
- React may move the focused row's DOM node when the list reorders, and moving a focused node removes focus in Chromium. Restoring focus lets a keyboard user press Enter repeatedly.
- The announcement tells screen reader users where the track went.
