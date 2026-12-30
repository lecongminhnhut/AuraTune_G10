# PA5-15 ? Khoa: Authentication, Playlist and Listening History Test Cases

Performed by: Mai ??ng Khoa | Reviewed by: Nguy?n Thanh Huy (pending) | Edited by: Mai ??ng Khoa

| Record | Value |
| --- | --- |
| Deliverable | PA5-15, A2/A3/A4 (D-30) |
| Scope | 32 use cases: 9 in 010, 16 in 060, 7 in 070; 10 cases per UC (320 total). |
| Case ID source | [PA5-13 case index](../case-index.csv), read from local `origin/docs/pa5-13-test-plan`; retain its IDs, wave, batch, date, reviewer and planned mode. |
| Status | Authored for review; no execution result is claimed. Reviewer approval is pending. |
| Data and credentials | Use disposable E2 accounts/fixtures. Never record passwords, tokens, cookies or provider secrets. |

## Execution notes

- Planned modes are copied from PA5-13. Record actual mode and evidence only after execution; a fixture/fallback result does not replace a live-provider result.
- Keep Listener A and B in separate browser profiles and use a dedicated lockout identity. Seed or mutate only disposable local-stack data.
- For collaboration, use QA-26 fixture identities and two isolated sessions. If either session is unavailable, record Blocked; a skipped test is Not run.
- For OAuth and Gemini, use approved provider configuration. Without it, retain the case as Blocked.
- Capture branch/SHA, migration state, fixture IDs, UTC+7 timestamp, expected/actual result, status and sanitized evidence path.

## Case sets

### UC-010-001 ? Register With Email

Source: [`docs/requirements/use-cases/010-authentication/UC-010-001-register-with-email.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-001-register-with-email.md) ? Wave 1 ? Batch `KHOA-1` ? Run date 2027-01-01 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-001-01` | Successful flow | Use the Register With Email fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live service |
| `PA5-TC-010-001-02` | Required input | Use the Register With Email fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live service |
| `PA5-TC-010-001-03` | Invalid format | Use the Register With Email fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-001-04` | Boundary value | Use the Register With Email fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-001-05` | Duplicate or linked identity | Use the Register With Email fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Live service |
| `PA5-TC-010-001-06` | Authentication failure | Use the Register With Email fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Live service |
| `PA5-TC-010-001-07` | Role and account isolation | Use the Register With Email fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Live service |
| `PA5-TC-010-001-08` | Session lifecycle | Use the Register With Email fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Live service |
| `PA5-TC-010-001-09` | Dependency unavailable | Use the Register With Email fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fixture |
| `PA5-TC-010-001-10` | Recovery and readback | Use the Register With Email fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Fallback |

### UC-010-002 ? Login With Email

Source: [`docs/requirements/use-cases/010-authentication/UC-010-002-login-with-email.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-002-login-with-email.md) ? Wave 1 ? Batch `KHOA-1` ? Run date 2027-01-01 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-002-01` | Successful flow | Use the Login With Email fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live service |
| `PA5-TC-010-002-02` | Required input | Use the Login With Email fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Fixture |
| `PA5-TC-010-002-03` | Invalid format | Use the Login With Email fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-002-04` | Boundary value | Use the Login With Email fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-002-05` | Duplicate or linked identity | Use the Login With Email fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Fixture |
| `PA5-TC-010-002-06` | Authentication failure | Use the Login With Email fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-002-07` | Role and account isolation | Use the Login With Email fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Live service |
| `PA5-TC-010-002-08` | Session lifecycle | Use the Login With Email fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Live service |
| `PA5-TC-010-002-09` | Dependency unavailable | Use the Login With Email fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Live service |
| `PA5-TC-010-002-10` | Recovery and readback | Use the Login With Email fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Fixture |

### UC-010-003 ? Recover Password

Source: [`docs/requirements/use-cases/010-authentication/UC-010-003-recover-password.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-003-recover-password.md) ? Wave 2 ? Batch `KHOA-4` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-003-01` | Successful flow | Use the Recover Password fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live provider |
| `PA5-TC-010-003-02` | Required input | Use the Recover Password fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live service |
| `PA5-TC-010-003-03` | Invalid format | Use the Recover Password fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-003-04` | Boundary value | Use the Recover Password fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Fixture |
| `PA5-TC-010-003-05` | Duplicate or linked identity | Use the Recover Password fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Fixture |
| `PA5-TC-010-003-06` | Authentication failure | Use the Recover Password fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-003-07` | Role and account isolation | Use the Recover Password fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Fixture |
| `PA5-TC-010-003-08` | Session lifecycle | Use the Recover Password fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Live service |
| `PA5-TC-010-003-09` | Dependency unavailable | Use the Recover Password fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Live service |
| `PA5-TC-010-003-10` | Recovery and readback | Use the Recover Password fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Fallback |

### UC-010-004 ? Login With Google

Source: [`docs/requirements/use-cases/010-authentication/UC-010-004-login-with-google.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-004-login-with-google.md) ? Wave 2 ? Batch `KHOA-4` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-004-01` | Successful flow | Use the Login With Google fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live provider |
| `PA5-TC-010-004-02` | Required input | Use the Login With Google fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live provider |
| `PA5-TC-010-004-03` | Invalid format | Use the Login With Google fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live provider |
| `PA5-TC-010-004-04` | Boundary value | Use the Login With Google fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live provider |
| `PA5-TC-010-004-05` | Duplicate or linked identity | Use the Login With Google fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Fixture |
| `PA5-TC-010-004-06` | Authentication failure | Use the Login With Google fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-004-07` | Role and account isolation | Use the Login With Google fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Fixture |
| `PA5-TC-010-004-08` | Session lifecycle | Use the Login With Google fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Fixture |
| `PA5-TC-010-004-09` | Dependency unavailable | Use the Login With Google fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fallback |
| `PA5-TC-010-004-10` | Recovery and readback | Use the Login With Google fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live provider |

