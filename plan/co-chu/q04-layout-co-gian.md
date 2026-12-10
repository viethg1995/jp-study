# Q4: Layout co giãn khi chữ to

[← README](README.md) · Phụ thuộc: [Q2](q02-data-fs-boot.md)

## Vấn đề

Sau Q1 và Q2, chữ và khung đều to theo, nhưng **độ rộng màn hình thì không đổi**. Ở Đại, các khối nhiều cột có thể chật, tràn ngang hoặc chữ bị cắt:

- mặt sau flashcard Kanji 2 cột trên PC (c613696);
- 4 lựa chọn quiz xếp 2 cột;
- lưới Kanji / bộ thủ (`KanjiTile`);
- bảng chia thể, bảng trợ số từ, bảng số đếm, bảng biến âm;
- chữ Kanji to trên thẻ (`clamp(...)`, `.kanji-big` 72px, trang `/kanji/[char]/` `size-36`);
- menu trái 15rem (PC) thành 21rem ở Đại.

## Nguyên tắc

1. **Gập cột theo độ rộng khung, không theo màn hình.** Dùng container query (Tailwind v4: `@container` trên khung bọc, `@md:grid-cols-2` / `@lg:…` trên con). Khung hẹp đi (do chữ to, hoặc do menu trái mở) thì tự gập. Không cần CSS riêng cho từng `data-fs`.
2. **Hạn chế viết `html[data-fs="l"] …`.** Chỉ dùng khi container query không giải quyết được. Ghi lý do ở chỗ dùng.
3. **Bảng rộng cuộn ngang trong khung**, không để cả trang cuộn ngang: bọc `<div class="overflow-x-auto">`, cột đầu (nhãn) `sticky left-0` nếu bảng có nhiều cột.
4. **Chữ dài phải xuống dòng được:** `overflow-wrap: anywhere` cho nghĩa tiếng Việt, ví dụ trong thẻ. Không dùng `truncate` cho nội dung học (KanjiTile đang `truncate` nghĩa thì đổi sang `line-clamp-2`).

## Việc cụ thể

| Khối | File (khảo sát) | Cách làm |
|---|---|---|
| Mặt sau flashcard Kanji 2 cột | `components/kanji/…`, `styles/global.css` (khối `@media (min-width: 64rem)` dòng ~351) | Bọc `@container`. Đổi media `64rem` sang container query, 2 cột khi khung ≥ khoảng 44rem |
| Lựa chọn quiz | `components/quiz/QuizRunner.astro` | `@container`: 2 cột khi khung ≥ khoảng 28rem, nhỏ hơn thì 1 cột |
| Lưới Kanji / bộ thủ | `components/kanji/KanjiTile.astro` + trang danh sách | `grid-template-columns: repeat(auto-fill, minmax(4.75rem, 1fr))`. Đã tính bằng rem nên ô to theo, số cột tự giảm |
| Bảng chia thể, trợ số từ, số đếm, biến âm | `pages/chia-the/*`, `pages/dem-so/*`, `components/counters/*`, `components/conjugation/*` | Bọc `overflow-x-auto`, nhãn cột đầu `sticky` |
| Chữ to trên thẻ | `global.css` các `clamp()` (đã sửa ở Q1) | Kiểm tra 375px × Đại: từ dài nhất (vd từ N3 6–7 chữ kana) không tràn. Nếu tràn thì hạ hệ số `vw` hoặc thêm `overflow-wrap` |
| Menu trái | `global.css` `.sidebar { width: 15rem }`, thu gọn `4rem` | Giữ menu gần độ rộng cũ: `width: calc(15rem / var(--fs) * 1.1)`, tức chữ menu to mà menu chỉ rộng thêm khoảng 10%. Hoặc đơn giản là `clamp(15rem, …, 17rem)`. **Đề xuất:** `min(15rem * var(--fs), 17.5rem)` |
| Khung đọc `max-w-*` | các trang | Để nguyên. Tailwind v4 `max-w-2xl` = `var(--container-2xl)` tính bằng rem nên tự rộng theo, và chỉ là giới hạn trên |
| Popover, tooltip ⓘ, Combobox | `components/ui/*` | Kiểm tra không tràn mép phải ở 375px × Đại. Nếu cần thì thêm `max-width: calc(100vw - 2rem)` |
| CornerDock che nội dung | `CornerDock.astro` | Nút `size-11` to thành khoảng 62px ở Đại PC. Kiểm tra không che nút "Tiếp" của quiz hay thanh điều hướng flashcard ở 375px. Nếu che thì thêm `padding-bottom` cho `<main>` theo chiều cao dock |

