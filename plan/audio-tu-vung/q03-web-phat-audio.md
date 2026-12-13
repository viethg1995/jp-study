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

## Kết quả (2026-12-13)

- `astro.config.mjs` integration `vocabAudio()`: build copy `data/audio/vocab/*.mp3` → `dist/audio/vocab/` (3.158 file); dev phục vụ thẳng từ `data/`.
- `lib/audio.ts` (thuần, có test): `audioUrl`, `speechFromKana`, `speechFromRuby`, `pickJaVoice`. `lib/audio-player.ts`: một `<audio>` chung, lỗi/không có file → Web Speech. `lib/audio-index.ts`: đọc manifest lúc build (`hasAudio`, `audioCredit` cho Q6).
- `ui/SpeakButton.astro`: nút 🔊 (icon SVG, sóng nhấp nháy khi đang phát, tắt khi `prefers-reduced-motion`); click bắt ở pha capture → không lật thẻ, không chuyển Lưới → Từng thẻ. Nút không có file chỉ hiện khi máy có giọng `ja`.
- Thẻ từ: nút dưới headword (Từng thẻ to hơn, 2,75rem); câu ví dụ: nút sau câu. Phím **P** ở chế độ Từng thẻ.
- `public/_headers`: `/audio/*` cache 1 ngày (tên file cố định, nội dung có thể sinh lại).
- Test: `src/lib/audio.test.ts` (5, gồm manifest thật: đủ mọi từ + câu Minna, id khớp data); e2e `e2e/vocab-audio.spec.ts` (4 × desktop/mobile). `npm run build` + toàn bộ e2e pass.

## Sai khác so với spec

- Không thêm dòng gợi ý phím (trang chưa có dòng gợi ý phím nào) → phím P ghi ở `title` của nút ("Nghe cách đọc (P)").
- Chưa thử tay trên Safari iOS / Android — cần user thử khi deploy.
