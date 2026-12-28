# UC-070-003: Delete History Record
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

## 1. Metadata
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

| Field | Value |
| --- | --- |
| Use Case ID | UC-070-003 |
| Use Case Name | Delete History Record |
| Primary Actor | Listener |
| Related FR IDs | FR-070-003 (Vision), 071-FR-014, PA4-D04 |
| Status | Draft; pending team review |
| Writer | Lê Công Minh Nhựt |
| Reviewer | Group 10 team |
| Date | 2026-11-20 |

## 2. Goal and source
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

Remove one selected entry from the listener's personal history. The owner confirmed retaining this Vision goal on 2026-11-20; the current [Feature 071](../../../../specs/070-listening-history/071-listening-history/spec.md) includes it as FR-014.

Source: [docs/proposal/Auratune_Vision_Document.md](../../../../docs/proposal/Auratune_Vision_Document.md). Feature-qualified IDs identify local FR numbers; Vision FR IDs keep their original namespace.

## 3. Preconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- The listener is authenticated.
- The selected history entry belongs to the listener.

## 4. Trigger
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

The listener requests removal of a specific history entry.

## 5. Basic flow
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

1. Actor opens their own history and identifies one entry.
2. Actor requests removal of that entry.
3. System verifies the current authenticated owner and the target entry.
4. System completes the removal of the selected entry from the owner's history.
5. System refreshes the visible history and confirms the completed removal.

## 6. Alternative flows
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### AF-01: Other history remains
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

After Basic step 4, keep all other entries available in their existing order.

### AF-02: No entries remain
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

After Basic step 4, show the existing History empty state and navigation to Home.

## 7. Exception flows
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

### EX-01: Session/ownership failure
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

At Basic step 3, deny unauthenticated or cross-account removal without exposing another user's entry.

### EX-02: Missing target or failed write
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

At Basic step 3 or 4, distinguish missing/unavailable target from a failed operation and avoid a false removal confirmation.

## 8. Postconditions
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

Success: The selected entry no longer appears in the owner's history; unrelated history is unaffected.

Failure: No successful deletion is claimed for a denied or failed request.

## 9. Special requirements and business rules
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

Required behavior follows the cited sources and recorded PA4 decisions. Success is shown only after the required operation succeeds. An empty result is distinct from a failed retrieval. Access checks apply at the service boundary when an API is involved; browser-only goals do not gain a new backend dependency. No new storage schema, endpoint, retry policy or audit service is selected by this draft.

## 10. Prototype evidence
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

![Prototype: selecting and deleting one history record while preserving unrelated entries](../../../../specs/070-listening-history/071-listening-history/ui/05-delete-one-history-entry-prototype.svg)
*Mockup prototype. This illustrates the intended interaction with sample data.*

**Captured UI with fixture data** · Frontend revision 1aadfd5. Step 3, EX-01 and persistent deletion need separate service tests.

![Steps 1–2. Select the 10:05 play of Midnight Coffee. Another play of that song appears at 08:20.](./prototypes/UC-070-003-basic-flow-select-entry.jpg)
*Steps 1–2. Select the 10:05 play of Midnight Coffee. Another play of that song appears at 08:20.*

![Steps 4–5 and AF-01. Only the 10:05 entry disappears. The 08:20 entry stays in place and the toast confirms the deletion.](./prototypes/UC-070-003-basic-flow-entry-removed.jpg)
*Steps 4–5 and AF-01. Only the 10:05 entry disappears. The 08:20 entry stays in place and the toast confirms the deletion.*

![AF-02. Removing the final entry leaves an empty view with a link to explore music.](./prototypes/UC-070-003-AF-02-no-entries-remain.jpg)
*AF-02. Removing the final entry leaves an empty view with a link to explore music.*

![EX-02. A failed write keeps the 10:05 row and shows an error. The missing-target case remains unverified.](./prototypes/UC-070-003-EX-02-failed-write.jpg)
*EX-02. A failed write keeps the 10:05 row and shows an error. The missing-target case remains unverified.*

---

## 11. Open questions and implementation boundary
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

Feature 071 FR-014 limits deletion to the authenticated owner. It removes the entry from personal aggregates and recommendation inputs while preserving public plays. Confirm the interaction for cancellation and repeat deletion with the owner.

The history router exposes DELETE /api/v1/users/me/history/:entryId. The captured UI uses fixture responses. Verify ownership, persistence and aggregate changes independently.

## 12. Acceptance checks
Performed by: Mai Đăng Khoa | Reviewed by: Group 10 team | Edited by: Lê Công Minh Nhựt

- [ ] Execute the basic flow and verify its success postcondition.
- [ ] Execute the alternative and exception flows and verify their outcomes.
- [ ] Verify the actor/ownership boundary and inspect observable output for private data.
- [ ] Verify required persistence independently of browser-only state, where applicable.
- [ ] Review the prototype coverage and source decisions with the group owner.

Results are pending. This document is a specification draft, not a test execution report.

## Public play count behavior
Deleting a personal history record removes it from listening_history and personal analytics/recommendation inputs only. The corresponding public_play_events row is retained, so public play counts and charts do not decrease.
