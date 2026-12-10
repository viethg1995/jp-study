# Q2: CSS `data-fs` + script trong `<head>` + key `jp:font-scale`

[← README](README.md) · Phụ thuộc: [Q1](q01-px-sang-rem.md)

## Mục tiêu

`<html data-fs="s|m|l">` quyết định cỡ chữ toàn trang. Thuộc tính này được gắn **trước lần vẽ đầu tiên** từ lựa chọn đã lưu, nên không nháy chữ.

## CSS (`src/styles/global.css`, gần khối `html {}`)

```css
html { --fs: 1; }                                   /* đã thêm ở Q1 */
html[data-fs="m"] { font-size: 120%; --fs: 1.2; }
html[data-fs="l"] { font-size: 140%; --fs: 1.4; }
@media (max-width: 39.99rem) {                      /* điện thoại: giảm bậc */
  html[data-fs="m"] { font-size: 115%; --fs: 1.15; }
  html[data-fs="l"] { font-size: 125%; --fs: 1.25; }
}
```

- Không có `data-fs` hoặc `data-fs="s"` → 100% (Tiểu).
- Hệ số đặt **một nơi duy nhất** (CSS này). JS chỉ gắn chữ cái `s/m/l`, không biết hệ số.

## Lưu lựa chọn (`src/lib/storage.ts`)

```ts
export const KEYS = {
  ...,
  fontScale: "jp:font-scale", // cỡ chữ: "s" | "m" | "l" (lib/font-scale.ts)
} as const;
```

`src/lib/font-scale.ts` (hàm thuần + I/O qua `storage.ts`):

```ts
export type FontScale = "s" | "m" | "l";
export const FONT_SCALES: readonly FontScale[] = ["s", "m", "l"];
export function parseFontScale(v: string | null): FontScale  // giá trị lạ / null → "s"
export function getFontScale(): FontScale                     // readString(KEYS.fontScale)
export function setFontScale(v: FontScale): void              // ghi storage + document.documentElement.dataset.fs
```

- `"s"` **không cần ghi**: xoá key, hoặc ghi `"s"` cũng được. Chọn ghi `"s"` cho đơn giản.
- Đăng ký key trong bảng `## localStorage` ở `.claude/rules/web.md`:
  `| \`jp:font-scale\` | Cỡ chữ toàn site (plan/co-chu): \`"s"\` Tiểu · \`"m"\` Trung · \`"l"\` Đại; thiếu/lạ → Tiểu. Gắn vào \`<html data-fs>\` bởi script đầu trang (\`FONT_SCALE_BOOT\` trong storage.ts) |`

## Script đầu trang (chống nháy chữ)

Script inline không `import` được module, và gate `check:storage` E1 cấm chữ `localStorage` ngoài `storage.ts`. Vì vậy mã script viết thành **chuỗi hằng trong `storage.ts`**:

```ts
/** Chạy inline trong <head> (Base.astro) trước khi vẽ: gắn data-fs từ jp:font-scale. Giữ ngắn, không phụ thuộc gì. */
export const FONT_SCALE_BOOT =
  `try{var v=localStorage.getItem("${KEYS.fontScale}");if(v==="m"||v==="l")document.documentElement.dataset.fs=v}catch(e){}`;
```

`Base.astro`, trong `<head>`, **trước** các `<link rel="stylesheet">`:

```astro
<script is:inline set:html={FONT_SCALE_BOOT} />
```

- Chuỗi `"jp:font-scale"` chỉ xuất hiện qua `KEYS`, nên gate E3 chỉ cần key có trong bảng.
- Kiểm tra lại gate E1: regex kiểm theo **file**, `storage.ts` được phép. Nếu gate quét cả chuỗi trong file `.astro` sau khi build thì cũng không sao, vì gate chỉ quét `src/`.
- Nếu sau này có CSP thì cần hash hoặc nonce cho script này. Hiện site chưa có CSP, ghi chú vào `web.md`.

## Đồng bộ giữa các tab (tuỳ chọn, rẻ)

`window.addEventListener("storage", e => e.key === KEYS.fontScale && apply(parseFontScale(e.newValue)))` đặt trong script của nút (Q3). Đổi cỡ ở một tab thì các tab khác đổi theo.

## Kiểm thử

- Unit (`src/lib/font-scale.test.ts`): `parseFontScale` với `null`, `""`, `"x"`, `"S"`, `"m"`, `"l"`.
- `npm run check:storage` pass.
- Thủ công: đặt `localStorage["jp:font-scale"]="l"` rồi tải lại. `<html data-fs="l">` phải có trước khi trang hiện (DevTools → Performance, không thấy nháy chữ).
- Thủ công: chặn localStorage (chế độ riêng tư của Safari) → trang vẫn chạy, cỡ Tiểu.

## Sai khác so với spec (làm 2026-12-10)

- `FONT_SCALE_BOOT` viết key thẳng `'jp:font-scale'` thay vì ghép `${KEYS.fontScale}`. Ghép chuỗi thì gate E2 đọc ra key không có prefix `jp:` và báo lỗi. Unit test giữ chuỗi này khớp `KEYS.fontScale`.
- Unit test không chạy thử chuỗi script (cần nhắc tên `localStorage` trong file test, gate E1 chặn). Hành vi chạy thật kiểm ở e2e: gắn trước `DOMContentLoaded`, giá trị lạ → Tiểu.
- `lib/font-scale.ts` thêm `currentFontScale()` (đọc `data-fs` đang áp) và `applyFontScale()` (chỉ gắn, không ghi). Chọn `"s"` thì bỏ hẳn thuộc tính `data-fs`.
- Script nhúng ngay sau `<meta viewport>`, trước mọi stylesheet.
