# Local validation — 2026-12-16

Environment: macOS, Node 26.13.0, Python 3.14, Docker PostgreSQL 17, Playwright Chromium, Supabase CLI 2.76.17 and Firebase Auth Emulator. CI uses Node 24 and Python 3.13.

## Results

| Suite | Result |
| --- | --- |
| Backend default | 428 passed, 27 opt-in tests skipped |
| PostgreSQL opt-in runner | 26 passed |
| Group 090/110 PostgreSQL integration | 1 passed |
| Frontend unit/component | 259 passed |
| Acceptance and Chromium default | 33 passed, 1 opt-in test skipped |
| Group 110 Chromium integration | 1 passed |
| Supabase REST and Firebase Auth Emulator | 5 passed |
| Standalone PostgREST catalog/lyrics | 3 passed |
| AI lyrics over PostgREST | 1 passed; closes the skip in the earlier AI suite |
| Production frontend build | Passed; bundle size warning remains |

The 27 skipped backend cases and the skipped Chromium case were run separately with their required disposable fixtures. The earlier offline AI run passed 37 tests and skipped the PostgREST case, which now passes.

## Repairs

- Semantic search acceptance tests now assert the validator's `error` contract instead of the removed `valid` field. Production callers already use `error`.
- The local integration launcher explicitly invokes the Firebase executable using `npm exec --package=... -- firebase`, including when invoked inside another npm execution environment.
- Catalog migration compares artist identifiers as text on both sides, supporting both text and bigint fixture projections without losing precision.
- Added a repeatable standalone PostgREST runner with localhost-only published API port and automatic cleanup.

## Repeat

From the repository root:

```sh
npm exec --yes --package=supabase@2.76.17 -- bash src/backend/tests/integration/services/run-local.sh
bash src/backend/tests/fixtures/runPostgrestLocal.sh
```

From `src/backend`:

```sh
npm test
node tests/fixtures/runGroup110OptIn.mjs
```

From `src/frontend`:

```sh
npm test
node --test --test-concurrency=1 e2e/*.spec.js
npm run build
```

The Group 110 PostgreSQL/browser integration additionally requires its dedicated `auratune-group110-final-local` PostgreSQL container, `setupGroup110` fixture, and catalog migration before enabling `GROUP110_BROWSER=1`.

## Scope

Tests use disposable local data and emulated authentication. They do not verify hosted production settings, real Google/Facebook provider consent, Gemini responses, real Cloudinary uploads, or Firefox/Safari behavior. No changes were applied to hosted data during this validation.
