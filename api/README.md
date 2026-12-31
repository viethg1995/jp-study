# BE tài khoản và tiến độ học (Cloudflare Worker + D1)

Worker `lu-jp-api`. Kế hoạch: [plan/tai-khoan/](../plan/tai-khoan/README.md). Tách khỏi `worker/` (chấm bài dịch), nơi giữ khóa AI.

```
web (HTML tĩnh) ──fetch──▶ lu-jp-api ──▶ D1
```

Trang học không được phụ thuộc BE: BE lỗi hay hết hạn mức thì web vẫn học được.

## Cấu trúc

| Chỗ | Vai trò |
|---|---|
| `src/contract.ts` | Hợp đồng FE – BE: mã lỗi, kiểu dữ liệu. Sửa xong chạy `npm run sync:contract` để chép sang web |
| `src/app.ts` | Khung chung: CORS, giới hạn tần suất, định tuyến, lỗi |
| `src/http.ts` | Đọc body có giới hạn, trả JSON, `ApiError` |
| `src/account.ts` | Đăng ký, đăng nhập, khôi phục, đổi mật khẩu, hồ sơ, xóa tài khoản |
| `src/session.ts` | JWT, kiểm tra đăng nhập, khóa 15 phút khi nhập sai |
| `src/sync.ts` | Đồng bộ tiến độ: giữ gói đã nén, so số phiên bản, bản dự phòng |
| `src/crypto.ts`, `src/turnstile.ts` | HMAC, mã khôi phục; kiểm tra Turnstile |
| `src/index.ts` | Bảng route; cron mỗi ngày dọn bộ đếm nhập sai (chỉ production) |
| `migrations/` | SQL, chạy theo số thứ tự |

Quy ước:
- SQL luôn dùng `bind()`, không ghép chuỗi.
- Không ghi body, token, mật khẩu, IP vào log.
- BE trả mã lỗi, web tự hiện câu tiếng Việt.

## Chạy trên máy

```bash
cd api
npm install
npm run dev       # tạo database cục bộ, chạy http://localhost:8787
npm run check     # kiểu dữ liệu + hợp đồng khớp web
npm test          # test trên D1 cục bộ, không cần tài khoản Cloudflare
```

`curl http://localhost:8787/health` → `{"ok":true,"environment":"local"}`

Xem giao diện tài khoản trên máy: để BE chạy như trên, rồi ở `web/` chạy `PUBLIC_API_URL=http://localhost:8787 npm run dev` (PowerShell: đặt `$env:PUBLIC_API_URL` trước). Bản chạy trên máy không cần Turnstile.

E2e: `cd web && npm run build && npm run test:e2e:account` (tự bật BE ở cổng 8788, database riêng).

## Deploy lần đầu

1. Tạo hai database, dán `database_id` in ra vào `wrangler.jsonc` (đã làm 2026-12-31). Id không phải bí mật, commit được.

   ```bash
   npx wrangler login
   npx wrangler d1 create lu-jp-preview
   npx wrangler d1 create lu-jp
   ```

2. Đặt ba khóa bí mật cho **từng** môi trường (`--env preview`, `--env production`), mỗi môi trường một giá trị khác nhau:

   | Khóa | Giá trị |
   |---|---|
   | `PASSWORD_KEY` | Chuỗi ngẫu nhiên từ 32 ký tự. **Cất một bản ngoài Cloudflare**: mất khóa này thì mọi mật khẩu và mã khôi phục hết dùng được |
   | `JWT_KEY` | Chuỗi ngẫu nhiên từ 32 ký tự, khác `PASSWORD_KEY`. Đổi khóa thì mọi người phải đăng nhập lại |
   | `TURNSTILE_SECRET` | Secret key của Turnstile |

   ```bash
   npx wrangler secret put PASSWORD_KEY --env preview
   ```

