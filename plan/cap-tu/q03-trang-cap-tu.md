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

## Cải tiến UI đợt 2 (2026-12-25)

- 87 cặp tự / tha chia theo cấp và bài, gộp các bài liền nhau tới 11 cặp (`splitByLesson` ở `lib/word-pairs.ts`) → 10 nhóm.
- Mục lục nhóm kèm số cặp trong thanh lọc (một dòng, cuộn ngang khi không vừa), số cặp theo cấp đang lọc.
- Thêm "Che: Tiếng Nhật" (`?che=nhat`). Mỗi cặp một checkbox: chạm mở cả hai vế (thay cho mở từng vế), chạm lại để che riêng cặp đó. Ghi chú bị ẩn thì hiện dòng "Ghi chú hiện khi mở cặp này".
- Nhãn: Đi cặp · Trái nghĩa · Tự / tha động từ; "Vế phải" → "Bên phải".
- Điện thoại: nút lọc cao 40px; khi cuộn chỉ dòng Che và mục lục ở lại, Loại / Cấp nằm ở đầu trang. Chữ Trung / Đại dưới 64rem thì thanh lọc không dính.

## Đợt 3 (2026-12-25)

- **Kiểu đuôi:** trường `ending` trong `data/word-pairs.json` (`pair_ending` ở `transform/word_pairs.py`, suy từ kana thể từ điển): `su` 36 · `aru-eru` 21 · `u-eru` 12 · `eru-u` 8 · `other` 10. Trang: khối "Xem theo kiểu đuôi" trong phần giải thích, `?duoi=`.
- **Đã nhớ:** nút trên mỗi cặp, lưu `jp:pairs:learned` (`lib/pair-learned.ts`); công tắc "Chưa nhớ" (`?nho=chua`); mục lục ghi `đã nhớ/tổng`. Số cặp và ẩn nhóm trống do script tính.
- **Nghe câu ví dụ:** `build-audio` sinh thêm `wp-…-a.mp3` / `-b.mp3` cho 174 câu tự / tha (khi không giới hạn `--lesson`); `audio-review` có liệt kê.
- Mục lục tô nhóm đang xem. Nghĩa うそ sửa thành "lời nói dối".

## Tab Loại (2026-12-25)

- Loại cặp là hàng tab gạch chân trên cùng, tách khỏi Cấp / Chưa nhớ / Che (áp cho tab đang mở). Vẫn là radio trong `.wp-bar` nên lọc bằng CSS như cũ; phím mũi tên đổi tab.
- Số trên tab là số cặp sẽ hiện khi chuyển sang tab đó, theo cấp, kiểu đuôi và "Chưa nhớ". Màn dưới 360px hoặc chữ Trung / Đại dưới 64rem thì ẩn số để ba tab nằm một dòng.

## Từng thẻ (2026-12-25)

- "Xem: Danh sách / Từng thẻ" (`?xem=the#wp-…`): mỗi lần một cặp, chữ to, hai vế luôn cạnh nhau, **không lật** (user yêu cầu). Dùng lại `PairCard`, phóng to bằng CSS `.wp-list[data-view="single"]`; không dùng `ui/card-deck.ts` vì script đó gắn với thẻ lật và "Đã thuộc" tạm.
- Trước / Sau quay vòng, phím ← →, vuốt ngang, thứ tự Tuần tự / Ngẫu nhiên, nút Đã nhớ. Chỉ gồm các cặp hợp tab, cấp, kiểu đuôi, "Chưa nhớ". Mục lục nhóm mở cặp đầu của nhóm.
- Che dùng như ở Danh sách: chạm để mở tại chỗ, sang cặp khác thì che lại. Phần giải thích tự / tha nằm dưới thẻ.

## Rà soát UI (2026-12-28)

- Thẻ xếp dọc có lại vạch chia hai vế (`@max-xs:divide-y`; `max-@xs:` không phải cú pháp Tailwind 4 nên không sinh CSS).
- Nút nghe câu ví dụ dính với chữ cuối câu: slot của `Furigana` + `splitTail` (`lib/ruby.ts`). Furigana trong thẻ không nhỏ hơn 10px.
- "Đã nhớ" chuyển sang vế trái, tránh cụm nút nổi ở mép phải điện thoại. Hệ quả: khi "Che: Bên phải" vẫn bấm được mà không cần mở.
- Điện thoại: "Luyện tập" và "Xem" chung một hàng, cao như nút lọc; phần giải thích tự / tha gập sẵn (`.wp-rules`).
- Mục lục ghi "Bài 34–42" thay cho "34–42"; màn từ 64rem thì xuống dòng thay vì cuộn ngang.
- Danh sách trống: nút ghi đúng việc nó làm ("Hiện cả cặp đã nhớ" / "Bỏ lọc kiểu đuôi"), giữ nguyên Cấp.

## Từng thẻ đợt 2 (2026-12-28)

- Nhóm là bộ lọc thật: bấm nhóm thì chỉ học nhóm đó (bộ đếm "1 / 41", Ngẫu nhiên cũng chỉ trong nhóm), "Mọi nhóm" bỏ lọc và giữ cặp đang xem. URL `&nhom=`. Ở Danh sách, mục lục vẫn chỉ cuộn tới nhóm.
- "Đã nhớ" to bằng Trước / Sau; bấm xong sang cặp kế, bỏ đánh dấu thì ở lại.
- Đi cặp / Trái nghĩa (không có câu ví dụ): thẻ cao tối thiểu 14rem thay cho 20rem, nội dung lùi xuống giữa.
- Từ nằm đúng giữa vế: khung rộng thì nút nghe ở cột riêng bên phải, khung hẹp thì xuống dưới từ.
- Cấp, Chưa nhớ, Thứ tự gập sau nút "Bộ lọc" cùng hàng với nhóm; nút ghi các mục đang lọc (điện thoại chỉ ghi số). Danh sách giữ các nút như cũ. Nhờ vậy ở 375×800 thẻ Đi cặp / Trái nghĩa và ba nút lọt màn đầu, "Sau" không còn bị nút nổi che.
- Đang che: Space mở / che cặp đang xem mà không cần focus vào thẻ. Nút focus bằng Tab vẫn nhận Space; nút vừa bấm bằng chuột thì không. Máy có chuột hiện dòng nhắc phím dưới bộ đếm.
