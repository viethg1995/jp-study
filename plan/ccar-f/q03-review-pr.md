# Q3: Claude review PR trong CI

Phần chung: [README.md](README.md). Mục đề thi: 3.6, 4.1, 4.6 (Exam Guide tr. 15–17, 20; câu mẫu 10, 12). Phụ thuộc: [Q1](q01-bao-ve-main-ci-hook.md), quyết định D1 (chi phí).

## Vấn đề

Các PR đã merge chưa có lượt review nào. Code do Claude viết và cũng Claude kiểm tra trong cùng phiên; một phiên mới, không biết lý do lúc viết, dễ thấy lỗi hơn.

## Cách làm

Workflow `claude-review.yml`, chạy khi PR mở hoặc có commit mới. Chỉ chạy với PR từ nhánh trong repo, như `preview.yml`.

```bash
claude -p "<prompt review>" \
  --output-format json --json-schema "$(cat .github/review-schema.json)" \
  --max-turns <N> --max-budget-usd <M>
```

- Kết quả nằm ở `structured_output`. Phải kiểm tra `is_error` và trường này có tồn tại, rồi mới đăng comment.
- `<N>`, `<M>`: đo trên 5 PR cũ (mục "Xong khi") rồi mới chốt, sao cho tổng mọi task không vượt 100 USD / tháng (D1).
- `--max-budget-usd` là ước tính phía máy khách, có thể vượt một chút. Đặt thêm hạn mức chi ở Console.
- Có thể dùng `anthropics/claude-code-action@v1` thay lệnh trên. Làm bằng `claude -p` trước để hiểu cơ chế.
- Xác thực: secret `ANTHROPIC_API_KEY`, hoặc `CLAUDE_CODE_OAUTH_TOKEN` tạo bằng `claude setup-token`.
- `claude -p` tự chạy hook của dự án và nạp server trong `.mcp.json`, không hỏi. Prompt review không có `APPLY` nên `approval-gate` chặn sửa file, đúng ý muốn. Job này cũng không được cấp quyền ghi nội dung repo.

## Tiêu chí review

Viết trong `REVIEW.md` ở gốc repo. File này được tính năng Code Review và lệnh `/code-review` đọc; `claude -p` với prompt riêng thì không tự đọc, nên workflow phải đưa nội dung vào prompt. Lấy bản ở `main`, không lấy bản trong PR.

**Báo:**

| Mức | Ví dụ trong dự án |
|---|---|
| Nghiêm trọng | Đổi ID mà không có migration; sửa thẳng `data/`; đáp án nhiễu trùng đáp án đúng; lộ API key |
| Cần sửa | Hành vi quiz / game khác spec trong `plan/`; dữ liệu AI thiếu `ai-draft`; rule trong `.claude/rules/` bị vi phạm |

**Bỏ qua:** văn phong, tên biến, cách trình bày, thứ mà gate đã bắt (schema lệch, key `jp:` chưa đăng ký, màu thô).

Viết tiêu chí cụ thể kèm ví dụ. Câu kiểu "chỉ báo khi chắc chắn" không giảm được báo nhầm.

## Schema kết quả

Mỗi phát hiện: `file`, `line` (có thể null), `severity`, `rule` (tiêu chí nào), `summary`, `failure_scenario` (đầu vào nào → sai gì), `suggestion` (có thể null).

`rule` dùng để đếm loại nào hay bị bác, rồi sửa hoặc tạm tắt tiêu chí đó.

## PR lớn

PR #29 có 485 file, không review một lượt được:

1. Bỏ khỏi diff: audio, `package-lock.json`, file sinh tự động. `data/` chỉ xem danh sách file, vì là output của pipeline.
2. Review theo nhóm file: `pipeline/`, `web/src/lib/`, `web/src/pages/` + `components/`, `worker/`.
3. Lượt cuối chỉ xem liên kết giữa các nhóm: schema ↔ zod, dữ liệu ↔ trang.

Khi có commit mới: đưa phát hiện lần trước vào prompt, chỉ báo lỗi mới hoặc chưa sửa.

## Xong khi

- Chạy lại trên 5 PR cũ có commit sửa lỗi ngay sau đó: xem review có bắt được lỗi không, ghi số báo đúng và báo nhầm vào đây.
- Review chỉ để tham khảo, **không** chặn merge cho tới khi tỉ lệ báo nhầm chấp nhận được.

## Phân vai

- **User tự làm:** viết tiêu chí trong `REVIEW.md`; chấm từng phát hiện trên 5 PR cũ là đúng hay báo nhầm.
- **Claude làm:** viết workflow, schema kết quả, phần chia nhóm file; review tiêu chí của user.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Vì sao phiên review độc lập tốt hơn yêu cầu "tự kiểm tra lại"?
- Vì sao không dùng Batches API cho review trước khi merge?
