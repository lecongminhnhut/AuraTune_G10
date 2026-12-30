# PA5-16 · Tìm kiếm và tương tác album

**Performed by:** Nguyễn Khánh Đăng (TV3)  
**Reviewed by:** Nguyễn Thanh Huy (chờ duyệt cuốn chiếu từng bộ UC; **bản nháp chờ `PA5-13` chốt chính thức**)  
**Edited by:** Nguyễn Khánh Đăng  

[Kế hoạch kiểm thử](../test-plan.md) · [Danh mục 840 mã](../case-index.csv) · [Rà soát PA5-07](../audit/pa5-07-search-album-schema.md) · [Catalog PA5-11](../database/pa5-11-migration-and-catalog.md) · [Tài khoản PA5-12](../audit/pa5-12-khoa-demo-accounts-and-roles.md) · [Mẫu ca PA5-02](../../../management/templates/pa5/test-case.md)

> **Trạng thái tài liệu:** Bản nháp hoàn chỉnh đủ **7 UC · 70 ca** trên nhánh `docs/pa5-16` (commit nền `6dd50cf`), chờ **`PA5-13`** chốt cuối và **Nguyễn Thanh Huy** duyệt từng bộ UC trước khi chạy ở `PA5-30`. Ưu tiên duyệt **3 UC Đợt 1 (30 ca)** trước để khởi động Đợt 1.

## 1. Cách chạy, quy ước và ràng buộc dữ liệu

- Mỗi hàng là một ca độc lập, kế thừa `Người thực hiện` (**Nguyễn Khánh Đăng**), `Điều kiện`, `Dữ liệu`, `Ca Spec Kit gốc` và `Phần đã sửa hoặc bổ sung` ở đầu mỗi UC. Khi chạy ở `PA5-30`, ghi SHA, ngày giờ, môi trường, trình duyệt, seed/snapshot, `Chế độ` thực tế, `Actual`, `Pass/Fail/Chưa chạy/Bị chặn` và mã bug cho mọi ca `Fail`.
- **Chế độ kiểm thử** (theo mẫu `PA5-02`):
  - `Dịch vụ thật`: chạy ứng dụng nối Express backend, AI Service và Supabase/index kiểm thử đã duyệt.
  - `Fixture`: cô lập phần phụ thuộc bằng phản hồi hoặc catalog định trước (ví dụ `pa5-pglite-v1` hoặc mock HTTP trong test harness).
  - `Fallback`: mô phỏng lỗi dịch vụ (`503`, timeout, lỗi định dạng, lỗi `localStorage`/clipboard) để kiểm cơ chế phục hồi; **không** tính kết quả fallback là thành công của dịch vụ thật hoặc ngữ nghĩa thật.
- **Không dùng nhãn `search_mode: "ai"` làm bằng chứng semantic:** Theo `PA5-07` (`DG-1`), ca ngữ nghĩa lời (`032`) và vector (`033`) phải kiểm đồng thời ID mong đợi, thứ hạng thực tế và chế độ thực thi (`semantic` vs `keyword_fallback`).
- **Ràng buộc kế thừa từ `PA5-11` và `PA5-12` (bắt buộc lưu ý khi thực thi):**
  - Toàn bộ `56` bài khả dụng trong seed `pa5-fixture-v1` trỏ `audio_url` tới `https://media.fixture.invalid/pa5/songs/<id>.mp3`. Do `src/backend/utils/audioSource.js` (dòng 63–65) chuyển hướng URL HTTP(S) legacy trực tiếp, các ca **phát nhạc thật qua `/stream`** cần nguồn media thử đã duyệt và một lượt kiểm `/stream`; nếu chưa có, ghi **`Bị chặn`**.
  - Supabase dùng chung hiện có `166/166` bài khả dụng (**0 bài ẩn / `admin_restricted` / xóa mềm** — `SUP-02`) và chưa có 13 cột audio mở rộng (`SUP-04`, chỉ có `duration`). Các ca đối chứng âm phải chạy trên fixture hoặc staging riêng được duyệt.
  - Theo `019_playable_catalog.sql` (`SUP-05`), `artist_preference = 'hidden'` chỉ ẩn bài **có `management_artist_id`**.
  - Các dòng alias trong `pa5-catalog-seed.sql` đặt `has_local_password = false` (`PA5-12`); các ca yêu cầu đăng nhập Listener, tách phiên `A/B` hoặc chặn `Guest` phải dùng phiên staging được cấp riêng qua kênh bảo mật của nhóm.

### Bảng ánh xạ dữ liệu chuẩn (`PA5-11` · `pa5-fixture-v1` / `PA5-12`)

| Bí danh | ID trong seed `PA5-11` | Vai trò / đặc tính kiểm thử |
| --- | --- | --- |
| `Guest` | *(không có phiên)* | Cửa sổ ẩn danh mới, không token/cookie. |
| `A`, `B` | `pa5-listener-a`, `pa5-listener-b` | Hai phiên Listener tách profile trình duyệt (staging cấp mật khẩu/OAuth riêng). |
| `PUB_ARTIST` | `9100001` (`AuraTune Public Artist`) | Nghệ sĩ `artist_visibility = 'public'`, liên kết tài khoản hoạt động. |
| `HID_ARTIST` | `9100002`, `9100003`, `9100004` | Nghệ sĩ `hidden`, `NULL` (unreviewed) và tài khoản bị khóa — bị loại khỏi `artist_profile_public`. |
| `ALB_51` | `9200001` (`Focus Beats 51`) | **51 bài khả dụng** (`9300001`–`9300051`, `track_number` `1..51`) kiểm biên hàng chờ **50/51**; cặp hòa `total_plays = 100` (`9300001`, `9300002`). |
| `ALB_MIX` | `9200002` (`Rainy Window Mixed`) | `9300052` (`#1`, lời ít trùng từ), `9300053` (`#2`, `admin_restricted`), `9300054` (`#3`, LRC), `9300055` (`#4`, `artist_preference='hidden'`), `9300056` (`#5`, `deleted_at`), `9300057` (`NULL`, metadata thưa, `plays=0`), `9300058` (`NULL`, metadata thưa, `plays=NULL`, featured `9100001`). Thứ tự khả dụng: `9300052, 9300054, 9300057, 9300058`. |
| `ALB_EMPTY` | `9200003` (`Empty Release`) | `0` bài hát. |
| `ALB_UNAVAIL` | `9200004` (`Unavailable Only`) | `2` bài (`9300059` restricted, `9300060` hidden), `0` bài phát được. |
| `ALB_HID` | `9200005` (`Hidden Artist Album`) | `9300061` (thuộc nghệ sĩ ẩn `9100002`, loại khỏi catalog) và `9300062` (`Quiet Rain Study`, `genre='workout'`, đối chứng lệch nhãn). |
| `PL_PUB`, `PL_PRIV`, `PL_SH` | `9400001`, `9400002`, `9400003` | Playlist `Public` (official), `Private` (A) và `Shared` (A → B). |

## 2. Phân bổ 70 ca và đối chiếu Spec Kit

| Nhóm | UC | Tính năng | Đợt | Dịch vụ thật | Fixture | Fallback | Tổng |
| --- | --- | --- | :-: | ---: | ---: | ---: | ---: |
| `030` | `UC-030-001` | `031` | 1 | 8 | 1 | 1 | 10 |
| `030` | `UC-030-004` | `031` | 1 | 7 | 2 | 1 | 10 |
| `080` | `UC-080-001` | `081` | 1 | 5 | 4 | 1 | 10 |
| `030` | `UC-030-002` | `032` | 2 | 3 | 5 | 2 | 10 |
| `030` | `UC-030-003` | `033` | 2 | 5 | 3 | 2 | 10 |
| `080` | `UC-080-002` | `082` | 2 | 9 | 1 | 0 | 10 |
| `080` | `UC-080-003` | `083` | 2 | 7 | 1 | 2 | 10 |
| **Tổng** | **7 UC** | | **30 / 40** | **44** | **17** | **9** | **70** |

