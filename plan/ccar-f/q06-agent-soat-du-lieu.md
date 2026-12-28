# Q6: Agent soát dữ liệu chờ duyệt

Phần chung: [README.md](README.md). Mục đề thi: 1.1–1.3, 1.5, 1.7, 2.3, 4.3, 5.1–5.6 (Exam Guide tr. 5–11, 17–18, 20–24; câu mẫu 7, 8, 9; câu 3 chỉ một phần). Phụ thuộc: [Q5](q05-mcp-server.md), quyết định D1, D3.

## Dữ liệu chờ duyệt (đếm lại 2026-12-28)

| Nguồn | Mục `ai-draft` / `auto` |
|---|---|
| `counters.json`: câu ví dụ | 284 |
| `connectives.json`: câu ví dụ | 175 |
| `game/shop.json` | 43 |
| `translation.json` | 39 |
| **Tổng** | **541** |

Ngoài ra có 111 hình gợi nhớ Kanji và phần nghĩa, mẹo nhớ Kanji ghi "chờ duyệt" trong STATUS, chưa tính ở đây. Cặp từ (223) user đã duyệt.

## Mục tiêu

Agent **không duyệt thay user**. Nó tìm chỗ nghi ngờ và xếp thứ tự, để user đọc phần đáng đọc trước.

## Bước 1: vòng lặp tự viết

Trước khi dùng SDK, viết một script nhỏ gọi Messages API với 2 tool của Q5:

- `stop_reason` là `tool_use` → chạy tool, nối kết quả vào hội thoại, gọi tiếp. Là `end_turn` → dừng.
- Không dò chữ trong câu trả lời để biết đã xong. Giới hạn số vòng chỉ là chốt an toàn.
- Xử lý cả `max_tokens` và `refusal`.

Mục đích là hiểu cơ chế; không cần giữ script này lâu dài.

## Bước 2: điều phối bằng Agent SDK

```
điều phối ──┬─▶ kiểm cách đọc   (furigana, biến âm)
            ├─▶ kiểm nghĩa      (câu Nhật ↔ câu Việt)
            └─▶ kiểm tự nhiên   (ngữ pháp, đúng cấp học)
                     └──▶ gộp → báo cáo cho user
```

- Mỗi agent con chỉ có tool cần cho việc của nó, đều chỉ đọc. Không agent nào có Edit, Write, Bash; script điều khiển ghi báo cáo.
- Agent con **không thấy** hội thoại của điều phối: prompt phải chứa đủ câu, ID, tiêu chí.
- Gọi song song trong cùng một lượt.
- Giới hạn tool bằng trường `tools` của từng agent con. `allowedTools` chỉ duyệt trước, không giới hạn.
- Dùng API key. Đặt giới hạn số lượt và chi phí cho mỗi lần chạy.

## Kết quả mỗi phát hiện

| Trường | Ghi chú |
|---|---|
| `id` | ID câu |
| `issue_type` | `reading`, `meaning`, `grammar`, `unnatural`, `other` + mô tả |
| `excerpt` | Đoạn có vấn đề, trích nguyên văn |
| `evidence` | Căn cứ: ID từ trong `data/`, quy tắc biến âm. Không có thì `null`, **không bịa** |
| `suggestion` | Có thể `null` |
| `conflict` | `true` khi hai agent con kết luận trái nhau; giữ cả hai ý kèm nguồn |

Điều phối không tự chọn một bên khi có mâu thuẫn, mà chuyển cho user.

## Lỗi và chạy tiếp

- Agent con lỗi → trả loại lỗi, đã thử gì, phần làm được. Điều phối làm tiếp phần còn lại và ghi rõ ID nào **chưa soát**.
- Trạng thái ghi ra file (đã soát, đang chờ, lỗi) để chạy lại không làm từ đầu.
- Dữ liệu đã đổi từ lần trước thì mở phiên mới kèm tóm tắt, không `resume` phiên có kết quả cũ. Thử `fork_session` một lần để so hai cách viết tiêu chí.
- Một hook PostToolUse rút gọn kết quả tool, chỉ giữ trường cần cho việc soát.

## Đầu ra

`pipeline/enrichment/_review/<nguồn>-<ngày>.md`: đếm theo loại, mục nghi ngờ xếp trước, danh sách chưa soát. User quyết, rồi sửa ở `pipeline/enrichment/` và build như thường.

## Đo độ tin cậy

1. Chạy thử 20 câu, user soát tay cả 20 → so sánh.
2. Khi chạy cả nguồn: user đọc hết mục bị nghi, **cộng một mẫu ngẫu nhiên của mục agent cho là ổn**, chia theo trợ số từ. Mẫu này cho biết agent bỏ sót bao nhiêu.
3. Không dùng điểm tự tin do model tự khai làm căn cứ duyệt khi chưa so với kết quả user chấm.

## Xong khi

- Xong nguồn ở D3; có số liệu bắt đúng, báo nhầm, bỏ sót, chi phí, ghi vào file này.
- User quyết có làm tiếp các nguồn khác không, dựa trên số liệu đó.

## Phân vai

- **User tự làm:** viết vòng lặp ở bước 1; viết prompt cho một agent con; soát tay 20 câu; quyết định mọi mục mâu thuẫn.
- **Claude làm:** review vòng lặp, viết phần điều phối, lưu trạng thái, hook PostToolUse, báo cáo.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Báo cáo thiếu một mảng dữ liệu, các agent con đều chạy đúng. Lỗi ở đâu?
- Vì sao trả danh sách rỗng khi quá thời gian chờ là sai?
