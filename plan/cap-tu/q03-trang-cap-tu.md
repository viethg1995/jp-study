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

## Sai khác so với spec

- Hai vế xếp dọc theo container query `@xs` (20rem): cỡ chữ Tiểu trên máy 375px vẫn hai cột, cỡ Trung / Đại thì xếp dọc.
- Thêm nút "Che lại" để đóng mọi vế đã mở; đổi chế độ che cũng đóng lại. Đang che vế phải thì ghi chú cũng ẩn, vì ghi chú hay nhắc tới từ đó.
- Nút nghe: từ N3 chỉ có file đọc thể từ điển nên nút đặt cạnh thể từ điển (nghe đúng chữ đang đứng cạnh). Chỉ 夫, 妻, おじいさん, おばあさん không có file riêng → dùng Web Speech; máy không có giọng Nhật thì ẩn nút.
- Mỗi vế có link "Bài 14 →" / "N3 bài 3 →" về thẻ từ, thay cho số bài ở đầu thẻ.
- Logic thuần ở `lib/word-pairs.ts` + test trên dữ liệu thật; e2e của trang viết luôn ở `e2e/word-pairs.spec.ts` (Q6 bổ sung phần thẻ từ và quiz).
- Thêm thẻ "Cặp từ" ở trang `/vocabulary/`.

## Cải tiến UI đợt 1 (2026-12-25)

- Thanh lọc dính dưới header; đổi loại / cấp giữa danh sách thì về đầu danh sách, đổi kiểu che thì đứng yên. Không dính khi màn thấp dưới 35rem hoặc chữ Trung / Đại trên điện thoại (thanh quá cao).
- Câu tự / tha: trợ từ が / を ngay trước động từ có nền đặc (`splitParticle` ở `lib/ruby.ts`, prop `particles` của `Furigana`).
- Bộ lọc ghi lên URL `?loai=tu-tha&cap=n4&che=phai` (`lib/pair-filter.ts`), mặc định không ghi; đổi bộ lọc thì bỏ neo `#wp-…`. Nút Luyện tập mở quiz đúng loại và cấp đang xem.
- Chưa làm: chia nhỏ 87 cặp tự / tha, mục lục nhóm, che tiếng Nhật, chạm lại để che, đổi nhãn, nút cao hơn trên điện thoại.
