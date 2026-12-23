# Data Model: Listening Duration Analytics

**Feature**: [072 Listening Duration Analytics](./spec.md)  
**Status**: Backend response is computed from persisted listening-history events on each request; no aggregate table or cache is used.

## Logical Entities

### Listening Duration Summary

| Attribute | Meaning |
|---|---|
| Range | One of 7 days, 30 days, or all time within the 365-day retention window. |
| Total listened seconds | Sum of qualifying event listening duration in the selected range. |
| Qualifying play count | Number of qualifying events in the selected range. |
| Unique song count | Number of distinct songs with at least one qualifying event in the selected range. |

### Artist Duration Ranking

Artist identity/display name plus aggregate listened seconds and play count for qualifying events in the selected range; return up to ten in duration-first order with play count and artist name tie-breakers.

### Daily Listening Total

Calendar date and aggregate listened seconds for each of the previous seven days, including zero-value dates where the presentation requires a continuous chart. The timezone defines date boundaries and must be approved.

## Calculation Rules

- Include only >=30-second qualifying sessions, in keeping with 071/072 requirements.
- Exclude deleted and cleared events on each aggregation.
- Bound the selected range by the approved listener timezone and inclusive/exclusive boundary convention.
- The daily trend always covers the previous seven days, regardless of the summary range selector.
- All time is capped by 071's 365-day retention.

## Aggregation Source

`duration_listened` stores actual listened seconds. Authenticated aggregation joins songs and album artist metadata from the same catalog and uses the request's IANA timezone. Data is recomputed for each request, so deletions are reflected without cache invalidation.
