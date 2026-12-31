# Q3: Hồ sơ

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-dang-ky-dang-nhap.md).

## Trang `/account/`

| Trường | Bắt buộc | Ai thấy | Luật |
|---|---|---|---|
| Biệt danh | Có | Công khai nếu bật | 2–20 ký tự, không cần duy nhất |
| Tên | Không | Chỉ mình bạn | Tối đa 50 ký tự |
| Tên tiếng Nhật | Không | Chỉ mình bạn | Tối đa 50 ký tự; ghi chú "thường viết bằng katakana" |
| Avatar | Có, chọn sẵn ngẫu nhiên | Công khai nếu bật | Chọn 1 trong khoảng 24 hình |

Các mục khác: bật/tắt hiện trên bảng xếp hạng, đổi mật khẩu, tạo lại mã khôi phục, đăng xuất, đăng xuất mọi máy, xóa tài khoản.

## Avatar

- 24 hình SVG tự vẽ, đặt trong `web/`. BE chỉ lưu mã như `a07`, nên không tốn dung lượng và không có ảnh xấu.
- Không dùng nhân vật có bản quyền. Màu qua token để đọc được ở chế độ tối.
- Mã lạ (hình bị bỏ sau này) → hiện hình mặc định.

## Biệt danh

- Chuẩn hóa Unicode NFC, bỏ ký tự điều khiển và ký tự tàng hình, gộp khoảng trắng.
- Chặn từ tục cơ bản và tên dễ gây nhầm với quản trị. Không chặn hết được, nên cần quyền ẩn.
- User ẩn một người khỏi bảng xếp hạng bằng lệnh `npm run admin -- hide <tên đăng nhập>`. Chưa làm trang quản trị.

## Xóa tài khoản

- Nhập lại mật khẩu, xác nhận, xóa ngay mọi bảng. Biến khỏi bảng xếp hạng ở lần tính kế tiếp (tối đa 1 giờ).
- Bản sao lưu tự động của D1 còn giữ dữ liệu một thời gian. Tra thời hạn và ghi đúng vào chính sách (Q5).
- Tiến độ trên máy đang dùng giữ lại, trở thành tiến độ không tài khoản.

## API

`PATCH /v1/me`, `DELETE /v1/me`.

## Xong khi

- Test: ký tự tàng hình, biệt danh chứa thẻ HTML hiện đúng như chữ, avatar lạ, xóa tài khoản không để lại dòng nào ở mọi bảng.
- e2e: sửa hồ sơ, tải lại trang còn nguyên; xóa tài khoản rồi không đăng nhập được.

## Kết quả (2026-12-31)

Code xong, chưa deploy. BE: `PATCH` và `DELETE /v1/me` ở `api/src/account.ts`, lệnh quản lý `api/scripts/admin.mjs`. FE: `web/public/avatars.svg`, `web/src/lib/avatar.ts`, trang `/account/`.

- Test BE 50/50, unit test web 668/668, e2e tài khoản 32/32.
- Test xóa tài khoản quét **mọi bảng**: Q4, Q7 thêm bảng mà quên xóa ở `deleteMe` thì test trượt, miễn là test có tạo dữ liệu ở bảng đó trước khi xóa.

Chi tiết đã chọn khi làm:
- Lưu hồ sơ chỉ gửi ô đã sửa, và trang hỏi lại BE khi mở, để hai máy không đè nhau.
- Từ tục so theo từng từ trọn vẹn và có dấu, để không chặn nhầm tên thường ("Lon Ton", "Yoshita"). Đổi cách viết là lách được; khi đó dùng lệnh ẩn.
- Lệnh `npm run admin` có `show`, `hide`, `unhide`, mặc định chạy trên production.
- Mã avatar đã phát hành thì không đổi nghĩa và không bỏ; thêm hình thì thêm mã mới ở cuối.
