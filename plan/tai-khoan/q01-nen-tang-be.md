# Q1: Nền tảng BE

Phần chung: [README.md](README.md).

## Việc

- Thư mục `api/`: Worker `lu-jp-api`, TypeScript strict, zod. Tách khỏi `worker/` (chấm bài), nơi giữ khóa AI.
- D1 `lu-jp`, migration SQL trong `api/migrations/`, chỉ thêm không sửa file cũ.
- Hai môi trường, hai database: **production** và **preview**. Bản preview PR dùng BE preview, không đụng dữ liệu thật.
- `GET /health`.
- Khung chung: định tuyến, CORS, giới hạn kích thước body (mặc định 10 KB, `/sync` 100 KB), giới hạn tần suất theo IP, dạng lỗi thống nhất.

```json
{ "ok": false, "error": "username_taken" }
```

BE trả mã lỗi, FE tự hiện câu tiếng Việt. Nhờ vậy BE không phụ thuộc ngôn ngữ giao diện.

## Hợp đồng FE – BE

- Nguồn chuẩn: `api/src/contract.ts` (chỉ kiểu và hằng số). FE giữ bản chép nguyên văn ở `web/src/lib/api/contract.ts`.
- Test so khớp hai bên, chạy trong CI. Lệch là fail.
- Đường dẫn có tiền tố `/v1/`. Thay đổi phá vỡ → `/v2/`, vì trang cũ có thể còn mở.

## CORS

- Production: `https://lu-jp.pages.dev` (không có GitHub Pages, D15). Preview: `https://*.lu-jp.pages.dev`, `http://localhost:4321`.
- Dùng JWT trong header, không dùng cookie, nên hai domain khác nhau không bị Safari chặn.

## CI

- PR đụng `api/**`: kiểm tra kiểu, test.
- Merge vào `main`: chạy migration rồi deploy. Migration phải chạy được khi bản Worker cũ còn phục vụ (thêm cột trước, bỏ cột ở lần sau).

## User cần làm

- Tạo database, đặt secret, cấp quyền D1 và Workers cho token của GitHub Actions. Tôi soạn sẵn lệnh từng bước.
- Duyệt sửa `CLAUDE.md` (README, mục "Luật dự án đã sửa").

## Xong khi

- `wrangler dev` chạy được với D1 cục bộ; test và kiểm tra kiểu pass.
- Origin lạ, body quá lớn, JSON hỏng, đường dẫn lạ đều trả lỗi đúng.
- `api/README.md`: chạy trên máy, deploy, quay lui, sao lưu database.
- Đã tra lại hạn mức miễn phí (D1, Workers, cron) và ghi ngày tra.

## Kết quả (2026-12-31)

Code xong, 16 test pass trên D1 cục bộ; `wrangler dev` trả đúng `/health`, 403, 404, CORS; đóng gói thử hai môi trường được. **Chưa deploy**: chờ user tạo database (`api/README.md`, "Deploy lần đầu").

### Sai khác so với spec

- Hợp đồng chỉ gồm kiểu và hằng số, không có zod; zod nằm riêng ở BE. Web không phải tải thêm thư viện kiểm tra dữ liệu.
- Bản ở web là bản chép nguyên văn (`npm run sync:contract`), test so từng ký tự ở cả hai bên.
- Giới hạn 100 KB cho `/sync` để Q4 khai; khung đã cho mỗi API đặt giới hạn riêng.
- Migration đầu tạo sẵn `users`, `login_fails` theo Q2. Thêm `pw_ver`, `recovery_ver`, `login_fails.kind` sau khi rà soát kế hoạch; sửa thẳng file đầu vì chưa deploy ở đâu. Các bảng khác do task của nó thêm.
- Deploy tự động tắt tới khi đặt Variable `API_DEPLOY` = `1`, và script từ chối deploy khi chưa điền id database.
