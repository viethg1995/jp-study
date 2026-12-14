# Q4: Luyện viết cả bài Kanji

## Spec (user duyệt 2026-12-12)

- Thêm 149 trang `/kanji/<cấp>/<gt|tv>-<bài>/luyen-viet/` (`pages/kanji/[level]/[deck]/luyen-viet.astro`, view `components/kanji/KanjiWritingLesson.astro`). Danh sách bài và danh sách chữ lấy đúng như flashcard (`kanjiDeckPages`). Link tạo bằng `kanjiWritingHref` (`lib/kanji.ts`).
- Trang có một khung viết dùng chung, viết lần lượt từng chữ của bài:
  - dãy chữ ở trên: chữ đang viết có viền xanh, chữ viết đúng có ✓ xanh, chữ có sai thì hiện badge đỏ số lần sai;
  - bấm vào một chữ trên dãy, hoặc dùng nút ← Chữ trước / Chữ sau →, để đổi chữ đang viết;
  - bên cạnh khung viết hiện chữ (link sang trang chữ), âm Hán-Việt, nghĩa, vị trí "Chữ i/N" và số nét;
  - viết xong một chữ thì sau 0,9 giây tự sang chữ chưa viết kế tiếp (`nextPending`, có quay vòng).
- Viết hết bài thì hiện khung **Tổng kết bài**: số lần sai của từng chữ, kèm hai nút **Viết lại chữ sai** (chỉ đặt lại những chữ có sai) và **Viết lại cả bài**.
- Có lối vào ở hai chỗ:
  - link "Luyện viết →" trên trang cấp `/kanji/<cấp>/`, đặt giữa Flashcard và Luyện tập (`data-lesson-writing`);
  - nút "Luyện viết bài này →" trên trang flashcard của bài. Trang luyện viết có nút ngược lại "Flashcard bài này →".
- Header có nút ← Bài trước / Bài sau →, dẫn sang trang luyện viết của bài trước/sau.
- Không lưu tiến độ.

## Tái cấu trúc

Phần điều khiển khung viết (pointer events, chấm, vẽ nét, gợi ý) được tách từ `WritingPad.astro` ra lớp `WritingPadController` trong `lib/writing-pad.ts`, có hàm `load(ds)` để đổi chữ. SVG và CSS chung (tiền tố `wp-`, `is:global` vì nét do JS vẽ) nằm ở `WritingCanvas.astro`. Trang chữ vẫn giữ nguyên giao diện cũ.

## Test

- Unit: `nextPending`.
- E2E: link từ trang cấp và trang flashcard; viết hết bài N5 bài 1 (chữ đầu viết ngược 1 lần) → tổng kết "4/5 chữ không sai nét nào" → Viết lại chữ sai thì chỉ chữ đầu chờ viết; dãy chữ và nút Trước/Sau đổi chữ đúng.

## Sai khác so với spec

Không có.