### UC-010-005 ? Login With Facebook

Source: [`docs/requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-005-login-with-facebook.md) ? Wave 2 ? Batch `KHOA-4` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-005-01` | Successful flow | Use the Login With Facebook fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live provider |
| `PA5-TC-010-005-02` | Required input | Use the Login With Facebook fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live provider |
| `PA5-TC-010-005-03` | Invalid format | Use the Login With Facebook fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live provider |
| `PA5-TC-010-005-04` | Boundary value | Use the Login With Facebook fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live provider |
| `PA5-TC-010-005-05` | Duplicate or linked identity | Use the Login With Facebook fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Fixture |
| `PA5-TC-010-005-06` | Authentication failure | Use the Login With Facebook fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-005-07` | Role and account isolation | Use the Login With Facebook fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Fixture |
| `PA5-TC-010-005-08` | Session lifecycle | Use the Login With Facebook fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Fallback |
| `PA5-TC-010-005-09` | Dependency unavailable | Use the Login With Facebook fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fixture |
| `PA5-TC-010-005-10` | Recovery and readback | Use the Login With Facebook fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live provider |

### UC-010-006 ? Logout

Source: [`docs/requirements/use-cases/010-authentication/UC-010-006-logout.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-006-logout.md) ? Wave 1 ? Batch `KHOA-1` ? Run date 2027-01-01 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-006-01` | Successful flow | Use the Logout fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live service |
| `PA5-TC-010-006-02` | Required input | Use the Logout fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live service |
| `PA5-TC-010-006-03` | Invalid format | Use the Logout fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-006-04` | Boundary value | Use the Logout fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-006-05` | Duplicate or linked identity | Use the Logout fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Live service |
| `PA5-TC-010-006-06` | Authentication failure | Use the Logout fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Live service |
| `PA5-TC-010-006-07` | Role and account isolation | Use the Logout fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Fixture |
| `PA5-TC-010-006-08` | Session lifecycle | Use the Logout fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Fallback |
| `PA5-TC-010-006-09` | Dependency unavailable | Use the Logout fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Live service |
| `PA5-TC-010-006-10` | Recovery and readback | Use the Logout fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live service |

### UC-010-007 ? View Active Sessions

Source: [`docs/requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-007-view-active-sessions.md) ? Wave 1 ? Batch `KHOA-1` ? Run date 2027-01-01 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-007-01` | Successful flow | Use the View Active Sessions fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live service |
| `PA5-TC-010-007-02` | Required input | Use the View Active Sessions fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live service |
| `PA5-TC-010-007-03` | Invalid format | Use the View Active Sessions fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-007-04` | Boundary value | Use the View Active Sessions fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-007-05` | Duplicate or linked identity | Use the View Active Sessions fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Live service |
| `PA5-TC-010-007-06` | Authentication failure | Use the View Active Sessions fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-007-07` | Role and account isolation | Use the View Active Sessions fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Live service |
| `PA5-TC-010-007-08` | Session lifecycle | Use the View Active Sessions fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Live service |
| `PA5-TC-010-007-09` | Dependency unavailable | Use the View Active Sessions fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fallback |
| `PA5-TC-010-007-10` | Recovery and readback | Use the View Active Sessions fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live service |

