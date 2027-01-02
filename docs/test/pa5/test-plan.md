# AuraTune Test Plan (PA5-13)

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

| Item | Record |
| --- | --- |
| Deliverable | [D-29](../../proposal/project_plan.md#245-sprint-5--pa5-23-nov--6-dec-2026), AuraTune, Group 10 |
| Version | 1.3, 2 January 2027. Adds the merged builds, `develop`, real Gemini calls on E2, the data files of Khoa and Nhựt, and the search and album decisions of 1 January to version 1.2. Replaces the 28 December draft merged in [PR #136](https://github.com/lecongminhnhut/AuraTune_G10/pull/136) |
| Status | Approved by Lê Công Minh Nhựt at 08:04 on 31 December 2026 in [PR #145](https://github.com/lecongminhnhut/AuraTune_G10/pull/145#pullrequestreview-6568582838) |
| Times | Vietnam time (UTC+7) |

These six points were proposed with the plan.

| Point | Proposal | Confirmed by |
| --- | --- | --- |
| 1. Build | HUY-1 and HUY-2 run on `173ecd8`, the merge commit of [PR #140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140). Every other wave 1 batch runs on `33406e7`. Wave 2 runs on the candidate of PA5-26. Full SHAs are in [Builds](#builds) | Nhựt |
| 2. Local stack | The real frontend, backend and database running on one computer count as `Live service`. Cases that need Google, Facebook, e-mail, Cloudinary or Gemini still need the real provider. Real Gemini calls may run from E2, see [Environments](#environments) | Nhựt |
| 3. Test audio | The backend's generated tone is the approved audio on the local stack for playback, clock, seek and Range checks. It proves nothing about real media files or Cloudinary | Nhựt, Đăng |
| 4. Control songs (`SUP-02`) | Hidden, restricted and deleted songs exist only in disposable databases. The shared Supabase project gets no PA5 seed | Hoàng, Đăng |
| 5. SC-001 | Đăng rates the semantic search queries and Nhựt cross-checks at least 20 | Nhựt, Đăng |
| 6. Dates | Each batch follows the hand-in, approval and run dates in the [schedule](#schedule) | Each owner and reviewer |

## Objectives and scope

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

The tests show whether the 12 functional groups work as specified, record every defect found, and give the team the evidence it needs to pin the demo build in PA5-38.

**In scope.** All 84 use cases in the [use case model](../../requirements/use-case-model.md#7-consolidated-use-case-catalog), with ten cases each. Every use case covers its main flow and boundaries, and also permissions, error recovery and a read-back after reload where they apply. The 840 case IDs, with owner, batch, run date and planned mode, are in [case-index.csv](case-index.csv).

**Out of scope.** Load testing at scale, model training, native mobile apps, and tests on personal or production data.

## Features and responsibilities

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

Each feature owner writes and runs the cases of their own groups. A different member approves the case set and checks the results. Nguyễn Thanh Huy keeps this plan, runs the smoke test (PA5-27) and consolidates the results (PA5-39). Thái Hoàng keeps the Jira tickets. The appendix lists every use case.

| Owner | Groups | Use cases | Wave 1 | Wave 2 | Total | Reviewer | Case set |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| Mai Đăng Khoa | 010 Authentication, 060 Playlists, 070 History | 32 | 190 | 130 | 320 | Nguyễn Thanh Huy | `cases/khoa.md` (PA5-15) |
| Nguyễn Thanh Huy | 020 Home, 040 Player, 050 Queue | 22 | 110 | 110 | 220 | Mai Đăng Khoa | [cases/huy.md](cases/huy.md) (PA5-18) |
| Thái Hoàng | 090 Artist and Studio, 110 Admin | 16 | 80 | 80 | 160 | Nguyễn Khánh Đăng | `cases/hoang.md` (PA5-17) |
| Nguyễn Khánh Đăng | 030 Search, 080 Album | 7 | 30 | 40 | 70 | Nguyễn Thanh Huy | `cases/dang.md` (PA5-16) |
| Lê Công Minh Nhựt | 100 Recommendations, 120 AI Host | 7 | 30 | 40 | 70 | Nguyễn Thanh Huy | `cases/nhut.md` (PA5-14) |
| **Total** | **12 groups, 44 features** | **84** | **440** | **400** | **840** | | |

## Test approach

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

**Reusing Spec Kit tests.** Each use case names the quickstart scenarios or automated tests its cases come from and says what was changed or added. Expected results follow the approved specification.

**Test levels.** Unit and contract tests cover validators, queue rules, session limits and the SSE schema. Integration tests cover Express with PostgreSQL, Firebase, FastAPI and storage. Browser tests and manual runs cover the use cases. Regression reruns the cases a change can affect.

**Automated evidence.** An automated run counts for a case only when a named assertion checks that case ID and the log shows the actual result. Suite totals such as "413 passed" are never converted into case results. A skipped test is `Not run`.

### Execution modes

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

The planned mode comes from each owner's case list. The run record states the mode that was actually used. A `Fixture` or `Fallback` result never replaces a live result.

| Planned mode | Wave 1 | Wave 2 | Total | Meaning | Mode in the run record |
| --- | ---: | ---: | ---: | --- | --- |
| Live service | 314 | 211 | 525 | Real AuraTune services on a test environment | `Dịch vụ thật` |
| Live provider | 0 | 16 | 16 | Real Google, Facebook, e-mail or Cloudinary | `Dịch vụ thật` and the provider name |
| Live Gemini | 0 | 15 | 15 | Real Gemini calls | `Dịch vụ thật` and the model name |
| Fixture | 86 | 97 | 183 | Prepared data or responses | `Fixture` |
| Fallback | 39 | 31 | 70 | A dependency is stopped, delayed or returns an error on purpose | `Fallback` |
| Decision pending | 1 | 30 | 31 | The feature or its expected result does not exist yet | None until it can run |

A planned mode does not mean that a case can run now. These cases have one and are still `Blocked`:

| Cases | Waiting for |
| --- | --- |
| 010-009-07, 060-016-01 | An agreed expected result |
| 110-003-08, and the follower count in 090-002-04 | `D08-01`, `F07` |
| 120-003-04 | The `T085` catalog |
| 090-005 to 090-008, only cases that write to storage | The approved test storage, `D08-06` |
| 110-005, only the check of audio that is already playing | `D08-02` |
| Cases that need E3 | Staging project, provider setup and accounts |

[Open decisions](#open-decisions) has the owners and dates. The status totals in PA5-39 come from the result files, not from this list.

### AI features

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

Every AI run records the input, expected IDs or intent, returned order, model, index version, latency and actual mode.

| Cases | What is compared | Pass criterion |
| --- | --- | --- |
| 100-001 | Statistics and SQL totals from the same listening ledger | Totals, order and date windows match, and plays under 30 seconds are excluded |
| 020-002, 100-002 | Ranked IDs of two listeners and the catalog | Every ID is playable, the order follows each listener's own signals, a new listener gets the popular list with `COLD_START`, and an outage gives the popular list with a notice |
| 100-003 | Songs returned for a mood or context tag | Every song carries a matching label, and a late response never replaces a newer one |
| 030-002 | Labelled lyric fragments and paraphrases | The expected ID is on page one. HTTP 503 or no answer within 3 seconds starts the keyword fallback with a notice. HTTP 400, 429 and 500 show their own message and do not fall back. From [PR #157](https://github.com/lecongminhnhut/AuraTune_G10/pull/157) on, `search_mode` is `semantic` or `keyword_fallback`. The label `ai` of older builds proves nothing |
| 030-003 | Labelled mood queries | A matching song is in the top five with `search_mode: semantic`. No answer within 1,500 ms starts the keyword fallback. Only a signed-in Listener may search. A guest, a revoked or expired session and a banned account get HTTP 401, and neither the privacy check nor the AI service is called |
| 060-016 | Playlist proposal and catalog labels | 10 to 20 unique playable songs with a reason, within 5 seconds. The workout prompt returns a larger share of workout songs than the study prompt. The saved playlist reads back in the same order |
| 120-001 to 120-003 | Intent, entities, stream events and player state | One final stream event, the right target, and the action confirmed in the player or queue. Cancel, timeout and missing permission change nothing |

`033` SC-001 is measured apart from the 840 cases, following [PA5-07 section 5](audit/pa5-07-search-album-schema.md#5-sc-001-evaluation-plan-033-semantic-vector-search). It runs with the data the catalog has, duration, genre and lyrics, and no other audio features (`SUP-04`). It needs at least 100 unique semantic queries on an approved catalog snapshot, and at least 80% of them must have a result rated 4 or 5. An empty result counts as not relevant. The ten out-of-scope queries are reported separately and are not part of the 100. The result stays "not concluded" while the snapshot is unapproved or any query is unrated. Run it on a new database without `--data` and before any song is played, because lyrics and play counts are part of the snapshot.

The benchmarks in `122` SC-001 and SC-002 and `123` SC-004 are also outside the 840 cases. They are reported as not measured unless Nhựt schedules them in PA5-28.

## Test environment and tools

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

### Builds

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

| Use | Build | State |
| --- | --- | --- |
| First wave 1 build, replaced by the two below | `8836e60d66cbc90cbf275702300ebac74833866f`, merge commit of this plan | Do not start a batch on it. Adds only documents and test tools to `6dd50cf69abe11fc8997e07fe1e8b1168328ddb9`, which was checked on 29 December, see below. That application code is identical to `450e772`, the `develop` base proposed in [PR #143](https://github.com/lecongminhnhut/AuraTune_G10/pull/143) |
| HUY-1 and HUY-2 | `173ecd8e463a99c829ae66797d0a0d6cc579a4eb`, merge commit of [PR #140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140) | Merged at 20:22 on 31 December. It changes Home, Charts, player, queue, comments, sharing, album playback, what sign-out clears, and the player connection of the AI Host. On the code of `6dd50cf`, 15 of Huy's wave 1 cases fail. This pull request fixes all of them |
| Wave 1 batches that have not started | `33406e75c3d6d3e11f8398d748fc5f2c1393d232`, on `main` and `develop` since 31 December | Confirmed by Nhựt on [1 January](https://github.com/lecongminhnhut/AuraTune_G10/pull/156#pullrequestreview-6580977400). Adds the recommendation and AI Host fixes of [PR #152](https://github.com/lecongminhnhut/AuraTune_G10/pull/152) and the cases of [PR #151](https://github.com/lecongminhnhut/AuraTune_G10/pull/151) |
| Wave 2 | Candidate on `develop` from PA5-26 | Due 12:00 on 3 January 2027. Lê Công Minh Nhựt is the integrator and created `develop` at `33406e7` on 31 December ([PR #143](https://github.com/lecongminhnhut/AuraTune_G10/pull/143#issuecomment-8255940231)). The candidate must contain the PA5-11 seed and `docs/test/pa5/local-stack` |

**Changing the build.** Nhựt announces the new SHA and this table is updated. A batch that has started stays on its build unless a blocking fix is needed. The owner compares both SHAs and reruns the cases in the [retest table](#defects-and-retests). Earlier results stay in the history with their own SHA.

### Environments

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

| ID | Environment | Data | Used for | State on 29 December |
| --- | --- | --- | --- | --- |
| E1 | Browser with prepared API responses. Playwright 1.64.1 with Chromium 156.0.8078.4, Firefox 157.0 and WebKit 27.2 | Fixtures in `src/frontend/e2e` | `Fixture` and `Fallback` cases in the browser | Ready. After a clean install, run one test file alone first, because files that start together compete for the Vite cache |
| E2 | Local stack: PostgreSQL 17, PostgREST, Express on Node 24 and the Vite frontend. FastAPI on Python 3.13 is started separately | `pa5-fixture-v1` from [PA5-11](database/pa5-11-migration-and-catalog.md) | `Live service` cases in both waves, seed-dependent Gemini checks below and the main smoke path | Ready on Windows, see below |
| E3 | Candidate with real providers | Version recorded in PA5-26 | `Live provider` and other `Live Gemini` cases, provider smoke checks and the demo | Blocked. Staging configuration and accounts are missing ([PA5-12](audit/pa5-12-khoa-demo-accounts-and-roles.md#4-verification-and-evidence-ledger)) |
| E4 | Shared Supabase project | 166 songs, 34 of 41 migrations | Read-only comparison | No seed, reset, migration or role change without approval from Nhựt and Hoàng |

**Gemini checks that require the PA5 seed**

For [Nhựt’s AI Host cases](cases/nhut.md) that require the exact titles or IDs in `pa5-fixture-v1`, use E2 with a dedicated Gemini key supplied only to FastAPI, as agreed in [PR #151](https://github.com/lecongminhnhut/AuraTune_G10/pull/151). Keep the case mode from the index. This also applies to the Gemini-dependent steps of 120-004-10 and 120-002-08. Record **Blocked** if the approved environment or model access is unavailable.

Record the model, response ID when available and a redacted trace of the real request. For chat v2, check `done.source.provider=gemini`, an outcome of `ready` or `reply`, and the expected content or action. A rule-based answer, a replacement from Express or a fallback does not establish a successful Gemini call. Keep secrets out of the browser, repository and evidence. E3 remains the target for staging smoke checks and the demo.

**Starting E2**

```sh
npm --prefix src/database ci
npm --prefix src/backend ci
npm --prefix src/frontend ci
node docs/test/pa5/local-stack/start.mjs
```

[The script](local-stack/start.mjs) builds a new database, applies the 42 migrations and the baseline in the [PA5-11 order](database/pa5-11-migration-and-catalog.md#3-complete-42-file-migration-ledger-canonical-order), loads the seed and [test audio](local-stack/test-audio.sql), starts the backend and the frontend, and creates the accounts. It stops with an error if a read-back is wrong or another program uses one of its ports. Then it prints the address and a password that is valid on that computer only.

- **Windows x64** needs Node 24 and no Docker. If the Windows user name has Vietnamese letters, set `PA5_STACK_DIR` to a plain path such as `C:\auratune-pa5`. The script keeps everything in one folder of its own and refuses a folder that has files in it and that it did not make. A folder from the version of 29 December has to be deleted once by hand.
- **macOS and Linux** run on top of an empty Supabase CLI stack, as described at the top of the script. That path has not been tried yet. Reset the stack for a new database.
- `--data <name>` also loads `local-stack/data-<name>.sql`. [data-huy.sql](local-stack/data-huy.sql) serves HUY-1 to HUY-4. [data-dang.sql](local-stack/data-dang.sql) serves 030-002-03, 030-002-07 and the album with one song. DANG-1, the other search cases and SC-001 run without it. [data-nhut-h.sql](local-stack/data-nhut-h.sql) serves 100-001 and [data-nhut-r.sql](local-stack/data-nhut-r.sql) serves 100-002. [data-khoa.sql](local-stack/data-khoa.sql) serves KHOA-2, KHOA-3, KHOA-5 and KHOA-6. [data-demo.sql](local-stack/data-demo.sql) is for the demo with `--cloudinary`. It hides the two managed songs of the seed, which have no audio. Each owner adds their own file for the data their cases need, and the reviewer approves it with the batch. The script loads the file twice and stops if the second load changes a play total or a row count. Loading it again another day with `--keep` gives the same starting data and deletes what testers added to those tables, such as plays, history and comments, so save the evidence first.
- `--keep` starts again with the data of the last run. On Windows every other start is a new database.
- `--studio` switches on hide, unhide and delete in Studio. `--cloudinary` switches on upload and keeps the `CLOUDINARY_*` values of the shell.
- `--check` also signs in and plays an album in Chromium, then stops.
- `--sql "SELECT ..."` or `--sql file.sql` reads or changes rows from a second window while the stack runs, for cases that need a lockout time, an old play or a session row. Set the same `PA5_STACK_DIR` in that window. With `--supabase` use the SQL editor of the Supabase CLI instead. Record the statement in the run evidence.
- Cases that need the AI service: start it from a shell with the values the script prints. They keep it on the local database and give it its own vector index.

Before the first case, copy the read-back lines into the run evidence with the SHA.

### First environment check

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

Run on 29 December at `6dd50cf` on Windows 11 with Node 24.22.1 and npm 11.19.1. [Commands and results](evidence/runs/2026-12-29-wave1-baseline.txt). The local stack changed after the review, so its rows were run again on 30 December. [Output](evidence/runs/2026-12-30-local-stack.txt).

| Check | Result |
| --- | --- |
| Local stack E2 on Windows | All read-backs passed: 62 songs with 56 playable, five accounts with the right role, private playlist closed to B, Studio and Admin closed to a listener. Chromium signed in and played album 9200001. The data of `--data huy` was read back in the API and on Home |
| Local stack tests without PostgreSQL ([local-stack.test.mjs](local-stack/local-stack.test.mjs)) | 3 passed on 30 December: a foreign folder is refused and left as it was, an own folder is accepted, and loading `data-huy.sql` again keeps the play totals |
| AI service on E2 with Python 3.12, without Gemini | Listener A got personalized songs, B got the popular list with `COLD_START`, `chill` returned five songs, and two mood queries ran with `search_mode: semantic` |
| Frontend unit tests and build | 413 passed, 0 failed. Build passed |
| Backend tests | 557 passed, 0 failed, 27 skipped because they need a database container |
| PA5-11 migrations and seed on PGlite | 5 passed: fresh install, upgrade, seed, permissions and recovery |
| Browser regression in Chromium, with `QA-01` also in Firefox and WebKit | 18 passed, 0 failed. `QA-26` skipped because it needs two prepared sessions |
| [CI on the same commit](https://github.com/lecongminhnhut/AuraTune_G10/actions/runs/52509871796) | All four jobs passed: Frontend 413, Backend 559 with 25 skipped, Supabase and Firebase integration 5, AI service 88 with 1 skipped |
| 84 use cases and 840 IDs | Model, specification files, index and this plan match. [Checker](evidence/pa5-13/pa5-13-check-catalog.mjs) |

Not checked yet: E2 on macOS or Linux, shared Supabase, real providers, speakers and touch devices.

### Accounts and data

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

The aliases and their purpose are in the [PA5-12 matrix](audit/pa5-12-khoa-demo-accounts-and-roles.md#2-persona-and-role-matrix). On E2 the script registers Listener A, Listener B, Artist, Admin and Lockout through the application and moves the seeded playlists, saved album, follow, history and artist profile of each alias to its account. Khoa confirms this use of the aliases. Keep A and B in separate browser profiles. Staging credentials go through the team's private channel, never into Git, screenshots or logs.

| Need | Use on E2 |
| --- | --- |
| 50/51 queue limit | Album 9200001 with 51 playable songs |
| Unavailable songs | 9300053 restricted, 9300055 hidden by the artist, 9300056 deleted |
| Synced lyrics that play | 9300001 and 9300002 with `--data huy` |
| Dated history, chart plays, comments or other case data | `local-stack/data-<name>.sql` of the batch owner |
| Audio of 9300052 and 9300054 | Not available. These managed songs return 503, also with `--cloudinary`, where the application offers them like other songs. Use another song, or `--data demo` to hide them |

## Schedule

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

```mermaid
gantt
    title PA5 test schedule (UTC+7)
    dateFormat YYYY-MM-DD HH:mm
    axisFormat %d/%m
    section Prepare
    Test Plan approved            :milestone, 2026-12-31 09:00, 0d
    Case sets approved in batches :2026-12-30 18:00, 2026-12-31 18:00
    section Execute
    Wave 1, 440 cases             :2026-12-31 09:00, 2027-01-02 18:00
    Candidate build and smoke     :2027-01-03 12:00, 2027-01-03 15:00
    Wave 2, 400 cases             :2027-01-03 15:00, 2027-01-05 18:00
    section Close
    Final retests                 :2027-01-05 18:00, 2027-01-06 18:00
    Consolidated reports          :2027-01-06 18:00, 2027-01-07 10:00
```

`Live` adds up live service, provider and Gemini cases. `Controlled` adds up fixture and fallback cases. Every run date ends at 18:00. The hand-in dates are proposals for the owners to confirm.

**Wave 1**

| Batch | Use cases | Cases | Live | Controlled | Decision | Sent to reviewer | Approved by | Run by |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- | --- |
| HUY-1 | 020-001 to 005 | 50 | 34 | 16 | 0 | Done, 28 Dec | 31 Dec 09:00 | 31 Dec |
| HUY-2 | 040-001 to 004, 006, 007 | 60 | 51 | 9 | 0 | Done, 28 Dec | 31 Dec 09:00 | 1 Jan |
| KHOA-1 | 010-001, 002, 006 to 008 | 50 | 37 | 13 | 0 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/147) | 31 Dec 12:00 | 1 Jan |
| KHOA-2 | 060-001 to 010 | 100 | 74 | 26 | 0 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/147) | 31 Dec 18:00 | 2 Jan |
| KHOA-3 | 070-001, 002, 005, 006 | 40 | 28 | 12 | 0 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/147) | 31 Dec 18:00 | 2 Jan |
| DANG-1 | 030-001, 030-004, 080-001 | 30 | 20 | 10 | 0 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/148) | 31 Dec 12:00 | 1 Jan |
| HOANG-1 | 090-001 to 004 | 40 | 25 | 15 | 0 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/146) | 31 Dec 12:00 | 1 Jan |
| HOANG-2 | 110-001 to 003, 007 | 40 | 24 | 15 | 1 | [30 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/146) | 31 Dec 18:00 | 2 Jan |
| NHUT-1 | 100-001, 100-003, 120-004 | 30 | 21 | 9 | 0 | [31 Dec](https://github.com/lecongminhnhut/AuraTune_G10/pull/151) | 31 Dec 20:47 | 1 Jan |

HUY-1 and HUY-2 start first, once Mai Đăng Khoa approves both with [data-huy.sql](local-stack/data-huy.sql) in the pull request. The case sets of Khoa, Hoàng and Đăng were handed in on 30 December with both waves, and the set of Nhựt on 31 December. Approved in the pull requests on 31 December: Hoàng ([#146](https://github.com/lecongminhnhut/AuraTune_G10/pull/146)), Đăng ([#148](https://github.com/lecongminhnhut/AuraTune_G10/pull/148)) and Nhựt ([#151](https://github.com/lecongminhnhut/AuraTune_G10/pull/151)). Nhựt approved and merged the set of Khoa on 1 January ([#147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147)). The approval of HUY-1 to HUY-4 is still open.

**Wave 2.** NHUT-2 and NHUT-3 are handed in by 12:00 on 31 December. All case sets are approved by 18:00 that day.

| Batch | Use cases | Cases | Live | Controlled | Decision | Extra needs, only for the cases that use them | Run by |
| --- | --- | ---: | ---: | ---: | ---: | --- | --- |
| HUY-3 | 040-005, 008 to 010 | 40 | 30 | 10 | 0 | `--data huy` | 4 Jan |
| HUY-4 | 050-001 to 007 | 70 | 59 | 11 | 0 | `--data huy` | 5 Jan |
| KHOA-4 | 010-003 to 005, 009 | 40 | 23 | 17 | 0 | Google, Facebook and e-mail test setup | 4 Jan |
| KHOA-5 | 060-011 to 016 | 60 | 40 | 20 | 0 | For `QA-26`, its own `qa-playlist.sql` data and sessions of `qa-owner` and `qa-member`. Gemini and labelled songs for 060-016 | 5 Jan |
| KHOA-6 | 070-003, 004, 007 | 30 | 14 | 16 | 0 | An account whose history can be deleted | 4 Jan |
| DANG-2 | 030-002, 003 | 20 | 8 | 12 | 0 | AI service with a vector index built from the pinned catalog. `--data dang` for 030-002-03 and 030-002-07 only | 4 Jan |
| DANG-3 | 080-002, 003 | 20 | 16 | 4 | 0 | None | 5 Jan |
| HOANG-3 | 090-005 to 008 | 40 | 21 | 19 | 0 | On E2: `--studio` for hide and delete, and `--cloudinary` with the approved test storage for upload. The upload service refuses a hosted Supabase project, so 090-005 cannot run on E3 | 4 Jan |
| HOANG-4 | 110-004 to 006, 008 | 40 | 7 | 3 | 30 | Decisions `D08-01`, `D08-03` and `D08-05` | 5 Jan |
| NHUT-2 | 100-002, 120-001 | 20 | 13 | 7 | 0 | `--data nhut-r` for 100-002. Gemini for 120-001 | 4 Jan |
| NHUT-3 | 120-002, 003 | 20 | 11 | 9 | 0 | Gemini, `T085` catalog for 120-003-04 | 5 Jan |

**SC-001.** Đăng runs it on 4 January with the DANG-2 index, once Hoàng has approved the catalog snapshot. Đăng rates at least 100 valid queries by 12:00 on 5 January, and Nhựt cross-checks at least 20 of them by 18:00 that day. The query set is approved together with DANG-2.

**Retests**

| Cases | Retest by |
| --- | --- |
| Wave 1 failures | First build with the fix, 5 January 18:00 at the latest |
| Wave 1 cases affected by the candidate, listed after the smoke test | 3 to 5 January, together with wave 2 |
| Last day to report a defect | 5 January 18:00 |
| Fixes reviewed and approved | 6 January 12:00 |
| Final retests and the three demo journeys | 6 January 18:00 |

At two to five minutes per case, 840 first runs take 28 to 70 hours. Each owner times the first ten cases. If a batch will not fit, tell Huy and Nhựt in the team channel by 18:00 that day. Huy agrees when a case moves to the other wave, and the case keeps its ID and records the reason.

## Entry and exit criteria

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

| Gate | Conditions |
| --- | --- |
| Start a wave 1 batch | This plan is approved. The reviewer has approved the batch in a pull request, with the use case IDs, SHA, time and link. The build, seed, accounts and environment read-back are recorded. |
| Start a wave 2 batch | The candidate SHA, seed and configuration are pinned. The [smoke path](smoke.md) of that group has passed and Nhựt has approved the smoke result. If only a provider check fails, only the cases that need that provider wait. |
| Run a case | Its extra need is met. A case whose need is missing is `Blocked` and the rest of the batch continues. |
| Pause a use case | The build does not start, data leaks between accounts, or a blocking defect affects the flow. The owner tells Huy the same day. |
| Resume | The cause is fixed, the environment read-back passes again, and the reviewer agrees. Affected cases are marked for retest. |
| Finish a wave | Every case in the wave has a current status. Each `Fail` links to a bug, and each `Not run` or `Blocked` case has a reason, an owner and a next date. |
| Finish testing (PA5-38) | `Pass`, `Fail`, `Not run` and `Blocked` add up to 840. No Critical, High or demo-blocking defect is open. Every use case has evidence, all 12 groups have live evidence on the demo build, and the three demo journeys pass on it. If any case is `Not run` or `Blocked`, the build is reported as not ready, with the case IDs and the next date. |

If a case set changes after approval, the reviewer approves the changed part again.

## Recording results

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

Each owner records runs and waiting cases in `docs/test/pa5/results/<name>.md` and bugs in `docs/test/pa5/bugs/<name>.md`, and opens a pull request for each finished batch. The reviewer of the case set checks it. For every `Fail`, send the case ID, bug and evidence to Thái Hoàng, who opens or updates the Jira ticket. All results reach Nguyễn Thanh Huy by 18:00 on 5 January.

Use the approved templates for [cases](../../management/templates/pa5/test-case.md), [runs](../../management/templates/pa5/test-execution.md), [bugs](../../management/templates/pa5/bug-report.md) and the [summary](../../management/templates/pa5/test-summary.md). Every run has its own ID, such as `PA5-RUN-040-001-03-01`, with the time, runner, SHA, seed, mode, actual result and evidence link.

| Status | Name in the templates | Rule |
| --- | --- | --- |
| Pass | `Pass` | Every expected result was observed and has evidence. |
| Fail | `Fail` | At least one expected result was not met. A bug is linked. |
| Not run | `Chưa chạy` | The case is waiting for its turn. |
| Blocked | `Bị chặn` | The case cannot run or cannot be judged: an account, provider, data, build or expected result is missing. Record who clears it and when to try again. |

The summary counts the latest valid status of each ID by use case, by feature and by mode, and reports the number of runs separately. A live case counts as passed only after a live run.

### Defects and retests

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

| Severity | Meaning |
| --- | --- |
| Critical | Data is lost or exposed, or the application cannot be used |
| High | A main flow or demo journey fails without a reasonable workaround |
| Medium | An alternate flow fails, or a main flow needs a workaround |
| Low | Wording, layout or another minor problem |

A bug has an ID such as `PA5-BUG-040-001` and records steps, expected and actual result, severity, status, run ID, Jira key and the fixing commit. The failed run stays in the history and the retest gets a new run ID. The same owner retests with the same data on a build that contains the fix.

| Change | Rerun at least |
| --- | --- |
| Documents only | Nothing |
| Sign-in, sign-out, session or roles | 010 and the permission cases of 040, 060, 090 and 110 |
| Player, queue or shared hooks | 020, 040, 050, 060-015, 070, 080, 120-003 |
| Search | 030 |
| Albums | 080, 020-005 |
| Playlists | 050-007, 060, 120-003 |
| Listening history | 070, 100-001, 020-003 |
| Comments | 040-008 to 040-010, 110-006 |
| Studio, Admin or media storage | 090, 110, 040-001, 040-003 |
| Catalog, seed, migration or index | 020, 030, 080, 090, 100 and every case that reads the changed table |
| AI service, model or prompt | 030-002, 030-003, 060-016, 100, 120 |
| Anything else | The failed case, all cases of the changed feature, and the cases the reviewer names |

## Open decisions

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

If the approved specification already gives an expected result, run the case against it, even while the team discusses a change. Use `Blocked` only when there is no agreed expected result or the feature cannot run.

Decisions that can change code are due by 18:00 on 31 December, because the fixing pull requests of PA5-19 to PA5-23 have to be opened by 12:00 on 2 January.

| Decision | Cases | Decided by | Needed by | Until then |
| --- | --- | --- | --- | --- |
| `DG-1` semantic lyrics search (`032-FR-002`). [PR #157](https://github.com/lecongminhnhut/AuraTune_G10/pull/157) implements Đăng's proposal | 030-002-02 | Nhựt, in the review of PR #157 | 2 January | Run |
| Invitation to a playlist: access at once (`065-FR-065-03`) or after the invited user accepts, as built. Khoa proposes access only after the invited user accepts. Huy agreed on 31 December ([PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147#issuecomment-8255062075)), Nhựt has not confirmed yet | 060-012 | Nhựt and Khoa | 31 December | Run against `065-FR-065-03` |
| List of active sessions on screen. UC-010-007 requires it, a clarification in `013` asks for no session dashboard, and only the API exists. Khoa proposes the API only, with the screen as separate work. Huy agreed on 31 December ([PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147#issuecomment-8255062075)), Nhựt has not confirmed yet | 010-007 | Nhựt and Khoa | 31 December | Run against UC-010-007 |
| Facebook sign-in with an account that is not linked. UC-010-005 creates or links the account, the application refuses. Khoa proposes a new account for a new verified e-mail and no automatic link to an existing one. Huy agreed on 31 December ([PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147#issuecomment-8255062075)), Nhựt has not confirmed yet. [PR #160](https://github.com/lecongminhnhut/AuraTune_G10/pull/160) already implements it | 010-005 | Nhựt and Khoa | 31 December | Run against UC-010-005 |
| Google sign-in after unlinking. UC-010-009 refuses it, UC-010-004 links the same e-mail again. Khoa proposes no automatic link by e-mail after unlinking. Huy agreed on 31 December ([PR #147](https://github.com/lecongminhnhut/AuraTune_G10/pull/147#issuecomment-8255062075)), Nhựt has not confirmed yet | 010-009-07 | Nhựt and Khoa | 31 December | Blocked |
| Relevance threshold for AI playlists | 060-016-01 | Nhựt and Khoa | 31 December | Blocked |
| `D08-01` role changes, and lifting a ban from an Admin account | 110-004, 110-003-08 | Nhựt and Đăng | 31 December | Blocked |
| `F07` which followers count in the total of an artist | 090-002-04, only the count | Đăng and Hoàng | 31 December | Blocked |
| `D08-02` audio already playing when a song is restricted | 110-005, only that check | Nhựt, Đăng and Huy | 31 December | Blocked |
| `D08-03` comment moderation by Admin | 110-006 | Nhựt, on the proposal of Đăng, Khoa and Huy | 31 December | Blocked |
| `D08-04` definition of the Tracks total | 110-007-05 | Nhựt and Đăng | 31 December | Blocked |
| `D08-05` system switch and demo reset | 110-008 | Nhựt and Đăng | 31 December | Blocked |
| `D08-06` test storage and upload safety | 090-005 to 090-008, cases that write to storage | Nhựt, Đăng and Huy | 31 December | Blocked |
| `D08-07` song list on the artist page | 090-001 | Đăng and Huy | 31 December | Run |
| `T085` catalog with instrumental and Indie Việt labels | 120-003-04 | Nhựt names who prepares it, Đăng reviews the labels | 31 December | Blocked |
| Pending reviews of the catalog ([PA5-11](database/pa5-11-migration-and-catalog.md)) and the accounts ([PA5-12](audit/pa5-12-khoa-demo-accounts-and-roles.md)) | Every case on E2 | Hoàng | 31 December | Run |
| Catalog snapshot approval | SC-001 | Hoàng | 2 January | Not concluded |
| `SUP-01` seven missing migrations on the shared project | 090, 110 and 120-003 outside E2 | Hoàng and Nhựt | 31 December | Use E2 |
| Staging project, test identities and credentials | Cases on E3 | Hoàng provides, Khoa checks roles and sessions | 2 January | Blocked |
| Owner of the Google and Facebook setup | 010-004, 010-005, 010-009 | Nhựt names one member | 31 December | Blocked |

**Settled on 1 January.** Lê Công Minh Nhựt decided the points below in the [review of PR #157](https://github.com/lecongminhnhut/AuraTune_G10/pull/157#pullrequestreview-6580977293) and confirmed them [for this plan](https://github.com/lecongminhnhut/AuraTune_G10/pull/156#pullrequestreview-6580977400). PR #157 changes the application and the cases, and Đăng updates the specification in PA5-43. On a build without PR #157, record 030-003-05, 080-002-04 and the artist check in 030-001-02 as `Fail`. The approval of the catalog snapshot by Hoàng stays open above.

| Decision | Case | Result |
| --- | --- | --- |
| `DG-2`, `DISC-04` semantic search | 030-003-05 | Only a signed-in Listener may use it. Everyone else gets HTTP 401 before the privacy check and the AI service |
| `DISC-07` playing an album that is already on | 080-002-04 | The main button keeps pausing and resuming. A separate button, "Phát lại từ đầu", starts the album again (`082-FR-012`) |
| `DISC-08` album playback by guests | 080-002-10 | A guest may play a public album. Saving an album and personal features need sign-in |
| `DISC-10` album sharing | 080-003-06 | One Share button. It opens the share sheet of the device or, without one, copies the link |
| Artists in search results | 030-001-02 | Only approved public profiles that are not banned. In the seed, 9100001 appears and 9100002 to 9100004 do not |
| `SUP-04` semantic search data | 030-003-04, SC-001 | Duration, genre and lyrics only. SC-001 runs on 4 January |

**Settled on 31 December.** Lê Công Minh Nhựt took the role of integrator and created `develop` at `33406e7` (PA5-10, [PR #143](https://github.com/lecongminhnhut/AuraTune_G10/pull/143#issuecomment-8255940231)). Nhựt also approved the greeting by name and the shortcuts right below the banner on Home (`021-FR-002`, `021-FR-003`, case 020-001-02) in [PR #149](https://github.com/lecongminhnhut/AuraTune_G10/pull/149). It counts from the merge of PR #140. On a build without it, record the case as `Fail`.

**Settled on 30 December.** Mai Đăng Khoa decided three points in the review of [PR #140](https://github.com/lecongminhnhut/AuraTune_G10/pull/140), which changes the specification, the application and the cases. The third one was a decision for the whole group, so it is final when Nhựt approves that pull request and nobody objects there. All three count from its merge. On a build without it, record 020-003-08 as `Fail`.

| Decision | Case | Result |
| --- | --- | --- |
| Recent history does not load | 020-003-08 | Home keeps the playlist shortcuts and shows a lasting error with a retry |
| Play Next | 050-003-06 | The queue changes only after the server confirms the song. A refusal, an error or no answer within about 2 seconds leaves it unchanged, with a message |
| Click or tap outside the queue panel (`051-FR-008`) | 050-001-01 | The panel stays open. The close button, the queue button and Escape close it |

The largest risks are the 320 cases of one owner, the review of 460 cases by Nguyễn Thanh Huy by 18:00 on 31 December, and staging that is not ready. Reviewers start as soon as part of a batch arrives, and E2 covers live cases without staging.

## Appendix: use case catalogue

Performed by: [Nguyễn Thanh Huy] | Reviewed by: [Lê Công Minh Nhựt] | Edited by: [Nguyễn Thanh Huy]

Each row stands for the ten IDs `PA5-TC-<use case>-01` to `-10` in [case-index.csv](case-index.csv). The batch gives the wave and dates. Two use cases have no feature folder and keep their requirement ID, `FR-110-006` and `FR-110-008`.

| Use case | Feature | Batch | Owner |
| --- | --- | --- | --- |
| [UC-010-001](../../requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) · Register with Email | 011 | KHOA-1 | Mai Đăng Khoa |
| [UC-010-002](../../requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) · Login with Email | 011 | KHOA-1 | Mai Đăng Khoa |
| [UC-010-003](../../requirements/use-cases/010-authentication/UC-010-003-recover-password.md) · Recover Password | 011 | KHOA-4 | Mai Đăng Khoa |
| [UC-010-004](../../requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) · Login with Google | 012 | KHOA-4 | Mai Đăng Khoa |
| [UC-010-005](../../requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) · Login with Facebook | 012 | KHOA-4 | Mai Đăng Khoa |
| [UC-010-006](../../requirements/use-cases/010-authentication/UC-010-006-logout.md) · Logout | 013 | KHOA-1 | Mai Đăng Khoa |
| [UC-010-007](../../requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) · View Active Sessions | 013 | KHOA-1 | Mai Đăng Khoa |
| [UC-010-008](../../requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) · Logout from All Devices | 013 | KHOA-1 | Mai Đăng Khoa |
| [UC-010-009](../../requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) · Unlink OAuth Provider | 012 | KHOA-4 | Mai Đăng Khoa |
| [UC-020-001](../../requirements/use-cases/020-home-dashboard/UC-020-001-browse-home-dashboard.md) · Browse Home Dashboard | 021 | HUY-1 | Nguyễn Thanh Huy |
| [UC-020-002](../../requirements/use-cases/020-home-dashboard/UC-020-002-stream-recommended-music-from-home.md) · Stream Recommended Music from Home | 022 | HUY-1 | Nguyễn Thanh Huy |
| [UC-020-003](../../requirements/use-cases/020-home-dashboard/UC-020-003-replay-recently-played-music.md) · Replay Recently Played Music | 023 | HUY-1 | Nguyễn Thanh Huy |
| [UC-020-004](../../requirements/use-cases/020-home-dashboard/UC-020-004-browse-trending-charts.md) · Browse Trending Charts | 024 | HUY-1 | Nguyễn Thanh Huy |
| [UC-020-005](../../requirements/use-cases/020-home-dashboard/UC-020-005-explore-new-album-releases.md) · Explore New Album Releases | 025 | HUY-1 | Nguyễn Thanh Huy |
| [UC-030-001](../../requirements/use-cases/030-search/UC-030-001-metadata-search.md) · Search by Metadata | 031 | DANG-1 | Nguyễn Khánh Đăng |
| [UC-030-002](../../requirements/use-cases/030-search/UC-030-002-ai-lyrics-search.md) · AI Lyrics Search | 032 | DANG-2 | Nguyễn Khánh Đăng |
| [UC-030-003](../../requirements/use-cases/030-search/UC-030-003-semantic-vector-search.md) · Semantic Vector Music Search | 033 | DANG-2 | Nguyễn Khánh Đăng |
| [UC-030-004](../../requirements/use-cases/030-search/UC-030-004-manage-local-search-history.md) · Manage Local Search History | 031 | DANG-1 | Nguyễn Khánh Đăng |
| [UC-040-001](../../requirements/use-cases/040-music-player/UC-040-001-control-audio-playback.md) · Control Audio Playback | 041 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-002](../../requirements/use-cases/040-music-player/UC-040-002-adjust-volume-and-mute.md) · Adjust Volume and Mute | 042 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-003](../../requirements/use-cases/040-music-player/UC-040-003-seek-audio-playback-position.md) · Seek Audio Playback Position | 042 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-004](../../requirements/use-cases/040-music-player/UC-040-004-toggle-shuffle-and-repeat-modes.md) · Toggle Shuffle and Repeat Modes | 043 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-005](../../requirements/use-cases/040-music-player/UC-040-005-view-synchronized-lyrics.md) · View Synchronized Lyrics | 044 | HUY-3 | Nguyễn Thanh Huy |
| [UC-040-006](../../requirements/use-cases/040-music-player/UC-040-006-toggle-persistent-mini-and-full-player.md) · Toggle Persistent Mini and Full Player | 045 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-007](../../requirements/use-cases/040-music-player/UC-040-007-share-song.md) · Share Song | 046 | HUY-2 | Nguyễn Thanh Huy |
| [UC-040-008](../../requirements/use-cases/040-music-player/UC-040-008-read-track-comments.md) · Read Track Comments | 046 | HUY-3 | Nguyễn Thanh Huy |
| [UC-040-009](../../requirements/use-cases/040-music-player/UC-040-009-post-track-comment.md) · Post Track Comment | 046 | HUY-3 | Nguyễn Thanh Huy |
| [UC-040-010](../../requirements/use-cases/040-music-player/UC-040-010-delete-track-comment.md) · Delete Track Comment | 046 | HUY-3 | Nguyễn Thanh Huy |
| [UC-050-001](../../requirements/use-cases/050-queue-management/UC-050-001-view-playback-queue.md) · View Playback Queue | 051 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-002](../../requirements/use-cases/050-queue-management/UC-050-002-add-track-to-queue.md) · Add Track to Queue | 052 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-003](../../requirements/use-cases/050-queue-management/UC-050-003-play-track-next.md) · Play Track Next | 054 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-004](../../requirements/use-cases/050-queue-management/UC-050-004-reorder-upcoming-queue.md) · Reorder Upcoming Queue | 053 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-005](../../requirements/use-cases/050-queue-management/UC-050-005-remove-track-from-queue.md) · Remove Track from Queue | 052 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-006](../../requirements/use-cases/050-queue-management/UC-050-006-clear-upcoming-queue.md) · Clear Upcoming Queue | 051 | HUY-4 | Nguyễn Thanh Huy |
| [UC-050-007](../../requirements/use-cases/050-queue-management/UC-050-007-save-queue-as-playlist.md) · Save Queue as Playlist | 051 | HUY-4 | Nguyễn Thanh Huy |
| [UC-060-001](../../requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) · View Playlists in Library | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-002](../../requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) · Create Playlist | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-003](../../requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) · View Playlist Details | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-004](../../requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) · Edit Playlist Metadata | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-005](../../requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) · Delete Playlist | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-006](../../requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) · Bookmark Public Playlist | 061 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-007](../../requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) · Add Songs to Playlist | 062 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-008](../../requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) · Remove Song from Playlist | 062 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-009](../../requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) · Reorder Songs in Playlist | 062 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-010](../../requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) · Toggle Like Song | 062 | KHOA-2 | Mai Đăng Khoa |
| [UC-060-011](../../requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) · Enable Collaboration on Playlist | 065 | KHOA-5 | Mai Đăng Khoa |
| [UC-060-012](../../requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) · Invite Collaborators | 065 | KHOA-5 | Mai Đăng Khoa |
| [UC-060-013](../../requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) · Manage Collaborators | 065 | KHOA-5 | Mai Đăng Khoa |
| [UC-060-014](../../requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) · View Collaborative Playlist Details | 065 | KHOA-5 | Mai Đăng Khoa |
| [UC-060-015](../../requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) · Play Playlist | 063 | KHOA-5 | Mai Đăng Khoa |
| [UC-060-016](../../requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) · Generate AI Playlist | 064 | KHOA-5 | Mai Đăng Khoa |
| [UC-070-001](../../requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) · Record Track Play Event | 071 | KHOA-3 | Mai Đăng Khoa |
| [UC-070-002](../../requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) · View Listening History | 071 | KHOA-3 | Mai Đăng Khoa |
| [UC-070-003](../../requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) · Delete History Record | 071 | KHOA-6 | Mai Đăng Khoa |
| [UC-070-004](../../requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) · Purge Entire History | 071 | KHOA-6 | Mai Đăng Khoa |
| [UC-070-005](../../requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) · View Duration Analytics | 072 | KHOA-3 | Mai Đăng Khoa |
| [UC-070-006](../../requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) · View Top Artists and Genres | 073 | KHOA-3 | Mai Đăng Khoa |
| [UC-070-007](../../requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) · Purge Expired History | 071 | KHOA-6 | Mai Đăng Khoa |
| [UC-080-001](../../requirements/use-cases/080-album-interaction/UC-080-001-album-details.md) · View Album Details | 081 | DANG-1 | Nguyễn Khánh Đăng |
| [UC-080-002](../../requirements/use-cases/080-album-interaction/UC-080-002-album-tracklist.md) · Play Album Tracklist | 082 | DANG-3 | Nguyễn Khánh Đăng |
| [UC-080-003](../../requirements/use-cases/080-album-interaction/UC-080-003-save-and-share-album.md) · Save and Share Album | 083 | DANG-3 | Nguyễn Khánh Đăng |
| [UC-090-001](../../requirements/use-cases/090-artist-profile-studio/UC-090-001-view-public-artist-profile.md) · View Public Artist Profile | 091 | HOANG-1 | Thái Hoàng |
| [UC-090-002](../../requirements/use-cases/090-artist-profile-studio/UC-090-002-follow-or-unfollow-artist.md) · Follow or Unfollow Artist | 092 | HOANG-1 | Thái Hoàng |
| [UC-090-003](../../requirements/use-cases/090-artist-profile-studio/UC-090-003-view-followed-artists.md) · View Followed Artists | 092 | HOANG-1 | Thái Hoàng |
| [UC-090-004](../../requirements/use-cases/090-artist-profile-studio/UC-090-004-access-artist-studio-dashboard.md) · Access Artist Studio Dashboard | 093 | HOANG-1 | Thái Hoàng |
| [UC-090-005](../../requirements/use-cases/090-artist-profile-studio/UC-090-005-upload-audio-track.md) · Upload Audio Track | 093 | HOANG-3 | Thái Hoàng |
| [UC-090-006](../../requirements/use-cases/090-artist-profile-studio/UC-090-006-edit-track-metadata.md) · Edit Track Metadata | 093 | HOANG-3 | Thái Hoàng |
| [UC-090-007](../../requirements/use-cases/090-artist-profile-studio/UC-090-007-hide-or-unhide-track.md) · Hide or Unhide Track | 093 | HOANG-3 | Thái Hoàng |
| [UC-090-008](../../requirements/use-cases/090-artist-profile-studio/UC-090-008-delete-track-from-studio.md) · Delete Track from Studio | 093 | HOANG-3 | Thái Hoàng |
| [UC-100-001](../../requirements/use-cases/100-ai-recommendations/UC-100-001-view-listening-history-analysis.md) · View Listening History Analysis | 101 | NHUT-1 | Lê Công Minh Nhựt |
| [UC-100-002](../../requirements/use-cases/100-ai-recommendations/UC-100-002-receive-personalized-recommendations.md) · Receive Personalized Recommendations | 102 | NHUT-2 | Lê Công Minh Nhựt |
| [UC-100-003](../../requirements/use-cases/100-ai-recommendations/UC-100-003-discover-music-by-mood-and-context.md) · Discover Music by Mood and Context | 103 | NHUT-1 | Lê Công Minh Nhựt |
| [UC-110-001](../../requirements/use-cases/110-admin-functions/UC-110-001-view-and-search-users.md) · View and Search Platform Users | 111 | HOANG-2 | Thái Hoàng |
| [UC-110-002](../../requirements/use-cases/110-admin-functions/UC-110-002-ban-user-account.md) · Ban User Account | 111 | HOANG-2 | Thái Hoàng |
| [UC-110-003](../../requirements/use-cases/110-admin-functions/UC-110-003-unban-user-account.md) · Unban User Account | 111 | HOANG-2 | Thái Hoàng |
| [UC-110-004](../../requirements/use-cases/110-admin-functions/UC-110-004-manage-user-roles.md) · Manage User Roles | 111 | HOANG-4 | Thái Hoàng |
| [UC-110-005](../../requirements/use-cases/110-admin-functions/UC-110-005-moderate-platform-tracks.md) · Moderate Platform Tracks | 112 | HOANG-4 | Thái Hoàng |
| [UC-110-006](../../requirements/use-cases/110-admin-functions/UC-110-006-moderate-platform-comments.md) · Moderate Platform Comments | FR-110-006 | HOANG-4 | Thái Hoàng |
| [UC-110-007](../../requirements/use-cases/110-admin-functions/UC-110-007-view-platform-statistics.md) · View Platform Key Performance Indicators | 113 | HOANG-2 | Thái Hoàng |
| [UC-110-008](../../requirements/use-cases/110-admin-functions/UC-110-008-manage-system-and-demo-reset.md) · Manage System Availability and Demo Reset | FR-110-008 | HOANG-4 | Thái Hoàng |
| [UC-120-001](../../requirements/use-cases/120-ai-conversational-agent/UC-120-001-converse-with-ai-music-host.md) · Converse with AI Music Host | 121 | NHUT-2 | Lê Công Minh Nhựt |
| [UC-120-002](../../requirements/use-cases/120-ai-conversational-agent/UC-120-002-interpret-music-intent-via-chat.md) · Interpret Music Intent via Chat | 122 | NHUT-3 | Lê Công Minh Nhựt |
| [UC-120-003](../../requirements/use-cases/120-ai-conversational-agent/UC-120-003-execute-music-actions-via-conversational-agent.md) · Execute Music Actions via Conversational Agent | 123 | NHUT-3 | Lê Công Minh Nhựt |
| [UC-120-004](../../requirements/use-cases/120-ai-conversational-agent/UC-120-004-clear-conversation-history.md) · Clear Conversation History | 121 | NHUT-1 | Lê Công Minh Nhựt |
