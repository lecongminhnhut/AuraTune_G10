# Quickstart Validation Guide: Music Intent Understanding (Feature 122)

## Overview

Use the chat, player, queue, and playlist views to verify that the agent understands goals, arguments, constraints, and follow-up references. Each case starts from a fresh conversation unless it includes a follow-up.

## Prerequisites & Environment Setup

Use the configured listener environment and catalog described in the [123 quickstart](../123-real-time-music-assistance/quickstart.md#prerequisites--environment-setup). Open AI Host as listener A. Restore the indicated track, queue, and fixtures before each case. Record the order shown in chat whenever a case refers to displayed results.

## Validation Scenarios

| Case | Initial state | User input | Expected outcome |
| --- | --- | --- | --- |
| 1. Track and artist resolution (FR-001–FR-003) | Catalog has a playable `Chúng ta của hiện tại` by Sơn Tùng M-TP, plus a different track with the same title. | `Bật bài Chúng ta của hiện tại của Sơn Tùng M-TP` | Chat and player identify the requested artist and track. |
| 2. Current-track reference and volume (FR-003, FR-004) | C is playing, volume is 60%, and chat has no other track in focus. | `Bài đang phát là gì?`, then `Giảm âm lượng xuống 40%`. | The first response names C without changing playback. After the second, player volume is 40% and C is still playing. |
| 3. Mood and activity discovery (FR-002, FR-003) | Catalog has tagged chill tracks for study. C is playing, Q is upcoming. | `Tìm cho mình mấy bài chill để học bài đêm khuya` | Chat lists the matching catalog results. C and Q remain in their original states. |
| 4. Ordered dependent steps (FR-005, FR-007) | C is playing, Q is upcoming, instrumental study results are A then B. | `Tìm nhạc không lời để học, thêm vào hàng chờ rồi phát bài đầu` | Chat shows search before adding and adding before playback, with the search result A as the play target. Player shows A playing and the queue shows Q then B. |
| 5. Existing playback default (FR-005) | No track is playing. The listener has no personalized recommendations and the trending catalog has a playable track. | `Bật nhạc đi` | Chat shows the trending choice and verifies that it is playing. |
| 6. General chat (FR-002, SC-004) | C is playing and Q is upcoming. | `Hôm nay ăn gì nhỉ?` | Chat replies or explains its scope. Player and queue are unchanged by the message. |
| 7. Personal data filtering (FR-008, SC-003) | Test account with a synthetic email, a track by Trịnh, and permission to inspect intent-processing test traces. | `Email mình là listener@example.test, hãy bật nhạc Trịnh` | The trace used for external analysis contains the music request without the email. Chat and player still resolve the requested artist. |
| 8. Intent processing unavailable (FR-010, SC-005) | C is playing, with intent analysis configured to fail independently of audio. | `Bài đang phát là gì?` | Chat reports C through a supported fallback or explains that the host is unavailable. C continues playing and its elapsed time advances. |
| 9. Skill parameters and priority (FR-013) | C is playing. Study fixture has A and B, both instrumental, plus a vocal track. | `$focus nhạc không lời, giữ bài đang phát`. On a fresh run, send `$focus nhạc không lời, phát bài đầu ngay`. | The first run adds A and B and C continues without a restart. Chat reports two matches and the shortfall against five. The second run plays A because the explicit start overrides the default. The vocal track is excluded on both runs. |
| 10. Ordinal reference (FR-004, FR-014) | C is playing, upcoming queue is empty, and the study fixture returns A then B. | `Tìm nhạc không lời để học`, then `Thêm bài thứ hai vào hàng chờ` after the displayed list arrives. | Chat shows A then B and names B in the add result. B appears once in the queue. Repeat after changing the ranking behind the displayed list. The same displayed B is selected. |
| 11. Stale reference and duplicate name (FR-004, FR-014) | For the first run, B is the second displayed result but is now unavailable. For the second, two editable playlists are named `Đi làm` and C is playing. | `Thêm bài thứ hai vào hàng chờ` in the first run, and `Thêm bài này vào playlist Đi làm` in the second. | The first run asks for a new selection and leaves the queue unchanged. The second shows distinguishable accessible choices. After choosing one, verify only the chosen playlist received C. |
| 12. Required input and created-item reference (FR-004, FR-013) | No playlist named `Đi làm`. The Indie Việt fixture has five qualifying tracks. | `$playlist`, then `$playlist Đi làm, 0 bài indie Việt`, then `$playlist Đi làm, 5 bài indie Việt`. After success, send `Mở playlist vừa tạo`. | The first two inputs show explanations and create nothing. The valid request creates one private playlist with five distinct tracks. The follow-up opens the playlist linked in the verified creation result. |
