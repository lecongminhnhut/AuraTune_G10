# Feature 093 mutation API proposal

**PROPOSED — requires 090/040/110 and shared API review.** Existing [read OpenAPI](../contracts/artist-track-management-api.json) and `/studio/me`, `/studio/me/tracks`, `/studio/me/stats` remain unchanged. The current song router implements GET only; shared contract lists Artist/Admin writes, but Artist Studio and Admin authorization must remain separate. All proposed JSON uses `{success,message,data,error}`; current Studio error details are strings, whereas shared documentation also shows field objects: standardize only after shared review. Examples below use strings. IDs are decimal strings and private responses use `Cache-Control: private, no-store`.

## POST /api/v1/songs

Bearer JWT; `Idempotency-Key: <UUID>` generated once per submission. `multipart/form-data` fields: exactly one `file` (binary MP3), `title` (string), `albumId` (decimal ID or empty meaning NULL), `genre` (one of vpop, indie, rnb, lofi, ballad, chill), `duration` (`^\d{1,2}:[0-5]\d$`), `rightsConfirmed` (literal `true`), `rightsType` (`self_owned`, `licensed`, `open`), `source`, `permission`, `attribution` (strings; conditional requirements **unresolved**). Reject unknown/protected fields, duplicate fields and files. These spellings/enums are proposed, not approved product terminology; Self-owned vs Licensed/Open source/permission and attribution conditions need exact owner confirmation. Blank, whitespace, source length/URL semantics and retention require review. No blanket license or legal-verification claim.

Require actual valid MP3 up to 52,428,800 bytes inclusive, with bounded parser and complete structural validation; declared MIME, extension and magic alone are insufficient. The required title is nonempty; upload max length is not inferred from the edit rule. Album is checked in final transaction against server-derived Artist. Browser supplies multipart boundary. Show binary progress; no success until committed and reconciled. Same key and identical metadata/bytes returns original result (201 on first commit, 200 replay proposed); same key different fingerprint => 409. Different keys mean distinct intentional uploads even for identical bytes. A pending duplicate returns 202 with operation ID, never a second provider upload. Resource exhaustion, timeout, failed uploads and lost-response behavior must preserve the operation ID.

Example success (illustrative):

```json
{"success":true,"message":"Track created","data":{"operationId":"e7e40e5e-b02a-49f8-a2f3-bf84cb449868","track":{"id":"123","title":"Example","album":null,"genre":"indie","durationSeconds":225,"artistPreference":"active","adminRestricted":false}},"error":null}
```

No owner selector, provider object identity/URL, credential, internal rights evidence, fabricated play count or moderation mutation is returned. Final response reports actual persisted restriction and preference. The initial effective public status depends also on profile visibility and independent restriction.

## PUT /api/v1/songs/:id

Propose partial JSON update (although method is PUT, so this semantic needs shared review). Allowed keys only `title`, `albumId`, `genre`, `duration`, `artistPreference`; at least one required. Omitted means unchanged, `albumId:null` clears, otherwise existing owned decimal album ID. `artistPreference` is desired `active` or `hidden`, never a toggle. Metadata edit trims title and requires nonempty; edit-only 200 Unicode code-point constraint applies to title and documented album text, but album is now an ID selection: reconcile how album's title length applies rather than silently reject an existing album. Duration accepted as above, no inferred minimum or audio-derived comparison. Reject audio, rights, owner, counts, deleted state and moderation fields. Each allowed field is updated individually under row lock, no implicit overwrites. Concurrent same-field updates commit-order; other fields are preserved. A proposal for ETag/version conflict handling is deferred rather than inventing a mandatory version column. Unknown responses require a fresh own read; a stale response must not overwrite newer state.

```json
{"title":"Revised title","albumId":null,"duration":"3:45","artistPreference":"hidden"}
```

200 returns safe owner track projection; effective public availability must not be presented as true if restricted or profile hidden. 404 for foreign/nonexistent/deleted targets; do not expose existence. Do not modify the separate Admin capability.

## DELETE /api/v1/songs/:id

After explicit UI confirmation, authenticate and soft-delete owned undeleted row transactionally; retain history and counts, deny new starts. Proposed 200 returns `{ "id":"123", "deleted":true }` inside the shared envelope; cleanup pending is internal and does not imply physical erasure. Proposed repeated delete: 404 indistinguishable from missing/foreign. Exact repeated-delete semantics and lost-response reconciliation need review: own catalog absence alone is not definitive evidence of a committed delete; propose a separate authenticated operation receipt/idempotency mechanism before treating uncertain deletion as success. Cancel sends no request.

## Reconciliation and album options — proposed extensions

`GET /api/v1/studio/me/upload-operations/:operationId` returns only own `{operationId,state,track}` where state is `pending`, `committed`, or `failed`; no provider details. Authenticate the current linked Artist/session and match original account/Artist, including after re-login. `GET /api/v1/studio/me/albums` returns a complete ordered `{complete:true,albums:[{id,title}]}` own-album selection. Existing public album detail does not establish complete protected owned options; an extension is justified but requires contract and pagination/scale review. Failure is not empty success. Neither route exists today.

## GET/HEAD /api/v1/songs/:id/stream

Propose eligibility recheck before each new playback session; 200 full body, 206 with valid Range, 416 with Content-Range for invalid range, existing safe unavailable/not-found policy after shared 040 review. No provider redirect or raw URL for managed audio. Backend proxies authenticated provider data, validates/forwards range and response headers, and uses cache controls that prevent shared or stale cached playback. Already-open stream may finish; continuation across range requests requires a reviewed server-controlled playback-session design, explicit expiry and replay prevention analysis. Hide/delete must reject new sessions and replay, while an already started session can finish; these cannot be assumed from a signed URL or stateless bearer alone. Tests must include seek, reload, copied URLs, CDN, HEAD and lifecycle races. Legacy sources keep compatibility but may not meet controlled-access guarantees until reviewed.

## Errors and transport

400 VALIDATION_ERROR for malformed input/content/size; 401 UNAUTHORIZED or TOKEN_EXPIRED; 403 FORBIDDEN or USER_BANNED; 404 NOT_FOUND for absent/foreign/deleted; 409 proposed IDEMPOTENCY_CONFLICT for same key with different submission; 202 for pending operation; 500 INTERNAL_ERROR or 503 proposed STORAGE_UNAVAILABLE on safe provider/database outage. New codes and 202/503 need shared contract review. No raw provider/database errors in client responses. Revocation, expiry, role or linkage change before finalization blocks commit. Refresh/retry must remain bound to the originating account and session; unknown commit is reconciled, not silently replayed with a new identity.