### UC-010-008 ? Logout All Devices

Source: [`docs/requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-008-logout-all-devices.md) ? Wave 1 ? Batch `KHOA-1` ? Run date 2027-01-01 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-008-01` | Successful flow | Use the Logout All Devices fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live service |
| `PA5-TC-010-008-02` | Required input | Use the Logout All Devices fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live service |
| `PA5-TC-010-008-03` | Invalid format | Use the Logout All Devices fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-008-04` | Boundary value | Use the Logout All Devices fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-008-05` | Duplicate or linked identity | Use the Logout All Devices fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Live service |
| `PA5-TC-010-008-06` | Authentication failure | Use the Logout All Devices fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Live service |
| `PA5-TC-010-008-07` | Role and account isolation | Use the Logout All Devices fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Fixture |
| `PA5-TC-010-008-08` | Session lifecycle | Use the Logout All Devices fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Fixture |
| `PA5-TC-010-008-09` | Dependency unavailable | Use the Logout All Devices fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fallback |
| `PA5-TC-010-008-10` | Recovery and readback | Use the Logout All Devices fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live service |

### UC-010-009 ? Unlink Oauth Provider

Source: [`docs/requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md`](../../../../docs/requirements/use-cases/010-authentication/UC-010-009-unlink-oauth-provider.md) ? Wave 2 ? Batch `KHOA-4` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-010-009-01` | Successful flow | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use a new valid identity and complete the primary flow. | The requested identity or session is created and the user reaches the specified destination. | Live provider |
| `PA5-TC-010-009-02` | Required input | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Submit with one required field empty, then complete it. | The missing field is identified; no account/session is created before valid submission. | Live provider |
| `PA5-TC-010-009-03` | Invalid format | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Submit a malformed email or provider payload. | Validation explains the invalid value and no partial state is persisted. | Live service |
| `PA5-TC-010-009-04` | Boundary value | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use documented minimum/maximum values and one value outside each limit. | In-range values are accepted; out-of-range values are rejected before mutation. | Live service |
| `PA5-TC-010-009-05` | Duplicate or linked identity | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Repeat the operation for an existing account or provider link. Keep identities disposable and redact auth artifacts. | The documented duplicate behavior is followed without creating a second identity/link. | Live service |
| `PA5-TC-010-009-06` | Authentication failure | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Use an incorrect credential or denied provider response. Keep identities disposable and redact auth artifacts. | Access is refused safely; protected data and session state remain unchanged. | Fixture |
| `PA5-TC-010-009-07` | Role and account isolation | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Repeat as another account or visitor. Keep identities disposable and redact auth artifacts. | Only the authorized account can view or change its authentication state. | Live provider |
| `PA5-TC-010-009-08` | Session lifecycle | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Reload, use a second session, then revoke or expire the target session. Keep identities disposable and redact auth artifacts. | Status matches each transition and revoked access cannot be reused. | Live service |
| `PA5-TC-010-009-09` | Dependency unavailable | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Make the email/OAuth/session dependency unavailable. Keep identities disposable and redact auth artifacts. | A recoverable error appears; no false success or incomplete credential/session record is created. | Fallback |
| `PA5-TC-010-009-10` | Recovery and readback | Use the Unlink Oauth Provider fixture and perform the UC primary action. Variation: Restore the dependency, retry, then reload or query authorized session state. Keep identities disposable and redact auth artifacts. | Retry succeeds once and persisted state matches without exposing secrets. | Live provider |

### UC-060-001 ? View Playlists In Library

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-001-view-playlists-in-library.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-001-01` | Successful flow | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-001-02` | Empty or missing target | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-001-03` | Field and collection boundaries | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-001-04` | Duplicate and idempotency | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-001-05` | Permission boundary | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-001-06` | Concurrent revision | Use the View Playlists In Library fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-001-07` | Unavailable item | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-001-08` | Persisted readback | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-001-09` | Dependency failure and retry | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-001-10` | Cross-account privacy | Use the View Playlists In Library fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-002 ? Create Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-002-create-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-002-01` | Successful flow | Use the Create Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-002-02` | Empty or missing target | Use the Create Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-002-03` | Field and collection boundaries | Use the Create Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-002-04` | Duplicate and idempotency | Use the Create Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-002-05` | Permission boundary | Use the Create Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-002-06` | Concurrent revision | Use the Create Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-002-07` | Unavailable item | Use the Create Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-002-08` | Persisted readback | Use the Create Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-002-09` | Dependency failure and retry | Use the Create Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-002-10` | Cross-account privacy | Use the Create Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-003 ? View Playlist Details

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-003-view-playlist-details.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-003-01` | Successful flow | Use the View Playlist Details fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-003-02` | Empty or missing target | Use the View Playlist Details fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-003-03` | Field and collection boundaries | Use the View Playlist Details fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-003-04` | Duplicate and idempotency | Use the View Playlist Details fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-003-05` | Permission boundary | Use the View Playlist Details fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-003-06` | Concurrent revision | Use the View Playlist Details fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Fixture |
| `PA5-TC-060-003-07` | Unavailable item | Use the View Playlist Details fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-003-08` | Persisted readback | Use the View Playlist Details fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-003-09` | Dependency failure and retry | Use the View Playlist Details fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-003-10` | Cross-account privacy | Use the View Playlist Details fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-004 ? Edit Playlist Metadata

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-004-edit-playlist-metadata.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-004-01` | Successful flow | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-004-02` | Empty or missing target | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-004-03` | Field and collection boundaries | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-004-04` | Duplicate and idempotency | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-004-05` | Permission boundary | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-004-06` | Concurrent revision | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-004-07` | Unavailable item | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-004-08` | Persisted readback | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-004-09` | Dependency failure and retry | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-004-10` | Cross-account privacy | Use the Edit Playlist Metadata fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-005 ? Delete Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-005-delete-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-005-01` | Successful flow | Use the Delete Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-005-02` | Empty or missing target | Use the Delete Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-005-03` | Field and collection boundaries | Use the Delete Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-005-04` | Duplicate and idempotency | Use the Delete Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-005-05` | Permission boundary | Use the Delete Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-005-06` | Concurrent revision | Use the Delete Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-005-07` | Unavailable item | Use the Delete Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-005-08` | Persisted readback | Use the Delete Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-005-09` | Dependency failure and retry | Use the Delete Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-005-10` | Cross-account privacy | Use the Delete Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-006 ? Bookmark Public Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-006-bookmark-public-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-006-01` | Successful flow | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-006-02` | Empty or missing target | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-006-03` | Field and collection boundaries | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-006-04` | Duplicate and idempotency | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-006-05` | Permission boundary | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-006-06` | Concurrent revision | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Fixture |
| `PA5-TC-060-006-07` | Unavailable item | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-006-08` | Persisted readback | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-006-09` | Dependency failure and retry | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-006-10` | Cross-account privacy | Use the Bookmark Public Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-007 ? Add Songs To Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-007-add-songs-to-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-007-01` | Successful flow | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-007-02` | Empty or missing target | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-007-03` | Field and collection boundaries | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-007-04` | Duplicate and idempotency | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-007-05` | Permission boundary | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-007-06` | Concurrent revision | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-007-07` | Unavailable item | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-007-08` | Persisted readback | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-007-09` | Dependency failure and retry | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-007-10` | Cross-account privacy | Use the Add Songs To Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-008 ? Remove Song From Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-008-remove-song-from-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-008-01` | Successful flow | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-008-02` | Empty or missing target | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-008-03` | Field and collection boundaries | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-008-04` | Duplicate and idempotency | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-008-05` | Permission boundary | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-008-06` | Concurrent revision | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Fixture |
| `PA5-TC-060-008-07` | Unavailable item | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-008-08` | Persisted readback | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-008-09` | Dependency failure and retry | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-008-10` | Cross-account privacy | Use the Remove Song From Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-009 ? Reorder Songs In Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-009-reorder-songs-in-playlist.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-009-01` | Successful flow | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-009-02` | Empty or missing target | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-009-03` | Field and collection boundaries | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-009-04` | Duplicate and idempotency | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-009-05` | Permission boundary | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-009-06` | Concurrent revision | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Fixture |
| `PA5-TC-060-009-07` | Unavailable item | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-009-08` | Persisted readback | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-009-09` | Dependency failure and retry | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-009-10` | Cross-account privacy | Use the Reorder Songs In Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-010 ? Toggle Like Song

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-010-toggle-like-song.md) ? Wave 1 ? Batch `KHOA-2` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-010-01` | Successful flow | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-010-02` | Empty or missing target | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-010-03` | Field and collection boundaries | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-010-04` | Duplicate and idempotency | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-010-05` | Permission boundary | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-010-06` | Concurrent revision | Use the Toggle Like Song fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-010-07` | Unavailable item | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-010-08` | Persisted readback | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-010-09` | Dependency failure and retry | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-010-10` | Cross-account privacy | Use the Toggle Like Song fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-011 ? Enable Collaboration On Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-011-enable-collaboration-on-playlist.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-011-01` | Successful flow | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-011-02` | Empty or missing target | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-011-03` | Field and collection boundaries | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-011-04` | Duplicate and idempotency | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-011-05` | Permission boundary | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-011-06` | Concurrent revision | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-011-07` | Unavailable item | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-011-08` | Persisted readback | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-011-09` | Dependency failure and retry | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-011-10` | Cross-account privacy | Use the Enable Collaboration On Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-012 ? Invite Collaborators

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-012-invite-collaborators.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-012-01` | Successful flow | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-012-02` | Empty or missing target | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-012-03` | Field and collection boundaries | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-012-04` | Duplicate and idempotency | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-012-05` | Permission boundary | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-012-06` | Concurrent revision | Use the Invite Collaborators fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-012-07` | Unavailable item | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-012-08` | Persisted readback | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-012-09` | Dependency failure and retry | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-012-10` | Cross-account privacy | Use the Invite Collaborators fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-013 ? Manage Collaborators

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-013-manage-collaborators.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-013-01` | Successful flow | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-013-02` | Empty or missing target | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-013-03` | Field and collection boundaries | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-013-04` | Duplicate and idempotency | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-013-05` | Permission boundary | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-013-06` | Concurrent revision | Use the Manage Collaborators fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-013-07` | Unavailable item | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-013-08` | Persisted readback | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Fixture |
| `PA5-TC-060-013-09` | Dependency failure and retry | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Live service |
| `PA5-TC-060-013-10` | Cross-account privacy | Use the Manage Collaborators fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-014 ? View Collaborative Playlist Details

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-014-view-collaborative-playlist-details.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-014-01` | Successful flow | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-014-02` | Empty or missing target | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-014-03` | Field and collection boundaries | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-014-04` | Duplicate and idempotency | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-014-05` | Permission boundary | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. Use separate owner/editor sessions A and B. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-014-06` | Concurrent revision | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. Use separate owner/editor sessions A and B. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-014-07` | Unavailable item | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-014-08` | Persisted readback | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-014-09` | Dependency failure and retry | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-014-10` | Cross-account privacy | Use the View Collaborative Playlist Details fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. Use separate owner/editor sessions A and B. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-015 ? Play Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-015-play-playlist.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-015-01` | Successful flow | Use the Play Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live service |
| `PA5-TC-060-015-02` | Empty or missing target | Use the Play Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live service |
| `PA5-TC-060-015-03` | Field and collection boundaries | Use the Play Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Live service |
| `PA5-TC-060-015-04` | Duplicate and idempotency | Use the Play Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Live service |
| `PA5-TC-060-015-05` | Permission boundary | Use the Play Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-015-06` | Concurrent revision | Use the Play Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Live service |
| `PA5-TC-060-015-07` | Unavailable item | Use the Play Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Live service |
| `PA5-TC-060-015-08` | Persisted readback | Use the Play Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live service |
| `PA5-TC-060-015-09` | Dependency failure and retry | Use the Play Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-015-10` | Cross-account privacy | Use the Play Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-060-016 ? Generate Ai Playlist

Source: [`docs/requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md`](../../../../docs/requirements/use-cases/060-playlist-management/UC-060-016-generate-ai-playlist.md) ? Wave 2 ? Batch `KHOA-5` ? Run date 2027-01-05 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-060-016-01` | Successful flow | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Use the required listener, playlist and playable catalog fixture; perform the UC action. | The requested playlist state or proposal is shown and the operation completes once. | Live Gemini |
| `PA5-TC-060-016-02` | Empty or missing target | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Use an empty library/list/playlist or a missing target. | A clear empty/not-found state appears; no unrelated playlist changes. | Live Gemini |
| `PA5-TC-060-016-03` | Field and collection boundaries | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Exercise documented text, track-count or collection boundaries. | Values inside bounds are accepted; values outside are handled as specified. | Fixture |
| `PA5-TC-060-016-04` | Duplicate and idempotency | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Submit the same create/add/bookmark/invite/save action twice. | No unintended duplicate appears; repeat behavior follows the specification. | Fixture |
| `PA5-TC-060-016-05` | Permission boundary | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Attempt as owner, collaborator/editor, unrelated listener and visitor as applicable. | Only authorized roles can mutate; denied attempts leave state unchanged. | Live service |
| `PA5-TC-060-016-06` | Concurrent revision | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: A and B open one revision; A saves, then B submits a stale change. | Conflict is explicit; reload shows committed content/order with no silent overwrite. | Fixture |
| `PA5-TC-060-016-07` | Unavailable item | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Include hidden, deleted, restricted or non-playable catalog items. | Unavailable items are omitted/rejected as specified; playable order/counts remain correct. | Fixture |
| `PA5-TC-060-016-08` | Persisted readback | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Complete the mutation, reload, then read the playlist via UI/API. | Metadata, visibility, membership, tracks, order and derived counts match committed state. | Live Gemini |
| `PA5-TC-060-016-09` | Dependency failure and retry | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Cause the relevant API/provider to fail, restore it, then retry. | Failure is visible without false success; retry does not duplicate or corrupt data. | Fixture |
| `PA5-TC-060-016-10` | Cross-account privacy | Use the Generate Ai Playlist fixture and perform the UC primary action. Variation: Read or mutate the resource from a separate account. | Private data stays private; public reads and member-only edits follow policy. | Fallback |

### UC-070-001 ? Record Track Play Event

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-001-record-track-play-event.md) ? Wave 1 ? Batch `KHOA-3` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-001-01` | Qualifying event or normal range | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-001-02` | Below threshold or empty data | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-001-03` | Boundary and time window | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-001-04` | Ordering and pagination | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Fixture |
| `PA5-TC-070-001-05` | Owner isolation | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-001-06` | Removal or clear confirmation | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Live service |
| `PA5-TC-070-001-07` | Retention and expiry | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Live service |
| `PA5-TC-070-001-08` | Analytics aggregation | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Fixture |
| `PA5-TC-070-001-09` | Persistence and downstream exclusion | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Fallback |
| `PA5-TC-070-001-10` | Replay, retry and service error | Use the Record Track Play Event fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Live service |

### UC-070-002 ? View Listening History

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-002-view-listening-history.md) ? Wave 1 ? Batch `KHOA-3` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-002-01` | Qualifying event or normal range | Use the View Listening History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-002-02` | Below threshold or empty data | Use the View Listening History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-002-03` | Boundary and time window | Use the View Listening History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-002-04` | Ordering and pagination | Use the View Listening History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Live service |
| `PA5-TC-070-002-05` | Owner isolation | Use the View Listening History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-002-06` | Removal or clear confirmation | Use the View Listening History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Live service |
| `PA5-TC-070-002-07` | Retention and expiry | Use the View Listening History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Fixture |
| `PA5-TC-070-002-08` | Analytics aggregation | Use the View Listening History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Fixture |
| `PA5-TC-070-002-09` | Persistence and downstream exclusion | Use the View Listening History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Live service |
| `PA5-TC-070-002-10` | Replay, retry and service error | Use the View Listening History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

### UC-070-003 ? Delete History Record

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-003-delete-history-record.md) ? Wave 2 ? Batch `KHOA-6` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-003-01` | Qualifying event or normal range | Use the Delete History Record fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-003-02` | Below threshold or empty data | Use the Delete History Record fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-003-03` | Boundary and time window | Use the Delete History Record fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-003-04` | Ordering and pagination | Use the Delete History Record fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Live service |
| `PA5-TC-070-003-05` | Owner isolation | Use the Delete History Record fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-003-06` | Removal or clear confirmation | Use the Delete History Record fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Live service |
| `PA5-TC-070-003-07` | Retention and expiry | Use the Delete History Record fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Fixture |
| `PA5-TC-070-003-08` | Analytics aggregation | Use the Delete History Record fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Fixture |
| `PA5-TC-070-003-09` | Persistence and downstream exclusion | Use the Delete History Record fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Live service |
| `PA5-TC-070-003-10` | Replay, retry and service error | Use the Delete History Record fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

