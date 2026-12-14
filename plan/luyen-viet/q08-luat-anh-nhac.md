# Q8: Đổi luật hiện ảnh nhắc + modal vừa một màn hình

## Vấn đề (user báo 2026-12-13)

- Ảnh nhắc hiện sớm quá. Ở mặt viết, chỉ hiện từ lần bấm "Gợi ý nét" **thứ 4**, hoặc khi người học **viết sai 3 lần**.
- Modal có thanh cuộn dọc trên màn hình của user (khung viết cao hơn khoảng trống còn lại).

## Spec (user duyệt 2026-12-13)

Ảnh nhắc (`WritingPadController`) hiện khi có một trong hai điều kiện sau:

| Điều kiện | Hằng số (`lib/writing.ts`) | Ghi chú |
|---|---|---|
| Bấm Gợi ý nét từ lần thứ 4 (mỗi lần bấm sau đó cũng hiện) | `NAG_AFTER = 4` (trước là 3) | |
| **Tổng** số lần viết sai trong cả chữ ≥ 3, nét nào cũng cộng (mỗi lần sai sau đó cũng hiện) | `NAG_MISTAKES = 3` | Độc lập với gợi ý tự nháy khi sai 3 lần liền ở một nét (`HINT_AFTER`) |

- **Bỏ** luật "lật sang mặt cách viết từ lần 3 thì hiện ảnh" của Q7: lật bao nhiêu lần cũng không hiện.
- Mọi bộ đếm về 0 khi bấm Viết lại hoặc đổi chữ.
- Modal: khung viết vuông có cạnh tối đa `max(12rem, 100dvh − 19rem)` và căn giữa, nên cả modal vừa một màn hình. Thêm `overflow-x: hidden`.

## Test

E2E:
- gợi ý lần 1–3 không hiện ảnh, lần 4 hiện, lần 5 vẫn hiện; Viết lại thì đếm lại;
- 三: sai ở nét 1, đúng nét 1, sai ở nét 2 → tổng 2 lần sai chưa hiện, sai lần 3 thì hiện; Viết lại thì đếm lại;
- lật 5 lần không hiện;
- ở màn hình 1843×700, modal có `scrollHeight ≤ clientHeight`;
- trang theo bài: bộ đếm gợi ý tính riêng từng chữ (3 lần chưa hiện, lần 4 hiện).

## Sai khác so với spec

Không có.
