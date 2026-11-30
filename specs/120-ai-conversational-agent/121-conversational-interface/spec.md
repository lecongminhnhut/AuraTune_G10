# Feature Specification: Conversational Interface

**Feature Branch**: `feat/121-conversational-interface`

**Created**: 2026-10-30

**Status**: Draft — Ready for Planning

**Input**: User description: "Người dùng AuraTune tương tác với AI Conversational Agent thông qua giao diện hội thoại. Giao diện cho phép người dùng gửi nội dung tin nhắn và xem phản hồi từ AI trong cùng một cuộc hội thoại. Làm rõ cách bắt đầu cuộc hội thoại, gửi tin nhắn, hiển thị tin nhắn của người dùng và phản hồi của AI, trạng thái đang xử lý, cũng như cách xử lý khi gửi tin nhắn thất bại hoặc dịch vụ AI không khả dụng. Đảm bảo nội dung hội thoại được phân tách theo đúng tài khoản người dùng. Không bao gồm: phân tích ý định âm nhạc từ tin nhắn (spec 122-music-intent-understanding), hỗ trợ phát nhạc theo thời gian thực hoặc thực hiện hành động âm nhạc (spec 123-real-time-music-assistance), xây dựng mô hình AI, huấn luyện AI hoặc tự quyết định kiến trúc xử lý hội thoại nếu tài liệu nguồn chưa xác định. Dữ liệu và quy tắc: đối chiếu docs/proposal/proposal.md, docs/management/team-contract.md, docs/design/database/README.md, API contract và các spec liên quan trong repository. Làm rõ dependency với Authentication, AI Conversational Agent và các thành phần lưu trữ hội thoại nếu được xác định. Nếu tài liệu chưa xác định cấu trúc tin nhắn, vòng đời hội thoại, cách lưu lịch sử hoặc hành vi khi lỗi, ghi nhận là điểm cần clarification thay vì tự giả định."

## Clarifications

### Session 2026-10-30

- Q: How should conversation lifecycle and message history be managed for authenticated listeners across sessions? (FR-008) → A: Session/In-memory conversation lifecycle with command history (Updated Session 2026-11-01). The interface maintains active messages in client component memory, supports the `/clear` command to reset the view to initial banner state, and retains up to 30 recent prompts navigable via the Up/Down arrow keys.
- Q: How does the conversational interface behave when the AI service is toggled off or unavailable? (FR-009, FR-011) → A: The interface opens with status `● tạm ngưng` (suspended), renders an amber alert explaining the temporary pause, and disables the prompt input textarea without stopping or interrupting background music playback.
- Q: What message formatting and content capabilities should the conversational interface support for user and AI messages in v1? (FR-007) → A: Markdown formatted text (Option A). AI responses render standard Markdown formatting (bold, italics, lists, links), while user inputs remain plain text.
- Q: What failure recovery behavior should occur when message transmission fails or the AI service is unreachable? (FR-009) → A: Inline failure status with "Retry" action (Option A). Failed messages remain visible in the chat stream with an error badge and retry button; an inline system notice is displayed if the AI host is unreachable without disrupting background music playback.

### Agent Scope Update

- Feature 121 owns the composer, quick command and skill suggestions, and workflow progress and controls. [Feature 122](../122-music-intent-understanding/spec.md) resolves the goal, inputs, and references. [Feature 123](../123-real-time-music-assistance/spec.md) reports verified outcomes and determines when a step needs confirmation or can be retried.
- `/clear` resets the visible conversation to the welcome banner and resets its reference context. The same session retains its prompt recall history, including `/clear`. Recall fills the composer and can be edited or sent. Closing and reopening the panel during the same session retains its conversation. Reloading, signing out, or switching accounts clears the in-memory conversation, references, workflow progress, and recall history.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Start and View Conversation (Priority: P1)

As an authenticated listener, I want to open the conversational interface and view my conversation thread with the AI agent so that I have a dedicated space to converse with the AI host.

**Why this priority**: Initiating and accessing the conversational space is the fundamental entry point required before any chat interaction can occur.

**Independent Test**: Can be tested independently by logging in as an authenticated user, navigating to the conversational interface, and verifying that the chat workspace opens displaying the conversation header, message area, and input bar.

**Acceptance Scenarios**:

1. **Given** an authenticated user is on the AuraTune platform, **When** they access the conversational interface, **Then** the system displays the conversational window with message history area and a ready text input box.
2. **Given** a user opens the conversational interface for the first time or with an active session, **When** the conversation initializes, **Then** the system displays a welcoming AI host greeting or the existing conversation messages in chronological order.
3. **Given** an unauthenticated visitor, **When** they attempt to access the conversational interface, **Then** the system prompts them to log in and prevents unauthorized access.

