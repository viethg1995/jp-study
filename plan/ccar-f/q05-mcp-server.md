# Q5: MCP server chỉ đọc cho `data/`

Phần chung: [README.md](README.md). Mục đề thi: 2.1–2.4 (Exam Guide tr. 9–11; câu mẫu 2). Quyết định liên quan: D2.

## Vì sao cần

Tra từ bằng Grep trong các file JSON lớn tốn token và dễ lấy nhầm mục trùng kana. Q6 cũng cần cách tra dữ liệu có kiểm soát.

Server chạy trên máy dev qua stdio, **chỉ đọc `data/`**, không có tool ghi.

## Tool

| Tool | Đầu vào | Trả về |
|---|---|---|
| `search_vocab` | Chữ, kana hoặc nghĩa; lọc bài, cấp | Danh sách gọn: ID, chữ, kana, nghĩa, bài |
| `get_vocab_entry` | ID chính xác (`mn-01-003`, `n3-001`) | Đủ một mục, kèm câu ví dụ |
| `get_kanji` | Một chữ | Âm, nghĩa, bộ thủ, ID từ chứa chữ |
| `list_pending_reviews` | Nguồn (`counters`, `connectives`…), trang | Mục còn `ai-draft` / `auto` |

- `search_vocab` và `get_vocab_entry` cố ý gần nhau. Mô tả phải nói rõ: chưa biết ID thì dùng cái nào, đã có ID thì dùng cái nào, kèm ví dụ đầu vào và trường hợp biên.
- Kết quả có giới hạn số mục và báo còn bao nhiêu, không cắt lặng lẽ.
- **Resource:** danh mục nguồn dữ liệu (tên, số mục, số chờ duyệt), để agent biết có gì mà không phải dò.

## Lỗi

Trả `isError` kèm:

| Trường | Ví dụ |
|---|---|
| `errorCategory` | `validation` (ID sai dạng), `not_found` (ID đúng dạng, không tồn tại), `transient` (đang build, file đọc dở) |
| `isRetryable` | Chỉ `transient` là `true` |
| `message` | "ID `mn-1-3` sai dạng, cần `mn-01-003`" |

**Tìm không ra không phải lỗi:** `search_vocab` trả danh sách rỗng, thành công.

## Cấu hình

`.mcp.json` ở gốc repo:

```json
{
  "mcpServers": {
    "jp-data": {
      "command": "${JP_PYTHON:-python}",
      "args": ["-m", "jp_mcp"]
    }
  }
}
```

- `JP_PYTHON` vì venv khác nhau giữa Windows (`pipeline/.venv`) và WSL.
- Khối trên suy ra từ ví dụ plugin; tài liệu không có ví dụ stdio cho phạm vi dự án. Chạy `claude mcp list` để xác nhận trước khi commit.
- Phiên tương tác hỏi trước khi dùng server của dự án. `claude -p` và Agent SDK nạp luôn, không hỏi: tính tới điều này ở Q3.

### Phạm vi cấu hình

| Phạm vi | File | Ai dùng |
|---|---|---|
| `project` | `.mcp.json` ở gốc repo, commit | Mọi người mở repo |
| `user` | `~/.claude.json` | Mình, ở mọi dự án |
| `local` (mặc định của `claude mcp add`) | `~/.claude.json`, trong mục của dự án này | Mình, chỉ ở dự án này |

- `jp-data` dùng phạm vi `project`. Server cá nhân hoặc đang thử thì để ở `user` / `local`.
- Token không ghi thẳng vào `.mcp.json`; dùng `${TÊN_BIẾN}` và đặt giá trị ở biến môi trường.
- Bài thử: thêm `jp-data` ở phạm vi `local`, xem bằng `claude mcp list`, xóa đi, rồi mới tạo `.mcp.json`.

Code đặt ở `pipeline/jp_mcp/`, dùng lại model trong `schemas.py` và đường dẫn trong `paths.py`. Thêm `jp_mcp*` vào `packages.find` của `pyproject.toml`; thư viện MCP để ở nhóm phụ thuộc tùy chọn.

## Kiểm thử

- Unit test từng tool: đúng, rỗng, sai ID, có nhiều kết quả trùng kana.
- 10–15 câu hỏi mơ hồ ("はし nghĩa là gì", "mở mn-05-010"), ghi lại Claude chọn tool nào. Chọn sai thì sửa **mô tả tool** trước, chưa thêm lớp định tuyến.

## Xong khi

- Bảng chọn tool đúng / sai trước và sau khi sửa mô tả, ghi vào file này.
- `pytest` pass; CLAUDE.md có dòng hướng dẫn dùng server.

## Phân vai

- **User tự làm:** viết mô tả 4 tool và chạy bảng câu hỏi mơ hồ; làm bài thử phạm vi cấu hình.
- **Claude làm:** viết code server, lỗi có cấu trúc, unit test; review mô tả tool.

## Tự kiểm tra kiến thức

Ghi câu trả lời vào [kien-thuc.md](kien-thuc.md).

- Khi nào dùng resource, khi nào dùng tool?
- `.mcp.json` khác `~/.claude.json` ở điểm nào? Token để ở đâu?
