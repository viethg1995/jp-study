# Sổ kiến thức CCAR-F

Phần chung: [README.md](README.md). Mỗi Q một mục: khái niệm, ví dụ trong dự án, câu trả lời của user, chỗ còn yếu.

- **User tự trả lời trước**, bằng lời của mình. Claude chỉ sửa chỗ sai và ghi lý do bên dưới, không viết thay.
- Điền ngay khi xong mỗi Q. Trước khi thi, ôn lại các dòng "Chỗ còn yếu".

## Q1: Hook, quyền, CLAUDE.md

Spec: [q01-bao-ve-main-ci-hook.md](q01-bao-ve-main-ci-hook.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Chặn bằng code thay vì bằng prompt (1.4) | CLAUDE.md cấm sửa file khi chưa duyệt, nhưng đó chỉ là lời nhắc. `approval-gate.mjs` mới chặn được lệnh |
| Hook PreToolUse (1.5) | `guard-sources.mjs` thoát mã 2 thì lệnh không chạy, lý do được gửi lại cho Claude |
| Lỗi trong hook thì chặn hay cho qua (1.5) | `approval-gate.mjs` gặp input hỏng: trước đây cho qua, nay chặn |
| Hook không phải hàng rào bảo mật (1.4) | Regex không bắt hết lệnh ghi. Lớp bảo vệ thật cho `main` là ruleset trên GitHub |
| Phân cấp CLAUDE.md, rule, quyền (3.1) | Luật chung ở CLAUDE.md, luật từng lĩnh vực ở `.claude/rules/`, `deny` ở `.claude/settings.json` |

**Câu trả lời của user**

1. Khi nào dùng hook, khi nào dùng `permissions.deny`, khi nào chỉ cần viết trong CLAUDE.md?
   - *(chưa trả lời)*
2. Vì sao "prompt nhắc kỹ hơn" không thay được chặn bằng code?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q2: Skill, command, rule, plan mode

Spec: [q02-skill-va-rule.md](q02-skill-va-rule.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Skill và command, phạm vi dự án và cá nhân (3.2) | *(điền khi làm xong)* |
| `context: fork`, `allowed-tools`, `argument-hint` (3.2) | *(điền khi làm xong)* |
| Rule có `paths` (3.3) | *(điền khi làm xong)* |
| `@import` (3.1) | *(điền khi làm xong)* |
| Plan mode hay làm thẳng (3.4) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Một quy ước nên nằm ở CLAUDE.md, rule có `paths`, hay skill? Lấy ví dụ từ dự án này.
   - *(chưa trả lời)*
2. Việc nào của dự án nên dùng plan mode, việc nào làm thẳng?
   - *(chưa trả lời)*
3. Lệnh cho cả nhóm đặt ở đâu, lệnh cho riêng mình đặt ở đâu?
   - *(chưa trả lời)*
4. `@import` khác rule có `paths` ở thời điểm nạp như thế nào?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q3: Claude trong CI, review

Spec: [q03-review-pr.md](q03-review-pr.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| `claude -p`, output JSON theo schema (3.6) | *(điền khi làm xong)* |
| Tiêu chí cụ thể để giảm báo nhầm (4.1) | *(điền khi làm xong)* |
| Review độc lập, chia nhiều lượt (4.6) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Vì sao phiên review độc lập tốt hơn yêu cầu "tự kiểm tra lại"?
   - *(chưa trả lời)*
2. Vì sao không dùng Batches API cho review trước khi merge?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q4: Prompt và output có cấu trúc

Spec: [q04-may-cham.md](q04-may-cham.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Few-shot (4.2) | *(điền khi làm xong)* |
| JSON Schema, `tool_use`, `tool_choice` (4.3) | *(điền khi làm xong)* |
| Kiểm tra ngữ nghĩa, thử lại kèm lỗi (4.4) | *(điền khi làm xong)* |
| Đo độ chính xác theo từng nhóm (5.5) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Schema chặt loại được lỗi nào, không loại được lỗi nào?
   - *(chưa trả lời)*
2. Khi nào thử lại là vô ích?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q5: Tool và MCP

Spec: [q05-mcp-server.md](q05-mcp-server.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Mô tả tool để model chọn đúng (2.1) | *(điền khi làm xong)* |
| Lỗi có cấu trúc; kết quả rỗng khác lỗi (2.2) | *(điền khi làm xong)* |
| Phân tool theo vai trò (2.3) | *(điền khi làm xong)* |
| `.mcp.json`, `~/.claude.json`, biến môi trường, resource (2.4) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Khi nào dùng resource, khi nào dùng tool?
   - *(chưa trả lời)*
2. `.mcp.json` khác `~/.claude.json` ở điểm nào? Token để ở đâu?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q6: Agent và điều phối

Spec: [q06-agent-soat-du-lieu.md](q06-agent-soat-du-lieu.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Vòng lặp theo `stop_reason` (1.1) | *(điền khi làm xong)* |
| Điều phối, truyền ngữ cảnh cho agent con (1.2, 1.3) | *(điền khi làm xong)* |
| PostToolUse rút gọn kết quả (1.5) | *(điền khi làm xong)* |
| Tiếp tục, rẽ nhánh phiên (1.7) | *(điền khi làm xong)* |
| Giữ thông tin qua phiên dài, lưu trạng thái ra file (5.1, 5.4) | *(điền khi làm xong)* |
| Khi nào chuyển cho người (5.2) | *(điền khi làm xong)* |
| Lan truyền lỗi (5.3) | *(điền khi làm xong)* |
| Lấy mẫu để đo bỏ sót (5.5) | *(điền khi làm xong)* |
| Giữ nguồn, giữ cả hai ý khi mâu thuẫn (5.6) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Báo cáo thiếu một mảng dữ liệu, các agent con đều chạy đúng. Lỗi ở đâu?
   - *(chưa trả lời)*
2. Vì sao trả danh sách rỗng khi quá thời gian chờ là sai?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Q7: Xử lý theo lô

Spec: [q07-xu-ly-theo-lo.md](q07-xu-ly-theo-lo.md)

| Khái niệm (mục đề) | Ví dụ trong dự án |
|---|---|
| Khi nào dùng Batches API (4.5) | *(điền khi làm xong)* |
| `custom_id`, gửi lại mục lỗi (4.5) | *(điền khi làm xong)* |

**Câu trả lời của user**

1. Cần kết quả trong 30 giờ, mỗi lô có thể mất 24 giờ. Bao lâu phải gửi một lô?
   - *(chưa trả lời)*
2. Sếp muốn chuyển cả review trước merge sang Batches để tiết kiệm. Trả lời thế nào?
   - *(chưa trả lời)*

**Chỗ còn yếu:** *(chưa ghi)*

## Ôn lý thuyết: mục không có Q nào luyện

| Mục đề | Đã có trong dự án | Ghi chú của user |
|---|---|---|
| 1.6 Chia nhỏ công việc | Mỗi task một file `qNN` | |
| 2.5 Chọn tool có sẵn | Mục "Tiết kiệm token" trong CLAUDE.md | |
| 3.5 Cải tiến dần theo test, ví dụ | Bộ ca test của hai hook ở Q1 | |

## 12 câu mẫu trong Exam Guide

Tự trả lời trước, rồi mới đọc giải thích.

| Câu | Ôn cùng | User chọn | Đúng / sai | Vì sao |
|---|---|---|---|---|
| 1 | Q1 | | | |
| 2 | Q5 | | | |
| 3 | Q6 (một phần) | | | |
| 4 | Q2 | | | |
| 5 | Q2 | | | |
| 6 | Q2 | | | |
| 7 | Q6 | | | |
| 8 | Q6 | | | |
| 9 | Q6 | | | |
| 10 | Q3 | | | |
| 11 | Q7 | | | |
| 12 | Q3 | | | |
