# Q1: Đổi px sang rem/em (cỡ Tiểu không đổi giao diện)

[← README](README.md)

## Mục tiêu

Mọi kích thước **chữ và khung** tính theo `rem` (theo `<html>`) hoặc `em` (theo phần tử cha). Như vậy khi Q2 đổi `font-size` của `<html>`, mọi thứ to theo. Ở cỡ hiện tại (Tiểu) giao diện **không được đổi một pixel**.

## Quy tắc quy đổi

- `rem = px / 16`, giữ đủ chữ số thập phân (vd `17px` → `1.0625rem`, `11px` → `0.6875rem`).
- **Đổi:** `font-size`, `line-height` có đơn vị, `padding`, `margin`, `gap`, `width`/`height`/`max-width` của khung, `top`/`left` định vị theo chữ, kích thước icon đi kèm chữ.
- **Giữ px:** `border` (1–3px), `outline` + `outline-offset`, `box-shadow`, `text-shadow`, `-webkit-text-stroke`, `filter: blur()`, `translate` nhỏ của hiệu ứng hover, `border-radius: 999px`, `perspective`, `background-size` của hoạ tiết nền.
- **Media query:** đổi `768px` → `48rem`, `767.98px` → `47.99rem`, `640px` → `40rem` cho đồng nhất. Breakpoint không đổi, vì media query luôn tính theo 16px.
- **`clamp(Apx, Nvw, Bpx)`:** hai đầu đổi sang `rem`, middle term đổi sang `calc(Nvw * var(--fs))`. Thêm `html { --fs: 1; }` ngay trong Q1, nên ở cỡ Tiểu kết quả không đổi.

## Danh sách cần sửa (khảo sát 2026-12-10)

### `src/styles/global.css`

| Dòng (xấp xỉ) | Hiện tại | Đổi thành |
|---|---|---|
| 64 | `font-size: 28px` | `1.75rem` |
| 71, 416 | `font-size: 14px` | `0.875rem` |
| 81 | `padding: 1px 6px` | `0.0625rem 0.375rem` |
| 83, 97 | `border-radius: 4px` | `0.25rem` (bo góc nên to theo) |
| 84 / 85 | `font-size: 11px; line-height: 16px` | `0.6875rem` / `1rem` |
| 93 | `top: calc(100% + 6px)` | `calc(100% + 0.375rem)` |
| 96 | `padding: 4px 8px` | `0.25rem 0.5rem` |
| 100 | `font-size: 12px` | `0.75rem` |
| 203, 319 | `clamp(44px, 12vw, 56px)` | `clamp(2.75rem, calc(12vw * var(--fs)), 3.5rem)` |
| 207 | `clamp(18px, 4.8vw, 22px)` | `clamp(1.125rem, calc(4.8vw * var(--fs)), 1.375rem)` |
| 228 | `clamp(22px, 6vw, 29px)` | `clamp(1.375rem, calc(6vw * var(--fs)), 1.8125rem)` |
| 238 | `clamp(15px, 4.2vw, 20px)` | `clamp(0.9375rem, calc(4.2vw * var(--fs)), 1.25rem)` |
| 245 | `clamp(22px, 6vw, 34px)` | `clamp(1.375rem, calc(6vw * var(--fs)), 2.125rem)` |
| 249 | `clamp(17px, 4.5vw, 28px)` | `clamp(1.0625rem, calc(4.5vw * var(--fs)), 1.75rem)` |
| 293 | `font-size: 56px` | `3.5rem` |
| 305 | `clamp(96px, 30vw, 150px)` | `clamp(6rem, calc(30vw * var(--fs)), 9.375rem)` |
| 324 | `clamp(24px, 6.5vw, 30px)` | `clamp(1.5rem, calc(6.5vw * var(--fs)), 1.875rem)` |
| 329 | `clamp(16px, 4.3vw, 19px)` | `clamp(1rem, calc(4.3vw * var(--fs)), 1.1875rem)` |
| 337 | `clamp(15px, 4vw, 17px)` | `clamp(0.9375rem, calc(4vw * var(--fs)), 1.0625rem)` |
| 386 | `font-size: 72px` | `4.5rem` |
| 429 | `font-size: 17px` | `1.0625rem` |
| 452 | `font-size: 13px` | `0.8125rem` |
| 595 | `font-size: 10px` | `0.625rem` |
| 670 / 686 | `@media (min-width: 768px)` / `(max-width: 767.98px)` | `48rem` / `47.99rem` |

Giữ px: dòng 23–24, 258–259, 472–473, 643–644, 663–664 (outline), 82/379/407/434/450/534/572/592/657 (border 1px), 175 (perspective), 286 (bóng), 499 (blur), 735 (nền hoạ tiết).

### `src/styles/zine.css`

