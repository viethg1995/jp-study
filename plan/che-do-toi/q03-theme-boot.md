# Q3: Script đầu trang, `lib/theme.ts`, key `jp:theme`

[← README](README.md)

## Mục tiêu

Áp chế độ đã chọn **trước lần vẽ đầu tiên** (không nháy trắng), lưu lựa chọn, tự đổi khi hệ điều hành đổi sáng/tối.

## Việc cần làm

### 1. `lib/storage.ts`

- `KEYS.theme = "jp:theme"` — `"system"` | `"light"` | `"dark"`.
- Chuỗi hằng `THEME_BOOT` (cạnh `FONT_SCALE_BOOT`, cùng lý do: script inline không import được, chỉ `storage.ts` được chạm `localStorage`):
  ```js
  try{var d=document.documentElement;if(d.dataset.themeLock!=='light'){
    var v=localStorage.getItem('jp:theme');
    if(v==='dark'||(v!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))d.dataset.theme='dark'}
  }catch(e){}
  ```
  (khi `localStorage` lỗi → `catch`, vẫn sáng; muốn "theo hệ thống" cả khi lỗi thì tách `matchMedia` ra ngoài `try` — chọn khi làm.)

### 2. `lib/theme.ts` (mới, theo khuôn `font-scale.ts`)

- `type ThemePref = "system" | "light" | "dark"`, `parseThemePref` (lạ → `"system"`).
- `getThemePref()`, `setThemePref(v)` (áp ngay + ghi), `applyTheme(pref)` (tính chế độ thật, gắn/bỏ `data-theme`), `effectiveTheme(pref, systemDark)` (hàm thuần, có unit test).
- `watchSystemTheme()`: một listener `matchMedia(...).addEventListener("change")`, chỉ áp khi pref đang là `"system"`.
- Tôn trọng `data-theme-lock="light"`: không gắn `dark`.

### 3. `layouts/Base.astro`

- Nhúng `<script is:inline set:html={THEME_BOOT} />` ngay sau `FONT_SCALE_BOOT`.
- Prop `forceLight?: boolean` → `<html data-theme-lock="light">`; truyền ở `sensei.astro`, `moi-ca-phe.astro`, `lien-he.astro` (D3).
- `<meta name="theme-color">` hai thẻ có `media="(prefers-color-scheme: …)"` để thanh địa chỉ điện thoại cùng màu nền; `lib/theme.ts` cập nhật `content` khi người dùng chọn tay. Màu lấy từ token, không viết hex trong `.astro` (gate E2) → đọc `getComputedStyle(...).getPropertyValue("--color-canvas")` lúc chạy.
- Gọi `watchSystemTheme()` từ script chung của layout.

### 4. `.claude/rules/web.md`

Thêm dòng bảng key:

| `jp:theme` | Giao diện ([plan/che-do-toi](../../plan/che-do-toi/README.md)): `"system"` (mặc định) · `"light"` · `"dark"`; thiếu/lạ → system. Script `THEME_BOOT` (trong `lib/storage.ts`, nhúng inline ở `Base.astro`) gắn `<html data-theme="dark">` trước khi vẽ; đọc/ghi qua `lib/theme.ts`. Trang có `data-theme-lock="light"` luôn sáng |

## Kiểm thử

- Unit: `parseThemePref`, `effectiveTheme`; test giữ chuỗi `THEME_BOOT` chứa đúng `KEYS.theme` (như `font-scale.test.ts`).
- `npm run check:storage` pass.
- Tay: đặt `localStorage["jp:theme"]="dark"`, tải lại → không thấy chớp trắng (DevTools → Performance → screenshot khung đầu).

## Sai khác so với spec (làm 2026-12-10)

- **`THEME_BOOT`:** chọn cách đặt `matchMedia` **ngoài** `try` → storage bị chặn vẫn theo hệ thống. Viết dạng IIFE: `(function(){… if(d.dataset.themeLock)return; …})()`.
- **`theme-color`:** một thẻ `<meta name="theme-color">` do `lib/theme.ts` tạo / cập nhật lúc chạy, lấy `--color-surface` (màu header) — không có 2 thẻ `media=…` viết sẵn trong `Base.astro` (sẽ phải viết hex trong `.astro`, gate E2 cấm).
- **`lib/theme.ts`:** `watchSystemTheme()` gộp thành `initTheme(onChange)` — lo cả `theme-color`, `matchMedia` change và sự kiện `storage` (đổi ở tab khác → tab này đổi theo, như cỡ chữ). Lựa chọn trong phiên giữ ở biến module → storage bị chặn vẫn đổi được trong trang. `initTheme` gọi từ script của DisplayPicker (có ở mọi trang qua CornerDock), không thêm script vào `Base.astro`.
- **Unit test** (`src/lib/theme.test.ts`) chỉ kiểm chuỗi `THEME_BOOT` + hàm thuần: định chạy thử script với DOM giả nhưng phải giả lập `localStorage` → gate `check:storage` E1 chặn (đúng luật). Hành vi chạy thật kiểm ở e2e (Q6).
