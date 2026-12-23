# Implementation Plan: Listening Duration Analytics

**Branch**: `072-listening-duration-analytics` | **Date**: 2026-11-09 | **Spec**: [spec.md](./spec.md)

**Status**: Backend aggregation and History UI are implemented; acceptance checks remain open.

## Summary

Provide private duration analytics for 7-day, 30-day, and 365-day windows, including total duration, play count, unique songs, artist rankings, genre breakdown, and a seven-day daily trend. The authenticated backend aggregates current Supabase history rows; the History page consumes the response.

## Technical Context

**Language/Version**: React 18.3.1/Vite 5.4.11 frontend; Node.js/Express 4.21.2 backend.  
**Primary Dependencies**: Existing History page, shared API conventions, approved 071 event store.  
**Storage**: Supabase/PostgreSQL `public.listening_history`; analytics are computed from live rows with no aggregate cache.  
**Testing**: Select feature-level backend aggregate and frontend contract tooling; root backend smoke test is auth-only.  
**Target Platform**: Responsive authenticated web application.  
**Project Type**: React frontend plus Express backend.  
**Performance Goals**: Render stats in under 1.5 seconds for 10,000 history events.  
**Constraints**: Exclude deleted/cleared and <30-second events; all-time <=365 days; daily trend fixed to previous seven days; private owner scope.  
**Scale/Scope**: Personal duration metrics only; frequency-first genre/chart behavior belongs to 073.

## Constitution Check

The constitution is an unratified placeholder; formal compliance cannot be certified.

| Gate | Result | Evidence / action |
|---|---|---|
| Backend owns aggregation | PASS | Required by 072-FR-007. |
| Correct duration source | PASS | Aggregation uses persisted `duration_listened` seconds. |
| Privacy/deletion filtering | PASS | Physical deletion removes rows; the API aggregates live data without a cache. |
| API/timezone choices | PASS | Authenticated shared route accepts range and IANA timezone parameters. |

## Existing Baseline and Technical Approach

`HistoryPage.jsx` consumes backend aggregates from the shared listening-analysis endpoint. The service calculates summary metrics, duration-ranked artists, genres, tracks, and the fixed seven-day trend from owner-scoped history.

The aggregate must sum actual listened seconds, not full track length, unless the owner explicitly revises the source requirement. Do not add a materialized view/cache until freshness and invalidation are approved.

## Structure Decision

Extend existing `src/backend` route/service conventions and `src/frontend/src/pages/History/HistoryPage.jsx`; exact file names follow the approved endpoint. No new service or datastore is introduced by this plan.

## Complexity Tracking

No complexity exception. Cache/materialized aggregation remains unselected pending source and consistency review.
