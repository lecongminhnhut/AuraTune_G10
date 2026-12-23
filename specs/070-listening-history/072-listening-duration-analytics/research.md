# Research: Listening Duration Analytics

**Feature**: [072 Listening Duration Analytics](./spec.md)  
**Status**: Implementation decisions recorded; acceptance validation remains open.

## Findings

| Topic | Finding | Planning consequence |
|---|---|---|
| Current UI | `HistoryPage.jsx` consumes backend summary and ranking data; it shows five artists initially and offers the remaining results. | Keep aggregate calculations on the backend. |
| Required outputs | 7-day, 30-day, and all-time (365-day) total duration; top five artists by duration; daily totals for previous seven days. | Keep these as separate, explicit outputs and preserve the fixed seven-day trend regardless of selected summary range. |
| Qualifying events | 30-second minimum; deleted/cleared entries are physically absent from the shared source. | Share 071 qualification and deletion semantics. |
| Data source | `listening_history.duration_listened` stores actual listened seconds in Supabase/PostgreSQL. | Aggregate from event rows and current catalog relations; no aggregate cache is used. |
| Performance | Spec targets under 1.5 seconds for up to 10,000 events. | Measure from client request through rendered data using representative data; choose aggregation strategy after source review. |

## Decisions and Open Gates

- Use the authenticated `/users/me/stats/listening-analysis` endpoint with `range` and IANA `timeZone` parameters.
- Use persisted actual listened seconds rather than full track duration.
- Keep top five artists by duration in 072 even though 073 also has a separate top-ten ranking; 073's explicit FR-001 determines its own ordering.
- Live aggregation sees deletions and clear-all on the next request; no cache invalidation is needed.

## Sources

- UC-070-005 and G07 use-case inventory coverage table.
- `docs/design/database/README.md`, `data-consistency.md`, `security-rules.md`.
- Existing History page and AppStore; 033 artifact approach for explicit open decisions.
