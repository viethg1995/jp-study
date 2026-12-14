# Q3 — Trang chơi bằng DOM 2D

Phụ thuộc: Q2. Phần chung: [README.md](README.md).

## Mục tiêu

Trang `/vocabulary/phi-thuyen/` chơi được hoàn toàn khi không có 3D. Đây là bản dự phòng (không WebGL, giảm chuyển động, người dùng tắt 3D) và là chỗ chạy e2e.

## Màn hình

1. **Thiết lập:**
   - Cấp (N5 / N4 / N3) → bài (lưới số bài, hiện sao đã đạt, khóa theo Q6);
   - chế độ (Đọc chữ / Nghĩa → từ / Nghe);
   - cách trả lời (Gõ / Chọn, mặc định theo D2);
   - công tắc 3D, âm thanh.
2. **Chơi:**
   - Bản 2D: danh sách thiên thạch là các dòng trượt xuống theo thời gian (thanh tiến độ = khoảng cách tới tàu).
   - Thanh mạng, combo, điểm. Nút ⏸ (phím Esc / P).
   - Chế độ gõ: ô nhập ở đáy, hiện kana ngay khi gõ (`toKana`), `lang="ja"`, `autocomplete=off`, `autocapitalize=off`.
   - Chế độ chọn: 4 nút lớn, phím 1–4.
3. **Tổng kết:** sao, số đúng / sai, danh sách từ sai (chữ + kana + nghĩa, có nút 🔊). Các nút: "Chơi lại", "Màn sau", "Ôn từ sai trong quiz" (`/vocabulary/quiz/?on=sai`).

## Quy ước

- URL: `?cap=n5&bai=5&che-do=doc|nghia|nghe&tra-loi=go|chon&seed=…&3d=0`.
- `data-ready="1"` khi sẵn sàng; data-attribute cho e2e như game 1 (`data-act`, `data-option`, `data-target`…).
- Mobile 375px: chế độ chọn mặc định. Ở chế độ gõ, khung chơi thu gọn để ô gõ + mục tiêu nằm trên bàn phím ảo (`visualViewport`).
- Design token only; dark mode qua token.

## Sai khác so với spec

- **Bắn tự động:** gõ xong một cách đọc khớp thì bắn ngay, trừ khi nó là tiền tố của cách đọc của một viên khác đang bay (lúc đó cần Enter). Có xử lý IME (`compositionstart` / `compositionend`).
- **Chế độ chọn:**
  - Đề hiện trong khung lớn dưới khung chơi, 4 lựa chọn là nút DOM.
  - Chạm vào thiên thạch 3D để chọn **không** làm: nút dễ bấm hơn trên mobile và đọc được bằng trình đọc màn hình.
- **Tạm dừng:** khi tab bị ẩn thì tự tạm dừng. Phím P không dùng được khi đang ở ô gõ; Esc dùng được ở mọi chỗ.
- `?on=sai` chỉ làm nổi nút "Từ hay sai", không tự bắt đầu, vì âm thanh cần người dùng thao tác trước.
- Trang nhúng danh sách 2269 ID từ có audio (≈ 12,7 KB gzip cả trang) để biết từ nào có file mp3 khi bắn trúng.
