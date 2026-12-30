# Q5: Đổi domain và bật 301

Phần chung: [README.md](README.md). Phụ thuộc: [Q4](q04-e2e-tai-lieu.md), đã mua domain.

Phần lớn là việc trên dashboard, **user làm**; Claude chuẩn bị biến, kiểm tra và hướng dẫn. Đây là thay đổi trên trang thật, mỗi bước cần user xác nhận.

## Thứ tự

1. Gắn domain vào project Cloudflare Pages `lu-jp`. Kiểm tra HTTPS và vài trang.
2. Worker chấm bài: thêm domain mới vào `ALLOWED_ORIGINS` (`worker/wrangler.jsonc`), thêm vào Turnstile nếu đang dùng, deploy worker. Thử chấm một bài ở domain mới.
3. Đổi variable `CF_PAGES_SITE_URL`; đặt `PUBLIC_OLD_ORIGIN`, `PUBLIC_NEW_ORIGIN`; deploy. Canonical và sitemap trỏ về domain mới, lời nhắc bật ở domain cũ.
4. Kiểm tra thống kê: domain mới có script đo không, có dùng mã site khác không. Nếu khác, cập nhật `CF_WEB_ANALYTICS_SITE_TAG`.
5. Search Console: thêm domain mới, gửi sitemap.
6. Chờ khoảng 2 tuần, theo dõi lỗi.
7. Bật 301 từ `lu-jp.pages.dev`, **trừ `/sao-luu/` và `/_astro/`** (trang sao lưu cần CSS, JS).
8. Search Console: dùng Change of Address nếu công cụ chấp nhận.

## Cấu hình 301

Cloudflare hướng dẫn dùng [Bulk Redirects](https://developers.cloudflare.com/pages/how-to/redirect-to-custom-domain/) cho `*.pages.dev`, có trên gói Free. Lưu ý:

- **Không bật "Include subdomains"** như ví dụ trong tài liệu, nếu không bản preview `*.lu-jp.pages.dev` cũng bị chuyển.
- Bật "Subpath matching" và "Preserve path suffix" để giữ đúng đường dẫn.
- **Chưa chắc chắn:** tài liệu cho phép [sửa biểu thức của rule](https://developers.cloudflare.com/rules/url-forwarding/bulk-redirects/concepts/) nhưng không có ví dụ loại trừ một đường dẫn. Thử biểu thức dạng `http.request.full_uri in $<list> and not starts_with(http.request.uri.path, "/sao-luu") and not starts_with(http.request.uri.path, "/_astro/")` bằng Rules simulator trước khi bật.
- Không loại trừ được → hỏi lại user: chuyển hướng bằng Pages Function (tính vào hạn mức request miễn phí), hoặc kéo dài thời gian chờ rồi chuyển hướng tất cả.

## Kiểm tra sau khi bật

- Vài URL cũ mỗi nhóm → 301 đúng trang tương ứng, một bước.
- `/sao-luu/` ở domain cũ → 200, chuyển tiến độ được.
- Bản preview PR vẫn mở được.
- Chấm bài luyện dịch, sitemap, `robots.txt` ở domain mới.

## Quay lui

Tắt rule 301 là domain cũ chạy lại như trước. Trình duyệt có thể còn nhớ 301 một thời gian, nên chỉ bật khi đã thử xong.
