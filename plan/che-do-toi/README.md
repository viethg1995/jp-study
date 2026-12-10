# Chế độ tối (Sáng / Tối / Theo hệ thống): phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → `npm run build` + `npm run test:e2e` pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user hỏi 2026-12-10)

- Thêm lựa chọn giao diện sáng / tối cho toàn site.
- Lý do: người học thường ôn flashcard / quiz buổi tối trên điện thoại; nền sáng `#f8f8fb` gây chói.

## Quyết định (user chốt 2026-12-10: đồng ý cả D1–D4 như đề xuất)

| # | Quyết định | Phương án đã bỏ |
|---|---|---|
| D1 | **3 trạng thái:** Theo hệ thống (mặc định) · Sáng · Tối | Chỉ 2 trạng thái Sáng/Tối, mặc định Sáng |
| D2 | **Gộp vào popover của nút "Aa"** trong CornerDock, đổi tên popover thành "Hiển thị" (2 dòng: Cỡ chữ, Giao diện) → không thêm nút thứ 4 vào dock | Nút riêng ☀/☾ trong CornerDock |
| D3 | **Trang vui `/sensei/`, `/moi-ca-phe/`, `/lien-he/` luôn sáng** (bảng màu fun + zine viền đen không có bản tối) | Làm bản tối riêng cho 3 trang này |
| D4 | Bảng màu tối theo hướng **"sumi" tối, không đen tuyệt đối**: nền `#121216`, thẻ `#1c1c21`; xanh nhấn sáng lên `#7f9cff` | Đen tuyệt đối (OLED) `#000` |

Giá trị màu cụ thể ở [Q2](q02-bang-mau-toi.md) là **đề xuất**, sẽ chỉnh khi soát bằng mắt.

## Kiến trúc

1. **Chỉ đổi token, không đổi component.** Màu toàn site đi qua 2 tầng ở `web/src/styles/tokens.css` (primitive `--p-*` → semantic `--color-*`); gate `check:tokens` đã cấm màu thô ngoài file này. Chế độ tối = một khối đặt lại semantic token:
   ```css
   html[data-theme="dark"] {
     color-scheme: dark;
     --color-canvas: var(--p-dark-canvas);
     --color-surface: var(--p-dark-surface);
     /* … */
   }
   ```
   Tailwind v4 sinh class `bg-surface` = `var(--color-surface)` nên đổi biến là đủ, không cần biến thể `dark:`.
2. **Một nguồn sự thật cho chế độ đang áp: thuộc tính `<html data-theme="dark">`.** Không dùng `@media (prefers-color-scheme)` trong CSS, để khỏi lặp khối token hai lần. Script đầu trang tự quy "Theo hệ thống" ra sáng/tối.
3. **Gắn `data-theme` trước khi trang hiện ra** bằng script inline trong `<head>` (chuỗi hằng `THEME_BOOT` trong `lib/storage.ts`, như `FONT_SCALE_BOOT`) → không nháy trắng ([Q3](q03-theme-boot.md)).
4. **Lưu lựa chọn:** key `jp:theme` (`"system"` | `"light"` | `"dark"`; thiếu/lạ → `"system"`), đọc ghi qua `lib/theme.ts` → `lib/storage.ts`, đăng ký trong bảng ở `.claude/rules/web.md` (gate `check:storage`).
5. **Theo hệ thống đổi theo thời gian thực:** `lib/theme.ts` lắng nghe `matchMedia("(prefers-color-scheme: dark)")` khi lựa chọn là `"system"` (vd điện thoại tự chuyển tối lúc hoàng hôn).
6. **Màu "chữ trên nền nhấn" có token riêng** `--color-on-primary` ([Q1](q01-token-on-primary.md)). Hiện 18 chỗ dùng `text-surface` / `var(--color-surface)` để viết chữ trắng trên nền xanh; ở chế độ tối `surface` thành xám đậm, sai nghĩa.
7. **Trang luôn sáng** (D3): layout nhận prop `forceLight`; script đầu trang bỏ qua `jp:theme` khi `<html data-theme-lock="light">`.

## Phạm vi

