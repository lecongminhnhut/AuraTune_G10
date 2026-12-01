# Feature Specification: Music Intent Understanding

**Feature Branch**: `122-music-intent-understanding`

**Created**: 2026-10-30

**Status**: Draft — Ready for Planning

**Input**: User description: "AI Conversational Agent của AuraTune có khả năng hiểu ý định âm nhạc của người dùng từ nội dung tin nhắn trong cuộc hội thoại. Hệ thống phân tích yêu cầu bằng ngôn ngữ tự nhiên để xác định người dùng đang muốn thực hiện hành động hoặc tìm kiếm thông tin âm nhạc nào. Làm rõ các loại ý định được hỗ trợ, cách trích xuất thông tin liên quan từ tin nhắn, cách xử lý khi một yêu cầu có nhiều ý định, thiếu thông tin hoặc không thể xác định ý định. Kết quả nhận diện phải được chuyển tiếp đến thành phần phù hợp để xử lý theo phạm vi chức năng được tài liệu dự án xác định. Không bao gồm: giao diện hội thoại và quản lý tin nhắn (spec 121-conversational-interface), thực hiện hành động âm nhạc theo thời gian thực như phát nhạc hoặc điều khiển Music Player (spec 123-real-time-music-assistance), xây dựng hoặc huấn luyện mô hình AI, tự quyết định thuật toán NLP hoặc mô hình LLM nếu tài liệu nguồn chưa xác định. Dữ liệu và quy tắc: đối chiếu docs/proposal/proposal.md, docs/management/team-contract.md, docs/design/database/README.md, API contract và các spec liên quan trong repository. Làm rõ dependency với Conversational Interface, Songs, Albums, Artists, Playlists, Music Player và các chức năng âm nhạc khác nếu được xác định. Nếu tài liệu chưa xác định danh sách ý định, cấu trúc kết quả nhận diện, cách xử lý yêu cầu mơ hồ hoặc cơ chế chuyển tiếp kết quả, ghi nhận là điểm cần clarification thay vì tự giả định."

## Clarifications

### Session 2026-10-30

- Q: Which core categories of music intents must the intent understanding engine officially support and classify in version 1? (FR-002) → A: Extended scope including playback, search/discovery, information inquiries, general chat, and library management (Option B: `play_music`, `search_music`, `query_music_info`, `manage_library`, `general_chitchat`).
- Q: When may AI Host apply defaults? (FR-005) → A: A broad playback request such as "bật nhạc đi" can use the existing personalized or trending defaults. For workflows, the listener's constraints and explicit choices take precedence, and ambiguous mutation targets require clarification.

### Session 2026-11-01

- Q: How should compound or chained commands containing multiple clauses be handled? (FR-005) → A: Use ordered steps that respect the requested sequence and dependencies. Words such as "rồi" and "sau đó" can indicate order. A comma may introduce a parameter or constraint.

### Agent Scope Update

- Feature 122 owns goal recognition, step selection, command and skill arguments, and references within the active conversation. [Feature 121](../121-conversational-interface/spec.md) owns composition and display. [Feature 123](../123-real-time-music-assistance/spec.md) owns reading live state for execution, applying changes and verifying outcomes within its operation scope.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Understand Music Playback and Control Requests (Priority: P1)

As an authenticated listener chatting with the AI host, I want the system to correctly understand my natural language requests to play specific tracks, artists, or playback controls so that my desired musical action can be executed without manual navigation.

**Why this priority**: Directing playback through conversational natural language is the fundamental capability that makes the AI host feel like an active musical assistant and DJ.

**Independent Test**: Can be tested independently by supplying user messages expressing playback desires (e.g., "bật bài Nơi này có anh", "phát nhạc của Vũ", "tạm dừng nhạc") and verifying that the system correctly identifies the playback intent and extracts the target track or artist entity with high accuracy.

**Acceptance Scenarios**:

1. **Given** a user message requesting a specific song playback (e.g., "bật bài Chúng ta của hiện tại"), **When** the intent understanding engine analyzes the text, **Then** it classifies the intent as a playback request (`play_music`) and extracts the song title entity ("Chúng ta của hiện tại").
2. **Given** a user message requesting playback of an artist's songs (e.g., "phát nhạc của Đen Vâu"), **When** the message is analyzed, **Then** the intent is classified as playback with the artist entity ("Đen Vâu").
3. **Given** a user message requesting basic playback control (e.g., "tạm dừng", "tiếp tục bài tiếp theo"), **When** analyzed, **Then** the intent is classified as playback control with the specific action parameter (e.g., pause, skip).

