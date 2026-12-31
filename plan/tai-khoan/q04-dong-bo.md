# Q4: Đồng bộ tiến độ

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-dang-ky-dang-nhap.md).

## Nguyên tắc

- Web vẫn đọc và ghi `localStorage` như hiện nay. Đồng bộ chạy nền, không làm chậm trang học.
- BE lưu cả gói tiến độ dưới dạng đã nén (`1g.…`, từ `backup-code.ts`), không đọc bên trong. Tiết kiệm dung lượng và CPU. Gói lớn nhất ước tính 15,5 KB; giới hạn 100 KB.
- Dữ liệu tải về đi qua kiểm tra của `parseBackup` trước khi ghi vào máy.

## Khi nào đồng bộ

| Lúc | Làm gì |
|---|---|
| Mở trang, đã đăng nhập | Hỏi `rev` mới nhất, tối đa 1 lần mỗi 5 phút |
| Tiến độ thay đổi | Gửi sau 10 giây không có thay đổi mới |
| Rời trang | Gửi nốt nếu còn thay đổi chưa gửi |
| Mất mạng | Giữ trên máy, gửi khi có mạng lại |

## Hai máy cùng đổi

`jp:sync` lưu `rev` lần đồng bộ cuối và cờ "có thay đổi chưa gửi".

| Máy này | BE | Kết quả |
|---|---|---|
| Không đổi | Mới hơn | Lấy bản của BE |
| Có đổi | Không mới hơn | Gửi bản của máy |
| Có đổi | Mới hơn | Gộp theo luật từng key của `backup.ts`, rồi gửi |

BE chỉ nhận khi `rev` gửi lên khớp; lệch → trả 409, máy tải về, gộp, gửi lại. Hai dòng đầu không gộp, để câu sai đã nhớ và cặp từ đã bỏ dấu không quay lại. Dòng thứ ba vẫn có thể làm chúng quay lại; chấp nhận.

## Đăng nhập lần đầu trên một máy

- Máy chưa có tiến độ → tải về.
- Máy có tiến độ chưa thuộc tài khoản nào → hỏi "Gộp tiến độ trên máy này vào tài khoản?" · **[Gộp]** · [Bỏ qua]. Phải hỏi vì máy có thể dùng chung. "Bỏ qua" sẽ thay tiến độ trên máy bằng của tài khoản, nên hiện rõ sẽ mất gì.
- Tiến độ trên máy thuộc tài khoản khác (token cũ hết hạn) → không gộp. Còn thay đổi chưa gửi thì cảnh báo trước khi thay.

## Đăng xuất (D14)

Gửi nốt thay đổi → xóa tiến độ trên máy, giữ giao diện và cỡ chữ. Gửi không được → cảnh báo, cho chọn ở lại hoặc vẫn đăng xuất.

## Key nào đồng bộ

Như bảng `BACKUP` ở `backup.ts`, thêm `jp:lessons` (Q6). Không đồng bộ: `jp:auth`, `jp:sync`, `jp:known`, `jp:theme`, `jp:font-scale` (hai key cuối tùy từng máy). Test bắt buộc mọi key trong `KEYS` phải khai là có hoặc không.

## API

`GET /v1/sync` → `{ rev, data }`; `PUT /v1/sync` `{ baseRev, data }` → `{ rev }` hoặc 409.

## Xong khi

- Test: ba dòng bảng trên, 409, mất mạng giữa chừng, dữ liệu hỏng từ BE không ghi đè máy, bộ nhớ đầy.
- e2e với hai trình duyệt: học ở A, mở B thấy; cả hai cùng học khi mất mạng rồi gộp đúng.
- Hai tab cùng mở không gửi vòng lặp.
- BE tắt: mọi trang học vẫn chạy, không lỗi console.