### UC-070-004 ? Purge Entire History

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-004-purge-entire-history.md) ? Wave 2 ? Batch `KHOA-6` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-004-01` | Qualifying event or normal range | Use the Purge Entire History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-004-02` | Below threshold or empty data | Use the Purge Entire History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-004-03` | Boundary and time window | Use the Purge Entire History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-004-04` | Ordering and pagination | Use the Purge Entire History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Live service |
| `PA5-TC-070-004-05` | Owner isolation | Use the Purge Entire History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-004-06` | Removal or clear confirmation | Use the Purge Entire History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Live service |
| `PA5-TC-070-004-07` | Retention and expiry | Use the Purge Entire History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Live service |
| `PA5-TC-070-004-08` | Analytics aggregation | Use the Purge Entire History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Fixture |
| `PA5-TC-070-004-09` | Persistence and downstream exclusion | Use the Purge Entire History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Fixture |
| `PA5-TC-070-004-10` | Replay, retry and service error | Use the Purge Entire History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

### UC-070-005 ? View Duration Analytics

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-005-view-duration-analytics.md) ? Wave 1 ? Batch `KHOA-3` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-005-01` | Qualifying event or normal range | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-005-02` | Below threshold or empty data | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-005-03` | Boundary and time window | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-005-04` | Ordering and pagination | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Fixture |
| `PA5-TC-070-005-05` | Owner isolation | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-005-06` | Removal or clear confirmation | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Live service |
| `PA5-TC-070-005-07` | Retention and expiry | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Live service |
| `PA5-TC-070-005-08` | Analytics aggregation | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Live service |
| `PA5-TC-070-005-09` | Persistence and downstream exclusion | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Fixture |
| `PA5-TC-070-005-10` | Replay, retry and service error | Use the View Duration Analytics fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

