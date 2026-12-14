# Q7 — e2e, hiệu năng, hoàn tất

Phụ thuộc: Q4–Q6. Phần chung: [README.md](README.md).

## e2e `web/e2e/ship.spec.ts` (desktop + mobile 375px)

Đáp án tính từ JSON deck, không ghi cứng.

- Trang tải, không lỗi JS; `data-ready`.
- Chế độ gõ, seed cố định:
  - gõ romaji đúng → thiên thạch nổ, combo tăng;
  - gõ sai → mất combo, không mất mạng.
- Chế độ chọn: đúng / sai; phím 1–4.
- Để thiên thạch chạm tàu (tua thời gian bằng `page.clock`) → mất mạng; hết mạng thì thua.
- Qua màn → sao lưu vào `jp:game:ship`, bài sau mở khóa.
- Câu sai xuất hiện ở `/vocabulary/quiz/?on=sai`.
- Chế độ Nghe: phát đúng URL mp3 (chặn request, kiểm path).
- Tạm dừng → thời gian không chạy.
- `3d=0` và trang khác không tải chunk three.
- 375px: không tràn ngang, nút chọn đủ lớn.

## Hoàn tất

- `npm run build` (unit + astro check), `check:storage`, `check:tokens`, `test:e2e`.
- Chạy lại `shop.spec.ts` (Q1 đụng code game 1).
- Credit three.js (MIT) + VOICEVOX ở chân trang game.
- Cập nhật README (bảng task), STATUS dòng 12c.

## Sai khác so với spec

- `e2e/ship.spec.ts`: 12 test × 2 project (desktop, mobile), tất cả pass. Phần thời gian (chạm tàu, tạm dừng, chơi hết màn) dùng `page.clock`.
- Đổi cách kiểm Nghe: kiểm request mp3 đúng file, không chặn request.
- **Kết quả kiểm tra:**
  - `npm run build`: unit 420 pass, astro check 0 lỗi.
  - Cả bộ e2e: 438 pass, 1 fail ở `theme.spec.ts` (test animation "kể cả khi trang bận", nhạy với tải máy). Chạy lại riêng file đó thì 64/64 pass.
  - `shop.spec.ts` vẫn pass sau Q1.
- Chưa đo tải trên mạng chậm.
