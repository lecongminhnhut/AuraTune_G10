# AuraTune Constitution

**Version** 1.0.0 | **Approval status** Ratified (5/5 members) | **Ratification recorded** 2026-12-26

## Core Principles

### I. Agree on Scope Before Implementation

The feature owner must check the feature against the agreed Proposal and clarify actors, access
rules, expected behavior, error cases, and testable acceptance criteria in `spec.md` before
planning. The team must agree to changes in product scope before the owner implements them.

### II. Keep the Spec, Plan, and Tasks Consistent

- Update `spec.md` when scope, observable behavior, business rules, permissions, or acceptance
  criteria change. Clarify and review the requirement before revising its design or resuming work.
- Update `plan.md` when the implementation approach, architecture, data model, API contract,
  dependencies, or verification strategy changes.
- Update `tasks.md` when the work, order, dependencies, testing, or documentation tasks change.
  Record actual completion as tasks are finished.
- Include affected artifacts with the implementation PR. For maintenance that preserves the
  requirements, plan, and task list, record the change and its verification in the PR.

### III. Feature Owners Coordinate and Peers Review

The assigned owner is responsible for the feature's specification, implementation, testing,
documentation, and demonstration. Involve the owners of affected feature groups when work changes a
shared API, data model, access rule, or integration. Every PR requires review and approval by at least
one teammate other than its author. A teammate other than the author must merge it.

### IV. Verify Acceptance Before Merge

The author must run the checks applicable to the change and record the results in the PR. Reviewers
must confirm that the acceptance criteria are covered, including affected permissions and failure
paths, and that the implementation, specifications, and shared contracts agree. Resolve relevant
failures and review findings before merge.

### V. Protect Secrets and Account Boundaries

Keep `.env` files, credentials, API keys, and other secrets out of Git. Use disposable credentials
and test data for local fixtures and emulators. Changes to authentication, authorization, or
account data must verify the affected access rules and ownership boundaries.

## Project Documentation

Write project documents in English Markdown and keep diagrams in Mermaid. Update affected use-case
and interface documentation when behavior or contracts change. For submitted PDFs, use internal
destinations for sections within the PDF and links the TA can open for other documents. Embed
screenshots needed to read the document and check the exported file in a PDF reader.

## Development Workflow and Merge Checks

Follow the [Spec Kit workflow guide](../../docs/management/speckit-workflow-guide.md). Specify and
clarify the feature, review the spec, then prepare and review the plan and tasks before implementation.
Track work in Jira with one assignee per task. Follow the
[Git workflow](../../docs/management/git-workflow.md) for Jira-linked branches, Conventional Commits,
and feature or fix PRs into `develop`. The team leader assigns the integrator for `develop`.
Authors resolve their PR conflicts and must be able to explain code produced with AI assistance.

Before merging into `develop`, use the PR to record the relevant tests and build, plus lint and type
checks where configured. The [CI workflow](../../.github/workflows/ci.yml) runs on PRs to `main`
and on pushes to `main`. Require all four CI jobs to pass before merging a PR into `main`.

| CI job | Checks |
| --- | --- |
| Frontend | `npm test` and `npm run build` in `src/frontend` |
| Backend | `npm test` with PostgreSQL 17 and `npm run test:artist-migrations` in `src/backend` |
| Supabase and Firebase integration | `bash src/backend/tests/integration/services/run-local.sh` with local Supabase and the Firebase Auth emulator |
| AI service | `python -m pip check`, `python -m pytest -ra tests`, and `python test_agent.py` for the fallback without Gemini in `src/ai-service` |

CI uses Node.js 24, Python 3.13, and Supabase CLI 2.76.17.

## Governance

Use the [Team Contract](../../docs/management/team-contract.md) for team roles and decisions. Routine
project decisions use a majority vote. The team leader decides ties and critical technical or
architectural disputes.

Propose initial ratification and later amendments in a PR updating this file. The PR must describe
the proposed changes and their effect on the workflow. Apply the Team Contract's amendment threshold
of at least four of five members, with agreement recorded in meeting minutes or GitHub PR approvals.
Link the decision record in the PR and record the ratification or amendment date in this file.
Reviewers check compliance with the ratified constitution when reviewing affected changes.

Use a major version for incompatible governance changes, a minor version for new principles or
substantive additions, and a patch version for clarifications that preserve the rules.
