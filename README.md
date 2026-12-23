# AuraTune Project Repository

_Performed by: [Name], Reviewed by: Thái Hoàng, Edited by: [Name]_

AuraTune is a web application designed for music streaming and community connection, featuring an advanced AI Conversational Agent. This repository contains both the source code and the official documentation for the project.

## Repository Structure

```text
auratune/
├── docs/                             ← All non-code project documentation
│   ├── ai-log/                       ← AI usage logs and guidelines
│   │   └── README.md
│   ├── analysis-and-design/          ← System architecture, UI/UX, and API docs
│   │   └── api-contract.md
│   ├── management/                   ← Team rules and workflows
│   │   ├── git-workflow.md
│   │   └── team-contract.md
│   ├── proposal/                     ← Original project proposal & survey
│   ├── requirements/                 ← Vision document and use cases
│   ├── test/                         ← Test plans, test cases
│   └── weekly-reports/               ← Weekly progress reports and Jira screenshots
│
├── specs/                            ← Spec Kit specifications and tasks
│
├── src/                              ← Source code
│   ├── ai-service/                   ← AI Conversational Agent microservice
│   ├── backend/                      ← Backend API and server logic
│   ├── database/                     ← Database schemas and initialization scripts
│   └── frontend/                     ← Web application frontend
│
├── .gitignore                        ← Ignored files and environment variables
└── README.md                         ← Project root index
```

## Backend deployment

Apply [migration 019](src/database/migrations/019_playable_catalog.sql) to the target database before deploying the updated backend. `GET /api/v1/songs` requires the `public.playable_catalog_songs` view created by this migration. Verify that the endpoint returns HTTP 200 after deployment.

Before deploying the artist dashboard, apply
[021 listening event IDs](src/database/migrations/021_listening_history_event_idempotency.sql),
[022 public play events](src/database/migrations/022_public_play_count_events.sql),
[025 public listener counts](src/database/migrations/025_public_listener_and_follower_counts.sql),
and [029 song total plays](src/database/migrations/029_song_total_plays.sql) in that order.
The dashboard reads seven- and 30-day plays from 022 and 025 and requires the lifetime counter from PR #119 (029) to keep `totalPlays` current.
If the database applied the original 022, run the [event recovery script](src/database/rollouts/recover_public_play_events.sql) after 025 and before 029.

## Quick Links

- [Team Contract & Rules](docs/management/team-contract.md)
- [Git Workflow Guidelines](docs/management/git-workflow.md)
- [AI Usage Guidelines](docs/ai-log/README.md)
- [API Contract](docs/analysis-and-design/api-contract.md)