- Chỉ sửa `web/` và `.claude/rules/web.md` (key storage, quy ước token mới).
- Không đụng pipeline, `data/`, schema.
- Ở chế độ **Sáng**, giao diện phải giữ **y như hiện tại** (so ảnh trước/sau như plan/co-chu Q1).

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-token-on-primary.md) | Token `on-primary`, `overlay`/`shadow` theo chế độ; thay 18 chỗ `text-surface` (chế độ Sáng không đổi pixel) | | ✅ 2026-12-10 |
| [Q2](q02-bang-mau-toi.md) | Bảng màu tối + khối `html[data-theme="dark"]` + unit test tương phản WCAG cho mọi cặp token | Q1 | ✅ 2026-12-10 |
| [Q3](q03-theme-boot.md) | `THEME_BOOT` trong `<head>`, `lib/theme.ts`, key `jp:theme`, `meta theme-color`, trang khóa sáng | Q2 | ✅ 2026-12-10 |
| [Q4](q04-nut-giao-dien.md) | Popover "Hiển thị": thêm dòng Giao diện (Hệ thống · Sáng · Tối) cạnh Cỡ chữ | Q3 | ✅ 2026-12-10 |
| [Q5](q05-vung-dac-biet.md) | Màu nét Kanji, họa tiết 青海波, icon SVG CornerDock, bóng đổ, ô nhập/scrollbar | Q2 | ✅ 2026-12-10 |
| [Q7](q07-animation-mat-troi-mat-trang.md) | Animation đổi giao diện: mặt trời phải → trái (Sáng), mặt trăng trái → phải (Tối), vòng cung 2s, rèm màu bám theo hình (chỉ `transform`/`opacity`), khóa tương tác | Q4 | ✅ 2026-12-10, chờ user kiểm tra |
| [Q6](q06-e2e.md) | e2e: bật/tắt, giữ sau tải lại, không nháy, theo hệ thống, trang khóa sáng, 375px; rà mắt toàn site | Q4, Q5 | ✅ 2026-12-10, chờ user kiểm tra |

Q4 và Q5 làm song song được sau Q3 / Q2. Q6 viết dần, khóa ở cuối.

## Checklist chung

- [x] Chế độ Sáng: ảnh chụp trước và sau trùng khớp trên các trang mẫu (Q1).
- [x] Mọi cặp chữ/nền chính đạt tương phản ≥ 4.5:1 ở cả hai chế độ (`ink-faint` ≥ 3:1) — unit test Q2 pass.
- [x] Không nháy trắng khi tải lại trang ở chế độ Tối (cả khi "Theo hệ thống" + máy đang tối).
- [x] `npm run check:storage` + `check:tokens` pass, key `jp:theme` có trong bảng ở `web.md`.
- [x] `/sensei/`, `/moi-ca-phe/`, `/lien-he/` vẫn sáng khi đã chọn Tối (theo D3).
- [x] `npm run build` + `npm run test` + `npm run test:e2e` pass.
- [x] Cập nhật `.claude/rules/web.md`: quy ước `on-primary`, mọi token mới phải có giá trị cho cả hai chế độ.
- [x] Cập nhật [STATUS.md](../STATUS.md).

## Rủi ro

| Rủi ro | Giảm thiểu |
|---|---|
| Token mới sau này chỉ có giá trị sáng, quên bản tối | Unit test Q2 đọc `tokens.css`, báo lỗi khi semantic token màu không được đặt lại trong khối dark (trừ danh sách token "giống nhau ở hai chế độ" ghi rõ) |
| Dùng `text-surface` cho chữ trên nền nhấn (lỗi Q1 tái phát) | Gate `check:tokens` thêm luật E3: `bg-primary`/`bg-danger` cùng phần tử với `text-surface` → báo lỗi, gợi ý `text-on-primary` |
| Script đầu trang dùng `localStorage` vi phạm gate E1 | Viết thành chuỗi hằng `THEME_BOOT` trong `storage.ts` (như `FONT_SCALE_BOOT`); test giữ key khớp `KEYS.theme` |
| `localStorage` bị chặn | Script bọc `try/catch`, rơi về "Theo hệ thống" |
| Màu nét Kanji (8 màu) chìm trên nền tối | Bộ màu tối riêng `--p-cat-dark-*`, unit test tương phản ≥ 4.5:1 trên `surface` tối (Q5) |
| Icon SVG ngoài (`message-svgrepo-com.svg`, `yen-symbol-svgrepo-com.svg`) màu cứng | Đổi sang `mask-image` + `background-color: currentColor` hoặc SVG inline `fill="currentColor"` (Q5) |
| Ảnh chụp e2e / font-scale spec cũ giả định nền sáng | e2e mặc định ép `colorScheme: "light"` trong `playwright.config`, spec chế độ tối tự đổi |
