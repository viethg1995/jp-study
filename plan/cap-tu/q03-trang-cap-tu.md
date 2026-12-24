# Q3: Trang `/vocabulary/cap-tu/`

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-soan-duyet-cap.md).

## Màn hình

- Ba tab: **Đối ứng · Trái nghĩa · Tự / tha động từ**. Lọc cấp N5 / N4 / N3. Trong tab chia theo `group`.
- Mỗi cặp một thẻ hai vế cạnh nhau: kanji + furigana, thể từ điển (động từ), `gloss_vi`, nút nghe, link về thẻ từ.
- Tab Tự / tha: đầu tab có khối giải thích ngắn (が / を, khác thể bị động); mỗi vế kèm câu ví dụ.

```
┌ Bài 29 ──────────────────────────┐
│ 閉まります (閉まる)  │ 閉めます (閉める) │
│ tự · cửa đóng     │ tha · đóng cửa    │
│ ドアが閉まります。  │ ドアを閉めます。    │
└──────────────────────────────────┘
```

- **Tự nhớ:** công tắc "Che vế phải" / "Che nghĩa"; chạm vào vế bị che để mở riêng thẻ đó.

## Kỹ thuật

- HTML tĩnh; tab, lọc, công tắc che làm bằng radio / checkbox + CSS `:has()`. Mở từng vế: checkbox ẩn như thẻ từ. Không cần JS ngoài nút nghe.
- Component `components/vocab/PairCard.astro`; dùng lại `Furigana`, `SpeakButton`, `Segmented`.
- Audio: file sẵn có của từ (`hasAudio`). Mục gộp nhiều từ đọc cả cụm → dùng Web Speech với `kana` của vế, không phát file.
- Câu が / を chưa có mp3 → chưa đặt nút nghe câu; bổ sung sau nếu cần.
- Neo `#wp-…` cho từng cặp: Q4 link tới đây, nên mở neo phải tự chọn đúng tab và cấp (đoạn script nhỏ).
- Menu: thêm "Cặp từ" vào mục Từ vựng ở `lib/nav.ts`; `description` riêng cho SEO.

## Xong khi

375px không tràn ngang (cỡ chữ Đại, hai vế xếp dọc khi hẹp); dùng được bằng bàn phím; `npm run build` pass.
