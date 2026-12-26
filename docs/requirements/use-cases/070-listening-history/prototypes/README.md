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
| P-070-010 | UC-070-006 | Genre play-count distribution | `specs/070-listening-history/073-top-artists-and-genres/ui/04-top-genres-play-counts-prototype.svg` | Mockup prototype | Shows counts of qualifying play events by genre, matching 073-FR-002; current implemented screenshots show duration instead. |
| P-070-007 | UC-070-001, UC-070-007 | Background Flow | N/A | No UI prototype | Background system flows: automatic play-event recording and retention purge; no user-facing screen is expected. |

## 3. Reference Links
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- [Spec Kit UI Assets](../../../../../specs/070-listening-history/)

## 4. Coverage Status for the Reviewed Flows

- **UC-070-003:** The mockup shows one selected record removed, completion feedback, and the other records retained. Owner verification and persisted deletion are not visible in a UI image.
- **UC-070-005:** The implemented ranking screenshot shows all five artists with play counts and listening duration; the metric-card screenshot alone only exposes the first artist at its lower edge.
- **UC-070-006:** The implemented screenshots show artist and track rankings, but their genre bars use duration. The required genre play-count view is supplied as an explicitly labeled mockup prototype; no implemented count-based screenshot is available.
- **UC-070-001 and UC-070-007:** Both are background system flows with no user-facing screen.
