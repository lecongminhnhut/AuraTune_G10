# Data Model: Listening History

**Feature**: [071 Listening History](./spec.md)  
**Status**: Implemented against Supabase/PostgreSQL; see migrations 007, 010, and 021.

## Persistence Decision

The source of truth is `public.listening_history` in Supabase/PostgreSQL. `duration_listened` stores actual listening seconds and `event_id` stores an idempotency UUID unique per user.

## Logical Entities

### Listening History Event

One qualifying playback session belonging to one authenticated listener.

| Attribute | Meaning / constraint |
|---|---|
| Event identity | `history_id` is the database identity; `event_id` is a client UUID used to deduplicate retries per user. |
| Owner | Authenticated user identity; required and derived from the authenticated session, never trusted from request input. |
| Song identity | Stable catalog song identity; missing/deleted catalog behavior needs alignment with catalog policy. |
| Played at | Timestamp for the qualifying event; stored and compared consistently in UTC, rendered in the listener's local timezone. |
| Listened duration | Actual elapsed playback seconds needed by analytics; not present in the minimal historical FR-003 fields and must be confirmed against the 072 source requirement. |
| Visibility/deletion state | Events are physically deleted for single-entry removal and clear-all; removed events are excluded from later statistics and recommendation queries. |

## Qualification Rules

- A session qualifies at 30 seconds of playback.
- A track shorter than 30 seconds qualifies at >=90% completion.
- Each qualifying replay is a distinct event.
- A session must not produce multiple events as progress callbacks repeat. Record requests reuse `event_id` on retry; the database enforces uniqueness per user.
- Events older than 365 days are purged.

## Relationships and Access

- One user owns many history events; one song may appear in many events.
- A listener may read, paginate, replay from, or clear only their own history.
- Hidden/cleared/expired events are excluded from analytics and recommendation inputs immediately after the defined state change.

## Operational Follow-up

- Apply the migrations to the target Supabase project and confirm the daily `pg_cron` job. Reads and analytics independently exclude records older than 365 days if scheduled deletion is unavailable.
- Acceptance and performance scenarios remain to be checked against a controlled database.
