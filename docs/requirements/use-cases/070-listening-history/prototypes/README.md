# Use-Case Prototypes – 070 Listening History
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

## 1. Overview
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
This directory contains UI prototypes and implementation screenshots for Functional Group 070. These assets illustrate the user interface for viewing playback history and analytical statistics.

## 2. Prototype Inventory
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| ID | Related Use Case | Flow / State | Asset Source | Prototype Type | Notes |
|---|---|---|---|---|---|
| P-070-001 | UC-070-002 | Basic Flow | `specs/070-listening-history/071-listening-history/ui/01-listening-history-page.png` | Implemented UI | Primary History view with chronological records. |
| P-070-002 | UC-070-002 | Empty State (EF-01) | `specs/070-listening-history/071-listening-history/ui/04-listening-history-empty-state.png` | Implemented UI | Displayed when history is empty or purged. |
| P-070-003 | UC-070-004 | Purge | `specs/070-listening-history/071-listening-history/ui/03-listening-history-details.png` | Implemented UI | Confirmation modal for clearing all history. |
| P-070-008 | UC-070-003 | Basic Flow | `specs/070-listening-history/071-listening-history/ui/05-delete-one-history-entry-prototype.svg` | Mockup prototype | Before/after state shows one selected record removed, other history entries retained, and completion feedback. No confirmation dialog is prescribed. |
| P-070-004 | UC-070-005 | Basic Flow | `specs/070-listening-history/072-listening-duration-analytics/ui/01-listening-analytics-overview.png` | Implemented UI | Analytics tab with metric cards. |
| P-070-009 | UC-070-005 | Top-five artist ranking | `specs/070-listening-history/073-top-artists-and-genres/ui/02-top-artists-ranking.png` | Implemented UI | Shows all five artist ranks with qualifying play counts and listening durations; the 072 metric-card screenshot only exposes the first artist at its lower edge. |
| P-070-005 | UC-070-006 | Basic Flow | `specs/070-listening-history/073-top-artists-and-genres/ui/01-top-artists-and-genres.png` | Implemented UI | Ranked lists and genre distribution charts. |
| P-070-006 | UC-070-006 | Genre Breakdown | `specs/070-listening-history/073-top-artists-and-genres/ui/03-top-genres-breakdown.png` | Implemented UI | Detailed horizontal bar visualization for genres. |
| P-070-010 | UC-070-006 | Genre play-count distribution | `specs/070-listening-history/073-top-artists-and-genres/ui/04-top-genres-play-counts-prototype.svg` | Mockup prototype | Shows counts of qualifying play events by genre, matching 073-FR-002; the original genre bars use minutes. |
| P-070-007 | UC-070-001, UC-070-007 | Background Flow | N/A | No UI prototype | Background system flows: automatic play-event recording and retention purge; no user-facing screen is expected. |

## 3. Reference Links
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- [Spec Kit UI Assets](../../../../../specs/070-listening-history/)

## 4. Coverage Status for the Reviewed Flows

- **UC-070-003:** The mockup shows one selected record removed, completion feedback, and the other records retained. Owner verification and persisted deletion are not visible in a UI image.
- **UC-070-005:** The implemented ranking screenshot shows all five artists with play counts and listening duration; the extra seven-day capture below adds the daily trend for step 6.
- **UC-070-006:** The implemented screenshots show artist and track rankings, but their genre bars use duration. The required genre play-count view is supplied as an explicitly labeled mockup prototype; the additional fixture capture shows the current play-count view.
- **UC-070-001 and UC-070-007:** Both are background system flows with no user-facing screen.

## Captures from frontend 1aadfd5 with fixture data

The following images supplement the mockups. The corresponding specifications include the full-size images. No live account or database acceptance is implied.

| Use case | Visible state | Image |
|---|---|---|
| UC-070-003 | Steps 1–2. Select the 10:05 play of Midnight Coffee. Another play of that song appears at 08:20. | ![basic-flow-select-entry](./UC-070-003-basic-flow-select-entry.jpg) |
| UC-070-003 | Steps 4–5 and AF-01. Only the 10:05 entry disappears. The 08:20 entry stays in place and the toast confirms the deletion. | ![basic-flow-entry-removed](./UC-070-003-basic-flow-entry-removed.jpg) |
| UC-070-003 | AF-02. Removing the final entry leaves an empty view with a link to explore music. | ![AF-02-no-entries-remain](./UC-070-003-AF-02-no-entries-remain.jpg) |
| UC-070-003 | EX-02. A failed write keeps the 10:05 row and shows an error. The missing-target case remains unverified. | ![EX-02-failed-write](./UC-070-003-EX-02-failed-write.jpg) |
| UC-070-005 | Step 4. The selected seven-day period totals 1 hour 15 minutes across 21 plays. | ![basic-flow-listening-summary](./UC-070-005-basic-flow-listening-summary.jpg) |
| UC-070-005 | Steps 5–6. The seven daily bars run from 20 to 26 December. The adjacent list ranks the five leading artists by listening time. | ![basic-flow-top-five-artists](./UC-070-005-basic-flow-top-five-artists.jpg) |
| UC-070-006 | Step 3. Expanding the ranking shows ten artists with duration and play counts. | ![basic-flow-top-artists](./UC-070-006-basic-flow-top-artists.jpg) |
| UC-070-006 | Steps 4–5. Genre counts appear above the ranked tracks. This view illustrates counts without testing playback. | ![basic-flow-genre-play-counts](./UC-070-006-basic-flow-genre-play-counts.jpg) |