---

### User Story 2 - Understand Music Search and Discovery Requests (Priority: P1)

As an authenticated listener, I want the system to understand natural language descriptions of songs, moods, activities, or lyrics fragments so that it can find music matching my vibe.

**Why this priority**: Natural language discovery (finding songs by mood, context, or vague descriptions) solves the primary pain point where listeners do not know exact song titles.

**Independent Test**: Can be tested by providing conversational queries describing feelings or activities (e.g., "tìm cho mình mấy bài chill để học bài đêm khuya", "bài nào có lời 'nụ cười em như nắng mai'") and verifying that the system identifies the search/discovery intent and extracts parameters such as mood ("chill"), activity ("học bài đêm khuya"), or lyric snippet.

**Acceptance Scenarios**:

1. **Given** a message expressing mood or situational music needs (e.g., "gợi ý nhạc vui vẻ cho buổi sáng chạy bộ"), **When** analyzed, **Then** the engine identifies the intent as music discovery/recommendation (`search_music` / `recommend_music`) and extracts contextual attributes (mood: "vui vẻ", activity: "chạy bộ", time: "buổi sáng").
2. **Given** a message containing partial lyrics (e.g., "tìm bài hát có đoạn 'hạt mưa rơi nhẹ rơi'"), **When** analyzed, **Then** the engine identifies the intent as lyric search with the lyric entity text extracted.
3. **Given** a request to explore an album or genre, **When** analyzed, **Then** the engine identifies the entity type (album or genre) and associates it with the search request.

---

### User Story 3 - Understand Music Information and Trivia Queries (Priority: P2)

As an authenticated listener, I want the system to understand questions about music information, current playback, artist bios, or song meaning so that the AI host can answer my inquiries informatively.

**Why this priority**: Enhances conversational engagement by enabling the AI agent to act like a knowledgeable radio DJ sharing trivia, context, and details about tracks and artists.

**Independent Test**: Can be tested by submitting questions regarding musical metadata or current playing track (e.g., "bài này tên gì vậy?", "cho mình biết thông tin về ban nhạc Ngọt") and verifying the intent is identified as a music information inquiry with the relevant entity or context anchor.

**Acceptance Scenarios**:

1. **Given** a user asks about the currently playing track (e.g., "bài đang phát là bài gì thế?"), **When** the message is analyzed in combination with the current playback context, **Then** the engine classifies the intent as a current-track inquiry (`query_music_info`) targeting the active playing track ID.
2. **Given** a user asks about an artist's background (e.g., "nghệ sĩ này quê ở đâu?", "kể về ca sĩ Mỹ Tâm"), **When** analyzed, **Then** the engine identifies an artist inquiry intent with the target artist entity extracted.

---

### User Story 4 - Handle Ambiguous, Incomplete, or Out-of-Scope Messages (Priority: P2)

As an authenticated listener, I want the system to gracefully handle vague requests, missing information, or non-music chit-chat so that the conversation stays helpful and never crashes or produces unexpected musical actions.

**Why this priority**: Real users frequently submit partial thoughts (e.g., "bật nhạc đi"), combined instructions, or off-topic chat; the system must handle ambiguity predictably.

**Independent Test**: Can be tested by submitting ambiguous inputs (e.g., "bật nhạc đi"), multi-intent requests, and off-topic messages (e.g., "thời tiết hôm nay thế nào?"), verifying that completeness flags and appropriate intent fallbacks are assigned.

**Acceptance Scenarios**:

1. **Given** a vague playback command lacking specific parameters (e.g., "bật nhạc lên"), **When** analyzed, **Then** the system automatically applies smart defaults (inferring playback of trending tracks or user recommendations) and sets completeness status with inferred default metadata.
2. **Given** a message unrelated to music (e.g., "hôm nay ăn gì nhỉ?"), **When** analyzed, **Then** the engine classifies the intent as general conversation / unsupported (`general_chitchat`), preventing erroneous player actions.
3. **Given** an unclassifiable or unintelligible message, **When** analyzed, **Then** the engine assigns a low confidence score and marks the intent status as unrecognized, allowing the conversational interface to respond politely.

