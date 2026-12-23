# Data Model: Top Artists and Genres

**Feature**: [073 Top Artists and Genres](./spec.md)  
**Status**: Backend response models are produced by `listeningAnalysisService.js` from live history and catalog rows.

## Logical Entities

### Artist Listening Rank

| Attribute | Meaning |
|---|---|
| Artist identity | Stable catalog artist identifier and display name. |
| Play count | Number of qualifying visible history events for the artist. |
| Listened seconds | Sum of actual listened duration for those events. |
| Rank | Position after ordering by listened seconds descending, then play count descending; final tie-breaker needs approval. |

Return no more than ten artists.

### Genre Play Distribution

Each genre tag has a name, qualifying play count, and percentage of all counted genre-tag assignments. Every tag associated with a played song receives one count per qualifying event; multi-tag songs increment each tag. Show the top 5–10 genres and aggregate remaining tags into Other.

### Track Play Rank

For the current endpoint, the genre response contains counts only, returns eight named tags, and combines the remainder into Other. Catalog text values separated by commas, semicolons, or vertical bars are parsed as separate tags.

Stable song identity and approved display/playback fields plus qualifying play count, ordered by count descending with an approved deterministic tie-breaker. Return no more than ten tracks.

## Calculation Rules

- Use qualifying events (>=30 seconds) within the selected 7-day, 30-day, or 365-day range.
- Exclude deleted/cleared history on each aggregation.
- All time is bounded by the 365-day retention window.
- Artists use duration-first ordering, then play count; genres use play count; tracks use play count.
- The current UI displays genre counts; genre percentages are not part of the response.
- Return available aggregates whenever qualifying events exist; show the empty state only when there are no qualifying events.

## Operational Follow-up

- Verify catalog tag encoding and statistical accuracy against controlled multi-tag fixtures.
- Performance and responsive acceptance checks remain open.

## Open Decisions

- Confirm multi-tag catalog values and missing artist/genre behavior against controlled catalog fixtures.
