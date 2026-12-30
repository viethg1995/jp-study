# Q2: Trang `/sao-luu/`

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-loi-sao-luu.md), D2.

## Màn hình

```
Sao lưu tiến độ học
Tiến độ lưu trên trình duyệt này, không gửi lên máy chủ.

┌ Tiến độ trên máy này ───────────────┐
│ 42 câu hay sai · 36 sao game          │
│ 12 cặp từ đã nhớ · đang học Bài 12     │
│ [Tải file]  [Sao chép mã]              │
└────────────────────────────────────────┘
┌ Nhập tiến độ ───────────────────────┐
│ [Chọn file]  hoặc dán mã: [________]   │
│ → Bản sao lưu ngày 05/01/2027: …       │
│   Gộp vào tiến độ hiện có, không xóa gì │
│   [Nhập]  [Hủy]                         │
└────────────────────────────────────────┘
```

## Hành vi

- Chưa có tiến độ → khối xuất ghi "Chưa có tiến độ trên máy này", ẩn hai nút.
- Tên file: `lu-jp-tien-do-2027-01-05.json`.
- "Sao chép mã" dùng Clipboard API; bị chặn → hiện ô chữ chọn sẵn để tự sao chép.
- Chọn file hoặc dán mã → **chỉ xem trước**. Bấm "Nhập" mới ghi.
- Xong: báo đã nhập gì, kèm link về trang chủ. Giao diện, cỡ chữ mới có hiệu lực sau khi tải lại trang.
- Storage bị chặn (`storageAvailable()` false) → giải thích, ẩn các nút.

| Lỗi | Câu báo |
|---|---|
| `empty` | Chưa có mã hoặc file để nhập. |
| `not-json`, `not-ours` | Đây không phải bản sao lưu của Lu-JP, hoặc mã bị thiếu. Hãy sao chép lại toàn bộ mã. |
| `newer` | Bản sao lưu được tạo từ phiên bản mới hơn. Hãy tải lại trang rồi thử lại. |
| `too-big` | File quá lớn, không phải bản sao lưu của Lu-JP. |
| Ghi lỗi | Không lưu được vì trình duyệt hết chỗ hoặc chặn lưu. Tiến độ cũ vẫn giữ nguyên. |

## Kỹ thuật

- `pages/sao-luu.astro` + script; không cần Preact.
- Link: chân trang (`Base.astro`) và cạnh "Câu hay sai" ở trang chủ. Không thêm vào menu.
- Trang được index bình thường, có `description` riêng. Không gắn `noindex`: sitemap hiện liệt kê mọi trang, `check:seo` sẽ báo lỗi.
- Thông báo kết quả đặt trong vùng `role="status"`; lỗi dùng `role="alert"`.

## Xong khi

375px với cỡ chữ Đại không tràn ngang; dùng được bằng bàn phím; đọc rõ ở chế độ tối; `npm run build` pass.
