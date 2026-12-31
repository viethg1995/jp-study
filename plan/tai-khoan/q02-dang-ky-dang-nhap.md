# Q2: Đăng ký, đăng nhập, khôi phục

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-nen-tang-be.md).

## Màn hình

- **`/register/`**: tên đăng nhập, mật khẩu, biệt danh, ô "Hiện biệt danh của tôi trên bảng xếp hạng" (không đánh dấu sẵn). Xong thì hiện **mã khôi phục** với nút Sao chép; bấm "Tôi đã lưu mã" mới đi tiếp.
- **`/login/`**: tên đăng nhập, mật khẩu, link "Quên mật khẩu".
- **Quên mật khẩu**: tên đăng nhập, mã khôi phục, mật khẩu mới. Xong thì cấp mã khôi phục mới.
- Menu: chưa đăng nhập → "Đăng nhập"; đã đăng nhập → avatar và biệt danh.
- Ba trang đều `noindex`. Có nút hiện mật khẩu, đúng `autocomplete` để trình duyệt lưu mật khẩu.

## Luật nhập

| Trường | Luật |
|---|---|
| Tên đăng nhập | 3–20 ký tự `a-z 0-9 _`, tự đổi sang chữ thường, không đổi được sau này, chặn tên dành riêng (`admin`, `lujp`…) |
| Mật khẩu | 8–128 ký tự, chặn mật khẩu quá phổ biến và mật khẩu trùng tên đăng nhập |
| Biệt danh | Xem [Q3](q03-ho-so.md) |

## Mật khẩu

1. Trình duyệt: `proof = PBKDF2-SHA256(mật khẩu, muối = "lu-jp:v1:" + tên đăng nhập, 600.000 vòng)`.
2. Gửi `proof` qua HTTPS. BE không thấy mật khẩu gốc.
3. BE lưu `HMAC-SHA256(khóa bí mật, muối ngẫu nhiên + proof)`. So sánh trong thời gian cố định.

Lý do chia như vậy: gói miễn phí cho 10 ms CPU mỗi yêu cầu; 600.000 vòng tốn khoảng 233 ms (đo trên máy phát triển 2026-12-31).

Giới hạn cần biết:
- `proof` có giá trị như mật khẩu đối với riêng site này, nên không được ghi log.
- BE không kiểm được độ dài mật khẩu, chỉ FE kiểm. Người cố tình bỏ qua chỉ tự làm yếu tài khoản của mình.
- Tên đăng nhập nằm trong muối nên không đổi được. Muối không chứa domain, nên đổi domain không ảnh hưởng.
- Mất khóa bí mật thì mọi mật khẩu và mã khôi phục hết dùng được. User phải cất một bản ngoài Cloudflare.

## JWT

- HS256, hạn 30 ngày, nội dung chỉ gồm `sub` (id), `tv` (phiên bản token), `iat`, `exp`. Chỉ chấp nhận đúng thuật toán HS256.
- Còn dưới 15 ngày thì BE cấp token mới khi người dùng mở trang.
- Mỗi yêu cầu so `tv` với `users.token_version`. Đổi mật khẩu, khôi phục, "Đăng xuất mọi máy" → tăng `token_version`, token cũ hết hiệu lực ngay.
- FE lưu ở `jp:auth`. Token hết hạn → mời đăng nhập lại, **không xóa** tiến độ trên máy.

## Mã khôi phục

- 16 ký tự ngẫu nhiên, bỏ ký tự dễ nhầm, hiện dạng `ABCD-EFGH-JKMN-PQRS`. BE chỉ lưu mã băm.
- Dùng một lần. Tạo lại được ở `/account/` sau khi nhập mật khẩu.
- Mất cả mật khẩu lẫn mã: không khôi phục được, phải nói rõ ngay lúc đăng ký.

## Chống phá

- Turnstile khi đăng ký và khôi phục.
- Đăng nhập sai 10 lần với một tên → khóa đăng nhập tên đó 15 phút. Máy đang đăng nhập không bị ảnh hưởng.
- Giới hạn theo IP cho cả ba trang.
- Sai tên hay sai mật khẩu trả cùng một lỗi. Riêng đăng ký phải báo "tên đã có người dùng".

## API

`POST /v1/register`, `/v1/login`, `/v1/recover`, `/v1/password`, `/v1/logout-all`, `/v1/recovery-code`; `GET /v1/me`.

## Xong khi

- Test BE: đăng ký trùng tên cùng lúc, sai mật khẩu, khóa 15 phút, token hết hạn, token sửa nội dung, token dùng thuật toán khác, token cũ sau khi đổi mật khẩu, mã khôi phục dùng lần hai.
- e2e: đăng ký → đăng xuất → đăng nhập → quên mật khẩu. 375px, chế độ tối, bàn phím.
- Đo CPU thật của yêu cầu đăng nhập trên Worker preview: dưới 10 ms.
- Đo thời gian băm trên một điện thoại yếu. Quá 2 giây thì hỏi lại user về số vòng, **trước khi có người dùng thật**, vì đổi sau này phải chuyển đổi mật khẩu.
