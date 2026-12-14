# Q5 — e2e + hoàn tất

Phụ thuộc: Q4. Phần chung: [README.md](README.md).

## e2e `web/e2e/ship-kanji.spec.ts` (desktop + mobile 375px)

Chơi bản 2D (`?3d=0`) với seed cố định; đáp án tra trong chính chunk deck Kanji mà trang tải.

- URL mở sẵn cấp / cách xếp / bài / chế độ. Đổi cách xếp thì lưới bài đổi theo.
- **Hán-Việt gõ:** gõ khóa không dấu thì bắn trúng, điểm tăng. Gõ sai thì ô gõ rung, không mất mạng. Ô gõ không đổi chữ thành kana.
- **Cách đọc gõ:** romaji → kana, bắn trúng.
- **Nghĩa / Chữ:** chỉ có kiểu chọn. Chọn sai thì câu được ghi vào `jp:quiz:wrong` (`k-mean:*` / `k-char:*`). Chọn đúng thì bắn.
- **Qua màn** (hết sóng + trùm): lưu sao vào `jp:game:ship-kanji`, mở bài kế.
- **Toàn trang + HUD:** vào chơi thì ẩn header / menu; nút Back đưa về màn thiết lập.
- **375px:** không tràn ngang; nghĩa dài không tràn nhãn.
- **3D:** có canvas, hoặc tự về 2D khi máy không có WebGL. Bật giảm chuyển động thì không tải three.
- **Lối vào:** các link ở Q4 trỏ đúng màn.

## Hoàn tất

- Chạy lại `ship.spec.ts` (game từ vựng) và `shop.spec.ts`. Cả hai pass, để chứng minh Q1 không làm hỏng gì.
- `npm run build` pass (gate, unit, astro check).
- Cập nhật README (trạng thái task) và [STATUS.md](../STATUS.md).

## Sai khác so với spec

Xong 2026-12-14.

- **`ship-kanji.spec.ts`:** 10 ca × 2 project = 20, pass.
  - Gõ Hán-Việt chờ Enter khi khóa là tiền tố khóa khác (helper `typeAnswer`).
  - Ca Nghĩa / Chữ dùng cách xếp `tv` N4 bài 26, vì gt N4 chỉ có bài 1–24.
- **Toàn bộ e2e:** 463 pass (gồm `ship.spec.ts` + `shop.spec.ts`).
- **`npm run build`:** gate + 452 unit test + astro check 0 lỗi.
