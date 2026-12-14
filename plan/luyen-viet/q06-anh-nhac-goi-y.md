# Q6: Ảnh nhắc khi bấm "Gợi ý nét" nhiều lần

## Spec (user duyệt 2026-12-13)

- Mỗi chữ có một bộ đếm số lần bấm nút **Gợi ý nét**. Từ lần thứ 3 trở đi (`NAG_AFTER` ở `lib/writing.ts`), lần nào bấm cũng hiện một lớp phủ đè lên khung viết, gồm ảnh chó Shiba chỉ tay (ảnh user cung cấp, lưu ở `web/src/assets/doge-nhac.webp`, 400px, khoảng 12KB, Astro tối ưu thành `widths` 240/400) và lời nhắn:
  > Này này! Tôi nhắc em, nét chữ chứ không phải người yêu cũ đâu mà nhanh quên vậy
- Hiệu ứng: lớp phủ hiện ngay, giữ khoảng 1,5 giây, rồi mờ dần khoảng 1,5 giây (keyframes `wp-nag` 3 giây). Khi animation kết thúc (`animationend`) thì gỡ class. Người dùng bật `prefers-reduced-motion` thì lớp phủ hiện 3 giây rồi tắt hẳn, không có hiệu ứng mờ.
- Lớp phủ đặt `pointer-events: none`, nên không chặn thao tác vẽ.
- Bộ đếm về 0 khi bấm Viết lại hoặc đổi chữ (`reset()`, `load()`). Gợi ý tự hiện sau 3 lần viết sai (`HINT_AFTER`) **không** tính vào bộ đếm.
- Áp dụng cho cả trang chữ và trang luyện viết theo bài. Code nằm ở `WritingCanvas.astro` (lớp phủ + CSS) và `WritingPadController.hintClicked()`.
- Bản quyền ảnh: đây là ảnh meme Doge (Kabosu), vẫn còn bản quyền. User chọn dùng ảnh này và tự chịu trách nhiệm (2026-12-13).

## Test

E2E:
- Trang chữ: bấm lần 1–2 thì chưa hiện; lần 3 hiện đúng lời nhắn, ảnh tải xong, khoảng 3 giây sau ẩn lại; lần 4 vẫn hiện; bấm Viết lại thì bộ đếm về 0.
- Trang theo bài: bộ đếm tính riêng từng chữ, đổi chữ thì đếm lại từ 0.

## Sai khác so với spec

- 2026-12-13: user đổi lời nhắn cho ngắn hơn: "Nhớ người yêu cũ thì giỏi lắm! Chữ thì không nhớ".
- 2026-12-13: user thấy ảnh hiện hơi ngắn → đổi sang giữ rõ 4 giây + mờ dần 1,5 giây (tổng 5,5 giây; giảm chuyển động: hiện 5,5 giây rồi tắt).