---

### User Story 5 - Protect User Privacy in Message Analysis (Priority: P1)

As an authenticated listener, I want my personal identity information (real name, email, credentials) excluded from intent analysis payloads so that my personal data is strictly protected according to privacy regulations.

**Why this priority**: In accordance with Vietnamese Decree 13/2023/ND-CP and project security guidelines, personal identifiable information must never be exposed to external AI processing services or leaked.

**Independent Test**: Can be tested by submitting messages that accidentally or intentionally include personal data (e.g., "Tôi là Nam, email nam@example.com, hãy bật nhạc Trịnh") and verifying that personal identifiers are filtered before external NLP processing occurs.

**Acceptance Scenarios**:

1. **Given** a message containing personal identifiers (email addresses, phone numbers, or account details), **When** processed for intent understanding, **Then** personal identifiers are scrubbed or masked while retaining musical keywords.
2. **Given** intent analysis results are logged or transmitted, **When** data is stored, **Then** no sensitive user credentials or unmasked private data are persisted in analytical logs.

---

### User Story 6 - Delegate a Multi-Step Goal (Priority: P1)

As a listener, I want to state my goal in one sentence so AI Host can determine the relevant reads and actions.

**Why this priority**: The listener can delegate a task that would otherwise need search and several player controls.

**Independent Test**: Send a search-to-play request with a catalog containing known instrumental tracks and check the steps and result in chat and the player.

**Acceptance Scenarios**:

1. **Given** two matching playable catalog tracks A and B will be returned in that order and the upcoming queue is empty, **When** I send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`, **Then** the workflow searches for instrumental study tracks, adds the matches, and plays A as the first result from that search. Chat, the player, and the queue show A playing and B upcoming.
2. **Given** track C is currently playing and the same catalog is available, **When** I send `Tìm nhạc không lời để học, thêm vào hàng chờ, đừng đổi bài đang phát`, **Then** chat shows search and queue updates, A and B are upcoming, and C continues at its current position.

---

### User Story 7 - Refer to Results and Resolve Ambiguity (Priority: P1)

As a listener, I want to refer to a displayed result or a newly created playlist without repeating its name.

**Why this priority**: Follow-up requests should work for the items the listener saw and show a question when the target has changed.

**Independent Test**: Show an ordered result list, refer to an item by position, and repeat with a stale or ambiguous target.

**Acceptance Scenarios**:

1. **Given** AI Host displayed A, B, C in that order in its most recent search list, **When** I send `Thêm bài thứ hai vào hàng chờ`, **Then** B is added and named in chat even if the same catalog search now returns a different order.
2. **Given** B in scenario 1 became unavailable or materially changed since that result was shown, **When** I send `Thêm bài thứ hai vào hàng chờ`, **Then** AI Host asks me to choose from current accessible results before making a queue change.
3. **Given** I can edit two playlists named `Đi làm`, **When** I send `Thêm bài này vào playlist Đi làm`, **Then** AI Host shows accessible choices with distinguishing details and waits for my answer. After I select one, only that playlist receives the current track if its identity and my access still hold.
4. **Given** the session just verified a playlist created by my workflow, **When** I send `Mở playlist vừa tạo`, **Then** the playlist page shows that specific playlist, even if another has the same name.

---

### User Story 8 - Run a Built-in Skill with Personal Constraints (Priority: P1)

As a listener, I want to invoke a reusable workflow and describe how it should handle the current player or collection.

**Why this priority**: Named skills shorten recurring requests and preserve the listener's choices.

**Independent Test**: Submit a focus skill while another track plays and check the search constraints, queue changes, and playback continuity.

**Acceptance Scenarios**:

1. **Given** C is playing, the upcoming queue is empty, and playable instrumental tracks A and B match study mode, **When** I submit `$focus nhạc không lời, giữ bài đang phát`, **Then** A and B appear in the queue in result order, chat reports how many tracks were added, and C continues playing without restarting.
2. **Given** the same setup, **When** I submit `$focus nhạc không lời, phát bài đầu ngay`, **Then** the skill respects the explicit start instruction and chat verifies A is playing. **When** a single input explicitly requests both starting a different track and keeping C playing, **Then** chat asks which to prioritize before making changes.
3. **Given** an authenticated listener, **When** I send `$playlist` or `$playlist Đi làm, 0 bài indie Việt`, **Then** chat asks for the required playlist name or a valid count, respectively, and no playlist is created.

### Edge Cases

- **Mixed Vietnamese and English queries**: A user queries with bilingual syntax (e.g., "play bài Em của ngày hôm qua của Son Tung"). The system must extract the intent ("play") and entities ("Em của ngày hôm qua", "Son Tung") despite language mixing.
- **Typographical errors and informal slang**: A user misspells an artist or song name (e.g., "bật sơm tùng mtp"). The entity extractor should extract the approximate text token with an ambiguity/confidence indicator.
- **Multiple goals and incompatible constraints**: "bật bài Nắng ấm xa dần và cho hỏi thông tin ca sĩ Mỹ Tâm" retains both goals. If two explicit instructions conflict, ask which one applies before making the affected change.
- **No reference after reset**: If "bài thứ hai" has no matching displayed list in this session, including after `/clear`, ask which list or track the listener means.
- **Intent analysis timeout or error**: Return a supported fallback result or show that the request could not be resolved. Playback continues.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST analyze natural language messages submitted within an active conversation thread and identify the underlying music intent and associated entity parameters.
- **FR-002**: System MUST recognize playback and queue operations, catalog search and discovery, music information including albums and artists, playlist and library operations, listening history reads, listener navigation, and general chat. Feature 123's operation matrix determines executable scope. A request for suggestions or information alone MUST leave playback, queue, and library unchanged.
- **FR-003**: System MUST extract relevant musical entity slots from the user message, including song title, artist name, album title, genre, mood, activity, playback control actions, playlist name, and library target entity when present in the user text.
- **FR-004**: System MUST bind “bài này” and “ca sĩ này” to the relevant item shown in chat or current playback at submission. If both are plausible and differ, ask which one the listener means. Ordinals such as “bài thứ hai” use the order of the relevant results actually shown to the listener. Use the latest relevant list unless the listener specifies another. “Playlist vừa tạo” refers to the most recent verified playlist creation in the conversation.
- **FR-005**: System MUST derive the ordered steps necessary for the goal, including relevant reads and dependencies on earlier results. For an open-ended `Bật nhạc đi`, it MAY use AuraTune's existing personalized recommendations, with trending tracks as the fallback where available. Defaults MUST NOT resolve competing targets or override an explicit parameter or constraint.
- **FR-006**: System MUST assign a confidence evaluation or completeness status to each recognized intent, marking messages that fall below a confidence threshold as unrecognized or requiring clarification.
- **FR-007**: System MUST make the resolved goal, recognition status, ordered actions, target references, dependencies, and constraints available to 123 for verification and execution. A missing input, conflict, or unsupported action MUST produce an actionable explanation or clarification for 121.
- **FR-008**: System MUST sanitize and strip personal identifiable information (PII) including email addresses, phone numbers, and account credentials from messages before submitting text to external AI natural language processing services, adhering to Decree 13/2023/ND-CP.
- **FR-009**: System MUST isolate intent understanding processing strictly within the context of the authenticated user's session, preventing any cross-user data leakage.
- **FR-010**: System MUST use a supported fallback or return an explicit unavailable or unrecognized outcome if intent processing fails. An uncertain mutation MUST wait for clarification.
- **FR-011**: System MUST process intent understanding in a timely manner (producing recognized intent structure within defined timeout limits) without blocking client-side audio playback or navigation.
- **FR-012**: System MUST NOT execute playback actions, mutate the music player state, or render chat UI components directly, maintaining strict boundary separation from spec `121-conversational-interface` and spec `123-real-time-music-assistance`.
- **FR-013**: System MUST interpret quick commands and built-in skills using their stated inputs. Unknown names, missing required inputs and unsupported or out-of-range values MUST produce a helpful explanation with valid choices. Explicit input takes precedence over skill defaults. Multiple conflicting explicit inputs MUST prompt for clarification before mutation.
- **FR-014**: Before a mutation proceeds, duplicate accessible matches MUST be disambiguated using available details such as owner and playlist title. If 123 reports that the referenced item was deleted, became unavailable, or changed in a way that affects the request, system MUST ask for a new selection or confirmation of the revised target before changing state. It MUST NOT silently substitute an item, use a new ranking, or disclose inaccessible candidates.

### Built-in Skills

| Skill | Description | Required inputs | Optional inputs and defaults | Workflow and verified result |
| --- | --- | --- | --- | --- |
| `$focus` | Queue music for a focus session. | None. | Music description or filters, including an explicitly named playlist source (default: focus/study recommendations from the catalog), positive track count up to 20 (default: 5), and playback instruction (default: keep a loaded track and its play/pause state, or start the first match if no track is loaded). | Read player and queue, find playable tracks that satisfy the requested source and filters, add distinct matches in result order, then start the first match only if requested or allowed by the no-track default. Report how many were added, a shortfall if fewer qualified, and what is playing or paused. If a named source is inaccessible or no tracks qualify, explain the outcome without changes. |
| `$playlist` | Create and fill a listener's playlist from the catalog. | New playlist name, before the first unquoted comma. Quotes allow commas in a name. | Music description (default: personalized or trending), positive track count up to 20 (default: 5). New playlist visibility defaults to Private. | Find distinct playable matches first. With at least one match, create one private playlist and add the matches in result order. Verify the playlist and its contents and show the count, any shortfall, and a link. With zero matches, explain and leave the library unchanged. If adding fails, keep the created playlist and retry only the missing songs on that playlist as specified in 123. |
| `$clean-queue` | Remove duplicate upcoming entries while preserving the first occurrence. | None. | Cleanup policy (default and supported policy: remove duplicate entries of the same catalog track and keep the first upcoming occurrence). The example `bỏ bài trùng, giữ lần xuất hiện đầu tiên` states that policy explicitly. | Read current playback and ordered upcoming entries. If duplicates exist, show the exact removals and retained order, wait for Xác nhận or Hủy, and on confirmation verify the new order. Report a no-change result when there are no duplicates or the listener cancels. The current track is outside cleanup scope. |

The initial release uses the shipped skill list. See [Feature 123](../123-real-time-music-assistance/spec.md#scope-decisions) for the dependency on occurrence-level queue edits and the team decision on creating, editing, or sharing skills.

### Key Entities *(include if feature involves data)*

- **Intent Analysis Request**: The submitted text and relevant listener and conversation context.
- **Intent Understanding Result**: The goal, ordered reads and actions, references, parameters, constraints, and any questions still open before execution.
- **Conversation Reference**: An item in a displayed result list, the current track, or a verified workflow result, scoped to the active conversation.
- **Built-in Skill**: An AuraTune-provided named workflow with supported inputs, defaults, and expected outcomes.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: System correctly identifies intent and extracts primary music entities in at least 90% of standard benchmark test cases across supported intent categories.
- **SC-002**: Intent understanding analysis completes and outputs a structured result within 1,200 milliseconds under normal network conditions.
- **SC-003**: In 100% of test cases containing personal identifiers (emails, phone numbers), the sensitive data is stripped before reaching external AI natural language parsing endpoints.
- **SC-004**: 100% of non-music messages (such as general greetings or out-of-scope chit-chat) are safely classified without triggering accidental player actions or music queue mutations.
- **SC-005**: In 100% of simulated AI parsing service outages or timeouts, a fallback classification or safe unrecognized response is returned without crashing the host application or halting audio playback.
- **SC-006**: Every multi-step and follow-up acceptance case preserves the requested dependencies and explicit constraints. In all ambiguous or stale-target cases, the affected mutation waits for clarification.

## Assumptions

- Messages analyzed by this feature are provided as sanitized text strings by the Conversational Interface (`121-conversational-interface`).
- Direct execution of player commands (such as play, pause, queue addition) is handled by Real-Time Music Assistance (`123-real-time-music-assistance`) and Music Player / Queue features (`040`/`050`), not by this intent understanding module.
- The source for catalog matching depends on the operation in 123. A fallback may broaden suggestions only with the listener's consent when the original request names an explicit filter such as instrumental music.
- Listeners may communicate in Vietnamese, English, or a mix of both when referencing artists and track names.
- In compliance with Decree 13/2023/ND-CP and project rules, intent extraction does not store raw user-identifying conversational profiling data without consent.
