# UC-020-005 – Explore New Album Releases
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

---

## 1. Metadata
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| Field | Value |
|---|---|
| **Use Case ID** | UC-020-005 |
| **Use Case Name** | Explore New Album Releases |
| **Functional Group** | 020 – Home Dashboard |
| **Primary Actor** | Guest / Visitor (`ACT-01`), Listener (`ACT-02`) |
| **Supporting Actors** | None |
| **Related FR IDs** | `025-FR-001`, `025-FR-002`, `025-FR-003`, `025-FR-004`, `025-FR-005`, `025-FR-006`, `025-FR-007`, `025-FR-008`, `025-FR-009`, `025-FR-010`, `025-FR-011`, `051-FR-013` |
| **Related Feature/Spec** | Feature 025: New Releases (`specs/020-home-dashboard/025-new-releases/spec.md`) |
| **Status** | Draft |
| Writer | Lê Công Minh Nhựt |
| Original Writer (PA3 draft) | Nguyễn Thanh Huy |
| Reviewer | Group 10 team |

---

## 2. Description
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

A guest or listener discovers newly released albums on the Home Dashboard and either plays an album directly from its card or opens the album page. The system orders albums by release date, newest first, and plays only available tracks in album order. Album details, tracklists, saving, and sharing belong to Group 080.

---

## 3. Preconditions
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- The actor has opened the Home Dashboard (`UC-020-001`).
- The catalog contains at least one album with a release date (`025-FR-001`).

---

## 4. Trigger
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

The Home Dashboard renders the new albums section ("Album mới phát hành").

---

## 5. Basic Flow
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

1. **System:** Orders albums by release date, newest first (`025-FR-002`).
2. **System:** Shows up to 5 albums in a dedicated section, each with cover art, title, and artist (`025-FR-001`, `025-FR-003`, `025-FR-004`).
3. **Actor:** Focuses on an album card.
4. **System:** Highlights the card and shows its play action.
5. **Actor:** Selects the play action on the card.
6. **System:** Starts playback of the album's available tracks in album order in one interaction (`025-FR-006`, `025-FR-007`).
7. **System:** Puts the album's available tracks first in the queue; waiting songs that are not part of the album follow them (`025-FR-008`). Songs chosen with Play Next stay right after the first album song, and a starting queue that has not been played or edited is replaced.
8. **Actor:** Listens to the album and continues browsing Home.

---

## 6. Alternative Flows
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### AF-01 – Open the Album Page
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 5 of the Basic Flow.
- **Condition:** The actor selects the album card itself instead of its play action (`025-FR-005`).
1. **Actor:** Selects the album card.
2. **System:** Opens the album page.
- **Continuation:** Use case ends successfully; the actor continues in `UC-080-001` (View Album Details and Tracklist).

### AF-02 – Explore More Releases
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 3 of the Basic Flow.
- **Condition:** The actor wants more releases than the section shows (`025-FR-010`).
1. **Actor:** Selects "Khám phá thêm".
2. **System:** Opens the Explore page.
- **Continuation:** Use case ends successfully.

### AF-03 – Album Partly Unavailable
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 6 of the Basic Flow.
- **Condition:** Some tracks of the album are unavailable (`025-FR-007`).
1. **System:** Skips the unavailable tracks and plays only the available ones in album order.
- **Continuation:** Resumes at Step 7 of the Basic Flow.

### AF-04 – Album Longer Than the Queue Limit
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 7 of the Basic Flow.
- **Condition:** The album has more than 50 available tracks, or the album and the waiting songs together exceed 50 (`051-FR-013`).
1. **System:** Removes songs from the end of the queue until 50 remain: first the waiting songs, then the end of an album that does not fit. Songs chosen with Play Next keep their places.
2. **System:** Tells the actor that the queue holds at most 50 tracks, how many album tracks were added if some did not fit, and how many waiting songs were removed.
- **Continuation:** Resumes at Step 8 of the Basic Flow.

---

## 7. Exception Flows
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### EF-01 – Album Has Nothing Playable
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 6 of the Basic Flow.
- **Condition:** No track of the album is available (`025-FR-009`).
1. **System:** Shows a message that there is nothing to play and does not change current playback.
2. **System:** Keeps the album page reachable from the card.
- **Continuation:** Resumes at Step 3 of the Basic Flow, or continues via AF-01.

### EF-02 – Section Cannot Be Loaded
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** Step 1 of the Basic Flow.
- **Condition:** The new albums cannot be retrieved, or no album exists.
1. **System:** Shows a fallback or empty state in the section, or hides it.
2. **System:** Keeps the rest of the Home Dashboard usable.
- **Continuation:** Use case ends in fallback mode.

