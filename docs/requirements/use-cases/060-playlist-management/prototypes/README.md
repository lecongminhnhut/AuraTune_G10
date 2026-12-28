# Prototypes – 060 Playlist Management
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

This directory contains UI prototypes and screenshots referenced in the 060 – Playlist Management use-case specifications.

## 1. Prototype Inventory
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| UC ID | Basic Flow Prototype | Alternative Flow Prototypes | Notes |
|---|---|---|---|
| UC-060-001 | [01-playlist-list.png](../../../../../specs/060-playlist-management/061-playlist-crud/ui/01-playlist-list.png) | N/A | Library view |
| UC-060-002 | [02-create-playlist.png](../../../../../specs/060-playlist-management/061-playlist-crud/ui/02-create-playlist.png) | N/A | Create modal |
| UC-060-003 | [03-playlist-details.png](../../../../../specs/060-playlist-management/061-playlist-crud/ui/03-playlist-details.png) | N/A | Detail view |
| UC-060-004 | [04-edit-playlist.png](../../../../../specs/060-playlist-management/061-playlist-crud/ui/04-edit-playlist.png) | N/A | Edit modal |
| UC-060-005 | [05-delete-playlist.png](../../../../../specs/060-playlist-management/061-playlist-crud/ui/05-delete-playlist.png) | N/A | Delete confirmation |
| UC-060-006 | `specs/060-playlist-management/061-playlist-crud/ui/06-bookmark-public-playlist-prototype.svg` | N/A | Prototype state shows the public playlist as saved and the library confirmation; see the fixture captures below for the implemented control. |
| UC-060-007 | [02-add-songs.png](../../../../../specs/060-playlist-management/062-playlist-song-management/ui/02-add-songs.png) | N/A | Add songs modal |
| UC-060-008 | [03-remove-song.png](../../../../../specs/060-playlist-management/062-playlist-song-management/ui/03-remove-song.png) | N/A | Removal toast |
| UC-060-009 | [01-playlist-tracklist.png](../../../../../specs/060-playlist-management/062-playlist-song-management/ui/01-playlist-tracklist.png) | N/A | Tracklist; reordered state not separately captured. |
| UC-060-010 | `specs/060-playlist-management/062-playlist-song-management/ui/04-toggle-like-song-prototype.svg` | `specs/060-playlist-management/062-playlist-song-management/ui/04-toggle-like-song-prototype.svg` | Prototype shows the same song before/after toggle and success notice. Existing tracklist only shows outline and filled hearts on different songs; it does not prove the transition. |
| UC-060-011 | [01-collaborative-playlist-entry.png](../../../../../specs/060-playlist-management/065-collaborative-playlists/ui/01-collaborative-playlist-entry.png) | N/A | Collaboration entry |
| UC-060-012 | [02-invite-collaborators.png](../../../../../specs/060-playlist-management/065-collaborative-playlists/ui/02-invite-collaborators.png) | N/A | Invitation modal |
| UC-060-013 | [04-collaborative-members.png](../../../../../specs/060-playlist-management/065-collaborative-playlists/ui/04-collaborative-members.png) | N/A | Member list |
| UC-060-014 | [03-shared-playlist.png](../../../../../specs/060-playlist-management/065-collaborative-playlists/ui/03-shared-playlist.png) | N/A | Collaborative view |
| UC-060-015 | [01-playlist-play-button.png](../../../../../specs/060-playlist-management/063-playlist-playback/ui/01-playlist-play-button.png) | [03-playlist-track-playing.png](../../../../../specs/060-playlist-management/063-playlist-playback/ui/03-playlist-track-playing.png) | Shuffle/add-to-queue states not separately captured. |
| UC-060-016 | [01-ai-playlist-entry.png](../../../../../specs/060-playlist-management/064-ai-playlist-generation/ui/01-ai-playlist-entry.png) | [03-ai-playlist-results.png](../../../../../specs/060-playlist-management/064-ai-playlist-generation/ui/03-ai-playlist-results.png) | Saved result: 04-ai-playlist-details.png; failure state not present. |

## 2. Source Specifications
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

The actual UI components and screenshots are maintained in the following Spec Kit directories:
- `specs/060-playlist-management/061-playlist-crud/ui/`
- `specs/060-playlist-management/062-playlist-song-management/ui/`
- `specs/060-playlist-management/065-collaborative-playlists/ui/`
- `specs/060-playlist-management/063-playlist-playback/ui/`
- `specs/060-playlist-management/064-ai-playlist-generation/ui/`

## 3. Coverage Status for the Reviewed Flows

- **UC-060-006:** The prototype shows the saved state, success notice, and Library result. The separate fixture views below show both states. Persistence requires an independent check.
- **UC-060-010:** The mockup shows the same song inactive and active, including the Like success notice. The fixture sequence below also shows the return to an unfilled heart. The Like notice is a prototype.

## Captures from frontend 1aadfd5 with fixture data

The following images supplement the mockups. The corresponding specifications include the full-size images. No live account or database acceptance is implied.

| Use case | Visible state | Image |
|---|---|---|
| UC-060-006 | Step 1. The listener can save the public playlist “Chiều cuối tuần”. | ![basic-flow-before-saving](./UC-060-006-basic-flow-before-saving.jpg) |
| UC-060-006 | Steps 3–5. The control changes, a toast confirms the save and the same playlist appears in the Library. | ![basic-flow-saved](./UC-060-006-basic-flow-saved.jpg) |
| UC-060-010 | Basic steps 1–3. The filled heart and Library show the visible result for “Nàng thơ”. | ![basic-flow-liked](./UC-060-010-basic-flow-liked.jpg) |
| UC-060-010 | AF-01. Three crops show the same song before Like, after Like and after Unlike. The Library count returns to its starting value. | ![AF-01-unlike](./UC-060-010-AF-01-unlike.jpg) |
