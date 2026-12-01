# Quickstart Validation Guide: Conversational Interface (Feature 121)

## Overview

This guide outlines runnable end-to-end validation scenarios to verify that **Feature 121: Conversational Interface** functions correctly in accordance with `spec.md`, the UI implementation, and the interface contracts.

---

## Prerequisites & Environment Setup

1. **Node.js**: Ensure Node.js >= 18 is installed.
2. **Repository Dependencies**:
   ```bash
   cd src/frontend
   npm install
   ```
3. **Run Frontend Application**:
   ```bash
   npm run dev
   ```
4. **Access Application**:
   Navigate to `http://localhost:5173` in a modern browser. For agent acceptance, use a configured AuraTune build with the agent available, a dedicated listener account, and the [shared fixtures](../123-real-time-music-assistance/quickstart.md#prerequisites--environment-setup).

---

## Validation Scenarios

### Scenario 1: Access Conversational Panel as Authenticated Listener (FR-001, FR-002, FR-003)

- **Objective**: Verify that an authenticated user can open the terminal panel and see the initial welcome state.
- **Steps**:
  1. Log in as an authenticated listener (or use default mock user in demo mode).
  2. Locate the "AuraTune Agent" button in the top navigation bar or the persistent bottom player bar.
  3. Click the button to launch the panel.
- **Expected Outcome**:
  - The floating terminal dialog opens anchored on the right edge (`bottom-[96px] right-2 top-2`).
  - Header displays `AuraTune Agent` and `~/auratune · ● online` (emerald badge).
  - The message body displays the welcome banner (`✻ Chào mừng đến với AuraTune Agent`) and example suggestion bullets.
  - Suggestion chips are visible above the prompt textarea.
  - The prompt textarea with prefix `❯` is automatically focused.

---

### Scenario 2: Send Message and Stream Response with Processing State (FR-004, FR-005, FR-006, FR-007, FR-012)

- **Objective**: Verify message dispatch, duplicate prevention, animated spinner, elapsed timer, thinking trace, and streamed Markdown response.
- **Steps**:
  1. Click on a suggestion chip (e.g., *"bài đang phát là gì?"*) or type `"Xin chào, bạn có thể giúp gì cho mình?"` into the prompt textarea.
  2. Press `Enter` (or submit form).
- **Expected Outcome**:
  - The user message is immediately rendered prefixed with `❯`.
  - The input field is cleared; duplicate submissions are disabled during execution.
  - An animated thinking spinner `⠋` appears with active verbs (e.g., `"Đang suy nghĩ..."`) and an elapsed timer (`0.5s`, `1.1s`...).
  - The assistant response streams in real time with a pulsating cursor `█`.
  - Rich Markdown formatting (bold, bullet lists, links) renders properly.
  - The conversation view automatically scrolls to the newest content.
  - Upon completion, the timer badge `✓ xong trong [N]s` is displayed, and the input field is re-enabled.

---

### Scenario 3: Terminal Command History & Arrow Key Navigation (FR-008)

- **Objective**: Verify prompt recall via `ArrowUp` and `ArrowDown` keys.
- **Steps**:
  1. Submit prompt 1: `"Nhạc lofi chill"`
  2. Wait for completion, then submit prompt 2: `"Bài đang phát là gì?"`
  3. With the textarea empty, press `ArrowUp`.
  4. Press `ArrowUp` again.
  5. Press `ArrowDown`.
- **Expected Outcome**:
  - Pressing `ArrowUp` first populates `"Bài đang phát là gì?"`.
  - Pressing `ArrowUp` again populates `"Nhạc lofi chill"`.
  - Pressing `ArrowDown` returns to `"Bài đang phát là gì?"`.
  - Pressing `ArrowDown` past index 0 restores an empty input field.

---

### Scenario 4: Clear Conversation View via `/clear` Command (FR-008)

- **Objective**: Verify visual terminal reset to initial welcome banner without making network calls.
- **Steps**:
  1. In a conversation containing multiple messages, type `/clear` into the prompt textarea.
  2. Press `Enter`.
- **Expected Outcome**:
  - All past messages, thinking blocks, and responses are cleared from the visual log.
  - The initial pristine welcome banner (`kind: 'banner'`) re-appears.
  - No network requests are dispatched to backend or external AI services.
  - Pressing `ArrowUp` still recalls `/clear` and previous prompts from memory.
  - Background audio playback in `BottomPlayer` continues uninterrupted.
  - If the cleared chat displayed search results, send `Thêm bài thứ hai vào hàng chờ` before running a new search. Chat asks which item is intended and the queue remains unchanged.

---

### Scenario 5: Built-in Shortcut Cheat Sheet via `/help`

- **Objective**: Verify offline cheat sheet rendering.
- **Steps**:
  1. Type `/help` into the prompt textarea and press `Enter`.
- **Expected Outcome**:
  - An inline cheat sheet renders the quick commands, skill picker, and shortcuts (`↑ ↓`, `esc`, `y / n`).
  - No external AI requests are triggered.

---

### Scenario 6: In-Flight Turn Cancellation via `Esc` Key

- **Objective**: Verify the listener can stop unstarted steps.
- **Steps**:
  1. Start track C with an empty upcoming queue and the study fixture from 123.
  2. Submit `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. In the test environment, hold the queue step after search has completed and before the queue step starts.
  3. With suggestions closed, press Escape. Repeat the test with Dừng.
- **Expected Outcome**:
  - Search is still shown as completed. The queue and play steps are stopped.
  - The queue stays empty and C keeps playing.
  - Chat shows the stopped outcome and accepts a new prompt.

---

### Scenario 7: AI Service Suspension / Network Outage Handling (FR-009, FR-011, SC-005)

- **Objective**: Verify non-disruptive degradation when `aiAvailable = false` or the backend is offline.
- **Steps**:
  1. Simulate AI outage: set `store.aiAvailable = false` in `AppStore` (or toggle simulated offline state).
  2. Open the AI Host panel while audio playback is active.
- **Expected Outcome**:
  - Header status badge displays `~/auratune · ● tạm ngưng` (amber text).
  - An inline alert banner renders: *"AI Host tạm thời không khả dụng. Các tính năng nghe nhạc khác vẫn hoạt động bình thường."*
  - The textarea input is disabled (`disabled={true}`).
  - Audio playback in `BottomPlayer` continues streaming with **zero stutter, pause, or interruption**.
  - Other pages and navigation tabs remain fully functional.

---

### Scenario 8: User Account Isolation (FR-001, FR-010, SC-004)

- **Objective**: Verify strict account data isolation.
- **Steps**:
  1. User A logs in, opens AI Host, and sends messages.
  2. User A logs out.
  3. User B logs in on the same browser session and opens AI Host.
- **Expected Outcome**:
  - User B sees the pristine welcome banner; none of User A's dialogue entries or command history are accessible.
  - Unauthenticated visitors attempting to open the agent are prompted with a login dialog.

---

### Scenario 9: Find and Submit a Quick Command or Skill (FR-013, FR-014, SC-006)

Reset the composer and playback state between rows. Use track C with enough time left to observe whether its position advances.

| Initial state | Input and interaction | Checks in chat, player or queue |
| --- | --- | --- |
| C playing, empty composer | Type `/pa`, use Up/Down to highlight `/pause`, then press Enter. Press Enter again. | Selection fills the composer and leaves C playing. The second Enter submits once, pauses C, and chat identifies C as paused. |
| C paused, B next, shuffle and repeat off | Send `/resume`, then `/queue`, then `/next`. | C resumes from its position. Chat shows C and upcoming B separately when reading the queue. The next command starts B and chat names B. |
| C playing, study catalog available | Type `$fo` and select `$focus` with Tab. Append `nhạc không lời, giữ bài đang phát` and send. | The draft is editable and nothing runs before Send. After Send, chat shows the steps, matching songs enter the queue, and C keeps playing. |
| C playing, previous prompt in recall history | Type `/`, then press Escape. Use Up with the suggestion list closed and the caret at the start of the draft or in an empty composer. | Escape closes suggestions without triggering a command or closing chat. Up recalls the earlier prompt. |
| Empty composer, C playing | Submit `/pausse`, `/pause now`, `$focsu`, and `$clean-queue` with its dependency unavailable. | Each submission explains the problem and offers available choices. Neither playback nor queue membership changes. |
| Empty composer, C playing | Type each of `rock/pop`, `/library`, `/library/liked`, `https://example.test/search`, and `$10` in a fresh draft. | The strings remain ordinary text and neither command nor skill suggestions open. |

### Scenario 10: Inspect Preview, Partial Progress and Chat Failure (FR-009, FR-011, FR-015, FR-016)

| Initial state | Input and interaction | Checks in chat, player or queue |
| --- | --- | --- |
| C playing, upcoming A, B, A; cleanup dependency enabled | Send `$clean-queue bỏ bài trùng, giữ lần xuất hiện đầu tiên`. Use `n` with an empty composer, then repeat and use `y`. | Chat labels the step as waiting for confirmation and shows the removal and retained order. Cancel leaves A, B, A. Confirmation leaves A, B. C keeps playing and chat shows the verified status. |
| C playing, empty upcoming queue, study catalog available, playback of A is configured to fail | Send `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu`. | Watch the running step, then completed search and queue steps. The failed playback step is labeled and the summary names what completed. Chat does not claim A is playing. |
| C playing, chat available at open, message delivery alone fails | Send `Bài đang phát là gì?`. Restore chat and choose Retry. | The original text and inline failure are visible. C keeps playing and elapsed time advances. Retry requires no retyping and shows C as the current track. |

## Automated Verification Commands

```bash
# Run frontend unit & component tests
cd src/frontend
npm run test -- AIHostChat

# Run linting check
npm run lint
```
