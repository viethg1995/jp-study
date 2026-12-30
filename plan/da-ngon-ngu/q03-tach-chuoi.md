# Q3: Tách chuỗi giao diện

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-khung-i18n.md).

## Thứ tự

1. Khung: `Base`, `Sidebar`, `nav.ts`, `CornerDock`, `DisplayPicker`, `seo.ts`.
2. Từ vựng, Kanji, bộ thủ.
3. Quiz: `QuizRunner`, `lib/quiz/`, trang câu hay sai.
4. Chia thể, đếm số, từ nối, cặp từ, trọng âm.

Game để ở [Q9](q09-game.md), luyện dịch ở [Q8](q08-luyen-dich.md).

## Quy ước

- Hàm thuần trong `lib/` nhận từ điển hoặc nhãn qua tham số, không tự đọc ngôn ngữ toàn cục.
- Script trình duyệt chỉ nhận chuỗi nó cần (JSON nhúng trong trang), không import cả hai từ điển.
- `aria-label`, `title`, `alt`, thông báo lỗi cũng phải tách.
- Sau mỗi nhóm so `dist/` với bản trước, gồm cả thứ tự `<link>` CSS (xem ghi chú [Q2](q02-khung-i18n.md#ghi-chú-khi-làm)).
- Giá trị trên URL (`?pham-vi=`, `?on=sai`) giữ nguyên ở mọi ngôn ngữ.

## Xong khi

Mỗi nhóm một PR; trang Việt không đổi chữ nào; e2e hiện có pass mà không phải sửa selector.

## Tiến độ

| Nhóm | Trạng thái |
|---|---|
| 1. Khung, trang chủ, 404, SEO | ✅ 2026-12-29 |
| 2. Từ vựng, Kanji, bộ thủ, luyện viết | ✅ 2026-12-30 |
| 3. Quiz | ✅ 2026-12-30 |
| 4. Chia thể, đếm số, từ nối, cặp từ, trọng âm | ✅ 2026-12-30 |

## Ghi chú khi làm

- **Thứ tự CSS:** `Base.astro` import `global.css` đầu tiên, nên thêm import ở nơi khác ít làm lệch thứ tự hơn. Đã so computed style 49 trang (mỗi route một trang) ở 1280px và 375px, chế độ sáng: không khác bản trước. Thay cho cách xếp import cuối ở Q2.
- **Chuỗi cho script:** hàm trong từ điển không truyền qua `data-*` được → viết mẫu `"Học tiếp Bài {n}"`, script điền bằng `fill()` ở `i18n/format.ts`.
- `NAV` thành `buildNav(t.nav)`; `SITE_TAGLINE`, `DEFAULT_DESCRIPTION` chuyển vào từ điển (`site`).
- `summarizeWrong` nhận nhãn qua tham số; `parseLastLesson` trả `book` + `lesson` thay cho chữ ghép sẵn.
- Câu chào (`lib/quotes.ts`) để bản Việt và Anh cạnh nhau theo từng câu, không đưa vào từ điển.
- Banner trang chủ là ảnh có khẩu hiệu tiếng Việt → Q6 cần quyết định ảnh cho bản Anh.
- **Nhóm 2:** nhánh từ điển `study` (dùng chung cho danh sách, flashcard), `vocab`, `kanji`, `writing`, `radicals`. Trong component gọi `pageDict(BASE_URL, Astro.url.pathname)`.
- `lib/kanji.ts` không còn trả chữ hiển thị (`title`, `label`, `subtitle`), chỉ trả `view` / `level` / `lesson`; trang ghép tên bằng `t.kanji.deckTitle(…)`. Lý do: `getStaticPaths` chạy một lần cho mọi ngôn ngữ nên props không được mang chữ của một ngôn ngữ.
- Đề luyện viết (`Hán-Việt · nghĩa · số nét`) ghép lúc build bằng `writingPrompt()`, JSON của trang chỉ mang câu đã ghép.
- Hàm từ điển có tham số `hanViet` thì bản Anh bỏ qua tham số đó (D4).
- CSS trang chữ `/kanji/字/` đổi thứ tự 2 file (1.085 trang); computed style 50 trang, 2 cỡ màn, sáng và tối: chỉ trang chủ khác vì câu chào ngẫu nhiên.
- Còn chữ Việt trên trang Anh thử, để task sau: nghĩa, Hán-Việt, tên bộ, mẹo nhớ, nhãn từ loại (Q4–Q6); chú thích trọng âm (`lib/pitch.ts`) và nhãn cặp từ trên thẻ từ (`lib/word-pairs.ts`) ở nhóm 4.
- Bản Anh ở 375px: thanh chuyển bài trên header của trang bài từ vựng xuống 2 dòng ("← Lesson 13"), xem lại ở Q6.
- `404.html` ở gốc luôn là tiếng Việt; bản Anh (`/en/404.html`, chỉ Cloudflare dùng được) để Q6.
- **Nhóm 3:** nhánh từ điển `quiz` (chung cho mọi trang quiz) và `pitch`. Hàm sinh deck (`buildVocabDeck`, `buildKanjiDeck`…) nhận từ điển; `QuizRunner.astro` nhúng JSON chữ cho script (`data-quiz-text`). Bảng quiz chia thể mang luôn chữ của nó (`ConjTable.text`) vì câu hỏi sinh trên trình duyệt. ID câu hỏi không phụ thuộc ngôn ngữ.
- **Nhóm 4:** nhánh `conjugation`, `counters`, `connectives`, `pairs`, `pitchPage`. Hằng số nhãn trong `lib/` bỏ hẳn, chỉ còn khóa. Câu có xen chữ Nhật viết `{は}` trong từ điển, `jp/JaText.astro` tách ra thẻ `lang="ja"`.
- CSS từng chọn theo `aria-label="Che"` (thanh lọc cặp từ) → đổi sang `:has(#wp-m-none)`. Không viết selector dựa vào chữ hiển thị.
- Trang Liên hệ, Chính sách chưa tách: làm ở Q6 cùng lúc mở trang.
