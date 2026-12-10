# Q5: Các vùng màu đặc biệt

[← README](README.md)

## Mục tiêu

Xử lý những chỗ không tự đúng khi chỉ đổi token nền/chữ.

## Việc cần làm

### 1. Màu tô từng nét Kanji (`--color-stroke-1..8`)

Dùng ở `components/kanji/StrokeOrder.astro`, `KanjiMnemonic.astro`. Bộ hiện tại chọn cho tương phản ≥ 4.5:1 trên **nền trắng** → trên nền tối phần lớn chìm.

| | Sáng | Tối (đề xuất) |
|---|---|---|
| 1 | `#0031d8` | `#7f9cff` |
| 2 | `#00838f` | `#4fd1dc` |
| 3 | `#197a4b` | `#4cc38a` |
| 4 | `#6b7a00` | `#c5d34a` |
| 5 | `#a85d00` | `#f0a24a` |
| 6 | `#6a3fbf` | `#b293ff` |
| 7 | `#a8267a` | `#f07ac4` |
| 8 | `#7a4a24` | `#d29a6b` |

- Thêm `--p-cat-dark-1..8`, đặt lại `--color-stroke-*` trong khối dark.
- Mở rộng unit test Q2: mỗi màu nét ≥ 4.5:1 trên `surface` tối; hai màu kề nhau phân biệt được (ΔE hoặc độ sáng chênh tối thiểu — chọn ngưỡng khi làm).
- Nét "chưa viết" / nét mờ trong animation (`StrokeAnim.astro`) dùng `line`/`ink-faint` → kiểm lại độ thấy.

### 2. Họa tiết 青海波 trang chủ (`global.css:778`)

- `--color-pattern-wave` tối: xanh rất tối (`#161d38`), `--color-pattern-gap`: = `canvas` tối. Mục tiêu: họa tiết chìm, không làm rối tiêu đề.
- `.hero-glow` (quầng sáng sau tiêu đề) kiểm lại: trên nền tối nên là quầng **tối** (màu `canvas`), không phải trắng.

### 3. Icon SVG ngoài trong CornerDock

`message-svgrepo-com.svg`, `yen-symbol-svgrepo-com.svg` nạp bằng `<img>` → màu cứng trong file. Đổi sang `mask-image: url(...)` + `background-color: currentColor` (giữ file SVG, icon nhận màu `text-primary`). Kiểm thêm `public/` còn icon nào dùng trong trang thường.

### 4. Bóng đổ và lớp phủ

- Các `color-mix(in srgb, var(--color-ink) 15%, transparent)` trong `global.css` (vd `:347`): ở chế độ tối `ink` là màu sáng → bóng thành quầng sáng. Đổi sang token `--shadow-*` / `--color-shadow` (Q1 đã tạo primitive).
- Rà: `grep -rn "color-mix" web/src`.

### 5. Thành phần của trình duyệt

- `color-scheme: dark` (đã đặt ở Q2) lo scrollbar, `<select>`, `<input>`, autofill. Kiểm `Combobox.astro`, ô nhập luyện dịch, ô gõ kana.
- `::selection` nếu có tùy biến.

### 6. Thẻ flashcard và hiệu ứng lật

`global.css` khoảng dòng 175–330 (perspective, mặt sau thẻ): kiểm hai mặt dùng `surface`, không có nền trắng ngầm định của `backface`.

## Kiểm thử

- Unit test tương phản (mở rộng từ Q2) pass.
- Rà mắt ở chế độ Tối: `/` (họa tiết), `/kanji/日/` (thứ tự nét + animation), `/kanji/bo-thu/`, flashcard từ vựng + Kanji (cả hai mặt), CornerDock.

## Sai khác so với spec (làm 2026-12-10)

- **Màu nét Kanji:** dùng đúng bộ đề xuất. Tương phản trên `surface` tối 6.6–10.3, trên `surface-sunken` tối 5.8–9.2. Test kiểm ≥ 4.5 và hai nét kề nhau khác màu (không dùng ΔE). Bộ sáng trên `surface-sunken` chỉ yêu cầu ≥ 4 (bộ cũ chọn cho nền trắng, không đổi).
- **Họa tiết 青海波:** `pattern-wave` tối `#171f3a`, `pattern-gap` = `canvas` tối. `.hero-glow` dùng `--color-surface` nên tự thành quầng tối, không phải sửa.
- **Icon CornerDock:** đã dùng `mask-image` + `bg-current` từ trước (plan/co-chu) → không phải sửa.
- **Bóng đổ:** chỉ có 1 chỗ `color-mix` với `ink` (thẻ đang vuốt) → `--shadow-drag`. `shadow-sm`/`shadow-md` của Tailwind (đen 10%) giữ nguyên: trên nền tối gần như không thấy, nút vẫn có viền `border-line`.
- **Thành phần trình duyệt:** `color-scheme: dark` trong khối dark (ghi đè `:root { color-scheme: light }` ở `global.css`) — scrollbar, `<select>`, checkbox, textarea đổi theo; đã soát `/dich/t-01-01/` và bảng Hiển thị.
- **Thẻ flashcard:** hai mặt dùng `bg-surface`, soát chế độ Từng thẻ — không có nền trắng sót.
