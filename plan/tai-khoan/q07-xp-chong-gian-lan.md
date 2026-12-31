# Q7: XP, điểm game, chống gian lận

Phần chung: [README.md](README.md). Phụ thuộc: [Q6](q06-kiem-tra-bai.md).

## Cách tính XP

| Việc | XP | Giới hạn |
|---|---:|---|
| Trả lời đúng một câu quiz | 1 | Mỗi câu 1 lần mỗi ngày |
| Trả lời đúng một câu trong game (D11) | 1 | Như trên, chung danh sách với quiz |
| Mỗi sao mới ở một màn game | 10 | Mỗi màn tối đa 3 sao |
| Đạt bài | 50 | Một lần mỗi bài |
| Vững | 30 | Một lần mỗi bài |

- Tối đa **300 XP/ngày**. Vượt thì vẫn lưu trạng thái và sao, chỉ không cộng XP.
- Câu trong bài kiểm tra không cộng 1 XP riêng.
- **Vì sao có D11:** không có nó, người chơi game đã đủ sao sẽ không bao giờ đủ 20 XP để tính một ngày học.
- **Ngày và tuần (D13):** theo giờ Việt Nam. Người ở Nhật sang ngày mới lúc 2 giờ sáng giờ Nhật.
- **Ngày học:** ngày có từ 20 XP. Chuỗi ngày học đứt nếu bỏ một ngày.

## Lượt chơi

1. Bắt đầu quiz, kiểm tra hoặc game → `POST /v1/rounds` nhận **vé** có chữ ký: người dùng, loại, bài hoặc màn, giờ bắt đầu.
2. Kết thúc → `POST /v1/rounds/finish` gửi vé và kết quả.
3. BE kiểm tra, ghi mã vé vào `rounds` (trùng → từ chối), cộng XP trong **một giao dịch**.

Vé không cần ghi database lúc phát, nên bỏ dở không tốn dòng ghi. Không xin được vé (mất mạng) → vẫn chơi bình thường, lượt đó không có XP.

## BE kiểm tra

| Kiểm tra | Cách |
|---|---|
| Vé | Đúng chữ ký, đúng người, chưa dùng, chưa quá 2 giờ |
| Thời gian | Không nhanh hơn mức tối thiểu của từng loại (khởi điểm: 1,5 giây mỗi câu quiz; game đo khi làm) |
| Điểm | Không vượt điểm tối đa của màn, tính từ hằng số luật chơi |
| Sao | Khớp với số câu đúng, số mạng theo luật game |
| ID câu | Đúng dạng, không lặp, không nhiều hơn số câu của lượt |

Hằng số luật chơi nằm ở web. Test đọc từ web để bảng giới hạn của BE không lệch khi đổi luật.

Bị từ chối → không báo lý do chi tiết, chỉ "Lượt này không được tính điểm". Tiến độ trên máy vẫn giữ.

**Giới hạn:** BE không giữ đáp án, nên người biết lập trình vẫn giả được một lượt trông hợp lý. Trần 300 XP/ngày làm việc đó ít có lợi; phần còn lại xử lý bằng quyền ẩn. Vì vậy không trao thưởng có giá trị theo bảng xếp hạng.

## Cản dev tools

- Chỉ ở trang game và lúc đang làm "Kiểm tra bài": chặn F12, `Ctrl+Shift+I/J/C`, `Ctrl+U`, `Cmd+Option+I/J/C`, chuột phải (trừ ô nhập chữ).
- Bấm phải → dòng nhắc nhẹ, không phạt, không mất lượt.
- **Không làm:** bẫy `debugger`, đoán theo kích thước cửa sổ, xóa trang khi nghi ngờ. Các cách này hay nhận nhầm người dùng bình thường.
- Tắt khi chạy trên máy phát triển.
- Trang học không chặn, vì người học cần bôi đen và tra từ.
- Lớp này chỉ để cản người tò mò: menu trình duyệt vẫn mở được dev tools.

## Điểm từng game

`game_progress` lưu sao và điểm cao nhất từng màn. Không cộng điểm giữa các game, vì Phi thuyền tính điểm còn Cửa hàng tính xu. Xếp hạng trong một game: tổng sao, rồi tổng điểm.

## Xong khi

- Test: vé giả, vé dùng hai lần cùng lúc, vé của người khác, quá nhanh, điểm quá cao, trần 300, qua nửa đêm, qua thứ Hai, chuỗi ngày đứt.
- Chơi thật từng game ở tốc độ nhanh nhất mà không bị từ chối nhầm.
- e2e: phím bị chặn trong game, không bị chặn ở trang bài.
