# Q10: Ảnh nhắc toàn màn hình

## Spec (user duyệt 2026-12-13)

- Ảnh nhắc không còn nằm gọn trong khung viết nữa mà **phủ toàn màn hình** (`components/kanji/WritingNag.astro`):
  - nền đen 86% phủ kín màn hình (lúc đầu để 72%, nhưng lời nhắn bị lẫn với chữ phía sau nên tăng lên 86%);
  - ảnh vuông ở giữa, kích thước `min(70vh, 90vw, 800px)`. Không phóng quá 800px để ảnh không bị vỡ;
  - lời nhắn chữ lớn màu trắng ở dưới ảnh, kèm dòng "Chạm để tắt".
- Thời gian như cũ: hiện ngay, giữ 4 giây, mờ dần 1,5 giây.
- Chạm hoặc bấm bất kỳ đâu, hoặc nhấn **Esc**, sẽ tắt ảnh sớm. Esc được chặn ở pha capture nên chỉ tắt ảnh, **không đóng modal**. Trong lúc ảnh đang hiện thì không viết được.
- Cách làm: dùng `popover="manual"`, nằm ở top layer nên đè lên cả modal `<dialog>`. Không dùng `position: fixed` bên trong thẻ, vì `perspective` của thẻ lật 3D tạo containing block, khiến phần tử fixed chỉ phủ được khung thẻ. `WritingPadController.nag()` gọi `showPopover()` và thêm class `is-on`. `hideNag()` được gọi khi hết animation, khi chạm, khi nhấn Esc, khi Viết lại hoặc khi đổi chữ.
- Ảnh `src/assets/doge-nhac.webp` được tạo lại ở 800×800, khoảng 28KB. Astro sinh thêm bản 400 và 800, và ảnh dùng `loading="lazy"` nên chỉ tải khi hiện lần đầu.
- Luật hiện ảnh giữ nguyên như Q8 và Q9.

## Hiệu năng

Animation chỉ đổi opacity của một lớp nên được composite trên GPU, không vẽ lại trang. Không dùng `backdrop-filter` (Q7 đã cho thấy blur gây lag). Đo bằng Playwright trong lúc ảnh hiện và mờ dần, khoảng 6 giây:

| Màn hình | Trung bình / khung | p95 | Chậm nhất |
|---|---|---|---|
| desktop 1600px | 16,9ms | 16,8ms | 33ms (1 khung, lúc ảnh được giải mã lần đầu) |
| mobile 375px | 16,7ms | 16,7ms | 16,8ms |

Tức là chạy ở 60 fps.

## Test

E2E:
- ảnh có kích thước bằng đúng viewport;
- Esc tắt ảnh nhưng modal vẫn mở;
- chạm vào ảnh thì tắt;
- các test luật hiện ảnh của Q8 và Q9 được thêm bước tắt ảnh (Esc hoặc chạm) trước khi tiếp tục vẽ hoặc bấm nút, vì lúc ảnh hiện thì lớp phủ chặn mọi thao tác.

## Sai khác so với spec

Không có.
