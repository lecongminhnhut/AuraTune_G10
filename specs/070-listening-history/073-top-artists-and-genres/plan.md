# Implementation Plan: Top Artists and Genres

**Branch**: `073-top-artists-and-genres` | **Date**: 2026-11-09 | **Spec**: [spec.md](./spec.md)

**Status**: Core aggregation and UI implementation exist; acceptance checks remain open.

## Summary

Provide backend-generated personal top-artist, genre, and top-track analytics in the History page. Artists sort by total listened duration then play count; genres count each qualifying play per associated tag; top tracks sort by play count; ranges are 7/30/365 days. Deleted/cleared and short events are excluded.

## Technical Context

**Language/Version**: React 18.3.1/Vite 5.4.11 frontend; Node.js/Express 4.21.2 backend.  
**Primary Dependencies**: Existing History page/player and approved 071 history store.  
**Storage**: Supabase/PostgreSQL listening history; analytics aggregate live rows without a stored aggregate.  
**Testing**: Select feature-level aggregate/contract and responsive UI tooling; root backend test is auth-only.  
**Target Platform**: Responsive authenticated web application.  
**Project Type**: React frontend plus Express backend.  
**Performance Goals**: Load/render under 1.5 seconds; range updates within 500 ms after data fetch.  
**Constraints**: Backend aggregation; 365-day retention; tag-wise multi-genre counting; genre tail grouped as Other; owner-only results.  
**Scale/Scope**: Personal rankings in the existing History page; no public charts or recommendation generation.

## Constitution Check

The constitution is an unratified placeholder; formal compliance cannot be certified.

| Gate | Result | Evidence / action |
|---|---|---|
| FR/UC precedence resolved | PASS | G07 README Q-070-3 and UC-070-006 resolve narrative conflicts. |
| Catalog supports required aggregation | PASS WITH ACCEPTANCE CHECK | Event duration is persisted; delimiter-separated genre tags are supported by the aggregator. |
| Backend aggregation and owner scope | PASS | Shared listening-analysis route requires authentication and derives the owner from the principal. |
| Empty state | RESOLVED | Show the empty state only when the selected range has no qualifying events; no minimum event count applies. |

## Existing Baseline and Technical Approach

The authenticated listening-analysis endpoint computes top artists, genre counts, top tracks, and duration summaries from Supabase history and catalog rows. The UI consumes that response and reuses existing playback behavior. `songs.genre` values with comma, semicolon, or vertical-bar separators are parsed as multiple tags.

Reuse the shared 072 time-range controls and API response. The interface shows the top five artists initially and exposes ranks six through ten on demand.

## Structure Decision

Extend the existing Express analytics route/service and History page; no aggregate datastore or cache is used.

## Complexity Tracking

No complexity exception. Live aggregation avoids a separate cache invalidation path.
