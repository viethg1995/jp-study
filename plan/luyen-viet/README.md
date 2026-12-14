# Luyện viết Kanji: phần chung

Thư mục này gồm **README** (file này) cho phần dùng chung và **mỗi task một file** `qNN-*.md`.

## Vấn đề (góp ý người dùng sau khi public, 2026-12-12)

> "Phần kanji nếu có thêm phần luyện viết cho từng chữ nữa thì tốt."

Trang `/kanji/字/` mới cho **xem** cách viết (hình động, tô màu nét, bảng từng nét), chưa có chỗ để người học **tự viết**.

## Phạm vi (user chốt 2026-12-12: B + C + ghi công; sau đó thêm luyện viết theo bài Q4–Q5)

- Chỉ sửa `web/`. Không đụng pipeline, `data/` hay schema. Dữ liệu nét `data/kanji/strokes.json` (KanjiVG, đường giữa mỗi nét, viewBox 109) đã có sẵn và đã nhúng trong từng trang chữ, nên không phải tải thêm gì.
- Không backend, không thư viện ngoài (không Hanzi Writer, vì `.claude/rules/kanji.md` cấm: thư viện này dùng dạng chữ Trung Quốc).
- Không lưu tiến độ (không thêm key localStorage). Ngoại lệ về tài nguyên: ảnh nhắc Q6 (`src/assets/doge-nhac.webp`, ảnh user cung cấp). Nếu sau này cần "chữ hay viết sai" thì thêm key `jp:write:*` và đăng ký ở `web.md`.
- Không làm: tô theo không chấm (mức A), nhận dạng chữ viết tự do (mức D, cần model).

## Task

| Task | Nội dung | Trạng thái |
|---|---|---|
| [Q1](q01-viet-tung-net.md) | Khung luyện viết từng nét có chấm điểm trên trang chữ | ✅ 2026-12-12 |
| [Q2](q02-in-giay-luyen.md) | Nút "In giấy luyện": trang A4 lưới 10×10 | ✅ 2026-12-12 |
| [Q3](q03-ghi-cong.md) | Ghi công JMdict / KANJIDIC2 / KanjiVG / Unihan ở chân trang | ✅ 2026-12-12 |
| [Q4](q04-luyen-viet-theo-bai.md) | Luyện viết cả bài: `/kanji/<cấp>/<gt\|tv>-<bài>/luyen-viet/` (149 trang) + tổng kết | ✅ 2026-12-12 |
| [Q5](q05-in-ca-bai.md) | In giấy luyện cả bài (mỗi chữ 2 hàng) | ✅ 2026-12-12 |
| [Q6](q06-anh-nhac-goi-y.md) | Bấm "Gợi ý nét" từ lần 3 / chữ → ảnh Shiba + lời nhắc, mờ dần | ✅ 2026-12-13 |
| [Q7](q07-modal-the-lat.md) | Luyện viết trong modal thẻ 2 mặt (viết / cách viết), ẩn mọi gợi ý về chữ, bỏ Chữ mờ; trang theo bài dãy số | ✅ 2026-12-13 |
| [Q8](q08-luat-anh-nhac.md) | Ảnh nhắc: gợi ý từ lần 4 hoặc tổng sai ≥ 3 / chữ, bỏ luật lật; modal vừa một màn hình | ✅ 2026-12-13 |
| [Q9](q09-xem-cach-viet-gioi-han.md) | "⇄ Xem cách viết" từ lần 4 / chữ (khi chưa viết xong): không lật, hiện ảnh nhắc | ✅ 2026-12-13 |
| [Q10](q10-anh-nhac-toan-man-hinh.md) | Ảnh nhắc toàn màn hình (popover top layer, chạm / Esc để tắt), 60 fps | ✅ 2026-12-13 |

## Kiểm tra

- `npm run test`: `src/lib/writing.test.ts` chạy trên **toàn bộ** nét của 1.085 chữ.
- `npm run test:e2e`: `e2e/kanji-writing.spec.ts` (desktop 1280px + mobile 375px).

## Việc có thể làm sau

- Nút luyện viết trên thẻ flashcard Kanji (mặt sau).
- Chỉnh ngưỡng chấm theo phản hồi khi viết bằng ngón tay trên điện thoại thật.
