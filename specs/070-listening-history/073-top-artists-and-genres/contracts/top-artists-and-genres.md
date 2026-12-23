# Top Artists and Genres Contract

**Feature**: [073 Top Artists and Genres](../spec.md)  
**Status**: Implemented through the shared listening-analysis endpoint.  
**Shared conventions**: [AuraTune API Contract](../../../../docs/analysis-and-design/api-contract.md)

## Required Behavior

- Use `GET /api/v1/users/me/stats/listening-analysis?range=7|30|all&timeZone=<IANA zone>`; ownership comes from the authenticated principal.
- The shared `{success,message,data,error}` response includes `topArtists`, `genreDistribution`, and `topTracks` alongside 072 summary metrics.

- Return authenticated-user-only, backend-aggregated statistics for 7-day, 30-day, and 365-day windows.
- Rank up to ten artists by total listened duration descending, then qualifying play count descending.
- Rank genres by qualifying play count. Count each genre tag on a multi-tag song. Return top 5–10 plus an `Other` aggregate for the remaining tags.
- Rank up to ten tracks by qualifying play count and include approved identity/playback data.
- Exclude deleted/cleared history and sessions below the 30-second threshold.
- Show the empty state when there are no qualifying events; do not gate results behind a minimum event count.
- Keep the output responsive and integrated with the History statistics experience.

## Conflict Resolution

Use the explicit FRs and resolved G07 decisions: artist order is duration-first (073-FR-001); genre metric is play count (073-FR-002); ranges are 7 days, 30 days, all time within 365 days (073-FR-003). Reconstructed narrative and screenshot descriptions that conflict with these are not authoritative requirements.

## Aggregation Details

- Results are calculated from current database rows for each request; deletion and clear-all are reflected on the next request.
- Artist ties use artist name; genre ties use genre name; track ties use title then song ID.
- Catalog `songs.genre` supports one tag and delimiter-separated tag values separated by commas, semicolons, or vertical bars. Each parsed tag receives one count per qualifying event.
- The genre distribution shows the top eight tags and combines the rest into `Khác` (Other).

## Security

Derive user scope from the authenticated principal. Never allow a requester to select another user's statistics through a supplied user ID.
