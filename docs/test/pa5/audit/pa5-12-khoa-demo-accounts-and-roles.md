# PA5-12: Demo Account and Role Preparation

**Performed by:** Mai Đăng Khoa (TV2)<br>
**Reviewed by:** Thái Hoàng (pending review)<br>
**Edited by:** Mai Đăng Khoa

| Metadata | Value |
| --- | --- |
| **Task ID** | `PA5-12` · Milestone `M1` · Priority `P0` |
| **Rubric / Deliverables** | `A1`, `B3` (`D-32`, `D-33`) |
| **Baseline** | `docs/pa5-11` at `41d527a80e1b87046c81ae96948635e023b09166` (open PR #142) |
| **Dependencies** | `PA5-06` (`docs/test/pa5/audit/pa5-06-khoa-retest-inventory.md`); `PA5-11` (`docs/test/pa5/database/pa5-11-migration-and-catalog.md`) |
| **Date** | 2026-12-29 (UTC+7) |
| **Execution state** | Fixture identities and role mapping prepared; provider-backed login and two-session checks remain blocked pending approved staging accounts/configuration. |

---

## 1. Purpose and Safety Boundary

This handoff defines isolated demo personas for authentication, playlist collaboration, artist and admin views, and lockout/recovery checks. It uses the synthetic PA5-11 catalog in a disposable local PostgreSQL/PGlite database. The seed file explicitly prohibits use on shared Supabase without team approval.

The seed creates identity rows, not usable login accounts: all rows use `has_local_password = false`, and the seed provides no password hashes, Firebase identities, sessions, or credentials. A role row or a passing database readback therefore does **not** prove that sign-in, OAuth, session isolation, or QA-26 passed. No staging access, approved credential handoff, or execution evidence for those checks was available in this checkout.

Do not add passwords, tokens, cookies, service keys, real email addresses, or provider exports to Git or test evidence. Use only the approved private credential channel for disposable staging identities. Do not reset or seed shared Supabase or Cloudinary.

## 2. Persona and Role Matrix

| Alias | Application role | Intended use | Isolation / expected access | Current fixture status |
| --- | --- | --- | --- | --- |
| `pa5-listener-a` | `user` (Listener A) | Playlist owner, saved album and listener A in two-session checks | Separate browser profile and session; owns private playlist `9400002` and shared playlist `9400003` | Seed identity present; no login credential/session |
| `pa5-listener-b` | `user` (Listener B) | Collaborator and independent readback/control account | Separate browser profile and session; collaborator on `9400003`; does not own A's saved album | Seed identity present; no login credential/session |
| `pa5-artist-public` | `artist` | Public artist profile / Studio role checks | Linked to public artist `9100001` | Seed identity present; no login credential/session |
| `pa5-admin-demo` | `admin` | Admin role and official playlist `9400001` checks | Dedicated profile; never reuse a Listener or Artist session | Seed identity present; no login credential/session |
| `pa5-lockout-demo` | `user` | Failed-login threshold and recovery | Dedicated disposable identity; separate from A/B and all provider identities | Seed identity present; no login credential/session |
| `pa5-artist-hidden` | `artist` | Negative control for hidden artist visibility | Use only in disposable fixture checks | Seed identity present; no login credential/session |
| `pa5-banned-demo` | `artist`, banned | Negative control for banned account/profile visibility | Use only in disposable fixture checks; do not use as an interactive demo persona | Seed identity present; `is_banned = true` |
| `guest` | unauthenticated | Public and anonymous access checks | Fresh private browser context with no session | No account is created |

The seed uses synthetic `@fixture.invalid` addresses. Preserve `id = user_id` for all fixture users because the schema contains foreign keys to both columns. IDs and fixture rows are documented in [PA5-11](../database/pa5-11-migration-and-catalog.md#51-test-persona-aliases).

## 3. Provisioning and Browser Profile Procedure

### Disposable local fixture

1. Start a fresh disposable PGlite/PostgreSQL database and apply the canonical 41-migration order described in PA5-11.
2. Apply `src/database/seeds/pa5/pa5-catalog-seed.sql` only to that disposable database. Keep the database isolated from shared Supabase.
3. Read back `users.id`, `users.user_id`, `users.role`, `users.is_banned`, and relevant ownership/collaboration rows. Confirm the role matrix above, `id = user_id`, A/B separation, and the banned negative control.
4. Do not treat these rows as sign-in-ready accounts. For browser authentication checks, use separately provisioned staging identities or the exact isolated session fixtures required by the test. Do not invent credentials or insert ad hoc password hashes.

### Approved staging identities

1. The staging owner creates or approves separate Listener A, Listener B, Artist, Admin, and lockout identities in the dedicated staging projects. Use a distinct identity for each role and keep the lockout identity disposable.
2. The owner records only a sanitized alias-to-role mapping, staging project identifier, provisioning date, and whether the provider/configuration is available. Credentials stay in the approved private channel or GitHub environment secrets.
3. For A/B, open two independent browser profiles (or isolated contexts), sign in separately, and read back `/api/v1/auth/me` in each. Confirm the returned user IDs and roles differ and that neither profile can see the other's private library/history.
4. Check A inviting B, B accepting and editing, A reading back the persisted order, and A revoking B. Recheck B's denied write after revocation. Use only disposable test-owned rows and clean them up according to the staging owner's procedure.
5. Use the separate lockout account for threshold/recovery checks. Confirm an unrelated Listener account remains unaffected. Record responses and state transitions with secrets, cookies, tokens, and identifying provider data redacted.
6. Record each check as `Pass`, `Fail`, `Blocked`, or `Not run`; a skipped automation case is `Not run`, not `Pass`.

## 4. Verification and Evidence Ledger

| Check | Expected evidence | Result |
| --- | --- | --- |
| Seed persona/role definitions | Source review of `pa5-catalog-seed.sql`; aliases, roles, `id = user_id`, and banned negative control | **Prepared in fixture source**; no authentication claim |
| Listener A/B identity isolation | Two distinct staging sessions and sanitized `/auth/me` readbacks | **Blocked** — approved staging identities/configuration not available |
| Playlist invite, edit, readback, and revoke | QA-26 or equivalent run output plus persisted order before/after revoke | **Not run** — requires two matching sessions and disposable API/database |
| Artist and Admin role access | Sanitized `/auth/me` plus role-appropriate allowed/denied checks | **Blocked** — provider-backed staging identities/configuration not available |
| Lockout and recovery isolation | Dedicated identity run and unrelated-account follow-up read | **Blocked** — no dedicated staging identity/credential handoff available |
| Guest access | Fresh unauthenticated browser context and endpoint/UI outcome | **Not run** — no browser run recorded for PA5-12 |
| Staging smoke workflow | Successful workflow dispatch against dedicated staging environment | **Not run** — staging GitHub environment configuration is not available in this checkout |

The existing staging smoke workflow checks one configured AuraTune identity and a public artist; it does not provision or validate the complete PA5-12 role matrix or two independent playlist sessions. QA-26 uses its own loopback API, seeded users `qa-owner`/`qa-member`, and matching session tokens; those identities are distinct from the PA5-11 aliases. See [CI integration requirements](../../ci-integration.md) and [the QA-26 skip gate](../../../../src/frontend/e2e/qa-regressions.spec.js#L779-L821).

## 5. Handoff

| Recipient | Handoff |
| --- | --- |
| **Thái Hoàng (reviewer / environment owner)** | Review this alias-to-role plan. If staging checks are required now, provide the approved project, disposable identities, role assignments, and private credential handoff; record no secrets in this document. Confirm cleanup ownership. |
| **Nguyễn Thanh Huy (PA5-13 / demo script)** | Use the role matrix and distinguish fixture identities from authenticated staging sessions. Keep two-account and provider-dependent cases blocked until evidence exists. |
| **Lê Công Minh Nhựt (integration)** | Keep this branch based on the open PA5-11 PR #142 so the fixture aliases and schema constraints remain available. |
| **Mai Đăng Khoa (PA5-20 / PA5-29)** | Use separate A/B profiles and the dedicated lockout identity; attach sanitized readbacks and map results to the exact case IDs when environments are available. |

### Acceptance checklist

- [x] Role aliases and intended use are mapped to the PA5-11 disposable fixture.
- [x] The fixture's non-authenticated nature and the difference between identity rows and login-ready accounts are explicit.
- [x] Two-session, lockout, guest, redaction, and cleanup procedures are recorded.
- [ ] Reviewer confirms the role plan and approved staging environment.
- [ ] Provisioned staging sessions and account-role readbacks are attached before marking account checks passed.
- [ ] QA-26 and provider-backed checks are run and linked to their case IDs.
