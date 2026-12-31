# Q5: Mở cho người dùng

Phần chung: [README.md](README.md). Phụ thuộc: [Q3](q03-ho-so.md), [Q4](q04-dong-bo.md).

## Chính sách quyền riêng tư (phải xong trước khi bật)

Ba chỗ hiện nay sẽ thành sai: mục 1 "Không cần tài khoản", mục 2 "không gửi lên máy chủ nào", và mô tả trang. Viết lại đúng thực tế:

- Tài khoản không bắt buộc. Không tạo thì mọi thứ như cũ.
- Lưu gì: tên đăng nhập, mật khẩu đã băm, biệt danh, tên và tên tiếng Nhật nếu nhập, avatar, tiến độ học, điểm.
- Lưu ở Cloudflare. IP dùng tạm để chống phá.
- Ai thấy gì: chỉ biệt danh, avatar, điểm, và chỉ khi bật.
- Xóa tài khoản thế nào, bản sao lưu còn giữ bao lâu (D1 gói miễn phí: 7 ngày).

Cập nhật `PRIVACY_UPDATED`. Trang đăng ký có link tới chính sách.

## Trước khi bật

- [ ] Secret production khác secret preview; user đã cất khóa bí mật ở nơi an toàn.
- [ ] Đã thử khôi phục database từ bản sao lưu trên môi trường preview.
- [ ] Đăng ký, đăng nhập, đồng bộ trên: Chrome Android, Safari iPhone, trình duyệt trong Facebook, trong Zalo, máy tính. Ghi kết quả vào file này.
- [ ] Chạy rà soát bảo mật cho `api/`.
- [ ] Tắt thử BE: trang học vẫn chạy.

## Bật

Đặt variable `API_URL`, truyền vào build thành `PUBLIC_API_URL` ở `deploy.yml` (cả hai bước build); `preview.yml` dùng `API_URL_PREVIEW`. Có vấn đề → xóa variable, deploy lại, giao diện tài khoản biến mất, dữ liệu còn nguyên.

## Mời đăng ký

- Một dòng nhỏ ở trang chủ và sau tổng kết quiz: "Tạo tài khoản để giữ tiến độ trên mọi máy". Không popup, đóng thì không hiện lại.

## Khi mua domain sau này

Người có tài khoản chỉ cần đăng nhập lại. Người chưa có tài khoản mà có tiến độ được nhắc đăng ký ở domain cũ, 2–4 tuần trước khi bật 301. Thêm domain mới vào CORS và Turnstile trước.

## Xong khi

Checklist đủ, user đồng ý bật, theo dõi lỗi 7 ngày đầu.
