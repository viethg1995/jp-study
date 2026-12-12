# Q3: Web phát audio

Phần chung: [README.md](README.md).

## Việc làm

1. **Copy file lúc build:** integration nhỏ trong `astro.config` (hook `astro:build:done`) copy `data/audio/` → `dist/audio/`; dev server phục vụ cùng đường dẫn. Không chép vào `web/public` (tránh trùng file trong git).
2. **`lib/audio.ts`** (hàm thuần + 1 trình phát):
   - `audioUrl(id)` theo manifest (đọc lúc build, nhúng danh sách ID có audio vào trang — không tải manifest lúc chạy).
   - `play(id, fallbackText)`: dùng một `<audio>` chung, dừng âm cũ; lỗi tải / không có file → Web Speech (`lang="ja-JP"`, chọn giọng `ja`); không có giọng → không làm gì, nút bị ẩn từ đầu.
   - Unit test (`npm run test`): chọn URL / fallback.
3. **Nút 🔊:**
   - `WordCard.astro`: cạnh kana ở mặt trước + cạnh câu ví dụ (`ExampleBlock.astro`). Thẻ là `<label>` lật bằng checkbox → nút phải `preventDefault` + `stopPropagation` để không lật thẻ.
   - `aria-label="Nghe cách đọc"`, focus được bằng bàn phím, cỡ theo `rem` (cỡ chữ 小/中/大), màu theo token (chế độ tối).
   - Phím tắt ở chế độ Từng thẻ: `P` đọc từ đang mở (ghi vào dòng gợi ý phím).
4. **Hiệu năng:** `preload="none"`; chỉ tải file khi bấm. Header cache dài cho `/audio/*` (`web/public/_headers` cho Cloudflare Pages).
5. Không cần key localStorage ở task này.

## Test

- `npm run build`, `check:schema`, `test`.
- Thử tay: Chrome/Edge Windows, Safari iOS, Chrome Android; tắt mạng → fallback.

## Sai khác so với spec

(ghi khi xong)