### UC-070-006 ? View Top Artists And Genres

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-006-view-top-artists-and-genres.md) ? Wave 1 ? Batch `KHOA-3` ? Run date 2027-01-02 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-006-01` | Qualifying event or normal range | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Live service |
| `PA5-TC-070-006-02` | Below threshold or empty data | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Live service |
| `PA5-TC-070-006-03` | Boundary and time window | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Live service |
| `PA5-TC-070-006-04` | Ordering and pagination | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Live service |
| `PA5-TC-070-006-05` | Owner isolation | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Live service |
| `PA5-TC-070-006-06` | Removal or clear confirmation | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Fixture |
| `PA5-TC-070-006-07` | Retention and expiry | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Fixture |
| `PA5-TC-070-006-08` | Analytics aggregation | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Live service |
| `PA5-TC-070-006-09` | Persistence and downstream exclusion | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Live service |
| `PA5-TC-070-006-10` | Replay, retry and service error | Use the View Top Artists And Genres fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

### UC-070-007 ? Purge Expired History

Source: [`docs/requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md`](../../../../docs/requirements/use-cases/070-listening-history/UC-070-007-purge-expired-history.md) ? Wave 2 ? Batch `KHOA-6` ? Run date 2027-01-04 ? Reviewer: Nguyễn Thanh Huy.

| Case ID | Focus | Setup and steps | Expected result | Planned mode |
| --- | --- | --- | --- | --- |
| `PA5-TC-070-007-01` | Qualifying event or normal range | Use the Purge Expired History fixture and perform the UC primary action. Variation: Create the qualifying event or request the normal history/analytics range. | Only qualifying data is returned/recorded with correct user, item and time. | Fixture |
| `PA5-TC-070-007-02` | Below threshold or empty data | Use the Purge Expired History fixture and perform the UC primary action. Variation: Use a below-threshold play or no qualifying rows. | Ineligible data is not counted; the documented empty state has no fabricated totals. | Fixture |
| `PA5-TC-070-007-03` | Boundary and time window | Use the Purge Expired History fixture and perform the UC primary action. Variation: Use values at, below and above the threshold or date boundary. Compare UI/API readback using test-owned rows only. | Inclusion follows the specified cutoff/timezone with no adjacent-day drift. | Fixture |
| `PA5-TC-070-007-04` | Ordering and pagination | Use the Purge Expired History fixture and perform the UC primary action. Variation: Create tied timestamps and enough rows for multiple pages; navigate pages. Compare UI/API readback using test-owned rows only. | Newest-first order stays stable without duplicate or skipped rows. | Fixture |
| `PA5-TC-070-007-05` | Owner isolation | Use the Purge Expired History fixture and perform the UC primary action. Variation: Request data as owner, another listener and visitor. | Only the authenticated owner receives private data; denied requests reveal no rows. | Fixture |
| `PA5-TC-070-007-06` | Removal or clear confirmation | Use the Purge Expired History fixture and perform the UC primary action. Variation: Cancel first, then confirm the delete/clear action. Compare UI/API readback using test-owned rows only. | Cancel preserves rows; confirmation removes only the specified scope and readback agrees. | Fixture |
| `PA5-TC-070-007-07` | Retention and expiry | Use the Purge Expired History fixture and perform the UC primary action. Variation: Place records on each side of retention cutoff and run purge. Compare UI/API readback using test-owned rows only. | Expired records are removed, retained records stay, and rerun is safe. | Fixture |
| `PA5-TC-070-007-08` | Analytics aggregation | Use the Purge Expired History fixture and perform the UC primary action. Variation: Compare totals/ranks to a controlled ledger with deleted/short events. Compare UI/API readback using test-owned rows only. | Windows, ranking, ties and exclusions match the qualifying ledger. | Fixture |
| `PA5-TC-070-007-09` | Persistence and downstream exclusion | Use the Purge Expired History fixture and perform the UC primary action. Variation: Reload/query statistics after delete or purge. Compare UI/API readback using test-owned rows only. | Removed records do not reappear or contribute to statistics/recommendation inputs. | Fixture |
| `PA5-TC-070-007-10` | Replay, retry and service error | Use the Purge Expired History fixture and perform the UC primary action. Variation: Repeat event/request or force transient failure, then retry. | Handling is idempotent where specified; retry leaves consistent readback. | Fallback |

## Spec Kit case reconciliation

| Group | UC coverage | Reconciliation |
| --- | --- | --- |
| 010 Authentication | UC-010-001?009 (90 cases) | Use linked UC specs and Spec Kit quickstarts/tests as baseline. Added account/role isolation, provider outage, session revocation, retry and sanitized readback checks. |
| 060 Playlists | UC-060-001?016 (160 cases) | Use 061?065 specs, quickstarts and assertions. Added permission, two-session revision, unavailable-track, Gemini/fallback and readback checks; skipped QA-26 is not Pass. |
| 070 Listening History | UC-070-001?007 (70 cases) | Use 071?073 specs and quickstarts. Added threshold, retention, owner isolation, pagination and downstream-statistics exclusion; compare aggregates to controlled ledger. |

Each case has a distinct ID and focus. Change expected results only when linked specifications or an approved PA5 decision support the change; record the source and reviewer decision before execution.

## Review ledger

| UC set | Decision | Reviewer | Date (UTC+7) | Follow-up |
| --- | --- | --- | --- | --- |
| UC-010-001?009 | Pending | Nguy?n Thanh Huy | ? | ? |
| UC-060-001?016 | Pending | Nguy?n Thanh Huy | ? | Confirm two-session and Gemini cases against approved environment. |
| UC-070-001?007 | Pending | Nguy?n Thanh Huy | ? | Confirm retention schedule and analytics cutoff fixtures. |

## Evidence references

- [PA5-06 retest inventory](../audit/pa5-06-khoa-retest-inventory.md) ? open/partial scenarios and prerequisites.
- [PA5-12 account and role matrix](../audit/pa5-12-khoa-demo-accounts-and-roles.md) ? disposable personas and privacy requirements.
- [PA5-13 test plan](../test-plan.md) ? environments, batches, modes and execution records; verify the dependency PR?s merged revision before final approval.
- [QA-26 two-session regression](../../../../src/frontend/e2e/qa-regressions.spec.js) and [disposable playlist fixture](../../../../src/backend/tests/fixtures/qa-playlist.sql).
- [010 inventory](../../../requirements/use-cases/010-authentication/use-case-inventory.md), [060 inventory](../../../requirements/use-cases/060-playlist-management/use-case-inventory.md), [070 inventory](../../../requirements/use-cases/070-listening-history/use-case-inventory.md).