---

## 8. Postconditions
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### Success
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- The actor sees up to 5 albums ordered by release date, newest first.
- When played from the card, the album's available tracks are playing in album order at the front of the queue, followed by the songs that were already waiting, up to 50 tracks in total.

### Failure
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- A message, fallback, or empty state is shown, and current playback is not changed.
- Unavailable tracks never start playing.

---

## 9. Special Requirements
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- **Data Integrity**: Unavailable tracks are filtered out before playback starts (`025-FR-007`).
- **Capacity**: Starting an album never puts more than 50 tracks in the queue (`051-FR-013`).
- **Scope Boundary**: Album details, saving, and sharing are not implemented in this use case (`025-FR-011`).

---

## 10. Prototype and Screenshots
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

> **Asset type**: Implementation screenshots captured from the current frontend prototype, which runs on demo data.

### Basic Flow
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

![New albums section](prototypes/UC-020-005-basic-flow.png)
*Figure 1: New albums section on Home, newest first (Step 2).*

![Focused album card](prototypes/UC-020-005-basic-flow-card-focus.png)
*Figure 2: A focused album card showing its play action (Step 4).*

![Album playback from the card](prototypes/UC-020-005-basic-flow-playback.png)
*Figure 3: Album playback started directly from its card (Steps 6–7).*

### Alternative Flow – AF-01 (Open the Album Page)
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

![Album page](prototypes/UC-020-005-AF-01-album-detail.png)
*Figure 4: Album page opened from a new album card.*

### Alternative Flow – AF-02 (Explore More Releases)
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

![Explore page](prototypes/UC-020-005-AF-02-explore.png)
*Figure 5: Explore page opened from the section action.*

### Exception Flow – EF-01 (Album Has Nothing Playable)
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

*[Prototype Pending - To be generated during UI implementation]*  
*Planned Interface: Message shown when an album card is played but no track is available.*

### Alternative Flow – AF-04 (Album Longer Than the Queue Limit)
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

*[Prototype Pending - To be generated during UI implementation]*  
*Planned Interface: Notice that only the first 50 tracks were added to the queue. The current prototype does not limit the queue.*

---

## 11. Related Use Cases
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- **Context Container**: `UC-020-001` (Browse Home Dashboard).
- **Delegated Playback**: `UC-040-001` (Control Audio Playback).
- **Target Detail Navigation**: `UC-080-001` (View Album Details and Tracklist).
- **Related Album Playback**: `UC-080-002` (Play Entire Album) – The same playback rule applied from the album page.
- **Queue Rules**: `UC-050-001` (View Playback Queue) – Shows the queue set here; the 50-track limit belongs to Group 050.

---

## 12. Source References
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- `specs/020-home-dashboard/025-new-releases/spec.md` – Requirements FR-001 through FR-011, User Stories 1–3, Edge Cases.
- `specs/050-queue-management/051-view-queue/spec.md` – FR-004: a started collection becomes the queue, and an album goes before the songs that were waiting; FR-013: maximum 50 tracks.
- `specs/050-queue-management/052-add-and-remove-queue-items/spec.md` – Edge Case "Batch exceeding the limit".
- `docs/proposal/proposal.md` – Section 6.2: Home Dashboard.
- `docs/analysis-and-design/api-contract.md` – Section 2.2: `GET /albums/new`; Section 2.7: `GET /albums/:id`.

---

## 13. Notes and Open Questions
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- **Prototype Gap**: Album data is demo data in the current prototype.
- **Same Release Date**: Specification 025 does not define the order of albums released on the same date. Unlike the charts in 024, no stable tie order is required yet.
- **Albums Over 50 Tracks**: No specification states what happens when a started collection has more than 50 tracks. AF-04 applies the 052 edge case for batch additions: only the tracks that fit are added, and the listener sees how many. This needs to be confirmed as a clarification of spec 051.

## PA4 implementation evidence and acceptance record
Performed by: Nguyễn Thanh Huy | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

`HomePage.jsx`, `ChartsPage.jsx` and `ExplorePage.jsx` provide the presentation. Some catalog/ranking inputs still use `src/frontend/src/utils/mockData.js`. Live recommendation widgets do not establish that every Home section is backed by an authoritative catalog or calculated platform ranking.

The flows above state required behavior. This revision records source inspection only; no browser acceptance or new feature-test run is claimed. Before acceptance, execute the basic flow and its applicable alternative/exception flows, checking the documented success and failure postconditions. Record results against this UC ID in [the PA4 review register](../../use-case-model.md#11-pa4-decisions-and-source-review).
