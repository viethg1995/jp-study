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
| Tiến độ thay đổi | Gửi sau 30 giây không có thay đổi mới, hai lần gửi cách nhau ít nhất 60 giây |
| Rời trang | Gửi nốt nếu lần gửi trước đã quá 60 giây; chưa thì giữ cờ, trang kế tiếp gửi |
| Mất mạng | Giữ trên máy, gửi khi có mạng lại |

Site có nhiều trang, mỗi lần bấm link là một lần rời trang, nên không gửi ở mọi lần. Đóng hẳn trang trong lúc chờ thì thay đổi vẫn nằm trên máy, gửi ở lần mở sau.

Gửi lúc rời trang dùng `fetch` với `keepalive`, [giới hạn 64 KB](https://blog.huli.tw/2025/01/06/en/navigator-sendbeacon-64kib-and-source-code/). Yêu cầu có kèm token nên cần hỏi quyền CORS trước, một số trình duyệt có thể chặn khi đang rời trang: không mất dữ liệu (cờ vẫn còn), nhưng phải thử trên Safari và Firefox. Gói lớn hơn 60 KB → không gửi lúc rời trang, giữ cờ như trên.

## Hai máy cùng đổi

`jp:sync` lưu `rev` lần đồng bộ cuối, cờ "có thay đổi chưa gửi" và `writeId` của lần gửi gần nhất.

| Máy này | BE | Kết quả |
|---|---|---|
| Không đổi | Mới hơn | Lấy bản của BE |
| Có đổi | Không mới hơn | Gửi bản của máy |
| Có đổi | Mới hơn | Gộp theo luật từng key của `backup.ts`, rồi gửi |

BE chỉ nhận khi `rev` gửi lên khớp; lệch → trả 409, máy tải về, gộp, gửi lại. Hai dòng đầu không gộp, để câu sai đã nhớ và cặp từ đã bỏ dấu không quay lại. Dòng thứ ba vẫn có thể làm chúng quay lại; chấp nhận.

**Không tự xung đột với chính mình:** gửi lúc rời trang thì BE đã ghi nhưng trang đã đóng, không nhận được `rev` mới; mất mạng ngay sau khi BE ghi cũng vậy. Nếu không xử lý, trang sau tưởng máy khác vừa đổi rồi đem gộp, làm câu sai đã nhớ quay lại dù người học chỉ dùng một máy. Vì vậy:
- Mỗi lần gửi có `writeId` ngẫu nhiên, ghi vào `jp:sync` **trước** khi gửi. BE lưu `writeId` của lần ghi cuối và trả về cùng `rev`.
- `rev` của BE mới hơn nhưng `writeId` trùng → đó là lần gửi của chính máy này: nhận `rev` mới, không gộp, rồi gửi tiếp nếu còn thay đổi.

`planImport` hiện luôn gộp, nên dòng đầu cần **hàm thay thế mới**: ghi bản của BE và xóa key đồng bộ mà BE không có. Vẫn dùng `applyWrites` để ghi hết hoặc không ghi gì.

## Trang bản cũ còn mở

`parseBackup` bỏ mọi key nó không biết. Nếu không chặn, một tab chạy bản web cũ sẽ gửi lên gói thiếu key mới (ví dụ `jp:lessons`) và xóa mất dữ liệu đó.

- Mỗi gói kèm số `schema`, tăng mỗi khi thêm key đồng bộ hoặc đổi dạng dữ liệu. BE lưu số này cạnh gói.
- BE nhận gói có `schema` thấp hơn bản đang lưu → trả lỗi `client_outdated`, không ghi.
- Web tải về gói có `schema` cao hơn mình → không ghi vào máy, không gửi, hiện "Trang có bản mới, hãy tải lại".
- Test giữ danh sách key ứng với từng số `schema`: thêm key mà quên tăng số là fail.
- **Sau khi đã phát hành bản tăng `schema`, không quay lui về bản web trước đó.** Người đã đồng bộ bằng bản mới sẽ bị từ chối, và tải lại trang cũng không hết. Có lỗi thì sửa bằng bản mới hơn.

## Trang và tab đang mở

Cả ba bộ điều khiển game đọc tiến độ một lần lúc mở, rồi ghi lại cả khối. Vì vậy:

- Đang trong lượt game, quiz hay kiểm tra → hoãn áp dữ liệu tải về tới khi xong lượt.
- Game đọc lại và gộp với bản trong máy trước mỗi lần ghi, thay vì ghi đè bằng bản trong bộ nhớ.
- Sau khi áp dữ liệu mới, trang đang hiện tiến độ được báo để đọc lại.
- Đăng xuất hoặc đổi tài khoản → báo mọi tab. Tab khác bỏ tiến độ trong bộ nhớ và tải lại trang, không ghi tiến độ cũ trở lại.

## Bản dự phòng

`user_state` giữ thêm `prev_data`, chỉ thay khi bản dự phòng đã cũ hơn 24 giờ. Lấy lại cho một người: `npm run admin -- restore-state <tên đăng nhập>`; lệnh này phải tăng `rev`, nếu không máy của người đó không tải bản khôi phục về. Cần vì khôi phục của D1 áp dụng cho cả database, không cứu riêng một người được.

## Đăng nhập lần đầu trên một máy

- Máy chưa có tiến độ → tải về.
- Máy có tiến độ chưa thuộc tài khoản nào → hỏi "Gộp tiến độ trên máy này vào tài khoản?" · **[Gộp]** · [Bỏ qua]. Phải hỏi vì máy có thể dùng chung. "Bỏ qua" sẽ thay tiến độ trên máy bằng của tài khoản, nên hiện rõ sẽ mất gì.
- Tiến độ trên máy thuộc tài khoản khác (token cũ hết hạn) → không gộp. Còn thay đổi chưa gửi thì cảnh báo trước khi thay.

## Đăng xuất (D14)

Gửi nốt thay đổi → xóa tiến độ trên máy, giữ giao diện và cỡ chữ. Gửi không được → cảnh báo, cho chọn ở lại hoặc vẫn đăng xuất.

## Key nào đồng bộ

Như bảng `BACKUP` ở `backup.ts`, thêm `jp:lessons` (Q6). Không đồng bộ: `jp:auth`, `jp:sync`, `jp:known`, `jp:theme`, `jp:font-scale` (hai key cuối tùy từng máy). Test bắt buộc mọi key trong `KEYS` phải khai là có hoặc không.

## API

`GET /v1/sync` → `{ rev, writeId, schema, data }`; `PUT /v1/sync` `{ baseRev, writeId, schema, data }` → `{ rev }`, 409 khi `rev` lệch, `client_outdated` khi bản web cũ.

## Xong khi

- Test: ba dòng bảng trên, 409, mất mạng giữa chừng, dữ liệu hỏng từ BE không ghi đè máy, bộ nhớ đầy, bản web cũ không xóa được key mới, lấy lại bản dự phòng.
- e2e với hai trình duyệt: học ở A, mở B thấy; cả hai cùng học khi mất mạng rồi gộp đúng.
- Hai tab cùng mở không gửi vòng lặp.
- Một máy, gửi lúc rời trang mà không nhận trả lời: trang sau không gộp với chính nó, câu đã nhớ không quay lại.
- Tab game đang mở: đồng bộ rồi chơi tiếp không mất sao của máy khác; đăng xuất ở tab này thì tab kia không ghi lại tiến độ cũ.
- BE tắt: mọi trang học vẫn chạy, không lỗi console.

## Kết quả (2026-12-31)

Code xong, chưa deploy. BE: `api/src/sync.ts`, `migrations/0002_user_state.sql`, lệnh `restore-state`. FE: `web/src/lib/sync/` (`data.ts` luật từng key, `code.ts` nén, `engine.ts` máy trạng thái, `client.ts` hẹn giờ và nối với trang, `dialog.ts`), `web/src/lib/progress-event.ts`, `web/src/lib/game/common/progress-store.ts`.

- Test BE 57/57, unit test web 698/698, e2e tài khoản và đồng bộ 54/54 (chạy lặp hai lần đều qua).

Khác so với phần trên:
- **Không dùng cờ "có thay đổi chưa gửi".** Máy so dấu vân tay của tiến độ hiện tại với lần đồng bộ cuối (`hash`). Cờ bị sót khi tab bản cũ ghi thẳng vào máy.
- **`pending` nhớ 5 lần gửi gần nhất**, không chỉ một `writeId`: lần gửi cũ có thể tới BE sau lần gửi mới.
- **Không hoãn áp dữ liệu khi đang trong lượt chơi.** Mọi chỗ ghi đều đọc lại bản mới nhất trước khi ghi, nên áp giữa lượt không làm mất gì; màn hình chỉ vẽ lại khi xong lượt.
- **Gửi lúc rời trang không nén** (`1j.`), vì nén là việc phải chờ. Quá 60.000 ký tự thì để trang sau gửi.
- BE có `rev` thấp hơn máy (vừa khôi phục cả database) → gộp, không thay.
- `GET /v1/sync?have=<rev>`: máy đã có đúng bản này thì BE không gửi lại dữ liệu.
- Hộp hỏi gộp có thêm lựa chọn Esc = để sau, trang mở sau hỏi lại.
- Chỉ có bài mở gần nhất hoặc cài đặt thì không hỏi, vì ai vào trang cũng có.
- Xóa tài khoản: tiến độ ở lại máy và không còn thuộc tài khoản nào.

Khi thêm key học tập mới (Q6: `jp:lessons`): khai ở `SYNCED`, tăng `SYNC_SCHEMA`, thêm dòng vào danh sách key trong `data.test.ts`.

Chưa kiểm được:
- [ ] Gửi lúc rời trang trên Safari và Firefox. Không gửi được thì trang sau gửi, không mất dữ liệu.
- [ ] Hai máy thật qua mạng thật (Q5).
