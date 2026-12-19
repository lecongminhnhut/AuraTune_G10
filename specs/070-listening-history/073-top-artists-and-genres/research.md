# Research: Top Artists and Genres

**Feature**: [073 Top Artists and Genres](./spec.md)  
**Status**: Implementation decisions recorded; acceptance validation remains open.

## Findings

| Topic | Finding | Planning consequence |
|---|---|---|
| Requirement conflicts | G07 inventory and UC-070-006 resolve the spec's narrative conflicts: artist ranking is duration-first then play count; genres rank by qualifying play count; ranges are 7 days, 30 days, and 365-day all-time. | Treat the explicit FRs and resolved UC decisions as authoritative. Existing reconstructed screenshots/text that imply other behavior are coverage gaps. |
| Current UI | `HistoryPage.jsx` renders artist, genre-count, and top-track results from the authenticated listening-analysis API. | Keep aggregation in the backend and preserve playback through the existing player. |
| Metadata | Catalog songs expose `genre` as text; the aggregate splits comma-, semicolon-, and vertical-bar-delimited values. | Each parsed genre tag increments once for each qualifying event. |
| User experience | Sparse histories should still show available data. | Show an empty state only when there are no qualifying events; do not impose a minimum event count. |
| Long-tail categories | Clarification directs top 5–10 genres with remaining counts grouped into Other. | Return or derive the Other aggregate from backend-computed genre counts; do not silently discard the tail. |
| Storage/API | The authenticated `users/me/stats/listening-analysis` route aggregates the shared Supabase history source per request. | Reuse the existing response and API adapter for artists, genres, and tracks. |

## Decisions and Open Gates

- Follow FR-001/002/003/009/010 as mapped in the G07 inventory and resolved UC: duration-first artist ranking, per-tag genre play counts, 7/30/365-day ranges, top genres plus Other, top ten tracks by play count.
- Use `topArtists`, `genreDistribution`, and `topTracks` from the shared analytics response; reuse its owner scope, timezone, ranges, and deterministic order.
- Parse one or more genre labels from the catalog text field; verify it against controlled catalog fixtures.
- Show available statistics for any non-empty qualifying history; use the empty state only when no qualifying events exist.
- Deleted/cleared events are absent on the next live aggregation; no aggregate cache is used.

## Sources

- `docs/requirements/use-cases/070-listening-history/README.md` decisions Q-070-3 and UC-070-006.
- G07 use-case inventory FR coverage and UC-070-006.
- `docs/design/database/README.md`, `data-consistency.md`, and existing `HistoryPage.jsx`/`AppStore.jsx`.
