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

**Phiên bản (`users.pw_ver`):** một số ứng với một bộ (số vòng PBKDF2, khóa bí mật). Hiện chỉ có `1`; FE gửi kèm phiên bản khi đăng ký, đăng nhập, khôi phục, BE từ chối số lạ. Nhờ có cột này, sau này đổi được số vòng hoặc khóa: người dùng đăng nhập bằng bản cũ một lần rồi được nâng lên. Mã khôi phục chỉ nâng được khi tạo mã mới, nên có phiên bản riêng (`recovery_ver`), và phải giữ khóa cũ tới khi không còn ai dùng.

**Hai khóa bí mật riêng:** một khóa băm mật khẩu và mã khôi phục, một khóa ký JWT. Lộ khóa JWT thì đổi khóa, mọi người đăng nhập lại, mật khẩu không ảnh hưởng.

Lý do chia như vậy: gói miễn phí cho 10 ms CPU mỗi yêu cầu; 600.000 vòng tốn khoảng 233 ms (đo trên máy phát triển 2026-12-31).

Giới hạn cần biết:
- `proof` có giá trị như mật khẩu đối với riêng site này, nên không được ghi log.
- BE không kiểm được độ dài mật khẩu, chỉ FE kiểm. Người cố tình bỏ qua chỉ tự làm yếu tài khoản của mình.
- Tên đăng nhập nằm trong muối nên không đổi được. Muối không chứa domain, nên đổi domain không ảnh hưởng.
- Mất khóa băm thì mọi mật khẩu và mã khôi phục hết dùng được. User phải cất một bản ngoài Cloudflare.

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
- Giới hạn theo IP riêng cho đăng ký, đăng nhập, khôi phục, chặt hơn mức chung 120 lần/phút của Q1 (khởi điểm: 10 lần/phút). Bộ đếm của Cloudflare [gần đúng và tính riêng từng nơi](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/), nên khóa theo tên trong D1 mới là lớp chính.
- Mã khôi phục sai cũng tính vào khóa 15 phút, đếm riêng với đăng nhập (`login_fails.kind`).
- Sai tên hay sai mật khẩu trả cùng một lỗi. Riêng đăng ký phải báo "tên đã có người dùng".

## API

`POST /v1/register`, `/v1/login`, `/v1/recover`, `/v1/password`, `/v1/logout-all`, `/v1/recovery-code`; `GET /v1/me`.

## Xong khi

- Test BE: đăng ký trùng tên cùng lúc, sai mật khẩu, khóa 15 phút, token hết hạn, token sửa nội dung, token dùng thuật toán khác, token cũ sau khi đổi mật khẩu, mã khôi phục dùng lần hai, nhập sai mã khôi phục nhiều lần, `pw_ver` lạ.
- e2e: đăng ký → đăng xuất → đăng nhập → quên mật khẩu. 375px, chế độ tối, bàn phím.
- Đo CPU thật của yêu cầu đăng nhập trên Worker preview: dưới 10 ms.
- Đo thời gian băm trên một điện thoại yếu. Quá 2 giây thì hỏi lại user về số vòng, **trước khi có người dùng thật**. Đổi sau này vẫn được nhờ `pw_ver`, nhưng phiền hơn.

## Kết quả (2026-12-31)

Code xong, chạy được trên máy, chưa deploy. BE: `api/src/{account,session,crypto,turnstile}.ts`. FE: `web/src/lib/{auth,password,account-text}.ts`, `web/src/lib/api/client.ts`, `web/src/components/account/`, bốn trang.

- Test BE 42/42, unit test web 665/665, e2e tài khoản 26/26 (`npm run test:e2e:account`, BE thật trên D1 cục bộ).
- E2e cũ: 663 qua, 27 bỏ qua, 4 trượt khi chạy hai nửa cùng lúc (animation đổi giao diện, game Cửa hàng); chạy lại riêng thì qua hết.

Khác so với phần trên:
- Quên mật khẩu có trang riêng `/recover/`.
- Làm trước trang `/account/` tối giản (đổi mật khẩu, mã khôi phục mới, đăng xuất). Hồ sơ và xóa tài khoản vẫn ở Q3.
- Menu hiện chữ cái đầu của biệt danh, tới khi có avatar ở Q3.
- Giao diện tài khoản chỉ hiện khi build có `PUBLIC_API_URL`. Q5 chỉ đặt biến này cho bản Cloudflare Pages, không đặt cho GitHub Pages (D15).
- Trang `noindex` không còn vào sitemap.
- Đăng xuất chưa xóa tiến độ trên máy, vì chưa có đồng bộ (D14, làm ở Q4).

Chưa kiểm được, cần bản preview:
- [ ] CPU của yêu cầu đăng nhập trên Worker thật (dưới 10 ms).
- [ ] Thời gian băm trên điện thoại yếu (dưới 2 giây).
- [ ] Turnstile thật, Safari trên iPhone.
