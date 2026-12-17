# Q6: Màn thiết lập kiểu mặt tiền cửa hàng

Phần chung: [README.md](README.md). Chữa H7. Phụ thuộc Q1.

## Việc làm

1. **Bố cục:** khung "mặt tiền cửa hàng" (mái hiên sọc + biển tên 数え, vẽ bằng CSS / SVG nội tuyến, không file ảnh ngoài) với:
   - **4 quầy = 4 chế độ** (🛒 Bán hàng, 📦 Kiểm kho, 🏷️ Trợ số từ, 💴 Thu ngân), mỗi quầy hiện sao tốt nhất ở màn đang chọn;
   - **dải màn 1→4** dạng đường đi có nút tròn (sao / ổ khóa), thay lưới thẻ radio; màn khóa hiện điều kiện mở;
   - nút chính "🏪 Mở cửa hàng" lớn ở đáy; tổng xu cạnh biển tên.
2. **Tùy chọn** chuyển vào nút ⚙ (cùng bảng với Q1). Riêng "Giới hạn thời gian" và "Cảnh 3D" có trong ⚙ của màn thiết lập (không đổi giữa ca).
3. Giữ phần tử `input[type=radio]` thật (ẩn) cho chế độ và màn → bàn phím, trình đọc màn hình, tham số URL `?che-do=` / `?man=` và e2e cũ vẫn dùng được.
4. Màu theo token chế độ sáng / tối sẵn có (`var(--color-…)`); tránh các mặc định skill cảnh báo: chip / nút dạng viên thuốc, panel kem, nhãn "01/02".
5. 375px: quầy xếp 2×2, dải màn cuộn ngang được nếu thiếu chỗ, nút chính luôn trong khung nhìn đầu tiên.

## Test

- e2e: chọn chế độ / màn bằng chuột và bàn phím (mũi tên trong nhóm radio); `?che-do=kiem-kho&man=2` chọn đúng; màn khóa không chọn được; nút "Mở cửa hàng" trong khung nhìn đầu ở 375×800; chế độ tối không lỗi tương phản (chụp ảnh kiểm tra tay).

## Sai khác so với spec

Xong 2026-12-17.
- Mái hiên sọc màu `primary` / `primary-soft` có mép vỏ sò (CSS `mask`), biển tên kèm tổng xu, 4 quầy (2×2 trên điện thoại, 4 cột từ 44rem) kèm sao của màn đang chọn, đường đi 4 màn (chấm số + nét đứt nối, khóa = mờ + 🔒). Tùy chọn vào `<details>` "⚙ Tùy chọn" (đóng sẵn).
- **Điện thoại: thanh "Mở cửa hàng" + ⚙ dính đáy màn hình** (sticky) để luôn thấy ở khung nhìn đầu — xếp 4 quầy + 4 màn thì nút bị đẩy xuống dưới màn hình 800px.
- Dải màn không cần cuộn ngang ở 375px (4 cột đủ chỗ, chữ xuống dòng).
- e2e cũ mở ⚙ trước khi tắt Furigana; ca mới kiểm URL, mũi tên trong nhóm radio, màn khóa, nút trong khung nhìn, ⚙ đóng sẵn.
