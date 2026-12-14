# Q1: Khung luyện viết từng nét có chấm điểm

## Spec

Trên trang `/kanji/字/`, ngay dưới khung "Cách viết", thêm khung **✍ Luyện viết** (`components/kanji/WritingPad.astro`):

- Khung SVG 109×109 có lưới chữ 米 (nét đứt). Người học vẽ bằng chuột, ngón tay hoặc bút (pointer events, `touch-action: none` để không cuộn trang khi đang viết).
- Mỗi lần nhấc bút, nét vừa vẽ được chấm ngay so với nét đang chờ:
  - **đúng** → thay bằng nét chuẩn màu mực, chuyển sang nét kế;
  - **sai** → nét đỏ mờ dần, báo lý do: quá ngắn / ngược chiều / sai thứ tự nét / chưa đúng;
  - sai **3 lần liền** ở cùng một nét (`HINT_AFTER`) → tự nháy gợi ý nét đó.
- Có các nút: **Chữ mờ** (bật mặc định; tắt bằng CSS `:has()` để viết theo trí nhớ), **Gợi ý nét**, **↻ Viết lại**.
- Viết xong cả chữ: báo "Hoàn thành ✓", kèm tổng số lần sai.
- Trạng thái ghi vào `data-wp-state` / `data-wp-index` / `data-wp-mistakes` (dùng cho e2e).

## Cách chấm (`lib/writing.ts`, hàm thuần)

1. `pathToPolyline`: đổi path KanjiVG (lệnh M m C c S s L l) thành đường gấp khúc, mỗi đường cong lấy 12 đoạn.
2. `resample`: lấy mẫu lại cả nét chuẩn và nét vẽ thành 24 điểm cách đều theo độ dài.
3. Nét được coi là khớp khi thỏa cả ba điều kiện:
   - điểm đầu và điểm cuối cách nét chuẩn ≤ 22;
   - khoảng cách trung bình ≤ 15 (đơn vị viewBox 109);
   - nếu dây cung nét chuẩn ≥ 10 thì cos góc giữa hướng vẽ và hướng chuẩn ≥ 0,5.
4. `checkStroke`: chấm theo thứ tự sau:
   1. nét chạm hoặc dài < 3 → `short`;
   2. khớp nét đang chờ → `ok`;
   3. khớp khi đảo chiều → `reversed`;
   4. khớp một nét phía sau → `order`;
   5. còn lại → `wrong`.

## Test

- Unit (dữ liệu thật, mọi nét của 1.085 chữ):
  - nét chuẩn và nét chuẩn lệch tay (dịch 2–3 đơn vị, có rung) đều được chấm `ok`;
  - nét dây cung ≥ 20 vẽ ngược không bao giờ `ok`, và > 95% được báo `reversed`;
  - với 三 và 十, vẽ nét cuối trước → `order`; với 口: nét sai chỗ, chạm.
- E2E: 口 viết đủ 3 nét → hoàn thành, 0 lỗi, rồi bấm Viết lại; 三: sai thứ tự → ngược chiều → sai 3 lần thì tự gợi ý; bật/tắt Chữ mờ và nút Gợi ý nét.

## Sai khác so với spec

Không có. Ghi chú: Q7 (2026-12-13) đã chuyển khung này vào modal thẻ 2 mặt, bỏ nút Chữ mờ và bỏ `WritingPad.astro`.
