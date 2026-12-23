# Listening Analytics Contract

**Feature**: [072 Listening Duration Analytics](../spec.md)  
**Status**: Implemented by the authenticated listening-analysis endpoint.  
**Shared conventions**: [AuraTune API Contract](../../../../docs/analysis-and-design/api-contract.md)

## Required Behavior

- Request `GET /api/v1/users/me/stats/listening-analysis?range=7|30|all&timeZone=<IANA zone>`.
- Response uses `{success,message,data,error}`; data includes summary metrics, `topGenres`, `topArtists`, `genreDistribution`, `topTracks`, and `dailyTrend`.

- Return private, backend-aggregated analytics for the authenticated listener only.
- Supported summary windows: 7 days, 30 days, and all time within 365 days.
- Include total listened duration, qualifying session count, unique song count, top five artists by listened duration, and daily totals for the previous seven days.
- Exclude deleted/cleared events and sessions below 30 seconds.
- Range changes recalculate period-based metrics; the daily trend remains a fixed seven-day window.
- Use the shared `{success,message,data,error}` envelope and shared error conventions.

## Aggregation Details

- Aggregation reads live event rows on each request; delete and clear operations are reflected on the next request.
- The daily trend always covers the previous seven local calendar days. Range summaries cover 7 days, 30 days, or 365 days.
- Results use deterministic artist, genre, and track tie-breakers and are private to the authenticated owner.

## Security

Derive owner identity from the authenticated principal and deny cross-user analytics access. Do not accept an arbitrary user ID as authorization input.
