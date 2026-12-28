# Q1: Bảo vệ `main`, CI đủ test, sửa hook

Phần chung: [README.md](README.md). Mục đề thi: 1.4, 1.5, 3.1 (Exam Guide tr. 7–8, 12–13; câu mẫu 1). Ruleset, `pytest`, e2e không có trong đề, làm vì dự án cần.

## Vấn đề (kiểm tra 2026-12-25)

- GitHub không có ruleset hay branch protection cho `main`. Hook `check-main.mjs` chỉ chạy trên máy, bỏ qua được bằng `--no-verify`.
- `pytest` và e2e không chạy trong CI. `worker/` không có test và không được kiểm tra kiểu trong CI.
- `approval-gate.mjs` chặn nhầm lệnh chỉ đọc và bỏ sót lệnh ghi.
- `guard-sources.mjs` chỉ chặn đuôi `.pdf` trong lệnh shell, dù luật cấm cả audio, video, zip.

## 1. Ruleset cho `main` (user làm trên GitHub)

Settings → Rules → Rulesets, áp dụng cho nhánh mặc định:

- Bắt buộc qua PR, **số approval = 0**. Repo một người thì chủ PR không tự approve được; đặt 1 là không merge được nữa.
- Bắt buộc các check ở mục 2 và `Guard copyright`.
- Chặn force push và chặn xóa nhánh.

Bật check bắt buộc **sau khi** workflow mới đã chạy xanh ít nhất một lần.

## 2. Workflow `ci.yml` (chạy khi có PR vào `main`)

Các job chạy song song:

| Job | Lệnh |
|---|---|
| `pipeline` | cài `pipeline[dev]`, chạy `pytest` |
| `hooks` | `test-guard.mjs`, `test-approval-gate.mjs` |
| `worker` | `npm ci`, `npm run check`, test ở Q4 khi có |
| `e2e` | build `web/`, cài chromium, `npm run test:e2e`; chia shard nếu chậm |

- `pytest` phải chạy được khi không có `sources/dictionaries/` và tài liệu bản quyền. Test nào cần thì đánh dấu riêng và ghi rõ, không bỏ qua lặng lẽ.
- `test-guard.mjs` có ca đọc `content.md` trong `sources/_extracted/`, thư mục không có trên GitHub → tạo file tạm cho ca đó.
- `preview.yml` đã build web cho mỗi PR; cân nhắc dùng chung kết quả build để không build hai lần.

## 3. Sửa `approval-gate.mjs`

Viết ca test trước, thấy fail, rồi mới sửa.

**Đang chặn nhầm:**

| Lệnh | Lý do |
|---|---|
| `ls pipeline/jp_pipeline pipeline/tests` | Regex coi chữ sau `jp_pipeline ` là tên lệnh con. Chỉ xét khi có `-m jp_pipeline` |
| Lệnh có `>` nằm trong chuỗi, vd `--jq 'select(.a > 0)'` | Bỏ phần trong dấu nháy trước khi tìm redirect |
| Redirect ra file ngoài dự án | CLAUDE.md đã cho phép; Write có xét đường dẫn, Bash thì chưa |

Lưu ý: bỏ phần trong nháy không được làm lọt `python -c "open('a','w')"`, hiện đang chặn đúng.

**Đang bỏ sót:**

| Lệnh | Cách sửa |
|---|---|
| `jp_pipeline check && jp_pipeline build` | Đang chỉ xét lệnh đầu → xét mọi lần xuất hiện |
| `gh pr merge`, `gh pr create`, `gh api -X POST/PUT/PATCH/DELETE` | Thêm mẫu |
| `npm run deploy`, `wrangler deploy`, `wrangler secret` | Thêm mẫu |
| `curl -o`, `wget` | Thêm mẫu |
| `node script.js`, `python script.py` | Không đoán được từ câu lệnh. Dùng danh sách script chỉ đọc đã biết (`check-*`, `test-*`), còn lại thì chặn |

