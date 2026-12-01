# Feature Specification: Real-Time Music Assistance

**Feature Branch**: `feat/123-real-time-music-assistance`

**Created**: 2026-10-30

**Status**: Draft — Ready for Planning

**Input**: User description: "AI Conversational Agent của AuraTune hỗ trợ người dùng thực hiện các yêu cầu liên quan đến âm nhạc ngay trong quá trình hội thoại. Sau khi tiếp nhận tin nhắn và kết quả nhận diện ý định từ spec `122-music-intent-understanding`, hệ thống xử lý yêu cầu và phối hợp với các chức năng âm nhạc tương ứng để cung cấp hỗ trợ cho người dùng. Làm rõ các hành động âm nhạc được hỗ trợ, cách chuyển tiếp yêu cầu đến thành phần xử lý phù hợp, cách phản hồi kết quả cho người dùng và cách xử lý khi yêu cầu không hợp lệ, thiếu thông tin hoặc dịch vụ liên quan không khả dụng. Không bao gồm: giao diện hội thoại và quản lý tin nhắn (spec `121-conversational-interface`), nhận diện ý định âm nhạc từ ngôn ngữ tự nhiên (spec `122-music-intent-understanding`), xây dựng hoặc huấn luyện mô hình AI, tự quyết định các hành động âm nhạc, thuật toán hoặc kiến trúc xử lý nếu tài liệu nguồn chưa xác định. Dữ liệu và quy tắc: đối chiếu `docs/proposal/proposal.md`, `docs/management/team-contract.md`, `docs/design/database/README.md`, API contract và các spec liên quan trong repository. Làm rõ dependency với Conversational Interface, Music Intent Understanding, Music Player, Songs, Albums, Artists và Playlists nếu được hỗ trợ. Đảm bảo các hành động được thực hiện trong phạm vi quyền của người dùng hiện tại. Nếu tài liệu chưa xác định danh sách hành động, cách thực thi, cơ chế phản hồi hoặc hành vi khi lỗi, ghi nhận là điểm cần clarification thay vì tự giả định."

## Clarifications

### Session 2026-10-30

- Q: What should the listener see after an action? (FR-004) → A: Report the verified outcome in chat, with an interactive track or playlist card when it helps the listener inspect or use the result. Show an inline explanation and an appropriate recovery option on failure.

### Session 2026-11-01

- Q: What confirmation rules apply to music assistance actions? (FR-013) → A: Use the operation matrix for immediate and confirmation steps. Confirmation covers destructive changes, visibility changes, and bulk edits to existing content as well as clearing the upcoming queue.
- Q: How does the agent manage a sequence of actions? (FR-014) → A: Run steps in order, verify each outcome, and report progress. Later steps use verified results of earlier steps.

### Session 2026-11-30

- Q: Must the initial AI Host release support `$clean-queue`? (FR-013) → A: Yes. Release acceptance requires the Group 050 behavior that removes later duplicate occurrences while keeping the first, with verified Cancel and Confirm paths.
- Q: How should Retry handle manual playlist edits after a `$playlist` failure? (FR-015) → A: Preserve compatible edits and add only the missing tracks. If retrying as requested would restore a track the listener removed or undo their ordering, ask the listener how to proceed before editing.
- Q: May AI Host automatically play a different queued track when the requested track fails to start? (FR-008) → A: No. Report the failed track, keep or restore the previous playback if possible, and wait for the listener to choose the next action.

### Decisions Confirmed After Analysis

- Verify the whole plan against the listener's original intent before executing any step. Ask for clarification or obtain a valid replacement plan when a proposed effect exceeds the request.
- For `$focus` with a playlist source, read the authorized playlist and filter its tracks in playlist order before updating the queue.
- Retry may insert a missing track in the middle of a playlist when it can preserve compatible manual changes. If a delete response is lost and owning reads cannot prove the deletion, report the result as `unverified`.
- SC-004 uses 20 fixed end-to-end cases. Production filters use official catalog fields or tags confirmed by the catalog owner. The default and maximum for `$focus` and `$playlist` are five and 20 tracks, respectively.

### Agent Scope Update

