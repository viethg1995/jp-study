# Q3: Nút "Aa" chọn cỡ chữ trong CornerDock

[← README](README.md) · Phụ thuộc: [Q2](q02-data-fs-boot.md)

## Vị trí

**CornerDock** (`src/components/layout/CornerDock.astro`, góc phải dưới, có ở mọi trang): thêm nút tròn `Aa` **trên cùng** cụm nút, trên 💬 Liên hệ và ¥ Mời cà phê.

Lý do: header trên điện thoại đã chật (logo + ☰). Menu trái bị ẩn trên điện thoại. Còn CornerDock thì luôn trong tầm tay ở mọi kích thước màn hình.

## Giao diện

- Nút đóng: tròn `size-11`, cùng style với các nút dock khác (viền `line`, nền `surface`, chữ `primary`). Nội dung là chữ "A" nhỏ + "A" lớn. Có tooltip "Cỡ chữ" như nút khác, `aria-label="Cỡ chữ"`, `aria-expanded`.
- Bấm vào → mở **popover** bên trái nút (`right-full mr-2`), dùng `--shadow-popover`. Trong popover là Segmented 3 nút (radio):

  ```
  ┌────────────────────────────┐
  │  Cỡ chữ                    │
  │ [ 小 A ][ 中 A ][ 大 A ]   │   ← chữ A to dần; nút đang chọn nền primary đặc
  │  Tiểu    Trung   Đại       │
  └────────────────────────────┘
  ```

  - Dùng lại component `Segmented` có sẵn ("chọn một = Segmented nền đặc", theo quy ước quiz). Nếu Segmented không hợp trong popover thì dùng 3 `<button role="radio">` trong `role="radiogroup"`.
  - Chữ Hán 小中大 dùng class `.jp`, nhãn Việt nhỏ bên dưới.
- Chọn xong → áp dụng **ngay** (`setFontScale`), popover **vẫn mở** để người dùng thử tiếp. Đóng popover khi bấm ra ngoài, nhấn `Esc`, hoặc bấm lại nút `Aa`.
- Popover hiển thị ở cỡ đang chọn, vì nó cũng tính theo `rem`. Ở 375px × Đại, popover rộng khoảng 15rem × 1.25 = 300px, vẫn vừa màn hình.

## Hành vi

- Khi tải trang: đọc `document.documentElement.dataset.fs` (do script đầu trang Q2 gắn) để tô nút đang chọn. Không đọc storage lần nữa.
- Đổi cỡ thì giữ vị trí đọc. Khi `font-size` của `<html>` đổi, nội dung dài ra và trang có thể nhảy. Xử lý: trước khi đổi, lấy phần tử đầu tiên đang thấy trên màn hình (`document.elementFromPoint(innerWidth/2, headerH+8)`) và vị trí `top` của nó; sau khi đổi, `scrollBy` bù phần chênh lệch. Nếu phức tạp quá thì bỏ, ghi vào "Sai khác".
- Nghe sự kiện `storage` để đồng bộ giữa các tab (Q2).
- Script thường trong component (như `card-deck.ts`), **không dùng Preact**, vì dock có ở mọi trang và cần nhẹ.
- `print:hidden` giữ nguyên như dock hiện tại.

## Truy cập (a11y)

- Bàn phím: Tab tới `Aa`, Enter/Space để mở, ←/→ chuyển lựa chọn, Esc đóng và trả focus về `Aa`.
- `aria-checked` trên từng lựa chọn. Popover có `role="dialog"` hoặc `role="group"` với `aria-label="Cỡ chữ"`.

## Tuỳ chọn mở rộng (không làm trong task này, ghi để cân nhắc)

- Phím tắt `Alt` + `+`/`-`. Có thể trùng với tính năng zoom của trình duyệt nên tạm không làm.
- Thêm cùng bộ lựa chọn ở cuối menu trái trên PC.

## Kiểm thử

- e2e (Q5): bấm `Aa` → chọn Đại → `<html data-fs="l">`, `font-size` của `<html>` tính ra 22.4px (PC) hoặc 20px (375px). Tải lại trang → vẫn Đại. Esc đóng popover.
- Popover không tràn ở 375px × Đại (`boundingBox().x >= 0`).

## Sai khác so với spec (làm 2026-12-10)

- Component riêng `components/layout/FontScalePicker.astro`, gắn trên cùng CornerDock.
- Popover mở **phía trên** nút (`bottom-full right-0`), không mở sang trái: trên điện thoại còn rộng chỗ hơn. `max-width: calc(100vw - 2rem)`.
- 3 lựa chọn là radio thật (`name="font-scale"`) trong `role="radiogroup"`: ←/→ đổi lựa chọn sẵn có của trình duyệt. Không dùng component `Segmented` vì cần thêm nhãn 2 dòng.
- CornerDock (cả nút Aa và popover) giữ cỡ gốc ở **mọi thiết bị** (`zoom: calc(1 / var(--fs))`). Ban đầu chỉ áp trên điện thoại; user chốt 2026-12-10: đổi cỡ chữ chỉ đổi menu + nội dung, không đổi 3 nút nổi và popup. e2e kiểm kích thước nút / popup ở Tiểu = Đại.
- Giữ vị trí đọc khi đổi cỡ: lấy phần tử ngay dưới header làm mốc, `scrollBy` bù độ lệch.
- Đồng bộ giữa các tab bằng sự kiện `storage`: đã làm.
- **Còn mở:** cụm nút nổi thêm nút Aa nên cao hơn khoảng 52px, che thêm một góc nội dung bên phải dưới (vd nút "Sau →" của flashcard). e2e không bị chặn click, nhưng nên xem lại bằng mắt.
