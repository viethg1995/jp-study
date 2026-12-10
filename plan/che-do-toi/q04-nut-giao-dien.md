# Q4: Popover "Hiển thị" — thêm dòng Giao diện

[← README](README.md)

## Mục tiêu

Người dùng đổi Sáng / Tối / Theo hệ thống ngay trên mọi trang, không thêm nút mới vào CornerDock (D2).

## Thiết kế

```
┌ Hiển thị ─────────────────────────┐
│ Cỡ chữ     [小 Tiểu][中 Trung][大 Đại] │
│ Giao diện  [◐ Hệ thống][☀ Sáng][☾ Tối] │
└───────────────────────────────────┘
          (nút "Aa" giữ nguyên vị trí)
```

- Nút "Aa": `aria-label` đổi thành "Hiển thị (cỡ chữ, giao diện)", tooltip "Hiển thị".
- Dòng Giao diện: radiogroup cùng kiểu với dòng Cỡ chữ (nền đặc khi chọn, `has-checked:bg-primary has-checked:text-on-primary`). Icon ◐ ☀ ☾ là ký tự, `aria-hidden`.
- Chọn là áp ngay, popover vẫn mở (giống Cỡ chữ). Esc / bấm ngoài / bấm lại "Aa" để đóng.
- Trang khóa sáng (D3): dòng Giao diện vẫn hiện nhưng `disabled`, kèm chú thích nhỏ "Trang này luôn sáng" — người dùng hiểu vì sao bấm Tối không đổi.
- 375px: popover không tràn ngang (2 dòng xếp nhãn trên, nút dưới nếu thiếu chỗ — container query như plan/co-chu Q4).

## Việc cần làm

1. Đổi tên `components/layout/FontScalePicker.astro` → `DisplayPicker.astro` (giữ các `data-fs-*` cũ để không vỡ e2e; thêm `data-theme-option`). Cập nhật import trong `CornerDock.astro`, chú thích đầu file CornerDock.
2. Script: khởi tạo radio theo `getThemePref()`, `change` → `setThemePref`.
3. Cập nhật `e2e/font-scale.spec.ts` nếu selector tên nút đổi.

## Kiểm thử

- Bàn phím: Tab vào popover, mũi tên đổi lựa chọn trong từng radiogroup, Esc đóng và trả focus về "Aa".
- 375px × cỡ Đại: popover nằm trọn trong màn hình.

## Sai khác so với spec (làm 2026-12-10)

- **Bố cục:** 2 khối xếp dọc (nhãn "Cỡ chữ" / "Giao diện" ở trên, nhóm nút ở dưới) thay vì nhãn bên trái → popover rộng như cũ, không cần container query; 375px × cỡ Đại vẫn nằm trọn (e2e).
- **Icon:** ký tự ◐ ☀ ☾ thay bằng SVG nét `currentColor` — khi soát, ◐ hiện rất nhỏ do font hệ thống thiếu glyph.
- `git mv FontScalePicker.astro → DisplayPicker.astro`; giữ nguyên `data-fs-*`, `#fs-pop` → `e2e/font-scale.spec.ts` không phải sửa.
- Trang khóa sáng: radio vẫn hiện lựa chọn đã lưu (vd Tối) nhưng mờ + `disabled`, kèm "Trang này luôn hiển thị sáng."
- `aria-label` nút: "Hiển thị: cỡ chữ, giao diện sáng / tối"; tooltip "Hiển thị".