- [Feature 121](../121-conversational-interface/spec.md) owns the chat interface and workflow controls. [Feature 122](../122-music-intent-understanding/spec.md) owns understanding the goal and deriving the steps. Feature 123 owns live-state checks, permission checks, execution, and verification. The implementation plan will choose the model, tools, APIs, and execution architecture.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Real-time Playback and Audio Control Assistance (Priority: P1)

As an authenticated listener conversing with the AI agent, I want the system to execute playback actions (play, pause, resume, skip track, adjust playback) in response to my conversational requests so that I can control my audio stream seamlessly without leaving the chat or manually clicking the player controls.

**Why this priority**: Immediate playback execution is the core value proposition of an interactive AI musical host/DJ. Without real-time audio control, conversational music assistance cannot fulfill its primary user need.

**Independent Test**: Can be tested independently by providing a validated playback intent (e.g., `play_music` targeting a specific song or artist) and verifying that the music assistance engine coordinates with the music player to load the track stream, initiate playback, and return a confirming host response.

**Acceptance Scenarios**:

1. **Given** an authenticated user requesting a specific track (e.g., "bật bài Nơi này có anh") and an identified song entity, **When** real-time music assistance processes the intent, **Then** the system retrieves the target song details from the catalog, dispatches a playback command to the music player, and streams the song audio without disrupting user navigation.
2. **Given** an active audio playback session, **When** the user requests a playback control action (e.g., "tạm dừng nhạc", "tiếp tục", "chuyển bài tiếp theo"), **Then** the system immediately issues the corresponding control command (`pause`, `resume`, `skip_next`) to the active player and acknowledges the action to the user.
3. **Given** a request to play songs by an artist (e.g., "phát nhạc của Vũ"), **When** processed, **Then** the system resolves the artist's top tracks or representative album, queues them in the player, and begins playing the first track.

---

### User Story 2 - Queue Management and Discovery Stream Assistance (Priority: P1)

As an authenticated listener, I want the assistant to add tracks to my upcoming playback queue or start a dynamic recommendation/search stream through conversational commands so that my music listening remains continuous and tailored to my vibe.

**Why this priority**: Queue control and discovery streaming empower the AI agent to act as an active curator and DJ, ensuring music continues smoothly beyond a single track.

**Independent Test**: Can be tested by issuing queue-related commands (e.g., "thêm bài X vào danh sách chờ", "phát bài Y tiếp theo") and verifying that the playback queue updates with the specified track in the correct position without interrupting current track audio.

**Acceptance Scenarios**:

1. **Given** a user is listening to a song and requests to queue a track (e.g., "cho bài Đi về nhà vào hàng đợi"), **When** the assistance engine executes the action, **Then** the target song is appended to the current queue and a confirmation message is delivered.
2. **Given** a user requests immediate next-play priority (e.g., "phát bài này tiếp theo"), **When** executed, **Then** the target song is inserted at the top of the upcoming queue (`play_next`) ahead of previously queued songs.
3. **Given** a listener has an active queue, **When** they ask "tìm nhạc chill để tập trung", **Then** chat shows ordered catalog matches and leaves the player and queue unchanged. If they then request adding those matches, the queue shows the confirmed additions.

---

### User Story 3 - Real-time Library Interaction via Conversation (Priority: P2)

As an authenticated listener, I want to perform library operations (such as liking the currently playing song, saving it to a playlist, or following an artist) through conversation so that I can curate my personal music collection without navigating away from the chat dialogue.

**Why this priority**: Seamless library management enhances listener engagement and builds long-term personalization data, enabling the AI to learn user taste.

**Independent Test**: While a track is active, send "thích bài này", "lưu vào playlist Yêu thích", or "theo dõi ca sĩ này" and verify the resulting liked, membership, or following state under the listener's account.

**Acceptance Scenarios**:

1. **Given** a song is currently playing, **When** the user commands "thích bài hát này" or "thêm vào bài hát yêu thích", **Then** the system records the like status for that song under the user's account and responds with confirmation.
2. **Given** the user commands to add the current track to a specific custom playlist, **When** the assistance engine verifies the user owns or has permission to edit the playlist, **Then** the song is added to the playlist and a success notice is provided.
3. **Given** a user attempts a library action on a resource they do not have permission to modify (e.g., modifying another user's private playlist), **When** executed, **Then** the system rejects the operation, enforces security boundaries, and returns a polite explanation.

---

### User Story 4 - Graceful Error Handling, Missing Information, and Service Outage Recovery (Priority: P2)

As an authenticated listener, I want clear, polite feedback and safe fallback behaviors when a requested song is missing, input details are incomplete, or music services are temporarily unavailable, so that my listening experience remains stable and never abruptly breaks.

**Why this priority**: In real-world operation, catalog misses, network glitches, or downstream service outages occur. The assistant must fail gracefully, protect playback stability, and guide the user back on track.

**Independent Test**: Can be tested by simulating catalog misses (querying non-existent songs), invalid parameters, and downstream 503 service outages, verifying that the system returns friendly explanatory feedback and leaves active audio undisturbed.

**Acceptance Scenarios**:

1. **Given** a user requests a song or artist not present in the AuraTune catalog, **When** catalog lookup fails, **Then** the assistant notifies the listener that the track is not available and suggests related genres, popular alternatives, or prompt refinement without stopping current audio.
2. **Given** a user request lacks required parameters and cannot be automatically resolved via smart defaults, **When** analyzed, **Then** the assistant responds with an actionable clarification question prompting the user for missing details.
3. **Given** track C is playing and the chat or catalog lookup is configured to fail, **When** I send `Tìm nhạc không lời để học`, **Then** chat shows an inline error and a retry option where available, the queue stays unchanged, and C continues at its current position.

---

### User Story 5 - User Session Authorization and Playback Isolation (Priority: P1)

As an authenticated listener, I want all music assistance actions to operate strictly within the boundaries of my account and current playback session so that my music player and library are protected from unauthorized manipulation.

**Why this priority**: Preventing cross-account data corruption and enforcing proper permission boundaries is non-negotiable for system security and regulatory compliance (Decree 13/2023/ND-CP).

**Independent Test**: Can be tested by executing assistance actions across distinct user sessions, verifying that User A's conversational actions cannot control User B's player, queue, or personal library.

**Acceptance Scenarios**:

1. **Given** User A sends a conversational music action command, **When** the request is processed, **Then** the action is authorized within User A's session and applied only to resources User A is allowed to control.
2. **Given** an unauthenticated visitor, **When** they attempt to trigger music assistance actions, **Then** the system blocks the request and prompts for authentication.
3. **Given** an action targeting a restricted or private resource (e.g., an unlisted/private playlist belonging to another user), **When** evaluated, **Then** the system rejects the action with a permission error.

---

### User Story 6 - Verify a Goal from Search to Playback (Priority: P1)

As a listener, I want AI Host to find tracks, change my queue, and verify the track it starts, all from one instruction.

**Why this priority**: A single goal can replace several manual interactions with search and the player.

**Independent Test**: Send the request below and compare the workflow result with the queue and player.

**Acceptance Scenarios**:

1. **Given** C is playing, unrelated track Q is upcoming, and the test catalog returns instrumental study tracks A then B, **When** I send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`, **Then** search and queue steps complete in order, A becomes the playing track, Q and B remain upcoming in that order, and chat names A only after playback has started.
2. **Given** C is playing, **When** I send `/pause`, **Then** the player stays on C in paused state and chat reports that state. Sending `/pause` again leaves it paused.
3. **Given** C is playing and I submit the same search-to-play request with zero qualifying matches, **Then** chat reports no match and the queue and playback stay as they were.
4. **Given** C is playing, Q is next, and playable catalog entries A and B are returned in that order but A fails to start, **When** I send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`, **Then** chat reports the verified queue update and the failed transition to A. The player keeps or restores C when possible, and neither Q nor B starts as a substitute. If C cannot be restored, chat reports the actual player state and waits for my choice.

---

### User Story 7 - Review Risky Changes Before They Run (Priority: P1)

As a listener, I want to see which entries, data, or permissions will change before I approve an agent action.

**Why this priority**: A preview lets the listener catch an incorrect target or an excessive change.

**Independent Test**: Load a queue with known duplicates, cancel one preview, confirm a second preview, and change the queue during a third preview.

**Acceptance Scenarios**:

1. **Given** C is playing and upcoming entries are A, B, A, **When** I submit `$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên`, **Then** chat previews removal of the third entry and retention of A, B in that order. Hủy leaves A, B, A. Submitting the same skill again and choosing Xác nhận leaves A, B and C continues playing.
2. **Given** the same preview and another queue action changes the upcoming entries before approval, **When** I choose Xác nhận, **Then** chat explains that the old preview expired and asks me to review an updated preview if changes are still needed. The old approval makes no edits.
3. **Given** C is playing and a playlist `Đi làm` belongs to my account, **When** I send `Đổi playlist Đi làm sang công khai` or `Xóa playlist Đi làm`, **Then** the preview identifies the playlist and the visibility change or deletion. Until I approve the applicable preview, the playlist and its permissions remain as they were.

---

### User Story 8 - Resume Partial Work Without Duplicate Changes (Priority: P1)

As a listener, I want Retry to complete the missing part of a workflow using what it already created.

**Why this priority**: A failure or lost reply may occur after some changes took effect.

**Independent Test**: After creating a playlist and saving its first song, fail the add step, restore the playlist feature, and retry.

**Acceptance Scenarios**:

1. **Given** A through E are five distinct matches and my library has no playlist named `Đi làm`, **When** I send `$playlist Đi làm, 5 bài indie Việt` and the add step fails after A was stored, **Then** the library shows one private playlist and chat reports creation as complete and adding as partial or failed, with the result that could be verified.
2. **Given** the failure in scenario 1, **When** I restore the failing feature and choose Retry on that workflow, **Then** the same playlist contains A through E once each in order, only one playlist was created, and chat links to it and confirms the verified count. If the first add actually committed all five tracks and only its response was lost, Retry verifies completion without adding again.
3. **Given** User B has a private playlist inaccessible to User A, **When** A sends `Thêm bài này vào playlist <private playlist link>`, **Then** chat explains that the target is inaccessible or unavailable without revealing its contents, and B's playlist and A's library show no changes.
4. **Given** the same private playlist and C is playing for User A, **When** A submits `$focus từ playlist <private playlist link>, giữ bài đang phát`, **Then** chat reports the inaccessible source, the queue remains unchanged, and C keeps playing.
5. **Given** the playlist from scenario 1 contains A and I manually append unrelated track X, **When** I choose Retry, **Then** the same playlist contains A, X, B, C, D, E in that order, with each track present once and the manual edit preserved.
6. **Given** the playlist from scenario 1 contained verified track A and I manually remove A, **When** I choose Retry, **Then** chat explains the conflict and asks how to proceed before making any further edits to that playlist.

### Edge Cases

- **Catalog miss or stream failure**: If the requested track fails to start and the player cannot restore the previous playback, report the failed target and actual playback state. The listener can retry the target or ask to play another track.
- **Manual action during a workflow**: If the listener changes a relevant player, queue, or library state, re-evaluate the pending step. A step that would override the newer action waits for the listener's choice. Natural elapsed playback alone is expected.
- **Timeout after a change may have committed**: Show what is known and re-read live state before offering or running a retry that could duplicate the change.
- **Session or permission changes**: Stop affected pending steps when the account changes or access is lost, including after preview. Report the denial to the current listener without exposing restricted data.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST accept the goal, ordered steps, dependencies, and constraints resolved by [Feature 122](../122-music-intent-understanding/spec.md) and validate them before execution. Validate every proposed effect against the original goal and explicit constraints before running any step. Reject a conflicting plan and obtain a valid replacement or ask for clarification.
- **FR-002**: System MUST execute listener actions according to the operation matrix. A read or suggestion request MUST leave playback, queue, and library unchanged unless the listener also requests an action.
- **FR-003**: System MUST carry out each supported action through its owning AuraTune feature and respect that feature's behavior and access rules.
- **FR-004**: System MUST provide 121 with a verified result and the details needed to display a progress entry or interactive track or playlist card. Failures MUST identify the affected step, what completed, and the available recovery action.
- **FR-005**: System MUST authorize all reads and writes as the signed-in listener using the permissions that apply to the target in its owning feature. An inaccessible target MUST produce an unavailable or access-denied result without revealing restricted details.
- **FR-006**: Immediately before each change, system MUST re-read the relevant state to check the target identity, availability, permission, and prerequisites. If a change invalidates the intended target or an approved preview, execution waits for an updated choice or approval.
- **FR-007**: System MUST request clarification through 122 when required details or a reliable target are missing. Defaults specified in 122 apply only within the listener's explicit constraints. A required unavailable capability MUST be reported before running dependent changes.
- **FR-008**: System MUST keep the current track playing at its current position through chat errors and failures unrelated to playback. If a requested track fails to start, system MUST verify and report the failed target and actual playback state. It MUST keep or restore the previous track and its playback position when the player can do so. Starting a substitute requires the listener's explicit choice.
- **FR-009**: After each action, system MUST read the affected state from the owning feature and compare it with the intended outcome. A command acknowledgement, change request, or unverified chat message is insufficient evidence. If the result cannot be verified, report it as unverified and pause dependent execution. After a lost playlist deletion response, a 404 that could reflect loss of access is insufficient evidence of deletion.
- **FR-010**: Assisted playback MUST use the normal 071 listening-history counting rules, including the threshold for a qualifying play. One qualifying play produces one entry in the listener's history.
- **FR-011**: System MUST isolate execution and retry to the active listener account and playback session. If the session ends or changes, unstarted steps MUST stop and the old workflow becomes unavailable to the next account.
- **FR-012**: Feature 123 MUST supply outcomes to the chat interface in 121 and use the goal and references resolved by 122.
- **FR-013**: System MUST show a preview and wait for explicit approval for every operation marked **Confirm** in the matrix. Include the target, count and entries affected where applicable, plus before and after state or permissions. Hủy, Stop, or approval of a stale preview MUST make no changes from that preview. A stale preview requires a fresh review and confirmation if changes are still needed. The initial release MUST support `$clean-queue` through Group 050 and pass both the Cancel and Confirm acceptance paths.
- **FR-014**: System MUST run the workflow in dependency order and report a status for each step. Stop cancels all unstarted steps, including pending confirmations. A step already in progress may finish, and its verified outcome remains visible. A failed, cancelled, or unverified step prevents later steps in that workflow from starting until the listener resumes a retryable failure or submits a new request.
- **FR-015**: Retry MUST re-read the relevant target and state, carry forward earlier verified results, and attempt only the missing effects. For an incomplete playlist, use the same playlist and add only the missing tracks in the requested relative order, preserving compatible manual additions and ordering. This includes inserting a missing middle track when the current order allows it. If completing the request would restore a verified track the listener removed or override an ordering edit, ask how to proceed before editing the playlist. If playlist creation may have succeeded and its result cannot be uniquely established, pause for review rather than creating a second playlist. Retry MUST apply any current authorization and confirmation rules.
- **FR-016**: For the search-to-queue-to-play workflow, system MUST use the first result in the selected result order as the playback target. Playing that first match MUST preserve the other upcoming entries in their relative order, including existing unrelated entries, unless the listener asks for a replacement or reorder covered by the matrix.

### Listener Operation Matrix

**Connect** means an owning AuraTune flow exists and can be used for the initial agent scope. **Depends** means the agent operation is available only when the listed feature capability supplies the required data or change behavior. **Later** is outside the initial agent scope. **Run** proceeds on Send after checks. **Confirm** requires a preview and confirmation. Read-only operations return results in chat and leave music state unchanged.

| Operation | Owning feature | Required reads | State the step may change | Verification | Scope and approval |
| --- | --- | --- | --- | --- | --- |
| Play a track or a specific upcoming item, pause, resume, next, previous | 041, 045, 051 | Current track, playback status and position, active queue, playable target | Current track, position, playback status and queue cursor. | Read actual track and playback status. Check pause position or next/previous outcome against current player behavior. | Connect · Run. |
| Set volume | 042 | Current volume and mute state | Volume and the owner's applicable mute state | Compare player volume and mute state with requested result. | Connect · Run. |
| Seek, mute toggle, shuffle, repeat | 042, 043 | Current track and duration, volume and mute, shuffle and repeat | Player setting or position | Player shows the requested position or setting. | Later · Manual controls remain available. |
| Read upcoming queue or add distinct tracks, remove one upcoming entry, move one entry, set Play Next | 051–054 | Active track, ordered upcoming entries and playable target | Upcoming membership or order | Queue panel or the owning state shows the exact effect and current track remains unchanged. | Connect · Run. |
| Clear upcoming queue, or reorder or remove multiple existing upcoming entries | 052, 053 | Current track, ordered upcoming entries | Upcoming membership or order | Upcoming list matches the approved preview, with the current track unaffected. | Connect · Confirm. |
| Remove duplicate upcoming entries with `$clean-queue` | 052, 053 | Current track, ordered upcoming occurrences and their catalog identities | Removes later occurrences of the same track | Re-read and verify the first occurrences and their order, with the current track unaffected. | Depends · Confirm. Group 050 support for removing a specific later occurrence is required for the initial release. |
| Find tracks, artists, albums or public playlists by name or metadata | 031 | Query, catalog metadata and visible matches | None | Returned items resolve to accessible catalog records in the order shown in chat. | Connect · Run. |
| Find by lyrics or descriptive criteria such as instrumental for study | 032, 033, 103 | Query, available search or recommendation features, catalog eligibility and evidence for requested filters | None | Return only visible results that meet explicit filters and identify partial or unavailable results. | Depends · Run when feature and relevant catalog signals are available. |
| Explore by genre, charts, new releases, recent plays or personalized and mood suggestions | 021–025, 071, 102, 103 | Public catalog and discovery results, authorized listener history or recommendation results where used | None | Return a named, ordered result list or an empty or unavailable state. | Connect · Run for available public discovery. Depends · Run for account-specific or AI results when the owning feature supplies them. |
| List, open, or play a visible playlist or queue its tracks when asked | 061, 063, 052, 131 | Playlist identity, access, order and playable members, player or queue when applicable | Destination page, player or queue as explicitly requested | Verify shown playlist, actual first playing track, or queue additions. | Connect · Run. |
| Create a private playlist, rename it or edit its description, add a single track, or populate a playlist created by this workflow | 061, 062 and 065 permissions | Playlist identity and ownership or edit rights, current metadata and membership, selected catalog tracks | New private playlist, basic metadata, or track membership | Read the saved playlist and verify its identity, fields, distinct tracks and requested order. | Connect · Run. Metadata edits follow owner permissions. Provides the saved-playlist path for `$playlist`. |
| Delete a playlist, remove a saved playlist track, or add, remove or reorder multiple tracks in an existing playlist | 061, 062, 065 | Target identity, applicable rights, current track membership and order | Target playlist or its contents | Verify the playlist is absent for the owner or the saved track list matches the approved changes. | Connect · Confirm. Deletion is owner-only. |
| Change a playlist's Public/Private visibility | 061, 065 | Playlist identity, owner permission, current visibility and any collaboration affected | Playlist visibility and owning-feature access effects | Verify saved visibility and resulting access using the owning feature. | Connect · Confirm when allowed by the owning feature. |
| Enable or disable collaboration, invite or remove collaborators, use the standalone AI playlist generator | 064, 065 | Owner permission and current collaboration settings or generator inputs | Collaboration settings, member rights or generator output | Verify membership and permissions or the generated playlist in the owning feature. | Later · Agent collaboration actions require a separate decision. |
| Show the listener's library, like or unlike a track, save a public playlist | 061, 062, 131 | Listener's playlist, linked collection and liked state, target visibility | Liked-song or bookmarked-playlist membership, when explicitly requested | Verify the collection or saved indicator for that listener. | Connect · Run. |
| Read album details and track list, play the album or queue its songs, show an accessible album link | 081–083, 041, 052 | Album identity, visible track list, playability and player or queue when applicable | Player or queue when requested | Verify album details or link, actual playing track, or the queue additions. | Connect · Run. |
| Save or unsave an album in the listener library | 083 | Album identity, current account and saved state | Saved-album membership | Verify the same account's saved-album list and album control. | Connect · Run using the current 083 storage guarantees. |
| Read artist profile and published tracks, play or queue visible songs, follow or unfollow | 091, 092, 041, 052 | Artist identity, visible profile and playable songs, current follow or playback state as needed | Following list, player or queue when requested | Verify artist details, follow state, playing track, or queue changes. | Connect · Run. |
| List recent plays or replay a selected history entry | 071, 041 | Listener's authorized history and current playability of target | None for listing. Player and normal history counting for a replay. | Check returned entries against the listener history, or verify actual playback. | Connect · Run. |
| Clear listening history or request extended listening analytics through chat | 071–073 | Account's history and available metrics | History deletion or read-only analytics | Verify approved account history is cleared or returned metrics match the owning view. | Later · Any future history deletion requires confirmation. |
| Navigate to Home, Search, Explore, Charts, Library, Following, History, or a resolved playlist, album, or artist page | 131 and destination feature | Current page, destination identity and listener access | Current AuraTune view | Check destination page and entity match, with playback continuing. | Connect · Run. Artist Studio, Admin, and arbitrary destinations are outside listener navigation. |

Existing chat handlers cover some playback and queue controls. The playlist-save and artist-follow acknowledgements in chat do not themselves verify a change. The matrix uses the underlying listener features as its baseline. [Chat shortcuts](../../../src/frontend/src/components/chat/AIHostChat.jsx), [chat actions](../../../src/frontend/src/components/chat/agentTools.js), [player and queue](../../../src/frontend/src/hooks/useAudioPlayer.js), [search](../../../src/frontend/src/pages/Search/SearchPage.jsx), [explore](../../../src/frontend/src/pages/Explore/ExplorePage.jsx), [playlist service](../../../src/backend/services/playlistService.js), [saved albums](../../../src/backend/repositories/savedAlbumRepository.js), [artist profile and follows](../../../src/backend/routes/artistRoutes.js), [listening history](../../../src/frontend/src/pages/History/HistoryPage.jsx), [listener navigation](../../../src/frontend/src/routes/AppRouter.jsx).

### Scope Decisions

| Decision for the team | Initial scope in this spec |
| --- | --- |
| Whether agent actions should extend to Artist Studio and, separately, to Admin | Listener operations only, including for accounts with a higher role. Studio authoring and Admin operations each require their own scope decision. |
| Whether listeners can create, edit, and share their own skills | Shipped skills only. Custom skill authoring, editing, and sharing are separate scope. |
| Which official catalog fields or tags establish “không lời” and “indie Việt” on real tracks | The catalog owner must confirm the concrete fields or tags before production filter acceptance. Fixture work can use explicit labels. |
| When to enable collaborative permission changes and history deletion through chat | Initial scope covers owner-approved visibility changes and leaves member access management and history deletion in their dedicated features. |

The skill defaults, including five tracks by default, a maximum of 20, and private playlist creation, are defined in [Feature 122](../122-music-intent-understanding/spec.md#built-in-skills).

### Key Entities *(include if feature involves data)*

- **Assistance Workflow**: The listener's goal and its ordered steps, constraints, references and verified intermediate results.
- **Operation Target**: The item and relevant live state a step will inspect or change, within the listener's current permissions.
- **Change Preview**: The exact proposed effect on a specific target and the state the listener reviewed.
- **Execution Result**: The verified effect, status, and any pending or failed work, including the created item's identity for recovery.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Under normal conditions, an accepted pause or resume command changes the player state within 1 second after the command is validated.
- **SC-002**: 100% of music assistance actions are validated against user authorization rules; 0 unauthorized library or queue mutations occur across accounts.
- **SC-003**: In 100% of failed chat, catalog lookup, and other non-playback scenarios, the currently playing audio continues uninterrupted. In all tests of a failed transition to a requested track, chat reports the target failure and no substitute begins automatically.
- **SC-004**: At least 19 of 20 fixed end-to-end v2 requests that use a broad playback default initiate verified media playback without an unhandled error. Run 10 cases with eligible personalized results and 10 cases with the trending fallback.
- **SC-005**: 100% of qualifying assisted plays produce exactly one history entry under the owning feature's counting rules.
- **SC-006**: Every cancellation or stale-approval test leaves affected data unchanged by the pending change. Initial release acceptance includes verified `$clean-queue` cancellation and confirmation with a duplicate-entry fixture. Successful playlist retries retain the original playlist and exactly one occurrence of each requested track in the agreed result. All retry tests with conflicting manual edits wait for the listener's decision before editing.

## Assumptions

- Users accessing real-time music assistance are authenticated listeners on the AuraTune web application.
- User messages are received and displayed by the Conversational Interface (`121-conversational-interface`).
- Natural language intent recognition and slot extraction are provided by Music Intent Understanding (`122-music-intent-understanding`).
- Audio playback, streaming, and persistent player controls are managed by the Core Music Player module (`040-music-player`) and Queue Management (`050-queue-management`).
- Search and recommendation results depend on live catalog coverage. A fixture for explicit instrumental or genre constraints must include catalog evidence and playable matching tracks.
- Album saves and listening history follow their owning features' storage and account behavior. Agent verification uses the same feature state the listener can inspect.
