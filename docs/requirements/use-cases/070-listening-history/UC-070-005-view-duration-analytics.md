# UC-070-005 – View Duration Analytics
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

---

## 1. Metadata
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| Field | Value |
|---|---|
| Use Case ID | UC-070-005 |
| Use Case Name | View Duration Analytics |
| Functional Group | 070 – Listening History |
| Primary Actor | Listener |
| Supporting Actors | None |
| Related FR IDs | `072-FR-001` through `072-FR-008`, `071-FR-013` |
| Related Feature ID | 072 |
| Related Spec Kit File | [`specs/070-listening-history/072-listening-duration-analytics/spec.md`](../../../../specs/070-listening-history/072-listening-duration-analytics/spec.md) |
| Writer | Lê Công Minh Nhựt |
| Original Writer (PA3 draft) | Mai Đăng Khoa |
| Reviewer | Group 10 team |
| Status | Draft |
| Last Updated | 2026-11-03 |

---

## 2. Goal
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
The listener wants to understand their music consumption habits through time-based metrics.

## 3. Description
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
This use case allows a user to view detailed statistics about their total listening time, number of plays, and count of unique songs discovered within various time horizons.

---

## 4. Preconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- The Listener is authenticated.

---

## 5. Trigger
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
The Listener clicks on the "Thống kê" (Statistics) tab on the History page.

---

## 6. Basic Flow
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

1. **Actor:** Navigates to the History page (`/history`).
2. **Actor:** Clicks on the "Thống kê" tab.
3. **System:** Fetches private, backend-aggregated data for the default period, excluding deleted history and sessions below the 30-second threshold (`072-FR-004`, `072-FR-005`, `072-FR-007`, `072-FR-008`, `071-FR-013`).
4. **System:** Displays cumulative listening duration for the selected period (`072-FR-001`).
5. **System:** Displays the top five artists ranked by listening duration (`072-FR-002`).
6. **System:** Displays daily listening totals for the previous seven days (`072-FR-003`).
7. **Actor:** Reviews the metrics.

---

## 7. Alternative Flows
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### AF-01 – Switch Time Range
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** 4
- **Condition:** Listener wants to see stats for a different period.
1. **Actor:** Selects "30 ngày" or "Toàn bộ".
2. **System:** Updates period-based duration metrics and artist ranking (`072-FR-001`, `072-FR-002`).
- **Outcome:** Resume at step 7.

---

## 8. Exception Flows
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### EF-01 – Analytics Unavailable
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Starting step:** 3
- **Condition:** The aggregation service cannot return the user's metrics.
1. **System:** Displays an unavailable/error state without exposing another user's data.
- **Outcome:** Use case ends unsuccessfully.

---

## 9. Postconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### 9.1 Success Postconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- The user sees accurate time-based metrics reflecting their listening history.

### 9.2 Failure Postconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- System shows an error if stats cannot be aggregated.

---

## 10. Special Requirements
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- **Performance:** The dashboard should load and render in under 1.5 seconds for users with up to 10,000 history records.
- **Privacy:** Analytics are private to the account owner.

---

## 11. Business Rules
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- Cumulative duration only counts playback sessions >= 30 seconds.
- "All Time" is capped at the last 365 days.

---

## 12. Prototype and Screenshots
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
![Five artists ranked by listening duration, with play counts and duration](../../../../specs/070-listening-history/073-top-artists-and-genres/ui/02-top-artists-ranking.png)
*Step 5. The original ranking shows five artists with duration and play counts.*

**Captured UI with fixture data** · Frontend revision 1aadfd5. The screenshots illustrate step 4's cumulative duration and step 5's top-five artist ranking with “7 ngày” selected. Step 3's aggregation rules require separate verification. The seven-day chart uses unlabeled bars, so it does not show the daily totals required by step 6. Step 7 is not evidenced by a screenshot.

![Step 4. The selected seven-day period totals 1 hour 15 minutes across 21 plays.](./prototypes/UC-070-005-basic-flow-listening-summary.jpg)
*Step 4. The selected seven-day period totals 1 hour 15 minutes across 21 plays.*

![Step 5. The adjacent list ranks the five leading artists by listening time.](./prototypes/UC-070-005-basic-flow-top-five-artists.jpg)
*Step 5. The list shows the five leading artists ranked by listening time. The adjacent seven-day chart has no numeric daily totals and does not evidence step 6.*

---

## 13. Related Use Cases
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt
- UC-070-002 – View Listening History
- UC-070-006 – View Top Artists & Genres

---

## 14. Traceability and Sources
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| Source Type | ID / File | Relevant Section |
|---|---|---|
| Functional Requirement | 072-FR-001..008, 071-FR-013 | Duration, artist ranking, daily trend, privacy, backend aggregation, threshold, and cleared-history requirements. |
| Spec Kit Specification | specs/070-listening-history/072-listening-duration-analytics/spec.md | User Story 1 |

---

## 15. Open Questions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| Question ID | Question | Owner | Status | Resolution |
|---|---|---|---|---|
| Q-072-01 | Which metric determines the top five artists? | Group Owner | Resolved | 072-FR-002 ranks them by listening duration. Section 12 now shows both the ranking and the daily trend. |

## PA4 implementation evidence and acceptance record
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

`AppStore.jsx` records and clears browser-side history. Backend analysis readers exist, but the integrated history write/delete/retention path is not established. Clearing local state does not prove removal from database statistics or recommendation inputs. The history-recording threshold also needs alignment across source features.

The flows above state required behavior. This revision records source inspection only; no browser acceptance or new feature-test run is claimed. Before acceptance, execute the basic flow and its applicable alternative/exception flows, checking the documented success and failure postconditions. Record results against this UC ID in [the PA4 review register](../../use-case-model.md#11-pa4-decisions-and-source-review).
