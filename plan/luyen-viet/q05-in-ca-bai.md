# Q5: In giấy luyện cả bài

## Spec (user chọn 2026-12-12: 2 hàng mỗi chữ)

- Thêm nút **🖨 In cả bài** trên trang luyện viết theo bài. Nút dùng chung `PrintSheet.astro` với trang chữ: component nhận `items[]` và `layout: "page" | "lesson"`.
- Layout `lesson`:
  - đầu trang: tên bài + ô Họ tên / Ngày;
  - mỗi chữ một khối gồm dòng đầu (chữ, âm Hán-Việt, nghĩa, số nét, thứ tự nét bằng các ô 6,5mm) và 2 hàng 10 ô: hàng 1 là chữ mẫu + 9 chữ mờ, hàng 2 là chữ mẫu + 9 ô trống;
  - khối không bị cắt ngang giữa hai trang (`break-inside: avoid`), nên một trang A4 chứa khoảng 5 chữ.
- Các id trong `<defs>` có tiền tố theo chữ (`ws-<chữ thứ>-s<nét>`, `ws-g<chữ thứ>`), nên nhiều chữ không đụng id nhau.

## Test

E2E N5 bài 1: số khối bằng số chữ, mỗi chữ 20 ô, trong đó 2 ô chữ mẫu và 9 ô chữ mờ. Ở chế độ media print, chỉ trang luyện hiện ra.

## Sai khác so với spec

Không có.