**Mất duyệt giữa chừng (gặp 2026-12-28):** user đã `APPLY`, nhưng khi một agent nền báo xong thì các lần Write sau đó bị chặn. Nhiều khả năng thông báo đó cũng kích hoạt `UserPromptSubmit` và cờ bị đặt lại. Ghi lại payload thật để xác nhận, rồi mới sửa: thông báo hệ thống không được **bật** cờ, và cũng không nên **xóa** cờ của lượt đang làm.

**Hook lỗi thì sao:** `onFailure: "block"` trong `settings.json` chỉ có từ Claude Code 2.1.295. CLI trên máy WSL đang là 2.1.231 (extension VS Code là 2.1.358) → nâng CLI. Ngoài ra script tự `exit 0` khi không đọc được input, tức là cho qua; với PreToolUse nên đổi thành chặn.

Regex không bao giờ bắt hết. Ghi rõ trong đầu file: hook chống sửa nhầm, không phải hàng rào bảo mật. Lớp bảo vệ thật cho `main` là ruleset ở mục 1.

## 4. Sửa `guard-sources.mjs`

- Lệnh shell chạm file `.mp3`, `.m4a`, `.mp4`, `.zip`, `.rar`, `.7z` **trong `sources/`** → chặn như PDF.
- Không chặn mp3 trong `data/audio/` và PDF ngoài `sources/`. Hiện mọi lệnh shell có `.pdf` đều bị chặn, kể cả file ngoài dự án.
- Chặn liệt kê đệ quy cả `sources/` (`ls -R`, `find sources`), luật có ghi nhưng hook chưa làm.

## Xong khi

- PR thử cố ý làm hỏng một test `pytest` → không merge được.
- Mọi ca ở mục 3 và 4 có trong file test hook và pass.
- Cập nhật bảng Gate trong CLAUDE.md.

## Sai khác so với spec (2026-12-28)

- **Mất duyệt giữa chừng: đã xác nhận.** Tài liệu ghi `UserPromptSubmit` cũng chạy khi agent nền báo xong. Tệ hơn dự đoán: thông báo có chữ `APPLY` còn **tự bật** cờ duyệt. Nay các lượt này không đổi cờ.
- Thêm: `APPLY` / `đồng ý` nằm trong phần dán vào hoặc đoạn đang chọn trong editor không tính là duyệt.
- Script ngoài dự án (đường dẫn tuyệt đối, vd scratchpad) vẫn được chạy khi chưa duyệt. Chạy lại hook trên khoảng 4.300 lệnh trong lịch sử phiên cho thấy chặn cả nhóm này thì vướng việc kiểm tra bằng script tạm.
- Redirect ra ngoài dự án chỉ được cho qua khi viết đường dẫn tuyệt đối. Đường dẫn qua biến (`> $S/x.log`) vẫn bị chặn vì hook không biết giá trị biến.
- Hook bắt thêm mà spec chưa nêu: `&> file`, `2> file`, `find -delete`, `git -C … commit`, `git worktree add/remove`.
- `guard-sources`: PDF tên tương đối hoặc theo glob vẫn bị chặn, vì có thể trúng file trong `sources/`. Chỉ cho qua URL và đường dẫn tuyệt đối cụ thể.
- Ruleset chỉ cần bắt buộc hai check: **CI** (job tổng của `ci.yml`) và **check** (Guard copyright).
- CI cài thêm nhóm `audio` để không test nào bị bỏ qua.
- Chưa làm: dùng chung bản build với `preview.yml`, vì preview cần `SITE_URL` và biến riêng.
- `worker/` mới kiểm tra kiểu; unit test làm ở Q4.

## Phân vai

- **User tự làm:** bật ruleset cho `main` (mục 1); trả lời câu tự kiểm tra.
- **Claude làm:** sửa và viết test cho hook, viết `ci.yml`.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Khi nào dùng hook, khi nào dùng `permissions.deny`, khi nào chỉ cần viết trong CLAUDE.md?
- Vì sao "prompt nhắc kỹ hơn" không thay được chặn bằng code?
