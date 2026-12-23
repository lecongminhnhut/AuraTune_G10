# Research: Listening History

**Feature**: [071 Listening History](./spec.md)  
**Status**: Implementation decisions recorded; deployed database migration and acceptance checks remain to be confirmed.

## Findings

| Topic | Finding | Planning consequence |
|---|---|---|
| Current UI | `HistoryPage.jsx` and `AppStore.jsx` load authenticated paginated history, support replay, clear-all, and per-entry deletion. | Keep the backend as source of truth and surface persistence failures. |
| Backend | `historyRoutes.js`, `historyController.js`, and `listeningHistoryRepository.js` implement authenticated record, list, update-listened, delete-one, and clear-all operations. | Ownership is derived from the authenticated principal; entry deletion is owner-scoped. |
| Storage | Supabase/PostgreSQL `public.listening_history` is the source of truth. Migrations 007, 010, and 021 cover duration, retention/pagination, and event idempotency. | Apply migrations to the target database and verify the retention scheduler there. |
| Playback qualification | The player records after >=30 seconds or >=90% for tracks shorter than 30 seconds. Each session has a UUID reused on retries. | A unique `(user_id,event_id)` constraint makes retries idempotent while replays remain distinct. |
| Privacy and analytics | History is private; single-entry and clear-all deletion physically remove rows. Statistics and recommendation signals read the same event source and exclude removed rows. Retention is 365 days. | Verify the retention scheduler in the target deployment. |
| Client resilience | Project assumes stable connectivity; requirements leave retry/skip behavior unspecified for disconnection before threshold. | Do not promise offline synchronization. Surface an unobtrusive failure only if the approved product contract requires it; retry strategy remains an implementation decision. |

## Decisions and Open Gates

- Keep the existing React/Express boundary and shared API envelope.
- Use Supabase/PostgreSQL and derive authorization from the authenticated principal.
- Clear and delete operations physically remove owner-scoped rows; analytics and recommendations exclude them on later queries.
- Migration 010 schedules daily cleanup when `pg_cron` is enabled; confirm the migration and job in the target deployment.

## Sources

- `docs/requirements/use-cases/070-listening-history/README.md` and UC-070-001, 002, 004, 007.
- `docs/design/database/README.md`, `er-diagram.md`, `data-consistency.md`, `security-rules.md`.
- `docs/analysis-and-design/api-contract.md`.
- `src/frontend/src/pages/History/HistoryPage.jsx`, `src/frontend/src/context/AppStore.jsx`, `src/frontend/src/context/PlayerContext.jsx`, `src/backend/server.js`.
- `specs/030-search/033-semantic-vector-search/` artifact structure and its explicit treatment of unresolved decisions.