---

### User Story 2 - Send Message and Receive AI Response with Processing State (Priority: P1)

As an authenticated listener, I want to send a text message to the AI agent and see a clear processing indicator while waiting for the AI response, so that I know my message was received and an answer is being prepared.

**Why this priority**: The bidirectional exchange of user messages and AI replies, along with transparent processing feedback, forms the core interactive experience of conversational assistance.

**Independent Test**: Can be tested by entering a text message, submitting it, verifying the immediate appearance of the user's bubble and a visible processing indicator, and verifying the subsequent rendering of the AI response in the conversation thread.

**Acceptance Scenarios**:

1. **Given** the conversational interface is active, **When** the user inputs valid text and triggers send (via button click or Enter key), **Then** the user message is immediately added to the conversation view and the input field is cleared.
2. **Given** a message has been dispatched and the response is being generated, **When** the system waits for the AI agent, **Then** the interface displays an active processing indicator (e.g., typing indicator) and prevents accidental duplicate submissions.
3. **Given** the AI agent completes generating its reply, **When** the response is delivered, **Then** the processing indicator is replaced by the AI response message bubble, displayed with distinct visual alignment from the user message.
4. **Given** the user attempts to submit an empty message or a message containing only whitespace, **When** they click send or press Enter, **Then** the system prevents submission and keeps focus in the input area.

---

### User Story 3 - Resilient Handling of Message Delivery Failure and AI Unavailability (Priority: P2)

As an authenticated listener, I want clear and non-disruptive feedback when a message fails to send or when the AI service is unavailable, so that I understand what went wrong and can retry without losing my entered message.

**Why this priority**: External network disruptions, service timeouts, or backend AI quota limits can occur; clear failure feedback ensures high usability and prevents listener frustration.

**Independent Test**: Can be tested by disconnecting network connectivity or simulating an AI service outage, attempting to send a message, and verifying that appropriate error notices appear without crashing the application or disrupting music playback.

**Acceptance Scenarios**:

1. **Given** network disconnection or server timeout occurs while sending a message, **When** the delivery fails, **Then** the system marks the message with a delivery failure status and provides the user with an option to retry or edit.
2. **Given** the AI service is offline, over capacity, or unreachable, **When** the user attempts to interact with the conversational agent, **Then** the system displays a clear informational notice stating that the AI host is currently unavailable, while ensuring background music playback and other platform features continue uninterrupted.
3. **Given** a failed message attempt, **When** the user chooses to retry after connectivity is restored, **Then** the system re-attempts dispatching the message without requiring retyping from scratch.

---

### User Story 4 - User Account Isolation and Conversation Privacy (Priority: P1)

As an authenticated listener, I want my conversation content to remain strictly isolated to my personal account so that no other user can view my dialogue history with the AI host.

**Why this priority**: Protecting listener privacy and adhering to data security guidelines (such as Decree 13/2023/ND-CP cited in the project proposal) strictly requires zero cross-account data leakage.

**Independent Test**: Can be tested by sending messages as User A, logging out, logging in as User B, and verifying that User B cannot view User A's conversation thread or messages.

**Acceptance Scenarios**:

1. **Given** User A is logged in and conversing with the AI agent, **When** messages are exchanged, **Then** all message records are associated strictly with User A's unique user identifier.
2. **Given** User B logs into the application on the same browser or another client, **When** User B accesses the conversational interface, **Then** User B only sees their own conversation thread and never sees messages belonging to User A.
3. **Given** an active conversation session, **When** the user logs out of AuraTune, **Then** access to the conversation view is immediately revoked until re-authenticated.

---

### User Story 5 - Discover and Send Commands or Skills by Keyboard (Priority: P1)

As a listener, I want to find a quick command or built-in skill, fill it into chat, and choose when to send it.

**Why this priority**: A listener can discover what AI Host supports and enter parameters before any action begins.

**Independent Test**: Use only the keyboard to pause a playing track through the command list and select a focus skill without submitting it.

**Acceptance Scenarios**:

1. **Given** track A is playing and the composer is empty, **When** I type `/pa`, highlight `/pause` with the arrow keys and press Enter, **Then** the composer contains `/pause` and the track keeps playing. **When** I press Enter again, **Then** AI Host sends one command, the player pauses on A, and chat confirms the paused state.
2. **Given** track A is playing, **When** I type `$fo`, select `$focus` with Tab and append `nhạc không lời, giữ bài đang phát`, **Then** the draft is editable and the player and queue are unchanged until Send. After Send, chat shows the workflow and its verified result.
3. **Given** the composer is ready, **When** I submit `/pausse`, `$focsu`, or a listed but unavailable skill, **Then** chat explains the invalid or unavailable item and offers valid alternatives, and neither the player nor my library changes. **When** I type `So sánh rock/pop`, `/library/liked`, or `Ngân sách $10`, **Then** neither suggestion menu opens. A leading `$10` also leaves the menus closed.