3. Deploy: `npm run deploy:preview`, kiểm tra `/health`, rồi `npm run deploy:production`. Lệnh chạy migration trước, deploy sau, và tự dừng nếu chưa điền id.
4. Nối web với BE: đặt Variable `API_URL_PREVIEW` (địa chỉ Worker `lu-jp-api-preview`, chỉ có tên miền, không có `/v1`) để bản thử của PR hiện giao diện tài khoản. `API_URL` là bản thật: **chỉ đặt khi mở cho người dùng** (plan/tai-khoan Q5). Site key Turnstile dùng chung Variable `TURNSTILE_SITE_KEY`; widget phải có tên miền `lu-jp.pages.dev` (gồm luôn tên miền con của bản thử).
5. Để GitHub tự deploy: thêm quyền **Workers Scripts: Edit** và **D1: Edit** cho token `CLOUDFLARE_API_TOKEN`, rồi đặt Variable `API_DEPLOY` = `1`. PR deploy bản preview, merge vào `main` deploy production.

## Migration

- File đã chạy trên production thì **không sửa**, chỉ thêm file mới.
- Phải chạy được khi bản Worker cũ còn phục vụ: thêm cột trước, bỏ cột ở lần deploy sau.
- Không dùng trigger, và không đặt `;` hay `--` trong chuỗi, vì test tách câu theo hai ký hiệu đó.

## Quản lý người dùng

```bash
npm run admin -- stats                    # số tổng: tài khoản mới theo tuần, có đồng bộ, quay lại sau 7 ngày
npm run admin -- show <tên đăng nhập>     # xem biệt danh, trạng thái ẩn
npm run admin -- hide <tên đăng nhập>     # ẩn khỏi bảng xếp hạng
npm run admin -- unhide <tên đăng nhập>
npm run admin -- restore-state <tên đăng nhập>   # lấy lại bản tiến độ dự phòng; chạy lần nữa thì đổi ngược lại
```

Mặc định chạy trên **production**; thêm `--env preview` hoặc `--env local` để đổi.

Thêm bảng có dữ liệu người dùng thì thêm câu xóa vào `deleteMe` (`src/account.ts`).

## Khi có sự cố

| Việc | Lệnh |
|---|---|
| Quay lại bản Worker trước | `npx wrangler rollback --env production` |
| Xem điểm khôi phục database | `npx wrangler d1 time-travel info lu-jp --env production` |
| Khôi phục về một thời điểm | `npx wrangler d1 time-travel restore lu-jp --env production --timestamp=<giờ>` |
| Tải bản sao về máy | `npx wrangler d1 export lu-jp --env production --remote --output=<file ngoài repo>` |

Khôi phục **ghi đè** toàn bộ database, mất mọi thay đổi sau thời điểm đó. Bản tải về chứa dữ liệu người dùng: để ngoài repo, xóa khi dùng xong. Rollback Worker không hoàn tác migration.

## Hạn mức gói miễn phí (tra 2026-12-31)

| Mục | Hạn mức |
|---|---|
| [Yêu cầu](https://developers.cloudflare.com/workers/platform/limits/) | 100.000/ngày cho cả tài khoản, 10 ms CPU mỗi yêu cầu |
| [D1](https://developers.cloudflare.com/d1/platform/pricing/) | 5 triệu dòng đọc, 100.000 dòng ghi mỗi ngày |
| [Dung lượng D1](https://developers.cloudflare.com/d1/platform/limits/) | 500 MB mỗi database, 5 GB cả tài khoản |
| [Truy vấn D1](https://developers.cloudflare.com/d1/platform/limits/) | 1.000 câu mỗi yêu cầu (một `batch()` tính là một câu), 100 tham số mỗi câu |
| [Khôi phục D1](https://developers.cloudflare.com/d1/reference/time-travel/) | Trong 7 ngày gần nhất |
| [Cron](https://developers.cloudflare.com/workers/platform/limits/) | 5 cho cả tài khoản |

Workflow `quota-check.yml` kiểm tra mỗi ngày, quá 70% thì báo lỗi qua email GitHub. Nhận email thì xem số ở dashboard Cloudflare; cần cắt tải ngay thì xóa Variable `API_URL` rồi deploy lại web, giao diện tài khoản ẩn đi, dữ liệu còn nguyên.

Vượt hạn mức ngày thì API lỗi tới 00:00 UTC, không phát sinh tiền. Hạn mức yêu cầu dùng chung với worker chấm bài.