- Dòng 46, 189: `@media (min-width: 640px)` → `40rem`.
- Phần còn lại là viền, bóng, translate, text-stroke, nên giữ px. Riêng các cặp `translate(-3px,-3px)` + `box-shadow: 9px 9px` thì giữ nguyên để hiệu ứng "nhấn" đồng bộ.

### Class tuỳ biến trong component

| File | Hiện tại | Đổi thành |
|---|---|---|
| `components/connectives/ConnectiveCard.astro:53`, `counters/ExampleList.astro:19`, `vocab/ExampleBlock.astro:13` | `text-[17px]` | `text-[1.0625rem]` |
| `components/kanji/StrokeOrder.astro:69`, `kanji/KanjiTile.astro:19`, `ui/Tag.astro:17` | `text-[11px]` | `text-[0.6875rem]` |
| `pages/index.astro:63` | `text-[10px]` | `text-[0.625rem]` |
| `pages/dem-so/bien-am.astro:73,90,128`, `pages/dem-so/so-dem.astro:44` | `text-[15px]` | `text-[0.9375rem]` |
| `components/quiz/QuizRunner.astro:177` | `size-[18px]` | `size-[1.125rem]` |
| `components/layout/CornerDock.astro:12-13` (`size: 24/18` → `style="width: …px"`) | px | đổi `size` sang rem (`1.5` / `1.125`) và in `…rem` |
| (còn sót `text-[96px]`, tìm bằng grep bên dưới) | | quy đổi `/16` |

### Kiểm tra còn sót

```bash
cd web
grep -rnE "[0-9]px" src/styles/*.css | grep -vE "border|outline|shadow|stroke|blur|translate|999px|perspective|background-size"
grep -rnE "\[[0-9.]+px\]" src --include=*.astro --include=*.tsx --include=*.ts
grep -rnE "style=.*[0-9]px|\.style\.\w+ *= *['\`].*px" src
```

Hai lệnh đầu phải không còn kết quả, trừ các ngoại lệ đã ghi lý do. Lệnh thứ ba để rà style đặt bằng JS (Preact island, `card-deck.ts`, StrokeOrder SVG…).

## Kiểm thử

1. **Trước khi sửa:** chụp ảnh các trang mẫu ở 375px và 1366px bằng Playwright, lưu ở scratchpad (không commit):
   - `/`, `/vocabulary/1/` (danh sách + Từng thẻ), `/kanji/` + `/kanji/日/` + flashcard Kanji, `/kanji/bo-thu/`;
   - `/vocabulary/quiz/` (đang làm bài), `/chia-the/dong-tu/`, `/dem-so/`, `/dem-so/bien-am/`, `/tu-noi/`, `/moi-ca-phe/`.
2. **Sau khi sửa:** chụp lại và so pixel (`toHaveScreenshot` cục bộ hoặc script so ảnh). Chênh lệch chỉ được phép do khử răng cưa dưới 0,1%.
3. `npm run build` + `npm run test:e2e` pass y nguyên.

## Sai khác so với spec (làm 2026-12-10)

- **Thêm ngoài danh sách:**
  - `max-md:scroll-mt-[196px]` → `[12.25rem]` (`ConnectiveCard.astro`, `tu-noi/index.astro`);
  - `top-[calc(100%+2px)]` → `0.125rem` (`Combobox.astro`);
  - media query px → rem ở `lien-he.astro`, `moi-ca-phe.astro`, `sensei.astro` (`639px` → `39.99rem`, `768px` → `48rem`, `1024px` → `64rem`, `640px` → `40rem`);
  - `contain-intrinsic-size` ước lượng ở `chia-the/[group]/index.astro` đổi sang `…/16 rem`;
  - `lib/quiz/runner.ts` `fitPrompt`: cỡ chữ tối thiểu `20px` → `1.25 × font-size của <html>`.
- **Giữ px có chủ ý:**
  - `font-size: 8px` của số thứ tự nét (`StrokeOrder.astro`, `StrokeAnim.astro`) và `15px` chữ vòng badge (`sensei.astro`): nằm trong SVG có `viewBox`, đơn vị là toạ độ SVG nên tự to theo khung SVG;
  - vệt mờ trang trí `.haze-top` (`sensei.astro`, `760px`/`520px`);
  - `QuizRunner.astro` `calc(2rem - 2px)` (2px là viền);
  - toạ độ đo lúc chạy trong `card-deck.ts`.
- **Kiểm tra:**
  - So ảnh full-page 17 trang × (375, 1366) trước/sau: 32/34 ảnh trùng 0 pixel. `/` khác vì câu trích dẫn chọn ngẫu nhiên (`Math.random`). `/kanji/bo-thu/` 1366 lệch 65 pixel, mỗi pixel lệch 1/255 (khử răng cưa).
  - `npm run build` (gates + unit + astro check) pass; `test:e2e` 262 passed / 20 skipped.
- `--fs: 1` đặt trong khối `html {}` của `global.css`, kèm chú thích.
