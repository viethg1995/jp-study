# Q9: Giới hạn số lần "⇄ Xem cách viết"

## Spec (user duyệt 2026-12-13)

- Nút **⇄ Xem cách viết** ở mặt viết có bộ đếm số lần bấm, tính riêng cho từng chữ và **tách riêng** với bộ đếm Gợi ý nét:
  - lần 1–3: lật thẻ bình thường;
  - từ lần thứ 4 (`PEEK_NAG_AFTER = 4` ở `lib/writing.ts`): **không lật nữa**, ảnh nhắc hiện ngay trên mặt viết. Các lần 5, 6… cũng vậy.
- Khi đã **viết xong cả chữ**, nút lật thẻ bình thường, không đếm và không chặn (`WritingPadController.finished`).
- Bộ đếm về 0 khi bấm Viết lại hoặc đổi chữ.
- Áp dụng cho cả modal ở trang chữ lẫn trang luyện viết theo bài (`lib/writing-card.ts`, `flip(true)`).

## Test

E2E:
- 日: bấm 3 lần đều lật và quay lại được; lần 4 thẻ vẫn ở mặt viết và hiện ảnh; bấm Viết lại thì lần bấm kế lại lật.
- 口: bấm 3 lần, viết xong chữ, rồi bấm thêm 2 lần vẫn lật, không hiện ảnh. Test này dùng `reducedMotion: "reduce"` để thẻ lật tức thì, vì nếu đo tọa độ nét lúc thẻ đang xoay thì vẽ sẽ lệch.

Test "viết hết bài" chạy khoảng 30 giây, sát mức timeout mặc định khi máy bận, nên đã đặt `test.setTimeout(90_000)`.

## Sai khác so với spec

Không có.
