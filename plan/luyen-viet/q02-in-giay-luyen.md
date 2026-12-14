# Q2: In giấy luyện viết

## Spec

Thêm nút **🖨 In giấy luyện** trong khung Luyện viết (`components/kanji/PrintSheet.astro`, đặt vào slot `actions` của WritingPad).

- Trang A4 dọc, gồm:
  - đầu trang: chữ, âm Hán-Việt, nghĩa, số nét, ô "Họ tên / Ngày";
  - một hàng thứ tự từng nét (ô n vẽ nét 1…n, nét mới đậm);
  - lưới 10×10 ô có chữ thập nét đứt:
    - hàng 1–3: chữ mẫu + 9 chữ mờ;
    - hàng 4–6: chữ mẫu + 3 chữ mờ + ô trống;
    - hàng 7–10: chữ mẫu + ô trống;
  - chân trang ghi công KanjiVG và địa chỉ site.
- Nội dung trang in nằm trong `<template>`, không vẽ trên màn hình. Khi bấm nút: chép template vào cuối `<body>`, gắn `html.ws-printing` (CSS in ẩn mọi phần khác của body), gọi `window.print()`, rồi gỡ ra khi có sự kiện `afterprint`.
- Nét chữ chỉ khai báo một lần trong `<defs>`, các ô dùng `<use>`, nên 100 ô vẫn nhẹ. Màu in luôn đen trắng (`black` + `stroke-opacity`), không phụ thuộc chế độ tối.
- Bấm Ctrl+P bình thường (không qua nút) vẫn in trang web như cũ.

## Test

E2E (thay `window.print` bằng hàm đếm): bấm nút → gọi in 1 lần; trang luyện có 100 ô, trong đó 10 chữ mẫu, 36 chữ mờ, và 4 ô thứ tự nét (chữ 日). Ở chế độ media print, trang luyện hiện và `<main>` ẩn.

## Sai khác so với spec

Không có.
