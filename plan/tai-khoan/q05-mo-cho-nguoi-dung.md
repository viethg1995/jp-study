# Q5: Mở cho người dùng

Phần chung: [README.md](README.md). Phụ thuộc: [Q3](q03-ho-so.md), [Q4](q04-dong-bo.md).

## Chính sách quyền riêng tư (phải xong trước khi bật)

Ba chỗ hiện nay sẽ thành sai: mục 1 "Không cần tài khoản", mục 2 "không gửi lên máy chủ nào", và mô tả trang. Viết lại đúng thực tế:

- Tài khoản không bắt buộc. Không tạo thì mọi thứ như cũ.
- Lưu gì: tên đăng nhập, mật khẩu đã băm, biệt danh, tên và tên tiếng Nhật nếu nhập, avatar, tiến độ học, điểm.
- Lưu ở Cloudflare. IP dùng tạm để chống phá. Trang đăng ký và khôi phục dùng Cloudflare Turnstile (mục 3 hiện chỉ nói về Luyện dịch).
- Quyền của người dùng: xem, sửa, xóa dữ liệu, rút lại đồng ý (bằng cách xóa tài khoản).
- Ai thấy gì: chỉ biệt danh, avatar, điểm, và chỉ khi bật.
- Xóa tài khoản thế nào, bản sao lưu còn giữ bao lâu (D1 gói miễn phí: 7 ngày).

Cập nhật `PRIVACY_UPDATED`. Trang đăng ký có link tới chính sách và nói rõ tạo tài khoản là đồng ý lưu các dữ liệu trên.

[Luật Bảo vệ dữ liệu cá nhân](https://thuvienphapluat.vn/van-ban/Bo-may-hanh-chinh/Luat-Bao-ve-du-lieu-ca-nhan-2025-so-91-2025-QH15-625628.aspx) (91/2025/QH15) có hiệu lực từ 2026-01-01. **Chưa xác định** nghĩa vụ cụ thể với site cá nhân; user cần đọc luật và nghị định hướng dẫn trước khi bật. Phần trẻ em theo D8.

## Trước khi bật

- [ ] Secret production khác secret preview; user đã cất khóa bí mật ở nơi an toàn.
- [ ] Đã thử khôi phục database từ bản sao lưu trên môi trường preview.
- [ ] Đăng ký, đăng nhập, đồng bộ trên: Chrome Android, Safari iPhone, trình duyệt trong Facebook, trong Zalo, máy tính. Ghi kết quả vào file này.
- [ ] Chạy rà soát bảo mật cho `api/`.
- [ ] Tắt thử BE: trang học vẫn chạy.
- [ ] User đã đọc phần nghĩa vụ của Luật Bảo vệ dữ liệu cá nhân và chốt cách làm.
- [ ] Cảnh báo hạn mức đã chạy: kiểm tra mỗi ngày số yêu cầu Worker và số dòng đọc, ghi D1; quá 70% thì báo.
- [ ] Đo số yêu cầu (gồm cả `OPTIONS`, vì cũng chạm Worker) và dòng ghi thật của một người học trong một ngày, sửa lại ước tính ở README.

## Bật

Đặt variable `API_URL`, truyền vào build thành `PUBLIC_API_URL` ở `deploy.yml`, **chỉ job `deploy-cloudflare`** (D15); `preview.yml` dùng `API_URL_PREVIEW`. Có vấn đề → xóa variable, deploy lại, giao diện tài khoản biến mất, dữ liệu còn nguyên.

## Mời đăng ký

- Một dòng nhỏ ở trang chủ và sau tổng kết quiz: "Tạo tài khoản để giữ tiến độ trên mọi máy". Không popup, đóng thì không hiện lại.

## Sau khi bật: số liệu để quyết Q7, Q8 (D17)

Lấy bằng `npm run admin -- stats`, chỉ in số tổng. Tính từ `users.created_at` và `user_state.updated_at`, không cần theo dõi thêm.

| Chỉ số | Cách tính |
|---|---|
| Tài khoản mới mỗi tuần | Đếm theo `created_at` |
| Có dùng đồng bộ | Tài khoản có `user_state` / tổng tài khoản |
| Quay lại sau 7 ngày | Trong các tài khoản đã tạo ít nhất 7 ngày: tỷ lệ có `updated_at` muộn hơn `created_at` từ 7 ngày |

Xem sau ít nhất 4 tuần rồi hỏi user có làm Q7, Q8 không. Chưa đặt ngưỡng, vì chưa có số nền. Bảng xếp hạng ẩn khi dưới 5 người, nên quá ít người dùng thì hai task này chưa có ích.

## Khi mua domain sau này

Người có tài khoản chỉ cần đăng nhập lại. Người chưa có tài khoản mà có tiến độ được nhắc đăng ký ở domain cũ, 2–4 tuần trước khi bật 301. Thêm domain mới vào CORS và Turnstile trước.

Đặt BE ở cùng domain (ví dụ `api.<domain>`) và chuyển token sang cookie `HttpOnly`, `Secure`, `SameSite` trước khi bật quảng cáo. Khi đó CORS phải cho gửi kèm cookie, và mọi yêu cầu ghi vẫn phải kiểm tra origin.

## Xong khi

Checklist đủ, user đồng ý bật, theo dõi lỗi 7 ngày đầu.
