# Học và áp dụng CCAR-F: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-25)

Kiểm tra hệ thống, đối chiếu với chứng chỉ Claude Certified Architect – Foundations, rồi bổ sung phần còn thiếu để vừa học vừa áp dụng vào dự án.

## Chứng chỉ

Nguồn: Exam Guide v1.2, hiệu lực tháng 12/2026. Đọc lại bản mới nhất trước khi đăng ký thi.

- Mã **CCAR-F**. 60 câu trắc nghiệm theo tình huống, 120 phút, 4 tình huống lấy từ 6.
- Đạt từ 720 (thang 100–1.000). Phí 125 USD mỗi lần. Hiệu lực 12 tháng.
- Đăng ký qua Anthropic Partner Academy, thi ở Pearson VUE. Dành cho thành viên Claude Partner Network.
- Trượt lần 1 chờ 14 ngày, lần 2 chờ 30 ngày, lần 3 chờ 90 ngày; tối đa 4 lần trong 12 tháng.

Chứng chỉ cấp cho người, không cấp cho dự án. Làm hết các task dưới đây không thay cho việc ôn thi.

## Đối chiếu đề cương (2026-12-25)

✅ dự án đã thể hiện · 🔶 một phần · ⬜ chưa có. Đây là đánh giá theo bằng chứng trong repo, không phải điểm thi.

| Mục | Nội dung | Hiện trạng | Task |
|---|---|---|---|
| **1** | **Agent và điều phối (27%)** | | |
| 1.1 | Vòng lặp agent theo `stop_reason` | ⬜ | Q6 |
| 1.2 | Điều phối nhiều agent | ⬜ | Q6 |
| 1.3 | Gọi subagent, truyền ngữ cảnh | ⬜ | Q6 |
| 1.4 | Chặn bằng code thay vì bằng prompt | ✅ `approval-gate`, `guard-sources`, `check-main` | Q1 |
| 1.5 | Hook chặn tool, chuẩn hóa kết quả | 🔶 có PreToolUse, chưa có PostToolUse chuẩn hóa dữ liệu | Q1, Q6 |
| 1.6 | Chia nhỏ công việc | ✅ mỗi task một file `qNN` | |
| 1.7 | Tiếp tục, rẽ nhánh phiên | ⬜ repo không cho thấy | Q6 |
| **2** | **Tool và MCP (18%)** | | |
| 2.1 | Mô tả tool rõ ràng | ⬜ | Q5 |
| 2.2 | Lỗi có cấu trúc | ⬜ | Q5 |
| 2.3 | Phân tool theo vai trò, `tool_choice` | ⬜ | Q5, Q6 |
| 2.4 | Cấu hình MCP server | ⬜ chưa có `.mcp.json` | Q5 |
| 2.5 | Chọn tool có sẵn | ✅ mục "Tiết kiệm token" trong CLAUDE.md | |
| **3** | **Claude Code (20%)** | | |
| 3.1 | Phân cấp CLAUDE.md, rule, quyền, hook | ✅ | Q1 |
| 3.2 | Slash command, skill | 🔶 có 3 skill, chưa dùng frontmatter nâng cao | Q2 |
| 3.3 | Rule theo đường dẫn | ✅ 6 file `.claude/rules/` có `paths` | Q2 |
| 3.4 | Plan mode hay làm thẳng | 🔶 có quy trình spec → duyệt riêng | Q2 |
| 3.5 | Cải tiến dần theo test, ví dụ | ✅ | |
| 3.6 | Claude Code trong CI | ⬜ | Q3 |
| **4** | **Prompt và output có cấu trúc (20%)** | | |
| 4.1 | Tiêu chí rõ ràng | ✅ `worker/src/prompt.ts` | Q3, Q4 |
| 4.2 | Few-shot | ⬜ | Q4 |
| 4.3 | Output theo JSON Schema, `tool_use` | 🔶 dùng `output_config`, chưa dùng `tool_use` | Q4, Q6 |
| 4.4 | Kiểm tra, thử lại kèm lỗi | 🔶 có zod, chưa gửi lại kèm lỗi | Q4 |
| 4.5 | Xử lý theo lô | ⬜ | Q7 |
| 4.6 | Review độc lập, nhiều lượt | ⬜ các PR chưa có lượt review nào | Q3 |
| **5** | **Ngữ cảnh và độ tin cậy (15%)** | | |
| 5.1 | Giữ thông tin quan trọng qua phiên dài | ⬜ repo không cho thấy | Q6 |
| 5.2 | Khi nào hỏi lại, chuyển cho người | 🔶 phải hỏi trước khi sửa file | Q6 |
| 5.3 | Lan truyền lỗi giữa các agent | 🔶 worker chuyển nhà cung cấp khi lỗi | Q6 |
| 5.4 | Lưu trạng thái ra file | ✅ `plan/`, STATUS | Q6 |
| 5.5 | Người duyệt, lấy mẫu, đo độ chính xác | 🔶 có `review: auto / user`, chưa lấy mẫu | Q4, Q6 |
| 5.6 | Giữ nguồn gốc thông tin | ✅ trường `source`; trọng âm đối chiếu 2 nguồn | Q6 |

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-bao-ve-main-ci-hook.md) | Bảo vệ `main`, CI đủ test, sửa hook | | 🔶 hook, CI viết xong 2026-12-28; chờ CI chạy thật và user bật ruleset |
| [Q2](q02-skill-va-rule.md) | Skill cho việc lặp lại, tách `web.md`, dọn tài liệu | | ⬜ |
| [Q3](q03-review-pr.md) | Claude review PR trong CI | Q1 | ⬜ |
| [Q4](q04-may-cham.md) | Bộ bài mẫu và nâng chất lượng máy chấm | | ⬜ |
| [Q5](q05-mcp-server.md) | MCP server chỉ đọc cho `data/` | | ⬜ |
| [Q6](q06-agent-soat-du-lieu.md) | Agent soát dữ liệu chờ duyệt | Q5 | ⬜ |
| [Q7](q07-xu-ly-theo-lo.md) | Soát theo lô bằng Batches API | Q6 | ⬜ |

