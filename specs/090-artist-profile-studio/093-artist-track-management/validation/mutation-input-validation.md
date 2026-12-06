# Feature 093 input validation evidence

This is an isolated validation increment, not completion of FR-004/005/006/007/010. No route calls these helpers; no database/media operation was performed. Existing contracts and task checkboxes are unchanged.

## Source and interface

Accepted inputs: duration `^\d{1,2}:[0-5]\d$`, including zero; edited title edge-trimmed/nonempty and at most 200 Unicode code points; upload title required without inventing the edit-only maximum; canonical genres vpop, indie, rnb, lofi, ballad, chill; optional existing own album or NULL; explicit rights confirmation; MP3 only and at most 52,428,800 bytes. Artist preference is active/hidden, independent of Admin restriction. Accepted conditional rights cases include source/permission for Licensed/Open and attribution choice/text where required; exact wire names and representation remain unresolved. The existing media controller independently requires string `rightsConfirmed`, `license`, and `source` for its existing endpoint; this increment does not change it or declare those unconditional fields to be the 093 contract.

[artistTrackValidation.js](../../../../src/backend/utils/artistTrackValidation.js): `parseDuration(value)` returns seconds; `validateTitle(value,{edit:boolean})` returns trimmed text; `validateGenre`, `validatePreference`, `validateAlbumId` return validated values, and `validateRightsConfirmation` accepts boolean true only. Validation errors throw TypeError; no HTTP error or multipart coercion is specified. Album ID accepts canonical positive signed-bigint-range decimal strings, preserves string precision, and separately passes null/undefined; canonical form and omitted/null wire representations are internal proposals. Ownership is not verified. `validateMetadataPatch` is an internal proposed partial adapter: only title, albumId, genre, duration; it rejects unknown/protected fields and empty objects. Preference is deliberately separate, preserving the four-field-only edit boundary; its HTTP operation semantics are not established. No ownership, session, album, moderation or concurrency checks are implied.

[mp3Validation.js](../../../../src/backend/utils/mp3Validation.js): `validateAudioSize(size)` validates byte count independently. `inspectMp3Frames(Buffer)` only skips an ID3v2.3/v2.4 declared tag and checks two complete MPEG-1 Layer III frame headers/lengths, with bounded two-frame work. It returns `needs_decoder_validation`, never a valid-upload verdict. It does not decode frames, check CRC/audio integrity, fully validate tags or subsequent frames, or support all MPEG/ID3 variations. It can reject otherwise valid audio and can accept corrupted frame payloads; it must not be used alone as an acceptance gate. `file-type` in the existing service recognizes signatures, not full structure. A reviewed bounded MPEG audio parser/decoder (and dependency/security/resource review, or an independently vetted local parser) is required before integration. No new dependency was installed. Filename, extension and MIME are not inputs to this screen.

## TDD results

Command from `src/backend`, environment `env -i PATH="$PATH" HOME="$HOME"`:

`node --test tests/studio-upload-validation.test.js tests/studio-metadata-validation.test.js`

- RED: **0 pass, 2 fail, 0 skip**, both file-level `ERR_MODULE_NOT_FOUND` before modules existed. An earlier attempt used paths relative to the wrong working directory and did not create or run tests; it was corrected before this RED run.
- GREEN after implementation and correction: **8 pass, 0 fail, 0 skip**. Tests cover required duration cases, Unicode title boundaries, genre, bigint ID syntax, rights confirmation, patch allowlist and size limits. Audio tests use synthetic frame headers and malformed WAV/FLAC/spoof-like bytes; they do not establish that a decodable valid MP3 was tested. Size boundaries are numeric checks, not audio fixtures. No decoded corruption detection or supported real-file corpus is claimed.

## Regression

Commands run with the isolated environment above. Backend `npm run test:artist-profile`: 7/0/0; `npm run test:artist-migrations`: 8/0/0; `npm run test:follow`: 13/0/0; `node --test tests/studio-authorization.test.js tests/artist-track-repository.test.js`: 9/0/0; `node --test tests/songStream.test.js`: 13/0/0; final `npm test`: **295 pass, 0 fail, 5 skip**. Five are opt-in PostgreSQL concurrency cases, not rerun in this increment. Frontend `npm run test:artist-profile`: 7/0/0; `npm run test:follow`: 14/0/0; Studio service/hook/page/transport tests: 8/0/0; `npm test`: **154/0/0**. Frontend `npm run build` passed with chunk-size warning. No external media upload tests were run.

## Remaining work

FR-004/005/006 have isolated input helpers only; FR-007 has a desired-value validator only; FR-010 has size/header screening only. Before any write, implement and test a reviewed full MP3 validation strategy, conditional declarations/attribution and HTTP mapping; verify current session, linked Artist and owned album transactionally. Idempotency, persistence, media access, review gates and actual feature acceptance remain outstanding. Next bounded task: agree and implement a full parser/decoder and real synthetic audio corpus without enabling routes or external services.

## Subsequent FFmpeg decoding increment

[Audio and rights review](../preparation/audio-rights-validation-review.md) records the isolated `validateMp3Audio` helper, real synthetic audio tests, source commands, rights proposal conflicts and remaining safety/deployment gaps. The prior two-frame screen remains a separate preliminary helper and is not used as proof of decoding. New audio RED: 0 pass, 1 fail (missing export); GREEN: 3 pass, 0 fail, 0 skip using local FFmpeg/FFprobe 9.0.2. Combined new audio and existing validation tests: 11 pass, 0 fail, 0 skip. Full backend: 298 pass, 0 fail, 5 opt-in skips; frontend: 154 pass, 0 fail, 0 skips; build passed with chunk warning. This does not establish complete MP3 corruption detection or approve the rights contract.

## Backend completion attempt

Added an isolated normalized rights declaration validator for explicit confirmation, required attribution choice, Licensed/Open source and permission basis, and required attribution text when selected. The internal representation is not an approved HTTP contract and does not establish legal ownership. Decoder validation now limits simultaneous calls per process to two, rejects excess work rather than queueing it, releases slots on failure, and closes a cancellation registration race. This is not a distributed concurrency limit. Local tests exercise concurrent validation and rights cases. No mutation endpoints or database migrations were enabled: current candidate finalization uses a synthetic audio reference, has no safe cleanup/uncertain-commit reconciliation, and current streaming can redirect to unrestricted URLs. Required ownership mutation APIs and cross-feature eligibility enforcement remain unimplemented; shared rollout is blocked. FFmpeg runtime provisioning, full corruption detection and real mid-flight cancellation evidence remain open.
