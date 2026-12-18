# AuraTune AI Brain Service 🧠🎵

Service "Bộ não AI" cho nền tảng âm nhạc thông minh **AuraTune**, được xây dựng trên nền tảng **FastAPI (Python)** kết hợp cùng **Google Gemini API** (`gemini-2.5-flash`) với khả năng **Function Calling (Tools)** và **Streaming Server-Sent Events (SSE)** theo thời gian thực.

---

## 1. Kiến trúc & Tính năng cốt lõi

1. **AI Model**. Mặc định dùng `gemini-2.5-flash` qua SDK `google-genai` (API `v1beta`). Đặt `GEMINI_MODEL` để chọn model khác có hỗ trợ function calling. `GEMINI_CHAT_TIMEOUT_SECONDS` mặc định là 8 giây.
2. **ReAct & Function Calling**:
   - Tự động phân tích hội thoại người dùng để quyết định kích hoạt các công cụ điều khiển nhạc:
     - `play_playlist(playlist_id)`: Bật playlist (ví dụ: `lofi-chill`, `deep-focus`, `aura-mix`, `indie-viet`, `nang-len`, `dem-thanh-pho`).
     - `play_tracks(track_ids)`: Phát bài hát theo ID trong catalog Supabase.
     - `playback(action)`: Điều khiển playback (`pause`, `resume`, `next`, `previous`).
     - `set_volume(value)`: Tùy chỉnh âm lượng (0 - 100%).
     - `queue_add(track_ids)`: Thêm bài hát vào hàng đợi.
     - `clear_queue()`: Xóa hàng chờ (yêu cầu người dùng xác nhận trên chat `y/n`).
     - `like_track(track_id)`: Thả tim bài hát vào mục Yêu thích.
3. **Streaming SSE**:
   - `thinking`: Hiển thị accordion suy nghĩ, trạng thái tính toán.
   - `tool_call`: Bắn action payload cho Web Client thực thi ngay lập tức qua `PlayerContext` & `AppStore`.
   - `text`: Stream câu trả lời tự nhiên theo từng từ (typewriter).
   - `done`: Báo kết thúc luồng kèm thời gian xử lý và `provider`. Lượt Gemini có thêm `model` và `responseId` nếu API trả ID. Lượt fallback trong FastAPI có `reason`.
4. **Zero Audio Disruption & Safe Fallback**:
   - Nếu Gemini API quá tải hoặc rớt mạng, hệ thống tự động kích hoạt **Local Rule-Based NLU fallback** để thực hiện hành động mượt mà, không bao giờ làm ngắt nhạc đang phát.

---

## 2. Hướng dẫn khởi chạy

### Yêu cầu tiên quyết
- Python 3.10+ (Đã xác thực hoạt động ổn định trên Python 3.13 standard build `py -3.13`).
- Đã cấu hình `GEMINI_API_KEY` trong `src/ai-service/.env`, `src/.env` (dùng chung với backend) hoặc `.env` ở root project. Service đọc cả ba file nếu có; file đứng trước được ưu tiên.
- AI Host và tạo playlist bằng AI đọc kho nhạc qua `SUPABASE_URL` và `SUPABASE_SERVICE_ROLE_KEY`.
- AI Lyrics và tìm theo ngữ nghĩa dùng `INTERNAL_API_KEY` với cùng giá trị trong môi trường backend và AI. Backend gọi AI qua `AI_SERVICE_URL` (mặc định `http://localhost:8000`).
- Tìm theo ngữ nghĩa dùng model cục bộ `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`. Đặt `SEMANTIC_EMBEDDING_MODEL` nếu chạy từ thư mục model đã tải sẵn. Chuẩn bị model trên máy chạy AI trước khi triển khai để lượt tìm đầu tiên có thể dùng embedding trong thời hạn `SEMANTIC_AI_TIMEOUT_MS` của backend.

### Cài đặt thư viện
```bash
py -3.13 -m pip install -r src/ai-service/requirements.txt
```

### Khởi chạy service
- **Cách 1**: Chạy qua file script:
  - Windows: Chạy file `src/ai-service/start.bat` hoặc `src/ai-service/start.ps1`.
- **Cách 2**: Chạy lệnh uvicorn:
  ```bash
  py -3.13 -m uvicorn main:app --app-dir src/ai-service --host 0.0.0.0 --port 8000 --reload
  ```

---

## 3. Endpoints API

| Phương thức | Đường dẫn | Chức năng |
| :--- | :--- | :--- |
| `GET` | `/health` hoặc `/ai/health` | Kiểm tra trạng thái service, model Gemini, số lượng catalog |
| `POST` | `/ai/agent/stream` | Stream hội thoại và phát lệnh điều khiển âm nhạc qua SSE |
| `POST` | `/ai/playlist/generate` | Feature 064: Gemini chọn 10–20 bài từ kho nhạc Supabase theo mô tả (`playlist_generator.py`); thiếu key hoặc Gemini lỗi → 503 |

---

## 4. Kiểm thử độc lập

Chạy kịch bản kiểm thử luồng tương tác và kết nối Gemini:
```bash
py -3.13 src/ai-service/test_agent.py
```

Kiểm thử tự động cho tạo playlist bằng AI (Gemini và Supabase được thay bằng bản giả):
```bash
cd src/ai-service
python -m pip install -r requirements.txt pytest
python -m pytest tests
```