| UC | Nguồn Spec Kit gốc | Quyết định rà soát (`Giữ / Sửa / Bổ sung`) |
| --- | --- | --- |
| `UC-030-001` | [031 quickstart](../../../../specs/030-search/031-metadata-search/quickstart.md) (API & UI 1–6) | **Giữ** tìm 4 loại, lọc/sắp xếp, rỗng, lỗi. **Bổ sung** biên 2/100 ký tự, phân trang không trùng giữ bộ lọc, và chống dữ liệu cũ khi ngắt dịch vụ (`-06`, `-08`, `-10`). |
| `UC-030-002` | [032 quickstart](../../../../specs/030-search/032-ai-lyrics-search/quickstart.md) (1–10), [spec](../../../../specs/030-search/032-ai-lyrics-search/spec.md) | **Sửa** timeout `5s → 3s` (`DISC-02`) và kỳ vọng `DG-1` Hướng A (`-02`: kiểm semantic thật, không tin nhãn `ai`). **Bổ sung** biên `200/201` ký tự, `>20` mục + lọc restricted, HTTP `429` không fallback, phản hồi ngược thứ tự (`-05`, `-07`, `-10`). |
| `UC-030-003` | [033 quickstart](../../../../specs/030-search/033-semantic-vector-search/quickstart.md) (1–13), [contract](../../../../specs/030-search/033-semantic-vector-search/contracts/semantic-search.md) | **Sửa** validator `valid → error/details` (`DISC-05`) và ghi đúng đường vào `?mode=semantic` (`SearchPage.jsx` không có tab semantic riêng). **Giữ** chặn `Guest` (`DG-2`), timeout `1.500 ms` (`DISC-03`), mood Việt + emoji, metadata thưa. **Tách** `SC-001` sang Mục 5. |
| `UC-030-004` | [031 spec](../../../../specs/030-search/031-metadata-search/spec.md) (`FR-019`), quickstart UI 4 | **Giữ** lưu, khử trùng, chạy lại, xóa 1/hết, reload. **Bổ sung** cô lập trình duyệt, chặn chuỗi rỗng, trần **10 mục** (`auratune-search-history-v1`), và lỗi `localStorage` vẫn tìm kiếm được (`-07..10`). |
| `UC-080-001` | [081 quickstart](../../../../specs/080-album-interaction/081-album-details/quickstart.md) (1–6) | **Giữ** catalog, URL trực tiếp, album rỗng, thiếu ảnh, 404, retry, race condition. **Bổ sung** thứ tự bài ẩn/`NULL` `track_number`, nút Back, và tải tăng dần >50 bài (`-05`, `-06`, `-09`). |
| `UC-080-002` | [082 quickstart](../../../../specs/080-album-interaction/082-album-tracklist/quickstart.md) (1–10), [UC-080-002](../../../requirements/use-cases/080-album-interaction/UC-080-002-album-tracklist.md) | **Sửa** kỳ vọng giữ hàng chờ theo **`PA4-D03`** (`DG-3`). **Bổ sung** ca phát lại trên trang album (lưu ý `AlbumPage.jsx` dòng 161 gọi `togglePlayback()` khi `albumIsActive`) và quyền phát của `Guest` (`DISC-08`). |
| `UC-080-003` | [083 quickstart](../../../../specs/080-album-interaction/083-save-and-share-album/quickstart.md) (1–8), [PR #121](https://github.com/lecongminhnhut/AuraTune_G10/pull/121) | **Sửa** kiểm **1 nút Share duy nhất** thay vì 5 nút mạng xã hội cũ (`DISC-10`). **Giữ** lưu/bỏ lưu migration `011`, cô lập A/B, nhắc đăng nhập `Guest`, mở link độc lập, rollback khi lỗi API và fallback clipboard. |

---

## 3. Bộ ca Đợt 1 (`30 ca` — ưu tiên duyệt sớm)

### UC-030-001 · Tìm kiếm theo metadata

[Đặc tả](../../../requirements/use-cases/030-search/UC-030-001-metadata-search.md) · Nhóm `030` · Tính năng `031` · [Spec Kit 031](../../../../specs/030-search/031-metadata-search/spec.md) · [Quickstart](../../../../specs/030-search/031-metadata-search/quickstart.md) · **Đợt 1** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Mở `/search` ở phiên `Guest` hoặc `A`; catalog có đủ 4 loại thực thể (`ALB_51`, `PUB_ARTIST`, `PL_PUB`, `PL_PRIV`, `HID_ARTIST`), > 20 bài để kiểm phân trang.
- **Phần đã sửa / bổ sung:** Bổ sung biên `q` `1/2` ký tự và `100/101` ký tự, kiểm không trùng ID khi bấm `Load More` và xác nhận dữ liệu cũ không xuất hiện khi ngắt dịch vụ.

| Mã ca | Chế độ | Bước chạy / Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-030-001-01"></a>`PA5-TC-030-001-01` | Dịch vụ thật | Mở `/search`, chọn tab `Tracks`, nhập tên bài `Quiet Study Pulse 01` (`9300001`) rồi gửi; bấm Play trên dòng kết quả *(cần media thật cho `/stream`)*. | Trả về đúng bài `9300001` thuộc nhóm `Tracks`, hiển thị đủ tên/nghệ sĩ/album; khi có media thật thì phát đúng ID `9300001`. |
| <a id="pa5-tc-030-001-02"></a>`PA5-TC-030-001-02` | Dịch vụ thật | Chọn tab `Artists`, tìm `AuraTune Public Artist` (`9100001`); thử tìm thêm `AuraTune Hidden Artist` (`9100002`). | Thấy đúng hồ sơ công khai `9100001`, mở vào trang nghệ sĩ; không lộ hồ sơ ẩn `9100002`. |
| <a id="pa5-tc-030-001-03"></a>`PA5-TC-030-001-03` | Dịch vụ thật | Chọn tab `Albums`, tìm `Rainy Window Mixed` (`9200002`) rồi bấm vào thẻ album. | Trả đúng album `9200002` và điều hướng tới `/album/9200002`. |
| <a id="pa5-tc-030-001-04"></a>`PA5-TC-030-001-04` | Dịch vụ thật | Ở phiên `Guest`, chọn tab `Playlists`, tìm từ khóa `PA5` (`PL_PUB`, `PL_PRIV`, `PL_SH`). | Chỉ hiển thị playlist `Public` (`9400001`); `Private` (`9400002`) và `Shared` (`9400003`) không lộ ra ngoài. |
| <a id="pa5-tc-030-001-05"></a>`PA5-TC-030-001-05` | Dịch vụ thật | Chọn tab `Tracks`, tìm từ khóa chung (ví dụ `0`), đổi sắp xếp từ `Relevance` sang `Most played` (`plays`) rồi sang `Title`. | Thứ tự khớp đối chứng DB (`plays`: `9300003` với `5000` đứng trước `9300007` với `2100`; `Title`: theo chữ cái). Đổi sang tab `Artists` thì ẩn `genre`, `release_year` và lựa chọn `plays`/`newest`. |
| <a id="pa5-tc-030-001-06"></a>`PA5-TC-030-001-06` | Dịch vụ thật | Nhập lần lượt chuỗi rỗng `   `, `1` ký tự (`a`), `2` ký tự (`lo`), `100` ký tự và `101` ký tự rồi gửi. | Chuỗi rỗng/`1` ký tự/`101` ký tự không gửi request tìm kiếm (API trực tiếp trả `400 VALIDATION_ERROR`); `2` ký tự và `100` ký tự được chấp nhận. |
| <a id="pa5-tc-030-001-07"></a>`PA5-TC-030-001-07` | Dịch vụ thật | Gõ từ khóa không khớp (`khongtontai999xyz`) và gửi. | Hiện trạng thái rỗng rõ ràng (`No results for “khongtontai999xyz”`), API trả `200`, `data: []`, `has_more: false`. |
| <a id="pa5-tc-030-001-08"></a>`PA5-TC-030-001-08` | Fixture | Dùng fixture > 20 bài khớp bộ lọc `genre=lofi` (`limit=20, offset=0`), gửi tìm rồi bấm `Load More`. | Trang đầu ≤ 20 mục; `Load More` gọi đúng `next_offset`, giữ nguyên `genre=lofi`, ghép thêm mục mới không trùng ID, dừng khi `has_more=false`. |
| <a id="pa5-tc-030-001-09"></a>`PA5-TC-030-001-09` | Dịch vụ thật | Sau khi tìm `Rainy Window Mixed`, focus ô tìm kiếm và bấm lại truy vấn đó trong danh sách gần đây. | Ô nhập và URL `?q=...` dùng đúng chữ đã lưu và trả lại đúng kết quả `9200002`. |
| <a id="pa5-tc-030-001-10"></a>`PA5-TC-030-001-10` | Fallback | Đang có kết quả từ truy vấn A, ngắt endpoint `GET /api/v1/search` (hoặc trả `500`), gửi truy vấn B rồi khôi phục và bấm `Retry`. | Hiển thị thông báo lỗi kèm nút `Retry`; kết quả của truy vấn A **không** xuất hiện như kết quả của B. Sau `Retry` khi dịch vụ phục hồi thì hiện đúng kết quả B. |

### UC-030-004 · Quản lý lịch sử tìm kiếm cục bộ

[Đặc tả](../../../requirements/use-cases/030-search/UC-030-004-manage-local-search-history.md) · Nhóm `030` · Tính năng `031` · [Spec Kit 031](../../../../specs/030-search/031-metadata-search/spec.md) (`FR-019`) · [Quickstart](../../../../specs/030-search/031-metadata-search/quickstart.md) (UI 4) · **Đợt 1** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Mở `/search` trên profile trình duyệt sạch (`localStorage` key `auratune-search-history-v1` rỗng); kiểm thêm một profile trình duyệt độc lập thứ hai cho ca cô lập.
- **Phần đã sửa / bổ sung:** Ghi rõ key lưu trữ, trần **10 mục** (`SEARCH_HISTORY_LIMIT = 10` trong `src/frontend/src/utils/searchHistory.js`), hành vi từ chối rỗng và fallback bộ nhớ tạm khi `localStorage` bị chặn.

| Mã ca | Chế độ | Bước chạy / Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-030-004-01"></a>`PA5-TC-030-004-01` | Dịch vụ thật | Gửi truy vấn hợp lệ `lofi focus`, sau đó focus lại ô tìm kiếm. | Dropdown `Search history` mở ra và hiển thị `lofi focus` ở vị trí đầu tiên; key `auratune-search-history-v1` chứa mục này. |
| <a id="pa5-tc-030-004-02"></a>`PA5-TC-030-004-02` | Dịch vụ thật | Tìm lần lượt `query one`, `query two`, rồi tìm lại `query one`. | Không tạo mục trùng; chỉ còn 1 dòng `query one` và được đẩy lên đầu danh sách trước `query two`. |
| <a id="pa5-tc-030-004-03"></a>`PA5-TC-030-004-03` | Dịch vụ thật | Focus ô tìm kiếm và bấm vào mục cũ `query two`. | Dropdown đóng, ô nhập và URL `?q=query+two` cập nhật đúng chữ cũ, kết quả tìm kiếm làm mới tương ứng. |
| <a id="pa5-tc-030-004-04"></a>`PA5-TC-030-004-04` | Dịch vụ thật | Mở dropdown khi có `query one`, `query two`, bấm nút `Remove` cạnh `query two`. | Chỉ `query two` bị xóa; `query one` còn nguyên; `localStorage` cập nhật đúng 1 phần tử. |
| <a id="pa5-tc-030-004-05"></a>`PA5-TC-030-004-05` | Dịch vụ thật | Mở dropdown khi có nhiều mục, bấm `Clear all`. | Danh sách lịch sử trống và dropdown không còn hiển thị khi focus lại; `auratune-search-history-v1` bị xóa. |
| <a id="pa5-tc-030-004-06"></a>`PA5-TC-030-004-06` | Dịch vụ thật | Lưu 2 mục, xóa 1 mục rồi bấm `F5` tải lại trang `/search`. | Sau reload, focus ô tìm kiếm đọc lại đúng 1 mục còn lại từ `localStorage`. |
| <a id="pa5-tc-030-004-07"></a>`PA5-TC-030-004-07` | Dịch vụ thật | Sau khi lưu lịch sử ở profile trình duyệt 1, mở `/search` ở profile/cửa sổ ẩn danh riêng. | Cửa sổ riêng không thấy lịch sử tìm kiếm của profile 1 (cô lập theo trình duyệt). |
| <a id="pa5-tc-030-004-08"></a>`PA5-TC-030-004-08` | Fixture | Gửi chuỗi rỗng/khoảng trắng `   `, hoặc gọi `addSearchHistory('')` và `addSearchHistory('   ')`. | Không thêm mục rỗng hoặc chỉ khoảng trắng vào lịch sử; danh sách hiện tại giữ nguyên. |
| <a id="pa5-tc-030-004-09"></a>`PA5-TC-030-004-09` | Fixture | Nạp 10 truy vấn `q1`..`q10` (mới nhất `q10`), sau đó thêm `q11` (tổng 11 lượt). | Lịch sử giữ đúng **10 mục**, `q11` đứng đầu và mục cũ nhất `q1` bị đẩy ra ngoài. |
| <a id="pa5-tc-030-004-10"></a>`PA5-TC-030-004-10` | Fallback | Chặn ghi/đọc `window.localStorage` (ném `SecurityError`/`QuotaExceededError`), sau đó thực hiện tìm kiếm metadata. | Ứng dụng không văng lỗi; tìm kiếm cơ bản vẫn trả kết quả bình thường và lịch sử vẫn dùng được trong bộ nhớ tạm của phiên hiện tại. |

### UC-080-001 · Xem chi tiết album

[Đặc tả](../../../requirements/use-cases/080-album-interaction/UC-080-001-album-details.md) · Nhóm `080` · Tính năng `081` · [Spec Kit 081](../../../../specs/080-album-interaction/081-album-details/spec.md) · [Quickstart](../../../../specs/080-album-interaction/081-album-details/quickstart.md) · **Đợt 1** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Mở ở phiên `Guest` hoặc `A`; dùng các album xác định `ALB_51` (`9200001`), `ALB_MIX` (`9200002`), `ALB_EMPTY` (`9200003`), và ID không tồn tại (`99999999`).
- **Phần đã sửa / bổ sung:** Bổ sung kiểm tra thứ tự `track_number ASC NULLS LAST, song_id ASC` khi có bài ẩn/restricted/deleted (`9200002`), khôi phục qua nút `Back`, race condition đổi album nhanh qua `AppStore.loadAlbumDetails`, và nút `Hiện thêm bài hát` ở biên `50/51`.

| Mã ca | Chế độ | Bước chạy / Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-080-001-01"></a>`PA5-TC-080-001-01` | Dịch vụ thật | Từ trang chủ/tìm kiếm bấm mở album `Focus Beats 51` (`9200001`). | Hiện đúng tên album, nghệ sĩ (`AuraTune Public Artist`, link `/artist/9100001`), năm `2026`, ảnh bìa, tổng số bài `51 bài hát`, tổng thời lượng dạng `h:mm:ss` hoặc `m:ss`, và thứ tự bài `1..51`. |
| <a id="pa5-tc-080-001-02"></a>`PA5-TC-080-001-02` | Dịch vụ thật | Dán trực tiếp URL `/album/9200001` trên tab mới (chưa qua catalog). | Dữ liệu hiển thị giống hệt khi mở từ catalog (cùng tên, nghệ sĩ, số bài và thứ tự). |
| <a id="pa5-tc-080-001-03"></a>`PA5-TC-080-001-03` | Dịch vụ thật | Mở `/album/9200003` (`Empty Release`, 0 bài). | Hiện metadata hợp lệ (`0 bài hát`, thời lượng `—`), trạng thái rỗng `Album chưa có bài hát`, nút `Phát album` bị vô hiệu hóa. |
| <a id="pa5-tc-080-001-04"></a>`PA5-TC-080-001-04` | Fixture | Mở album có `coverArt: null`, `releaseYear: null` và bài có `duration: null`. | Hiển thị ảnh thay thế (artwork fallback), `Chưa có năm phát hành`, thời lượng `—`; không tự bịa metadata hay thời lượng. |
| <a id="pa5-tc-080-001-05"></a>`PA5-TC-080-001-05` | Fixture | Mở `/album/9200002` (`Rainy Window Mixed` có bài restricted `9300053`, hidden `9300055`, deleted `9300056`, `NULL` `track_number` `9300057` & `9300058`). | Chỉ các bài đủ điều kiện hiển thị đúng thứ tự `9300052 (1), 9300054 (3), 9300057 (NULL), 9300058 (NULL)`; `NULL` đứng cuối xếp tăng dần theo `song_id`. |
| <a id="pa5-tc-080-001-06"></a>`PA5-TC-080-001-06` | Dịch vụ thật | Mở `/album/9200001`, bấm chuyển sang `/album/9200002`, sau đó bấm nút `Back` của trình duyệt. | Khôi phục đúng `/album/9200001` và đúng metadata của `9200001` mà không kẹt ở dữ liệu của `9200002`. |
| <a id="pa5-tc-080-001-07"></a>`PA5-TC-080-001-07` | Dịch vụ thật | Mở trực tiếp `/album/99999999` (ID không tồn tại). | API trả `404 NOT_FOUND`; giao diện hiện `Không tìm thấy album` và không hiển thị dữ liệu của album khác. |
| <a id="pa5-tc-080-001-08"></a>`PA5-TC-080-001-08` | Fixture | Làm chậm phản hồi `GET /albums/9200001`, chuyển ngay sang `/album/9200002` (trả về trước), rồi để phản hồi cũ của `9200001` về sau. | Trang vẫn hiển thị đúng `9200002`; phản hồi trễ của `9200001` không ghi đè dữ liệu hiện tại của `9200002` (nhờ key theo `albumId` và `albumRequestIds`). |
| <a id="pa5-tc-080-001-09"></a>`PA5-TC-080-001-09` | Fixture | Mở `/album/9200001` (`51` bài > `MAX_QUEUE_ITEMS = 50`), kiểm số dòng ban đầu rồi bấm `Hiện thêm bài hát`. | Ban đầu hiển thị tối đa `50` bài và có nút `Hiện thêm bài hát`; sau khi bấm hiển thị đủ bài thứ `51` (`9300051`). |
| <a id="pa5-tc-080-001-10"></a>`PA5-TC-080-001-10` | Fallback | Cô lập `GET /api/v1/albums/9200001` trả lỗi `503`, mở `/album/9200001`, sau đó khôi phục API và bấm `Retry`. | Hiện `Không tải được chi tiết album` có nút thử lại; sau khi bấm thử lại tải đúng album `9200001`. |

---

## 4. Bộ ca Đợt 2 (`40 ca` — có 20 ca AI kèm đủ trường `PA5-02`)

### UC-030-002 · Tìm bài theo lời bằng AI

[Đặc tả](../../../requirements/use-cases/030-search/UC-030-002-ai-lyrics-search.md) · Nhóm `030` · Tính năng `032` · [Spec Kit 032](../../../../specs/030-search/032-ai-lyrics-search/spec.md) · [Quickstart](../../../../specs/030-search/032-ai-lyrics-search/quickstart.md) · **Đợt 2** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Mở `/search?type=lyrics` (tab `AI Lyrics`). Dùng bài `9300052` (*"Thành phố ngủ chỉ còn tiếng mưa rơi bên khung cửa"*), `9300054` (LRC), bài restricted `9300053`, và fixture > 20 bài khớp lời. Lưu ý hiện trạng `PA5-07`: **`DISC-01` (`DG-1` Hướng A)** đang chờ nâng cấp `POST /ai/search/lyrics` dùng index `songs_lyrics` ở `PA5-21`, và **`DISC-02`** timeout mặc định `lyricsAiClient.js` đang `10000 ms` thay vì `3000 ms`.
- **Phần đã sửa / bổ sung:** Đổi kỳ vọng timeout từ `5s` sang `3s`, yêu cầu đánh giá thứ hạng thực với câu ít trùng từ thay vì tin nhãn `meta.search_mode: "ai"`, thêm biên `200/201` ký tự, lọc quyền sau phân trang, HTTP `429` không fallback, và phản hồi ngược thứ tự.

| Mã ca | Chế độ | Bước chạy / Thao tác | Đầu vào AI | Tiêu chí đánh giá đầu ra | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| <a id="pa5-tc-030-002-01"></a>`PA5-TC-030-002-01` | Dịch vụ thật | Mở tab `AI Lyrics`, nhập mảnh lời 3 từ chưa đủ câu `tiếng mưa rơi` rồi gửi. | `"tiếng mưa rơi"` (bài gốc `9300052`, có lời chuẩn hóa khớp 3 từ). | Ghi `id`, `rank`, `meta.search_mode` thực tế và độ trễ; ID `9300052` phải nằm ở trang đầu (`offset=0, limit=20`). | Trả về bài `9300052` kèm đoạn lời khớp; nếu có media thật thì bấm phát được đúng ID `9300052`. |
| <a id="pa5-tc-030-002-02"></a>`PA5-TC-030-002-02` | Dịch vụ thật | Đăng nhập `A`, gửi câu diễn đạt lại ít/không trùng từ so với lời gốc `9300052` *(chỉ kỳ vọng Pass sau `PA5-21` — `DG-1` Hướng A)*. | `"cảnh đêm cô đơn buồn bã"` (0 từ trùng với lời `9300052`). | **Không** dùng nhãn `search_mode: "ai"` làm bằng chứng; kiểm `9300052` xuất hiện ở top 5 nhờ vector `songs_lyrics` và ghi rõ mode + rank thực tế. | Ở chế độ semantic thật: `9300052` có trong top 5. Nếu vẫn chạy lexical cũ (như `394a502` trả rỗng): ghi đúng **`Fail`**, nối bug `DISC-01` chờ `PA5-21` retest. |
| <a id="pa5-tc-030-002-03"></a>`PA5-TC-030-002-03` | Fixture | Dùng fixture 2 bài công khai cùng khớp cụm lời `khung cửa` (`9300052` và `9300054` có lời LRC), khác tên/nghệ sĩ; gửi `bên khung cửa`. | `"bên khung cửa"` trên fixture gồm `9300052` (plain) và `9300054` (LRC có timestamp). | Cả 2 ID xuất hiện đầy đủ, không lộ timestamp `[00:05.00]` trong câu trích; chọn từng dòng trỏ đúng ID. | Phân biệt rõ 2 bài qua tên/nghệ sĩ/trích lời sạch; phát từng dòng nạp đúng ID tương ứng. |
| <a id="pa5-tc-030-002-04"></a>`PA5-TC-030-002-04` | Fixture | Nhập cụm `< 3` từ (`tiếng mưa` hoặc `   một   hai   `) rồi bấm `Search`. | Đầu vào không hợp lệ (< 3 từ sau chuẩn hóa khoảng trắng). | Không phát sinh request `GET /api/v1/search/lyrics` hoặc `POST /ai/search/lyrics`. | Hiện cảnh báo nhập tối thiểu 3 từ và tối đa 200 ký tự; không gửi yêu cầu mạng. |
| <a id="pa5-tc-030-002-05"></a>`PA5-TC-030-002-05` | Fixture | Nhập câu ≥ 3 từ có độ dài sau cắt khoảng trắng đúng `200` ký tự, sau đó thử `201` ký tự (kèm khoảng trắng thừa đầu/cuối). | Hai chuỗi kiểm biên: `len(trim) == 200` và `len(trim) == 201`. | `200` ký tự được gửi bình thường (sau trim); `201` ký tự bị chặn tại client/validator. | Mốc `200` gửi được; mốc `201` hiện thông báo lỗi độ dài và không gọi AI Service. |
| <a id="pa5-tc-030-002-06"></a>`PA5-TC-030-002-06` | Dịch vụ thật | Sau khi có kết quả cũ của `tiếng mưa rơi`, gửi truy vấn không khớp `zxcvb qwert asdfg`. | `"zxcvb qwert asdfg"` (nhãn không có bài khớp). | Trả `data: []`; kết quả cũ biến mất hoàn toàn. | Hiện trạng thái rỗng `No lyric matches` kèm hướng dẫn đổi mảnh lời; không còn dòng cũ. |
| <a id="pa5-tc-030-002-07"></a>`PA5-TC-030-002-07` | Fixture | Fixture `25` bài khớp lời công khai + `1` bài gần khớp bị `admin_restricted=true` (`9300053`); gửi truy vấn rồi bấm `Load More`. | Truy vấn khớp 26 bản ghi (trong đó 1 bản ghi bị hạn chế). | Trang 1 ≤ 20 ID, bài `9300053` bị loại trước phân trang; `Load More` trả phần còn lại (`5` bài), `0` trùng ID. | Tải đủ 25 bài công khai qua 2 lượt (`20 + 5`), không lộ `9300053`, không trùng ID. |
| <a id="pa5-tc-030-002-08"></a>`PA5-TC-030-002-08` | Fallback | Cho `POST /ai/search/lyrics` trả HTTP `503`; gửi truy vấn khớp lời `tiếng mưa rơi`. | `"tiếng mưa rơi"` với phản hồi AI `503 AI_SERVICE_UNAVAILABLE`. | Tự động fallback về lyrics-only lexical, `meta.search_mode == "keyword_fallback"`, xếp exact phrase trước word match, không khớp title/artist. | Hiện kết quả `9300052` kèm banner cảnh báo fallback có nút `Dismiss`; bấm `Dismiss` ẩn banner cho lượt hiện tại, tìm lượt mới banner reset. |
| <a id="pa5-tc-030-002-09"></a>`PA5-TC-030-002-09` | Fallback | Giữ phản hồi AI trễ `> 3.000 ms` *(sửa `lyricsAiClient.js` từ `10000 ms` về `3000 ms` ở `PA5-21`)*. | `"tiếng mưa rơi"` với độ trễ AI giả lập `3.500 ms`. | Tự kích hoạt fallback trong ngưỡng ~`3s` mà không bắt người dùng gửi lại; phản hồi AI về muộn không được ghi đè. | Chuyển sang `keyword_fallback` kèm banner thông báo; nếu vẫn chờ tới 10s thì ghi **`Fail`**, nối bug `DISC-02`. |
| <a id="pa5-tc-030-002-10"></a>`PA5-TC-030-002-10` | Fixture | Gửi yêu cầu 1 (trả chậm), gửi tiếp yêu cầu 2 khác chữ (trả nhanh), rồi cho yêu cầu 1 về sau. | Cặp 2 truy vấn hợp lệ trả ngược thứ tự. | `requestId` / `AbortController` loại bỏ hoàn toàn phản hồi của yêu cầu 1; không tự động phát nhạc. | Chỉ kết quả và thông báo của yêu cầu 2 được hiển thị; player giữ nguyên cho tới khi người dùng chọn phát. *(Ghi chú bổ sung khi chạy kiểm tra API: HTTP `429` **không** được kích hoạt fallback `503`.)* |

### UC-030-003 · Tìm nhạc theo ngữ nghĩa

[Đặc tả](../../../requirements/use-cases/030-search/UC-030-003-semantic-vector-search.md) · Nhóm `030` · Tính năng `033` · [Spec Kit 033](../../../../specs/030-search/033-semantic-vector-search/spec.md) · [Quickstart](../../../../specs/030-search/033-semantic-vector-search/quickstart.md) · [Contract](../../../../specs/030-search/033-semantic-vector-search/contracts/semantic-search.md) · **Đợt 2** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Mở `/search?mode=semantic` *(lưu ý `SearchPage.jsx` dòng 18 chưa có tab semantic riêng)* hoặc ô `SemanticSearch` trên `TopBar`. Dùng phiên `A` (trừ ca `-05` dùng `Guest`), model `paraphrase-multilingual-MiniLM-L12-v2` + ChromaDB index ghim theo catalog `PA5-11` (`HF_HUB_OFFLINE=1` nếu offline). Lưu ý hiện trạng `PA5-07`: **`DISC-03`** (`semanticAiClient.js` mặc định `10000 ms` thay vì `1500 ms`), **`DISC-04` (`DG-2` bắt buộc Listener)** đang chờ sửa ở `PA5-21`.
- **Phần đã sửa / bổ sung:** Sửa assertion validator từ `valid` sang `{ error }` (FE) / `{ details }` (BE); giữ kiểm chặn `Guest` (`DG-2`); ghi rõ không có nút `Dismiss` trên banner fallback `SemanticResults` (`SearchPage.jsx` dòng 128). Bộ đo **`SC-001` (≥ 100 truy vấn)** tách riêng tại Mục 5.

| Mã ca | Chế độ | Bước chạy / Thao tác | Đầu vào AI | Tiêu chí đánh giá đầu ra | Kết quả mong đợi |
| --- | --- | --- | --- | --- | --- |
| <a id="pa5-tc-030-003-01"></a>`PA5-TC-030-003-01` | Dịch vụ thật | Đăng nhập `A`, mở `/search?mode=semantic`, nhập mô tả nhạc không lời nhẹ để học không chứa tiêu đề mẫu. | `"giai điệu nền nhẹ nhàng giúp tập trung học sâu ban đêm"` (không chứa `Midnight Coffee`, `Quiet Study`). | `meta.search_mode == "semantic"`, `vector_enabled == true`; có ít nhất 1 bài `lofi`/`ambient`/`chill` được chấm phù hợp (≥ 4/5) trong top 5. | Hiển thị kết quả `Semantic matches` có bài phù hợp trong top 5; ghi ID, thứ hạng, độ trễ và model/index. |
| <a id="pa5-tc-030-003-02"></a>`PA5-TC-030-003-02` | Dịch vụ thật | Đăng nhập `A`, gửi truy vấn nhạc chạy bộ sôi động trên cùng catalog. | `"nhạc chạy bộ sôi động nhịp nhanh"` (đối chứng: `9300003`/`9300007`/`9300014` `workout`/`edm` vs `9300001`/`9300011` `lofi`/`ambient`). | `meta.search_mode == "semantic"`; bài gắn nhãn tập luyện/sôi động đứng trên bài nhẹ dùng làm đối chứng. | Top kết quả ưu tiên bài năng lượng cao trước bài nhẹ; ghi rank từng ID đối chứng. |
| <a id="pa5-tc-030-003-03"></a>`PA5-TC-030-003-03` | Dịch vụ thật | Đăng nhập `A`, gửi mô tả mood tiếng Việt kèm dấu câu và emoji. | `"nhạc buồn trời mưa đêm khuya... 🌧️💔"`. | Chuẩn hóa giữ nghĩa (cả FE lẫn BE validator đều chấp nhận, không văng lỗi); `meta.search_mode == "semantic"`. | Trả bài buồn/ballad phù hợp (`9300005`, `9300015`, `9300025`, `9300052`) và có thể chọn phát. |
| <a id="pa5-tc-030-003-04"></a>`PA5-TC-030-003-04` | Dịch vụ thật | Đăng nhập `A`, tìm bài ít metadata nhưng có đặc trưng/thể loại phù hợp (`9300057`, `9300058` thiếu `lyrics` & `image_url`). | `"lofi calm short under 3 minutes"` (chiều `lyrics` vắng → tái chuẩn hóa trọng số `metadata`/`audio`). | Bài metadata thưa vẫn được tính điểm, không bị loại bỏ hoặc crash; mở đúng bản ghi (`9300057` `175s` < `180s`). | Hiển thị và mở đúng bài ít metadata; không bịa `lyrics` hoặc `image_url`. |
| <a id="pa5-tc-030-003-05"></a>`PA5-TC-030-003-05` | Fixture | Từ phiên `Guest` (không Authorization header), gọi `GET /api/v1/search?q=lofi+chill&mode=semantic` *(chỉ kỳ vọng Pass sau `PA5-21` — `DG-2`)*. | Truy vấn hợp lệ gửi từ phiên `Guest`. | Backend từ chối (`401`) **trước khi** gọi Privacy Guard hoặc AI Service (`aiSearch` call count == `0`). | Khách bị chặn / yêu cầu đăng nhập; không phát sinh request tới dịch vụ vector. Nếu vẫn trả `200` như `394a502`: ghi **`Fail`**, nối bug `DISC-04`. |
| <a id="pa5-tc-030-003-06"></a>`PA5-TC-030-003-06` | Fixture | Đăng nhập `A`, thử truy vấn chứa PII giả (tên/email profile của `A`), chuỗi rỗng `   `, và chuỗi `151` ký tự; kiểm payload gửi đi AI Service. | (a) `"music for listener-a@fixture.invalid"`; (b) `"   "`; (c) chuỗi `151` ký tự. | (a) Privacy Guard chặn không gửi PII tới AI Service và chuyển `keyword_fallback`; (b)(c) FE `validateSemanticQuery` trả `{ error != null }`, BE trả `{ details.length > 0 }` (`400 VALIDATION_ERROR`). | Không có email/tên profile xuất hiện trong request AI/log/error; chuỗi rỗng & `151` ký tự bị chặn tại chỗ (không còn kiểm trường `valid` cũ). |
| <a id="pa5-tc-030-003-07"></a>`PA5-TC-030-003-07` | Fixture | Cho AI trả ứng viên trùng `song_id`, điểm hòa nhau, và 1 bài bị hạn chế (`9300053`), kiểm biên phân trang `limit=20, offset=0/20`. | Danh sách ứng viên giả lập có duplicate ID, tie score, và `9300053`. | Loại trùng (giữ điểm cao nhất), loại `9300053`, tie-break theo `total_plays DESC, song_id ASC`; không cắt đôi/trùng qua các trang. | Chỉ còn bài đủ điều kiện, không trùng, đúng thứ tự điểm và tie-break `total_plays`/`song_id`. |
| <a id="pa5-tc-030-003-08"></a>`PA5-TC-030-003-08` | Fallback | Kéo dài phản hồi `POST /ai/recommend` (`purpose: "semantic_search"`) quá `1.500 ms` *(sửa `semanticAiClient.js` từ `10000 ms` về `1500 ms` ở `PA5-21`)*. | `"lofi chill"` với độ trễ AI giả lập `2.000 ms`. | Kích hoạt `keyword_fallback` tại mốc `1.500 ms`, trả `200`, `meta.search_mode == "keyword_fallback"`, phản hồi trễ không ghi đè. | Hiện banner `"Semantic search is temporarily unavailable. Showing keyword results."` và đúng kết quả từ khóa. Nếu chờ 10s thì ghi **`Fail`**, nối bug `DISC-03`. |
| <a id="pa5-tc-030-003-09"></a>`PA5-TC-030-003-09` | Fallback | Cho dịch vụ vector trả JSON sai cấu trúc (hoặc `ID` không có trong catalog / `ai_reason` chứa PII). | Phản hồi AI lỗi schema hoặc không an toàn. | Validator an toàn từ chối payload AI và tự động chuyển sang `keyword_fallback` (hoặc trạng thái rỗng rõ ràng), không lộ stack trace. | Không crash giao diện; hiển thị kết quả fallback kèm banner hoặc trạng thái rỗng rõ ràng. |
| <a id="pa5-tc-030-003-10"></a>`PA5-TC-030-003-10` | Dịch vụ thật | Đăng nhập `A`, bấm phát một kết quả từ chế độ `semantic` *(cần media thật cho `/stream`)*. | Kết quả hợp lệ từ `UC-030-003` (`search_mode == "semantic"`). | Ghi `song_id`, nguồn media, đồng hồ phát (2 mẫu cách nhau 1s), `search_mode`, tên model/index và độ trễ (`ms`). | Player phát đúng ID đã chọn, đồng hồ tiến lên bình thường; đủ bằng chứng loại kết quả, model/index và độ trễ. |

### UC-080-002 · Phát danh sách bài trong album

[Đặc tả](../../../requirements/use-cases/080-album-interaction/UC-080-002-album-tracklist.md) · Nhóm `080` · Tính năng `082` · [Spec Kit 082](../../../../specs/080-album-interaction/082-album-tracklist/spec.md) · [Quickstart](../../../../specs/080-album-interaction/082-album-tracklist/quickstart.md) · **Đợt 2** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Dùng `ALB_51` (`9200001`), `ALB_MIX` (`9200002`), `ALB_EMPTY` (`9200003`), `ALB_UNAVAIL` (`9200004`), và hàng chờ sẵn có bài ngoài album `Q1` (`9300062`). *(Các ca kiểm âm thanh thật cần media hợp lệ thay `media.fixture.invalid` — nếu chưa có ghi `Bị chặn`.)*
- **Phần đã sửa / bổ sung:** Chốt kỳ vọng giữ bài ngoài album phía **sau** album theo **`PA4-D03` (`DG-3`)**; thêm kiểm tra **phát lại trên trang album** khi `albumIsActive` (lưu ý `AlbumPage.jsx` dòng 161 hiện gọi `togglePlayback()` thay vì phát lại — kiểm tra quyết định ở `PA5-21`); theo dõi PR `#140` và quyền phát của `Guest` (`DISC-08`).

| Mã ca | Chế độ | Bước chạy / Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-080-002-01"></a>`PA5-TC-080-002-01` | Dịch vụ thật | Mở `/album/9200002` khi `Shuffle` đang bật và queue trống, bấm nút `Phát album`. | `Shuffle` tự tắt; bắt đầu từ bài khả dụng đầu tiên (`9300052`), queue nạp đúng thứ tự khả dụng `9300052, 9300054, 9300057, 9300058` ở thanh dưới mà không tự mở full-screen player. |
| <a id="pa5-tc-080-002-02"></a>`PA5-TC-080-002-02` | Dịch vụ thật | Mở `/album/9200002`, chọn phát trực tiếp bài giữa `9300054` (track #3). | `9300054` trở thành bài đang phát; chỉ các bài khả dụng **sau** nó (`9300057, 9300058`) xếp ngay sau trong hàng chờ. |
| <a id="pa5-tc-080-002-03"></a>`PA5-TC-080-002-03` | Dịch vụ thật | Đang phát `Q1` (`9300062`), mở `/album/9200002` và bấm `Thêm tất cả vào danh sách chờ`. | `Q1` không bị ngắt; các bài khả dụng của `9200002` được nối vào cuối hàng chờ đúng thứ tự, không lặp bài đang có. |
| <a id="pa5-tc-080-002-04"></a>`PA5-TC-080-002-04` | Dịch vụ thật | Chuẩn bị hàng chờ có sẵn bài ngoài album `Q1` ở upcoming, mở `/album/9200002` và bấm `Phát album` (kiểm cả lần phát đầu lẫn **phát lại khi album đang phát** trên trang album). | Theo **`PA4-D03`**: phát `9300052`, các bài album đi liền nhau (`9300052, 9300054, 9300057, 9300058`), bài `Q1` không thuộc album được **giữ ở sau nhóm bài album**. Khi **phát lại** album đang hoạt động: dựng lại khối album từ bài #1 không trùng và vẫn giữ `Q1` phía sau *(nếu nút chính trên `AlbumPage.jsx` dòng 161 chỉ pause/resume via `togglePlayback()`, ghi rõ thực tế đối chiếu `DISC-07` / `PA5-21`)*. |
| <a id="pa5-tc-080-002-05"></a>`PA5-TC-080-002-05` | Dịch vụ thật | Mở `/album/9200002` (có `9300053`, `9300055`, `9300056` không khả dụng) và phát cả album. | Các bài không khả dụng bị bỏ qua (hoặc hiển thị vô hiệu kèm lý do nếu UI có trả dòng đó); các bài khả dụng tiếp theo phát đúng thứ tự. |
| <a id="pa5-tc-080-002-06"></a>`PA5-TC-080-002-06` | Dịch vụ thật | Đang phát `Q1`, mở `/album/9200003` (trống) và `/album/9200004` (toàn bài lỗi), kiểm nút phát. | Nút `Phát album` bị vô hiệu hóa hoặc báo `Album chưa có bài hát phát được.`; `Q1` và hàng chờ cũ giữ nguyên không thay đổi. |
| <a id="pa5-tc-080-002-07"></a>`PA5-TC-080-002-07` | Fixture | Đang phát `9300052` với `9300054` kế tiếp trong queue; mô phỏng `9300054` mất quyền phát trước khi đến lượt chuyển bài. | Player không phát nhầm bài `9300054` đã bị thu hồi; chuyển sang bài hợp lệ tiếp theo theo quy tắc Group `040`. |
| <a id="pa5-tc-080-002-08"></a>`PA5-TC-080-002-08` | Dịch vụ thật | Mở `/album/9200001` (`51` bài khả dụng), bấm `Phát album` và kiểm tra tổng số bài trong `QueuePanel`. | Tôn trọng giới hạn **`MAX_QUEUE_ITEMS = 50`** (bài đang phát + tối đa `49` bài sắp phát); không vượt quá `50` mục. |
| <a id="pa5-tc-080-002-09"></a>`PA5-TC-080-002-09` | Dịch vụ thật | Bắt đầu phát `/album/9200002`, chuyển sang trang `/search`, sau đó bấm `F5` tải lại ứng dụng. | Khi chuyển trang player vẫn phát liên tục; sau `F5`, bài đang phát, vị trí và hàng chờ khôi phục khớp snapshot đã lưu. |
| <a id="pa5-tc-080-002-10"></a>`PA5-TC-080-002-10` | Dịch vụ thật | Từ phiên `Guest` (chưa đăng nhập), mở `/album/9200002` và bấm `Phát album`. | Đối chiếu đúng quyền phát đã duyệt giữa Vision và `UC-080-002` (`DISC-08`: hiện `AlbumPage.jsx` cho `Guest` phát; ghi nhận Pass/Fail theo quyết định nhóm trước khi chốt đợt 2). |

### UC-080-003 · Lưu và chia sẻ album

[Đặc tả](../../../requirements/use-cases/080-album-interaction/UC-080-003-save-and-share-album.md) · Nhóm `080` · Tính năng `083` · [Spec Kit 083](../../../../specs/080-album-interaction/083-save-and-share-album/spec.md) · [Quickstart](../../../../specs/080-album-interaction/083-save-and-share-album/quickstart.md) · **Đợt 2** · Trạng thái duyệt: `Chờ Nguyễn Thanh Huy duyệt`.

- **Điều kiện & Dữ liệu:** Hai phiên trình duyệt độc lập cho `A` và `B` (tài khoản staging đã cấp riêng theo `PA5-12`) + `Guest`; album công khai `9200002` (chưa lưu bởi `A` và `B`) và `9200001` (đã lưu bởi `A` trong seed). Kiểm bền vững qua bảng `public.user_saved_albums` (migration `011`, [savedAlbumRepository.js](../../../../src/backend/repositories/savedAlbumRepository.js)).
- **Phần đã sửa / bổ sung:** Đổi kỳ vọng chia sẻ về **1 nút Share duy nhất** theo PR `#121` (`AlbumPage.jsx` dòng 128–133 và 164), không kiểm 5 nút mạng xã hội cũ trong bản spec trùng (`DISC-10`).

| Mã ca | Chế độ | Bước chạy / Thao tác | Kết quả mong đợi |
| --- | --- | --- | --- |
| <a id="pa5-tc-080-003-01"></a>`PA5-TC-080-003-01` | Dịch vụ thật | Đăng nhập `A`, mở `/album/9200002`, bấm `Lưu album`, sau đó mở `/library` (tab Album). | Khi đang gửi, nút bị vô hiệu hóa (`Đang lưu thay đổi…`). Xong: nút chuyển sang `Đã lưu` (`BookmarkCheck`), hiện toast xác nhận, album `9200002` xuất hiện trong thư viện của `A` và tồn tại trong `user_saved_albums`. |
| <a id="pa5-tc-080-003-02"></a>`PA5-TC-080-003-02` | Dịch vụ thật | Ở phiên `A`, bấm `Đã lưu` (bỏ lưu) trên `/album/9200002` (hoặc trong thư viện). | Album `9200002` biến mất khỏi thư viện `A` và khỏi `user_saved_albums`; nút quay về `Lưu album`, nhưng trang `/album/9200002` vẫn mở công khai bình thường. |
| <a id="pa5-tc-080-003-03"></a>`PA5-TC-080-003-03` | Dịch vụ thật | `A` lưu album `9200002`, bấm `F5` tải lại trang (hoặc mở lại sau khi làm mới backend). | Sau reload, nút vẫn hiển thị `Đã lưu` nhờ đọc lại từ DB (`user_saved_albums`, migration `011`). |
| <a id="pa5-tc-080-003-04"></a>`PA5-TC-080-003-04` | Dịch vụ thật | Giữ `9200001` đã lưu ở `A`, chuyển sang phiên `B` độc lập và mở `/album/9200001` + `/library` của `B`. | `B` thấy nút `Lưu album` (chưa lưu) và không thấy `9200001` trong thư viện của `B` (cô lập hoàn toàn giữa 2 tài khoản). |
| <a id="pa5-tc-080-003-05"></a>`PA5-TC-080-003-05` | Dịch vụ thật | Ở phiên `Guest` (chưa đăng nhập), mở `/album/9200002` rồi bấm `Lưu album`. | Hệ thống nhắc đăng nhập (`Đăng nhập để lưu album vào thư viện.`); không gửi `PUT /albums/:id/save` và không thay đổi dữ liệu nào. |
| <a id="pa5-tc-080-003-06"></a>`PA5-TC-080-003-06` | Dịch vụ thật | Ở phiên `Guest` hoặc `A`, kiểm thanh công cụ trang `/album/9200002` và bấm nút `Chia sẻ album`. | Chỉ có **1 nút Share duy nhất** (`aria-label="Chia sẻ album"`, PR `#121`); liên kết sinh ra đúng dạng `<origin>/album/9200002` và hiện thông báo kết quả đúng. |
| <a id="pa5-tc-080-003-07"></a>`PA5-TC-080-003-07` | Dịch vụ thật | Mở liên kết vừa sao chép ở cửa sổ ẩn danh độc lập mới. | Vào thẳng trang `/album/9200002`, hiển thị đầy đủ metadata và tracklist khả dụng. |
| <a id="pa5-tc-080-003-08"></a>`PA5-TC-080-003-08` | Fixture | Mô phỏng album đã chia sẻ bị gỡ/không còn tồn tại (`404 NOT_FOUND`) rồi mở link đó. | Hiển thị `Không tìm thấy album`; không hiển thị nhầm dữ liệu album khác. |
| <a id="pa5-tc-080-003-09"></a>`PA5-TC-080-003-09` | Fallback | Cô lập `PUT`/`DELETE /api/v1/albums/9200002/save` trả `503` khi `A` bấm lưu/bỏ lưu. | Giao diện giữ nguyên trạng thái đã xác nhận trước đó, hiện lỗi inline (`role="alert"`) cụ thể cho thao tác lưu/bỏ lưu; không hiện toast thành công giả; đọc lại API khớp DB. |
| <a id="pa5-tc-080-003-10"></a>`PA5-TC-080-003-10` | Fallback | Giả lập `navigator.share` lỗi/hủy và `navigator.clipboard.writeText` bị từ chối khi bấm `Chia sẻ album`. | Nếu người dùng hủy share sheet → thông báo `Đã hủy chia sẻ album.` (không sao chép đè); nếu share sheet lỗi → fallback copy; nếu cả clipboard và fallback đều lỗi → hiện thông báo lỗi rõ ràng, không báo đã sao chép giả. |

---

## 5. Kế hoạch đánh giá `SC-001` (`033` — tách riêng khỏi 70 ca)

> **Lưu ý:** Phép đo `SC-001` **không** được cộng vào 70 ca của Đăng hay 840 ca toàn nhóm.

| Hạng mục | Thiết kế đã chuẩn bị |
| --- | --- |
| **Script chạy & chấm** | [evaluate_semantic_relevance.py](../../../../src/backend/evaluation/evaluate_semantic_relevance.py) (32/32 pytest pass tại [test_evaluate_semantic_relevance.py](../../../../src/ai-service/tests/test_evaluate_semantic_relevance.py)). |
| **Tập truy vấn mood/context** | [sc001-queries-draft.txt](../../../../src/backend/evaluation/sc001-queries-draft.txt) — **105 truy vấn duy nhất không chứa PII** (25 Việt có dấu, 20 Việt không dấu, 25 Anh, 20 instrumental/focus/duration, 15 diễn đạt lại ít từ trùng; có 5 câu đệm phòng trường hợp có lượt fallback). |
| **Tập truy vấn âm tính (riêng)** | [sc001-negative-probes-draft.txt](../../../../src/backend/evaluation/sc001-negative-probes-draft.txt) — **10 truy vấn ngoài phạm vi**, giữ **ngoài mẫu số ≥ 100** của `SC-001` (theo `PA5-07` / PR `#139`). |
| **Catalog & Manifest** | Yêu cầu manifest JSON đã duyệt từ `PA5-11` (`--approved-snapshot <manifest.json>`, `song_count >= 51`, `sha256` 64 hex trên toàn bộ trường xếp hạng `total_plays` + 14 `AUDIO_FIELDS`, `approved: true`). Bản nháp hiện tại [pa5-catalog-snapshot-manifest.json](../../../../src/database/seeds/pa5/pa5-catalog-snapshot-manifest.json) đang `approved: false` chờ **Thái Hoàng / nhóm** duyệt. |
| **Thang chấm & Ngưỡng đạt** | Điểm `1–5` trên top 5 (`4–5` là phù hợp). Ngưỡng đạt **≥ 80,0%**. Mọi truy vấn `top_results` rỗng/sai cấu trúc (`[]`, `[{}]`, thiếu `id`/`score`) **tính không đạt trong mẫu số**; truy vấn có bài hợp lệ chưa chấm → `INCOMPLETE`; lọc `search_mode == "semantic"` và khử trùng trước khi đếm. |
| **Người chấm đề xuất** | Chính: **Nguyễn Khánh Đăng** · Chấm chéo mẫu ≥ 20 truy vấn: **Lê Công Minh Nhựt** (chốt trước `PA5-30`). |

---

## 6. Theo dõi phê duyệt cuốn chiếu & bàn giao

| Bộ UC | Đợt | Số ca | Người duyệt | Trạng thái duyệt | Ngày giờ / Link review |
| --- | :-: | ---: | --- | --- | --- |
| `UC-030-001` | 1 | 10 | Nguyễn Thanh Huy | Chờ duyệt (ưu tiên) | *(cập nhật khi Huy duyệt)* |
| `UC-030-004` | 1 | 10 | Nguyễn Thanh Huy | Chờ duyệt (ưu tiên) | *(cập nhật khi Huy duyệt)* |
| `UC-080-001` | 1 | 10 | Nguyễn Thanh Huy | Chờ duyệt (ưu tiên) | *(cập nhật khi Huy duyệt)* |
| `UC-030-002` | 2 | 10 | Nguyễn Thanh Huy | Chờ duyệt | *(cập nhật khi Huy duyệt)* |
| `UC-030-003` | 2 | 10 | Nguyễn Thanh Huy | Chờ duyệt | *(cập nhật khi Huy duyệt)* |
| `UC-080-002` | 2 | 10 | Nguyễn Thanh Huy | Chờ duyệt | *(cập nhật khi Huy duyệt)* |
| `UC-080-003` | 2 | 10 | Nguyễn Thanh Huy | Chờ duyệt | *(cập nhật khi Huy duyệt)* |

**Bàn giao liên nhóm:**
- **Nguyễn Thanh Huy (Reviewer · `PA5-13` / `PA5-39`):** duyệt cuốn chiếu 3 UC Đợt 1 trước, xác nhận tiêu chí hàng chờ album theo `PA4-D03` (`UC-080-002`) và đồng bộ khi `PA5-13` chốt chính thức.
- **Lê Công Minh Nhựt (`PA5-26` / AI Host `120`):** dùng tiêu chí tìm kiếm (ID, `search_mode`, timeout `3s`/`1.5s`, biên độ dài, phân trang `20` mục) khi tích hợp AI Host; xác nhận vai trò chấm chéo `SC-001` (20 câu).
- **Thái Hoàng (Jira · `PA5-11`):** cập nhật ticket `PA5-16` và xác nhận manifest `SC-001` cho `PA5-30`.
