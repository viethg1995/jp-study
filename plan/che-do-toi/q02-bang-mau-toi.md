# Q2: Bảng màu tối + kiểm tra tương phản

[← README](README.md)

## Mục tiêu

Thêm primitive tối và khối `html[data-theme="dark"]` đặt lại mọi semantic token. Chưa có nút: kiểm tra bằng cách gắn tay `document.documentElement.dataset.theme = "dark"` trong DevTools.

## Bảng màu đề xuất (chỉnh khi soát bằng mắt)

Nguyên tắc: giữ tinh thần デジタル庁 (xanh = hành động, đỏ = chỉ lỗi/logo); nền "sumi" tối, không đen tuyệt đối; màu nhấn sáng hơn bản sáng để đủ tương phản; nền "soft" là màu nhấn pha tối.

| Semantic | Sáng (hiện tại) | Tối (đề xuất) |
|---|---|---|
| `canvas` | `#f8f8fb` | `#0c0c0f` |
| `surface` | `#ffffff` | `#1f1f25` |
| `surface-sunken` | `#f2f2f5` | `#2a2a31` |
| `line` | `#d9d9de` | `#45454f` |
| `line-strong` | `#c4c4cb` | `#55555f` |
| `ink` | `#1a1a1c` | `#f7f7fa` |
| `ink-muted` | `#4d4d57` | `#cfcfd8` |
| `ink-faint` | `#757580` | `#a0a0ab` |
| `primary` | `#0031d8` | `#94aeff` |
| `primary-strong` | `#0026a8` | `#b3c4ff` |
| `primary-soft` | `#eef3ff` | `#1b2547` |
| `primary-line` | `#d9e4ff` | `#2b3a6b` |
| `on-primary` | `#ffffff` | `#0d0f1a` |
| `on-ink` | `#ffffff` | `#0c0c0f` |
| `brand` | `#d0101d` | `#ff4d57` |
| `danger` | `#b00d18` | `#ff6b73` |
| `danger-soft` | `#fdeeee` | `#3a1518` |
| `success` | `#197a4b` | `#4cc38a` |
| `notice` | `#8a5a00` | `#f0b54a` |
| `notice-soft` | `#fff8e1` | `#3a2c0c` |
| `scrim` / `overlay` | đen 35% / 45% | đen 55% / 65% |
| `shadow-*` | đen 12–25% | đen 40–60% (bóng trên nền tối cần đậm hơn mới thấy) |

Token `fun-*` **không** đặt lại (chỉ dùng ở trang khóa sáng, D3). `pattern-*` và `stroke-*` làm ở [Q5](q05-vung-dac-biet.md).

## Việc cần làm

1. `tokens.css`: thêm primitive `--p-dark-*` vào `:root`; thêm khối:
   ```css
   html[data-theme="dark"] {
     color-scheme: dark;
     --color-canvas: var(--p-dark-canvas);
     /* … mọi semantic ở bảng trên … */
   }
   ```
   Khối này đặt **ngoài** `@theme` (Tailwind chỉ cần biến tồn tại ở `:root`; khối này chỉ ghi đè giá trị).
2. `src/lib/contrast.ts` (hàm thuần): `relativeLuminance(hex)`, `contrastRatio(a, b)` theo WCAG 2.x.
3. Unit test `src/test/theme-tokens.test.ts`:
   - Đọc `tokens.css`, phân tích primitive + semantic cho **cả hai** chế độ.
   - Kiểm các cặp: `ink`/`ink-muted`/`primary`/`danger`/`success`/`notice` trên `surface`, `canvas`, `surface-sunken`, nền `-soft` tương ứng ≥ 4.5:1; `ink-faint` ≥ 3:1; `on-primary` trên `primary` và `primary-strong` ≥ 4.5:1.
   - **Mọi** semantic `--color-*` trong `@theme` (trừ danh sách `SAME_IN_BOTH = ["fun-*", …]` có ghi lý do) phải được đặt lại trong khối dark → chặn token mới quên bản tối.

## Kiểm thử

- `npm run test` pass (test tương phản).
- Gắn `data-theme="dark"` bằng tay, rà nhanh `/`, `/vocabulary/1/`, `/kanji/日/`, quiz, `/dich/…`: không còn mảng trắng, chữ đen trên nền tối.
- Chế độ Sáng không đổi (khối dark chỉ áp khi có thuộc tính).

## Sai khác so với spec (làm 2026-12-10)

- **Bảng màu:** ban đầu dùng đúng giá trị đề xuất. Sau khi xem thật, user (2026-12-10) thấy nội dung chưa tách khỏi layout → **tăng tương phản 1 bậc** (bảng trên đã là giá trị mới; cũ: canvas `#121216`, surface `#1c1c21`, sunken `#26262c`, line `#34343c`, line-strong `#45454f`, ink `#ececf1`, ink-muted `#b8b8c2`, ink-faint `#8c8c97`, primary `#7f9cff`, primary-strong `#a3b8ff`). Tương phản (cũ → mới): thẻ/trang 1.10 → 1.19; viền/thẻ 1.38 → 1.73; `ink` trên thẻ 14.4 → 15.3; `ink-muted` 8.6 → 10.6; `ink-faint` 5.1 → 6.3; `primary` 6.5 → 7.6; `on-primary` trên `primary` 7.4 → 8.9.
- **Thêm token** `--shadow-drag` (thẻ đang vuốt — thay `color-mix(… var(--color-ink) 15% …)` ở `global.css`, cùng giá trị ở chế độ Sáng: `rgb(26 26 28 / 0.15)`).
- `--color-on-ink` tối = `--p-dark-canvas` (không thêm primitive riêng).
- **Khối dark gồm luôn** `pattern-*` và `stroke-*` (Q5) để test "không thiếu token" pass ngay.
- Test ở `src/test/theme-tokens.test.ts` (không phải `src/lib/`): ngoài các cặp trong spec còn kiểm `ink` trên `primary-soft`, `on-ink` trên `ink`, `brand` ≥ 3:1 (chấm logo), và "nền tối thật": độ chói nền < 0.05, `ink` > 0.7. Hàm thuần ở `src/lib/contrast.ts`.