---

### User Story 6 - Follow, Confirm, and Stop Agent Work (Priority: P1)

As a listener, I want to see progress and decide whether pending changes should go ahead.

**Why this priority**: A workflow can affect multiple parts of AuraTune and may complete only part of the request.

**Independent Test**: Run a multi-step request with controllable timing, then exercise both a confirmation prompt and Stop before a later step starts.

**Acceptance Scenarios**:

1. **Given** a test catalog contains two playable study tracks and the upcoming queue is empty, **When** I send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`, **Then** chat displays separate search, queue, and play steps as they run and complete. If the play step fails, chat marks that step as failed and still shows the verified queue update.
2. **Given** track A is playing and the upcoming queue contains a duplicate, **When** I send `$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên`, **Then** chat shows the proposed removals and kept order with a waiting-for-confirmation label. **When** I choose Hủy, the queue stays unchanged. When I submit again and choose Xác nhận, the step completes after the updated queue is verified.
3. **Given** the search step of the request in scenario 1 has completed and the queue step is held before it starts, **When** I press Escape or choose Dừng while the suggestions are closed, **Then** the completed search remains visible, chat labels the pending queue and play steps as stopped, and neither pending step runs.

### Edge Cases

- **Rapid message submission**: What happens if the user presses the send button multiple times rapidly? The system must disable the send action immediately upon first trigger until the current dispatch cycle completes or fails, preventing duplicate identical messages.
- **Excessively long input**: What happens if a user inputs an excessively long block of text (e.g., thousands of characters)? The input field must enforce a reasonable maximum character limit with a visible counter or clear truncation warning.
- **Session expiration mid-conversation**: The system prompts for sign-in when the session cannot be renewed. Unstarted steps stop and access to the old conversation ends when the session ends.
- **Temporary latency spikes**: What happens if the AI agent takes longer than normal to reply? The processing indicator must remain active with an optional status update, and if a defined timeout threshold is reached, transition gracefully to a retryable timeout error state.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: System MUST restrict access to the conversational interface strictly to authenticated users, redirecting unauthenticated visitors to login.
- **FR-002**: System MUST provide a dedicated conversational interface containing a chronological message display area, a text input field, and a message dispatch control.
- **FR-003**: System MUST display user messages and AI agent responses with visually distinguishable styling and alignment (e.g., user messages aligned on one side and AI host responses on the other).
- **FR-004**: System MUST display an active processing indicator immediately after a message is dispatched, maintaining it until the AI response is received or an error is raised.
- **FR-005**: System MUST disable duplicate message submission while an existing message is in transit or being processed.
- **FR-006**: System MUST reject empty messages or whitespace-only messages and prevent dispatch.
- **FR-007**: System MUST support standard Markdown rendering in AI responses (including bold, italics, bullet lists, and links) while capturing, sanitizing, and displaying user messages as plain text.
- **FR-008**: System MUST keep the conversation and up to 30 distinct recent prompts in memory for the active session. `/clear` restores the initial view and resets conversation references while keeping prompt recall. With suggestions closed, Up/Down recall follows existing behavior at an empty composer or at the start of the draft.
- **FR-009**: When the AI service is disabled or unreachable (`aiAvailable = false`), the system MUST display a suspended status (`● tạm ngưng`), present an inline explanatory alert, and disable text input while ensuring background music streaming continues uninterrupted.
- **FR-010**: System MUST isolate all conversation data strictly by the authenticated user's account ID, preventing any cross-user data leakage.
- **FR-011**: System MUST ensure that AI service unavailability or chat error states do not block, crash, or interrupt background music playback or platform navigation.
- **FR-012**: System MUST automatically scroll the message view to the latest incoming message upon receipt of user input or AI response.
- **FR-013**: The composer MUST show a filterable quick command list for `/` and a built-in skill list for `$`, with names, descriptions, and availability. Up/Down highlights a result. Enter or Tab selects a highlighted available item, and Tab can select the first available result of a partially typed name. Escape closes the list before acting on the workflow or panel. Selection by keyboard, click, or touch only fills the command or skill token and preserves any parameter text. It closes the list and returns focus to the draft. Send or Enter without an active selection submits the draft, except during text composition. Shift+Enter inserts a newline.
- **FR-014**: The composer MUST apply the entry rules below and show an inline explanation and valid alternatives for unknown names, invalid arguments, or unavailable entries. Highlighting or attempting to select an unavailable suggestion MUST expose that explanation. Such entries MUST NOT start a workflow or fall through to a music action.
- **FR-015**: For a multi-step request, the chat MUST display each step's purpose and status as pending, running, completed, waiting for clarification, waiting for confirmation, failed, or stopped. Completed steps show what was verified. For a partial result, the summary identifies what completed, failed, and did not run, with Retry for retryable work as determined by 123. A preview and its confirmation controls appear beside the affected step.
- **FR-016**: Chat MUST offer Dừng while a workflow has unstarted steps and support Escape when the suggestion list is closed. Stop prevents unstarted steps from running and dismisses pending approval. The final progress reflects any step already in flight once its outcome is known. Chat MUST provide keyboard-accessible Xác nhận and Hủy, with `y` and `n` while the composer is empty and no suggestions are open. Generic Enter activates the focused control, with Hủy initially focused.

### Quick Commands

| Command | Parameters | Behavior and result |
| --- | --- | --- |
| `/help` | None | Displays the built-in shortcut guide inline in chat without asking the AI service. Keeps the existing list of keyboard shortcuts and includes the quick commands and skill picker. |
| `/clear` | None | Restores the welcome banner and resets conversation references as in FR-008. Prompt recall and playback continue. |
| `/pause` | None | Pauses the current track at its position. The player shows paused and chat names the track. If already paused, chat reports that state. If no track is loaded, chat explains that there is nothing to pause. |
| `/resume` | None | Resumes the loaded track from its paused position. The player shows playing and chat names the track. If already playing or no track is loaded, chat reports that state. |
| `/next` | None | Uses the player's existing Next behavior to advance. Chat names the track verified as playing, or explains that there is no next playable track or the transition failed. |
| `/queue` | None | Shows the current track separately from the ordered upcoming tracks in chat, with an empty state when no tracks are upcoming. The queue and playback are read-only for this command. |

The first non-whitespace character of the draft must be the trigger. An isolated trigger opens its list. A leading trigger followed by a name made of letters, digits, or hyphens, beginning with a letter, filters the list until the first whitespace. A known AuraTune path, URL, file path with a path separator or extension, quoted example, or currency expression is ordinary text. Characters embedded in sentences or parameters are literal. Match an exact name at send time, even if the menu is closed. Enter on a fully typed `/help` or `/clear` submits it if no suggestion has been highlighted. Submitting a trigger alone shows usage. See [Built-in Skills](../122-music-intent-understanding/spec.md#built-in-skills) for parameters and outcomes.

### Key Entities *(include if feature involves data)*

- **Conversation**: Represents a single continuous conversational dialogue thread between an authenticated listener and the AI Conversational Agent. Associated directly with a unique `user_id`, a creation timestamp, and an updated timestamp.
- **Message**: Represents an individual communicative exchange within a conversation. Attributes include a unique message identifier, conversation reference, sender role (`user` or `assistant`), content payload (plain text for user messages; Markdown-formatted string for AI responses), timestamp, and delivery status (`sending`, `delivered`, `failed`).
- **User Session**: Represents the authenticated listener context establishing the identity boundary under which messages are exchanged.
- **Suggestion**: A named quick command or built-in skill with a description and an availability state.
- **Workflow Progress**: The user-visible steps, status, proposed changes, and verified results for a submitted request.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Users can successfully access the conversational interface and submit a message in under 5 seconds from navigation.
- **SC-002**: The system displays the processing indicator within 300 milliseconds of user message submission.
- **SC-003**: 100% of user messages and AI responses are displayed in accurate chronological order within the active conversation view.
- **SC-004**: Zero instances of cross-account conversation data leakage occur between distinct authenticated users.
- **SC-005**: In 100% of simulated AI service outage scenarios, an informative non-blocking notice is presented, and audio playback continues without interruption.
- **SC-006**: All six quick commands and all available built-in skills can be found, selected and sent using a keyboard alone. No selection triggers an action before Send.
- **SC-007**: In all confirmation, stop, and partial-failure acceptance cases, chat shows the verified outcome of each attempted step and which steps remain or were stopped.

## Assumptions

- Users interact with the conversational interface primarily through standard text input in a desktop or mobile responsive browser layout.
- Natural language intent understanding and entity parsing from messages are delegated to spec `122-music-intent-understanding`.
- Direct real-time player actions (e.g., modifying the queue, auto-playing songs) triggered by conversation are delegated to spec `123-real-time-music-assistance`.
- User authentication and identity validation are provided by Group 010 (`011-local-authentication` / `013-session-management`).
- Suggestion and workflow controls apply to the authenticated listener experience. The initial release uses AuraTune's shipped skill catalog.
- The platform's persistent bottom player and audio playback engine (Group 040) operate independently from the conversation thread view.
