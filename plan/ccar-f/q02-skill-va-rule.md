# Q2: Skill cho việc lặp lại, tách rule, dọn tài liệu

Phần chung: [README.md](README.md). Mục đề thi: 3.1 (phần `@import`), 3.2, 3.3, 3.4 (Exam Guide tr. 12–14; câu mẫu 4, 5, 6). Mục 5 (dọn tài liệu) không có trong đề.

## Vấn đề

- Việc lặp lại nhiều nhất (làm một task `qNN`, duyệt dữ liệu AI) chưa có skill, mỗi phiên phải dặn lại.
- `.claude/rules/web.md` khoảng 18KB, nạp cả file khi đụng bất kỳ file nào trong `web/`.
- `plan/STATUS.md` khoảng 33KB, trộn trạng thái với nhật ký; nhiều ô dài cả đoạn.
- `README.md` ghi ngữ pháp, PWA, tìm kiếm như đã có. `AI-dockai.md` dừng ở 2026-11-12.

## 1. Skill `/lam-task`

`.claude/skills/lam-task/SKILL.md`, gọi `/lam-task plan/<thư-mục>/qNN-….md`.

1. Đọc README của thư mục, file task, các rule liên quan.
2. Kiểm tra nhánh (đang ở `main` thì dừng, hỏi tên nhánh) và task phụ thuộc.
3. Trình bày thay đổi dự định, chờ `APPLY`.
4. Làm → chạy gate → ghi "Sai khác so với spec" → cập nhật STATUS.

Frontmatter: `argument-hint: "<đường dẫn file task>"`, `disable-model-invocation: true` (chỉ chạy khi user gõ).

## 2. Skill `/duyet-du-lieu`

Gọi `/duyet-du-lieu <nguồn> [số lượng]`, vd `/duyet-du-lieu counters 20`.

- Lấy các mục còn `ai-draft` / `auto`, in bảng gọn: ID, câu Nhật, cách đọc, nghĩa, điểm nghi ngờ.
- Dùng `context: fork` cho bước đọc và soát, để dữ liệu dài không chiếm phiên chính. Skill chạy fork **không thấy hội thoại**, nên mọi thông tin phải nằm trong skill hoặc tham số.
- Chỉ đề xuất. User chốt từng mục, rồi mới ghi `user` ở `pipeline/enrichment/`.

## 3. Frontmatter: chỗ dễ nhầm

| Trường | Tác dụng thật |
|---|---|
| `allowed-tools` | **Duyệt trước**, không giới hạn. Tool ngoài danh sách vẫn theo quyền bình thường |
| `disallowed-tools` | Chặn tool |
| `context: fork` | Chạy trong subagent mới, không kèm hội thoại |
| `argument-hint` | Chỉ là gợi ý khi gõ, không kiểm tra tham số |

### Command và `@import`: đề có nhắc, dự án chưa dùng

| Cơ chế | Cần biết | Dùng ở dự án? |
|---|---|---|
| `.claude/commands/<tên>.md` | Tạo lệnh `/<tên>`. Trong repo thì cả nhóm dùng chung; ở `~/.claude/commands/` thì chỉ mình dùng | Không. Skill cũng tạo lệnh `/<tên>`, lại có thêm thư mục file phụ |
| `@đường/dẫn` trong CLAUDE.md | Nạp nội dung file đó **ngay đầu phiên** | Không, trừ khi có file mà phiên nào cũng cần. Tách bằng `@import` làm file gọn hơn nhưng **không giảm token**; muốn giảm thì dùng rule có `paths` |

Bài thử, làm xong thì xóa: viết một command nhỏ in trạng thái plan; `@import` một file ngắn vào `CLAUDE.local.md`, xem `/memory`, rồi so với rule có `paths`. Không commit `CLAUDE.local.md`.

## 4. Tách `web.md`

| File mới | `paths` | Nội dung |
|---|---|---|
| `web.md` | `web/**` | Nguyên tắc chung, lệnh, bảng key `localStorage` |
| `web-test.md` | `web/**/*.test.ts`, `web/e2e/**` | Test, e2e |
| `web-design.md` | `web/src/components/**`, `web/src/styles/**`, `web/src/pages/**` | Hệ thống thiết kế |

- Bảng key giữ ở `web.md`: gate `check:storage` đọc mục "## localStorage" của đúng file này.
- Sửa các chỗ đang trỏ tới phần đã chuyển (CLAUDE.md, plan).
- Rule có `paths` nạp khi Claude đọc hoặc sửa file khớp. Sửa bằng `sed -i` thì không nạp.

## 5. Dọn tài liệu

- STATUS: mỗi hạng mục một dòng ngắn + link; phần nhật ký chuyển về README của từng plan. Không xóa thông tin.
- README gốc: tách "đã có" và "dự định".
- `AI-dockai.md`: việc còn lại chuyển vào STATUS mục 14; xóa file khi user đồng ý.

## Xong khi

- Chạy thử `/lam-task` và `/duyet-du-lieu` một lần thật.
- `/memory` hiện đúng rule khi mở một file test, một file component.
- `npm run check:gates` pass.

## Phân vai

- **User tự làm:** viết `/lam-task` bản đầu, chọn frontmatter; làm bài thử ở mục 3.
- **Claude làm:** review skill của user, viết `/duyet-du-lieu`, tách `web.md`, dọn tài liệu.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Một quy ước nên nằm ở CLAUDE.md, rule có `paths`, hay skill? Lấy ví dụ từ dự án này.
- Việc nào của dự án nên dùng plan mode, việc nào làm thẳng?
- Lệnh cho cả nhóm đặt ở đâu, lệnh cho riêng mình đặt ở đâu?
- `@import` khác rule có `paths` ở thời điểm nạp như thế nào?