## Trang cần rà ở 375px và 1366px × cả 3 cỡ

`/`, `/vocabulary/1/` (danh sách, Từng thẻ, Học theo phần), `/vocabulary/n3/1/`, `/kanji/`, `/kanji/日/`, flashcard Kanji (cả hai mặt), `/kanji/bo-thu/`, `/kanji/bo-thu/9/`, các trang quiz (thiết lập, làm bài, tổng kết), `/luyen-tap/`, `/chia-the/` + `/chia-the/dong-tu/`, `/dem-so/` + `so-dem` + `bien-am`, `/tu-noi/`, `/dich/`, `/lien-he/`, `/moi-ca-phe/`, `/chinh-sach/`.

## Kiểm thử

- e2e không cuộn ngang (Q5).
- Unit test không bị ảnh hưởng (chỉ đổi CSS).
- Rà mắt ảnh chụp từng trang ở cỡ Đại, ghi các chỗ chưa đẹp nhưng chấp nhận được vào "Sai khác".

## Sai khác so với spec (làm 2026-12-10)

Quét tự động 26 trang (+ flashcard Từng thẻ / mặt sau, quiz đang làm) × 3 cỡ × (375, 1366) để tìm chỗ tràn ngang. Kết quả và cách sửa:

| Chỗ vỡ | Cách sửa |
|---|---|
| Bảng tùy chọn quiz tràn ngang (cỡ Đại, 375px) | `<fieldset>` mặc định `min-inline-size: min-content` → thêm `min-w-0` (cả 4 fieldset) |
| Dải `Segmented` (quiz, `/chia-the/`) không vừa | Khi có `html[data-fs]`: hàng `flex-wrap` (nhóm nút xuống dòng dưới nhãn), dải liền cũng `flex-wrap` bên trong. Chỉ bật khi có `data-fs` để cỡ Tiểu không đổi (thử bật luôn thì hàng "Câu hỏi" / "Số câu" ở cỡ Tiểu bị đẩy xuống dòng) |
| Ví dụ trên trang `/kanji/<chữ>/` tràn ngang (**có sẵn từ trước, cả cỡ Tiểu**: 576px > 375px) | Ô lưới `min-w-0`; dòng ví dụ `flex-wrap`, nghĩa `flex-[1_1_4rem]` (hẹp thì nghĩa xuống dòng) |
| Lưới bộ thủ `/kanji/bo-thu/` tràn nhẹ | Container query: `@container` trên section, `grid-cols-1 @xs:2 @xl:3 @3xl:4` (rem trong container query tính theo cỡ chữ thật → chữ to thì ít cột hơn) |
| Thanh Trước / Đã thuộc / Sau của flashcard chồng chữ (điện thoại, Đại) | `html[data-fs] .card-nav` trên điện thoại: "Đã thuộc · 1 / N" lên hàng riêng, Trước / Sau chia đôi hàng dưới |
| Thẻ Từng thẻ cao cố định `clamp(24rem, 62vh, 34rem)`, ở Đại cắt nội dung | Phần giữa `calc(62vh * var(--fs))` |
| Header điện thoại xuống 3 dòng, 3 nút nổi ~55px che nội dung | `.corner-dock` giữ cỡ gốc ở mọi thiết bị (user chốt 2026-12-10); `body > header` giữ cỡ gốc trên điện thoại. Cả hai dùng `zoom: calc(1 / var(--fs))`; `--header-h` tính lại theo `--fs` |
| Menu trái 15rem → 21rem ở Đại | `width: min(15rem, 280px)` |

- **Không cần sửa:** mặt sau flashcard Kanji 2 cột trên PC vẫn vừa ở Đại 1366px, lựa chọn quiz, bảng chia thể / số đếm / biến âm, popover / Combobox.
- **Chưa sửa (có sẵn từ trước, cả cỡ Tiểu):** `/sensei/` tràn ngang nhẹ do vệt mờ trang trí `.haze-top` (`right: -4rem`). Sửa thì đổi hình nền nên để user quyết.
- **Cỡ Tiểu sau Q1–Q4:** so ảnh 17 trang × 2 kích thước với bản gốc. Khác ở các chỗ sau, ngoài ra chỉ lệch ≤ 1/255 do khử răng cưa:
  - nút Aa mới;
  - câu trích dẫn ngẫu nhiên ở trang chủ;
  - `/kanji/日/` hết tràn ngang (sửa lỗi);
  - quiz 375px: khung tùy chọn không còn tràn mép phải.
