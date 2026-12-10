# Cỡ chữ Tiểu / Trung / Đại: phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → `npm run build` + `npm run test:e2e` pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-10)

- Thêm lựa chọn cỡ chữ cho toàn site: **Tiểu** (như hiện tại), **Trung**, **Đại**.
- Khi chọn Trung hoặc Đại, các khung (thẻ, quiz, bảng, padding) cũng to theo, đủ chỗ hiển thị nội dung hiện có (không cắt chữ, không tràn).

## Quyết định (user chốt 2026-12-10)

| Bậc | Hệ số PC / tablet | Hệ số điện thoại (< 40rem = 640px) | `data-fs` |
|---|---|---|---|
| 小 Tiểu | ×1 (100%) | ×1 (100%) | `s` (mặc định) |
| 中 Trung | ×1.2 (120%) | ×1.15 (115%) | `m` |
| 大 Đại | ×1.4 (140%) | ×1.25 (125%) | `l` |

- Ban đầu đề xuất Đại ×1.5, user hạ xuống **×1.4**.
- Điện thoại **giảm bậc** (cột phải) để màn hình 375px không phải cuộn ngang.

## Kiến trúc

1. **Phóng bằng `rem`, không dùng CSS `zoom`.** Tailwind v4 tính `text-*`, `p-*`, `gap-*`, `max-w-*`… bằng `rem`. Chỉ cần đổi `font-size` của `<html>` là chữ và khung to theo cùng một tỉ lệ. `zoom` phóng cả px nhưng dễ tràn ngang trên điện thoại, làm lệch toạ độ chuột/chạm và test e2e.
   ```css
   html { --fs: 1; }
   html[data-fs="m"] { font-size: 120%; --fs: 1.2; }
   html[data-fs="l"] { font-size: 140%; --fs: 1.4; }
   @media (max-width: 39.99rem) {
     html[data-fs="m"] { font-size: 115%; --fs: 1.15; }
     html[data-fs="l"] { font-size: 125%; --fs: 1.25; }
   }
   ```
   - Dùng `%` thay vì `px` để vẫn tôn trọng cỡ chữ mặc định người dùng đặt trong trình duyệt.
   - `--fs` dùng cho những chỗ buộc phải giữ `vw` hoặc px (`calc(12vw * var(--fs))`).
   - Media query luôn tính `rem` theo cỡ chữ mặc định của trình duyệt (16px), **không** theo `font-size` của `<html>`. Vì vậy breakpoint `sm`/`md`/`lg` không đổi khi chọn cỡ chữ.
2. **Mọi kích thước chữ và khung đổi sang `rem` / `em`** ([Q1](q01-px-sang-rem.md)). px chỉ còn ở viền, outline, bóng đổ.
3. **Gắn `data-fs` trước khi trang hiện ra** bằng script inline trong `<head>` của `Base.astro`, để không bị nháy chữ nhỏ rồi mới to ([Q2](q02-data-fs-boot.md)).
4. **Lưu lựa chọn:** key `jp:font-scale` (`"s"` | `"m"` | `"l"`), đọc ghi qua `src/lib/storage.ts`, đăng ký trong bảng ở `.claude/rules/web.md` (gate `check:storage`).
5. **Nút chọn** đặt trong CornerDock, góc phải dưới, có ở mọi trang ([Q3](q03-nut-chon-co-chu.md)).
6. **Layout co giãn theo độ rộng khung** bằng container query (`@container`, Tailwind v4 có sẵn) cho các khối nhiều cột; bảng rộng cuộn ngang trong khung ([Q4](q04-layout-co-gian.md)).

## Phạm vi

- Chỉ sửa `web/` và `.claude/rules/web.md` (thêm key storage, ghi quy ước mới).
- Không đụng pipeline, `data/`, schema.
- Ở cỡ **Tiểu**, giao diện phải giữ **y như hiện tại**. Mọi chênh lệch pixel sau Q1 đều là lỗi.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-px-sang-rem.md) | Đổi px sang rem/em trong CSS và class tuỳ biến (cỡ Tiểu không đổi giao diện) | | ✅ 2026-12-10 |
| [Q2](q02-data-fs-boot.md) | CSS `data-fs` + script trong `<head>` + key `jp:font-scale` | Q1 | ✅ 2026-12-10 |
| [Q3](q03-nut-chon-co-chu.md) | Nút "Aa" trong CornerDock, chọn 小 Tiểu · 中 Trung · 大 Đại | Q2 | ✅ 2026-12-10 |
| [Q4](q04-layout-co-gian.md) | Container query cho khối nhiều cột, bảng cuộn ngang, menu trái | Q2 | ✅ 2026-12-10 |
| [Q5](q05-e2e.md) | e2e: 3 cỡ × 375px / 1366px, không cuộn ngang, lựa chọn giữ sau khi tải lại | Q3, Q4 | ✅ 2026-12-10 |

Có thể làm Q3 và Q4 song song sau Q2. Q5 nên viết dần trong lúc làm Q3 và Q4, khoá lại ở cuối.

## Checklist chung

- [ ] Cỡ Tiểu: ảnh chụp trước và sau Q1 trùng khớp trên các trang mẫu (xem Q1).
- [ ] `npm run check:storage` pass, key `jp:font-scale` có trong bảng ở `web.md`.
- [ ] Không nháy chữ (FOUC) khi tải lại trang ở cỡ Đại.
- [ ] 375px × Đại: không trang nào cuộn ngang toàn trang.
- [ ] 1366px × Đại: menu trái + nội dung không tràn.
- [ ] `npm run build` + `npm run test` + `npm run test:e2e` pass.
- [ ] Cập nhật `.claude/rules/web.md`: quy ước "kích thước chữ/khung dùng rem/em, px chỉ cho viền/bóng", container query, `--fs`.
- [ ] Cập nhật [STATUS.md](../STATUS.md).

## Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Còn sót px nên chỗ đó không to theo | Q1 có lệnh grep kiểm tra; Q5 rà mắt từng trang ở cỡ Đại |
| Đổi px sang rem làm lệch cỡ Tiểu | Quy đổi chính xác `px / 16`, so ảnh chụp trước/sau |
| Script trong `<head>` dùng `localStorage` vi phạm gate E1 (chỉ `storage.ts` được dùng) | Mã script viết thành chuỗi hằng `FONT_SCALE_BOOT` **trong `storage.ts`**, `Base.astro` nhúng bằng `set:html` (Q2) |
| `localStorage` bị chặn (chế độ riêng tư) | Script bọc `try/catch`, mặc định cỡ Tiểu; nút vẫn đổi được cỡ trong phiên |
| Từ dài hoặc Kanji to tràn thẻ flashcard ở 375px | Middle term `vw × --fs` + `overflow-wrap`; kiểm tra ở Q4 và Q5 |
| Menu trái (15rem) to thành 21rem ở Đại, chiếm chỗ nội dung | Q4: giữ độ rộng menu bằng `calc(15rem / var(--fs))` hoặc giới hạn `clamp` |
| e2e cũ dựa vào kích thước tuyệt đối | Chạy toàn bộ e2e sau Q1 (cỡ Tiểu phải pass y nguyên) |