Q1 làm trước vì bảo vệ mọi thay đổi sau đó. Q5 và Q6 phủ nhiều nhất phần còn thiếu của đề (mục 1 và 2 chiếm 45%).

## Quyết định (user chốt 2026-12-28)

| # | Quyết định |
|---|---|
| D1 | Trần chi phí Claude API: **100 USD / tháng**, tính chung Q3, Q4, Q6, Q7. Đặt hạn mức này ở Console; mỗi script và workflow có giới hạn riêng, ghi trong file task |
| D2 | Q5, Q6 viết bằng Python, đặt trong `pipeline/`, dùng lại schema Pydantic |
| D3 | Q6 soát trước 284 câu ví dụ đếm số |
| D4 | `llm.trambyte.store` là server của user → giữ làm nhà cung cấp chính của máy chấm |

## Ràng buộc

- Vẫn **không backend**: MCP server và agent chỉ chạy trên máy dev; site vẫn là HTML tĩnh.
- Agent **không ghi `data/`** và không tự đổi `review` thành `user`. Chỉ user duyệt (CLAUDE.md luật 5).
- MCP server và agent không đọc `sources/`.
- API key để ở biến môi trường hoặc GitHub Secrets, không ghi vào repo.

## Đề thi và tài liệu hiện hành khác nhau

Tra tài liệu Claude Code ngày 2026-12-28. Khi thi trả lời theo Exam Guide, khi làm theo tài liệu.

| Chủ đề | Exam Guide v1.2 | Tài liệu hiện hành |
|---|---|---|
| Tool tạo subagent | `Task` | Đổi tên thành `Agent`; `Task` còn dùng được |
| Coordinator gọi subagent | `allowedTools` phải có `Task` | `allowedTools` chỉ duyệt trước; không thấy ghi là bắt buộc |
| `allowed-tools` trong skill | Giới hạn tool | Duyệt trước; muốn chặn dùng `disallowed-tools` |
| Rule có `paths` | Nạp khi sửa file khớp | Nạp cả khi đọc file khớp |

## Phần đề thi mà dự án không phủ

Làm riêng, ngoài repo này:

- Tình huống "Customer Support Resolution Agent": bài thực hành 1 trong Exam Guide (chuyển cho người, chặn hoàn tiền vượt ngưỡng).
- Tình huống "Multi-Agent Research System": bài thực hành 4 (nguồn mâu thuẫn, báo chỗ thiếu). Q6 chỉ phủ phần điều phối.
- 12 câu hỏi mẫu trong Exam Guide: tự trả lời trước, rồi mới đọc giải thích.

Không cần học, đề ghi rõ là không thi: fine-tuning, streaming, vector database, thị giác, computer use, tính giá API, chi tiết prompt caching.
