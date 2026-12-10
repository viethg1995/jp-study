# Q1: Token `on-primary`, overlay và bóng theo chế độ (Sáng không đổi pixel)

[← README](README.md)

## Mục tiêu

Dọn nghĩa của token **trước** khi thêm bảng màu tối, để Q2 chỉ còn việc đặt giá trị. Sau Q1, chế độ Sáng **không đổi một pixel**.

## Việc cần làm

### 1. Token mới trong `tokens.css` (`@theme`)

| Token | Giá trị sáng | Dùng cho |
|---|---|---|
| `--color-on-primary` | `var(--p-gray-0)` | chữ / icon trên nền `bg-primary`, `bg-primary-strong` |
| `--color-on-ink` | `var(--p-gray-0)` | chữ trên nền `bg-ink` (tooltip đen, `global.css:135-136`, `:640`) |

Chuyển `--color-overlay`, `--shadow-modal`, `--shadow-popover`, `--color-scrim` sang dùng primitive (`--p-shadow-*`) để Q2 đặt lại được trong khối dark (hiện `rgb(0 0 0 / …)` viết thẳng trong `@theme static`).

### 2. Thay `text-surface` mang nghĩa "chữ trên nền nhấn" (khảo sát 2026-12-10)

| File | Đổi |
|---|---|
| `components/layout/FontScalePicker.astro:40` | `has-checked:text-surface` → `has-checked:text-on-primary` |
| `components/quiz/QuizRunner.astro:149, 213, 238, 253, 268` | `text-surface` → `text-on-primary` |
| `components/ui/CardNav.astro:41` | như trên |
| `components/ui/Segmented.astro:20` | như trên |
| `components/ui/LevelTabs.astro:23` | như trên |
| `pages/index.astro:36` | như trên |
| `pages/chia-the/[group]/index.astro:48` | như trên |
| `pages/dich/[id].astro:80`, `pages/dich/doan/[id].astro:121` | như trên |
| `styles/global.css:136`, `:640` | `var(--color-surface)` → `var(--color-on-ink)` / `var(--color-on-primary)` tùy nền |
| `pages/sensei.astro:335, 350, 511` | **giữ** (trang khóa sáng, D3) |

Rà lại bằng:

```bash
cd web
grep -rnE "text-surface|color: var\(--color-surface\)" src
```

Chỉ còn lại chỗ thật sự là "chữ cùng màu nền thẻ" (nếu có) và `sensei.astro`.

### 3. Luật gate mới `check:tokens` E3

Trong `scripts/check-design-tokens.ts`: một dòng có `bg-primary` / `bg-primary-strong` / `bg-ink` / `bg-danger` **và** `text-surface` → lỗi `E3 … → dùng text-on-primary / text-on-ink`. (Kiểm theo dòng, đủ cho cách viết class hiện tại.)

## Kiểm thử

1. Chụp ảnh trước khi sửa (375px, 1366px) các trang: `/`, `/vocabulary/1/` (Từng thẻ), `/vocabulary/quiz/` (đang làm bài + tổng kết), `/kanji/日/`, `/chia-the/dong-tu/`, `/dich/t-01-01/`, popover "Aa" đang mở. Lưu ở scratchpad.
2. Sau khi sửa: so pixel, phải trùng (trừ trích dẫn ngẫu nhiên ở `/`).
3. `npm run build` + `npm run test:e2e` pass.

## Sai khác so với spec (làm 2026-12-10)

- **Token:** `--color-on-primary`, `--color-on-ink` thêm vào `@theme`. Bóng / lớp phủ tách thành primitive `--p-scrim`, `--p-overlay`, `--p-shadow-modal`, `--p-shadow-popover` trong `:root`; `--color-scrim`, `--color-overlay`, `--shadow-modal`, `--shadow-popover` trỏ về đó. Giá trị không đổi.
- **Thay thế:** mọi `text-surface` ở 9 file trong bảng đều nằm trên nền `bg-primary` / `has-checked:bg-primary` → đổi hết sang `text-on-primary` (đúng danh sách khảo sát, không thêm chỗ nào). `global.css`: tooltip `[data-tip]` → `--color-on-ink`, `.nav-item[aria-current] .nav-glyph` → `--color-on-primary`. `sensei.astro` giữ nguyên.
- **Gate E3:** bắt thêm `bg-danger` (hiện chưa có chỗ nào dùng). Đã thử bằng file tạm `bg-primary text-surface` → báo E3.
- **Kiểm tra:**
  - So ảnh full-page 14 cảnh × (375, 1366) = 28 ảnh, trước/sau: 17 ảnh trùng 0 pixel; 9 ảnh lệch ≤ 51 pixel, mỗi pixel lệch ≤ 10/255 (khử răng cưa; lần chụp lại cùng bản build cũng lệch mức này ở `home`, `dem`, `dich`, `kanji-index`, `quiz-setup`).
  - `quiz-run` (đang làm bài) lệch nhiều vì thứ tự câu ngẫu nhiên — hai lần chụp cùng bản build cũng khác nhau. Thay bằng kiểm màu tính ra: mọi phần tử `text-on-primary` trên 6 trang (gồm quiz) có `color` = `rgb(255, 255, 255)` khi được chọn; `--color-on-primary` / `--color-on-ink` = `#fff`.
  - `npm run build` (gates + 319 unit + astro check) pass; `test:e2e` 283 passed / 21 skipped.
