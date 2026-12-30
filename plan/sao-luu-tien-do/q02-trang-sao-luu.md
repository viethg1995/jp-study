# Q2: Trang `/backup/`

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-loi-sao-luu.md).

## Màn hình

```
Sao lưu tiến độ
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
- Tên file: `lu-jp-backup-2027-01-05.json`.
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

- `pages/backup.astro` + script; không cần Preact.
- Link: chân trang (`Base.astro`) và cạnh "Câu hay sai" ở trang chủ. Không thêm vào menu.
- Trang được index bình thường, có `description` riêng. Không gắn `noindex`: sitemap hiện liệt kê mọi trang, `check:seo` sẽ báo lỗi.
- Thông báo kết quả đặt trong vùng `role="status"`; lỗi dùng `role="alert"`.

## Xong khi

375px với cỡ chữ Đại không tràn ngang; dùng được bằng bàn phím; đọc rõ ở chế độ tối; `npm run build` pass.

## Sai khác so với spec

- Nút "Xem bản sao lưu" dưới ô dán mã: dán xong phải bấm, không tự đọc khi đang gõ. Chọn file thì xem trước ngay.
- Đang xem trước thì ẩn phần chọn file / dán mã, chỉ còn "Nhập" và "Hủy".
- Thêm trạng thái: bản sao lưu không có tiến độ; chỉ có cài đặt; máy này đã có đủ (không có gì thay đổi).
- `not-json` và `not-ours` có câu báo riêng: mã bị thiếu khác với nhầm file.
- Mã được tạo sẵn khi mở trang, vì Safari chỉ cho ghi clipboard ngay trong cú bấm. Tạo lại khi tab khác ghi tiến độ hoặc quay lại bằng nút Back.
- Link ở trang chủ nằm trong khối "Ôn câu hay sai", nên chỉ hiện khi có câu sai. Chân trang luôn có link.
- e2e viết luôn ở `e2e/backup.spec.ts`, gồm cả bộ nhớ đầy giữa chừng. Q4 còn lại: chuyển giữa hai domain, máy thật, chính sách, `web.md`.
