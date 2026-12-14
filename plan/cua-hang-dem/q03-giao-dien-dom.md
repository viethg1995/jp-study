# Q3: Trang game, giao diện DOM 2D

Phần chung: [README.md](README.md).

## Việc làm

1. Trang `web/src/pages/dem-so/cua-hang/index.astro` (layout `Base`), script thường như flashcard.
2. Màn hình bắt đầu: chọn chế độ (Segmented: Bán hàng · Kiểm kho · Chọn trợ số từ), chọn màn (Q6 thêm khóa / sao; Q3 cho chọn tự do), công tắc Furigana, công tắc **3D** (Q4 nối vào; Q3 ẩn).
3. Màn chơi DOM:
   - Bong bóng lời khách (ruby `{漢字|かな}` qua `lib/ruby.ts`), thanh kiên nhẫn, mạng ♥, combo, tiền.
   - Bán hàng: lưới món (icon emoji / chữ tạm, Q4 thay bằng 3D) + nút −/+ hoặc chạm nhiều lần; giỏ hiện số đã lấy; nút "Giao hàng".
   - Kiểm kho / Chọn trợ số từ: 4 nút lựa chọn, phím 1–4, Enter sang khách kế (giống quiz).
   - Phản hồi: đúng → 「ありがとうございます」; sai → hiện đáp án đúng + cách đọc + link `/dem-so/<slug>/`.
4. Tổng kết ca: sao, số đúng, danh sách ô sai (cách đọc đúng), "Chơi lại" / "Đổi chế độ".
5. Bộ lọc ghi lên URL (`?che-do=ban-hang&man=11`), không localStorage ở task này.
6. Mobile 375px: một cột, nút chạm ≥ 44px.

## Test

- e2e `web/e2e/shop.spec.ts`: chơi hết một ca mỗi chế độ bằng nút DOM (seed cố định qua URL `?seed=`), tổng kết đúng số câu, không lỗi JS, 375px không tràn ngang.

## Sai khác so với spec

Xong 2026-12-14. `components/game/ShopGame.astro` (khung 3 màn hình + CSS), `lib/game/shop/controller.ts`, trang `pages/dem-so/cua-hang/index.astro`; dữ liệu qua collection mới `shopItems` / `shopTemplates` (`content.config.ts`).
- URL: `?che-do=ban-hang|kiem-kho|tro-so-tu|thu-ngan&man=1..4`, thêm `seed=` (e2e) và `3d=0` (ép 2D).
- Phản hồi luôn chờ bấm "Khách tiếp →" / Enter (không tự sang câu) để người học kịp đọc đáp án.
- Kệ DOM hiện emoji + tên (ruby) + nghĩa; giỏ là chip bấm để bớt.
- e2e: `web/e2e/shop.spec.ts` (12 ca × desktop + mobile).
