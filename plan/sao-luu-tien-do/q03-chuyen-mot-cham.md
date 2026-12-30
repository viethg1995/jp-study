# Q3: Chuyển một chạm giữa hai domain

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-trang-sao-luu.md), D3.

## Luồng

1. Domain cũ, người có tiến độ thấy lời nhắc: "Lu-JP đã chuyển sang địa chỉ mới. Mang tiến độ học theo?" · **[Chuyển tiến độ]** · [Để sau].
2. Bấm → mở `https://<domain mới>/sao-luu/#nhap=<mã>`.
3. Trang mới xóa ngay phần `#` khỏi thanh địa chỉ, hiện tóm tắt như Q2.
4. Người dùng bấm **[Nhập]**. Xong → về trang chủ ở domain mới.

Chiều ngược lại, cho người tới thẳng domain mới: trang `/sao-luu/` có link "Lấy tiến độ từ địa chỉ cũ" → mở `/sao-luu/` ở domain cũ → bước 2. Link này là đường chính sau khi bật 301.

## Bật / tắt

- Biến build `PUBLIC_OLD_ORIGIN` và `PUBLIC_NEW_ORIGIN`. Thiếu một trong hai → không có lời nhắc, không có link. Merge trước khi mua domain vẫn an toàn.
- Cùng một bản build chạy ở cả hai domain, nên quyết định **lúc chạy**: so khớp chính xác `location.origin` với `PUBLIC_OLD_ORIGIN`. Bản preview `*.lu-jp.pages.dev` và bản GitHub Pages không hiện lời nhắc.
- Hai biến đặt ở GitHub Variables, thêm vào `deploy.yml` và `preview.yml`.

## Lời nhắc

- Dải mỏng dưới header, không che nội dung, không phải popup. Không hiện trong game toàn trang.
- "Để sau" → ẩn tới hết phiên: `sessionStorage` key `jp:move-later`, đăng ký ở bảng `web.md` và `NOT_BACKED_UP`.
- Không xóa dữ liệu ở domain cũ sau khi chuyển: không biết chắc phía kia đã nhập xong, và gộp lặp lại không gây hại.

## An toàn

- Không tự nhập, kể cả khi mã hợp lệ (README, Ràng buộc).
- Đích lấy từ biến build, không lấy từ URL.
- Script xóa `#` chạy trước script thống kê. Cloudflare nói không ghi query string; tài liệu đã đọc không nói về phần `#`, nên không dựa vào đó.

## Cần thử thật

- Mã 15 KB qua URL trên: Chrome Android, Safari iOS, trình duyệt trong Facebook và Zalo. Nơi nào không qua được → chuyển sang "Sao chép mã".
- Trước khi có domain: thử bằng hai cổng localhost khác nhau (khác origin).

## Xong khi

Có test cho hàm quyết định hiện lời nhắc (đúng origin, preview, GitHub Pages, thiếu biến, không có tiến độ). Build không có hai biến thì giao diện không đổi.
