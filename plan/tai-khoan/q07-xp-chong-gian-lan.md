# Q7: XP, điểm game, chống gian lận

Phần chung: [README.md](README.md). Phụ thuộc: [Q6](q06-kiem-tra-bai.md), và user quyết làm sau khi xem số liệu (D17, [Q5](q05-mo-cho-nguoi-dung.md)).

## Cách tính XP

| Việc | XP | Giới hạn |
|---|---:|---|
| Trả lời đúng một câu quiz | 1 | Mỗi câu 1 lần mỗi ngày |
| Trả lời đúng một câu trong game (D11) | 1 | Như trên, chung danh sách với quiz |
| Mỗi sao mới ở một màn game | 10 | Mỗi màn tối đa 3 sao |
| Đạt bài | 50 | Một lần mỗi bài, ở lần đạt đầu có kiểm chứng |
| Vững | 30 | Một lần mỗi bài, sau lần đạt có kiểm chứng ít nhất 3 ngày |

- Tối đa **300 XP/ngày**. Vượt thì vẫn lưu trạng thái và sao, chỉ không cộng XP.
- Câu trong bài kiểm tra không cộng 1 XP riêng.
- **Vì sao có D11:** không có nó, người chơi game đã đủ sao sẽ không bao giờ đủ 20 XP để tính một ngày học.
- **Ngày và tuần (D13):** theo giờ Việt Nam. Người ở Nhật sang ngày mới lúc 2 giờ sáng giờ Nhật.
- **Đã đạt khi mất mạng hoặc chưa đăng nhập:** bài giữ trạng thái nhưng chưa có XP. Làm lại khi có mạng và đạt thì vẫn được 50 XP. BE dựa vào `lesson_progress` (chỉ kết quả đã kiểm chứng), không dựa vào `jp:lessons`.
- **Ngày học:** ngày có từ 20 XP, hoặc ngày có học flashcard, luyện viết, luyện dịch đủ mức (D16). Chuỗi ngày học đứt nếu bỏ một ngày.

## Ngày học không qua quiz (D16)

- Mức khởi điểm, user duyệt khi làm: 20 thẻ flashcard, hoặc 10 chữ luyện viết, hoặc 3 câu luyện dịch trong một ngày.
- Đủ mức → web gọi `POST /v1/study-day` một lần, BE đặt `daily_stats.studied = 1`. Không có XP.
- BE không kiểm chứng được, nên giả rất dễ. Chấp nhận: tối đa một ngày học mỗi ngày, bằng số ngày thì xếp theo XP, còn lại dùng quyền ẩn.

## Lượt chơi

1. Bắt đầu quiz, kiểm tra hoặc game → `POST /v1/rounds` nhận **vé** có chữ ký: người dùng, loại, bài hoặc màn, giờ bắt đầu.
2. Kết thúc → `POST /v1/rounds/finish` gửi vé và kết quả.
3. BE kiểm tra, ghi mã vé vào `rounds` (trùng → từ chối), cộng XP trong **một `batch()`**.

**Hai lượt nộp cùng lúc:** D1 không cho đọc, tính rồi ghi trong cùng một giao dịch; [`batch()`](https://developers.cloudflare.com/d1/worker-api/d1-database/) chỉ chạy các câu SQL đã soạn sẵn. Vì vậy:
- Đọc `daily_stats` kèm `ver`, tính XP mới, rồi ghi với điều kiện `ver` chưa đổi. Đã đổi → đọc lại, kiểm tra lại từ đầu, thử tối đa 3 lần.
- `ver` lệch **không làm `batch()` lỗi**, câu lệnh chỉ không ghi dòng nào. Vì vậy câu đầu tiên ghi vé vào `rounds` với điều kiện `ver` khớp; mọi câu sau chỉ chạy khi vé đó đã có trong `rounds`. Nếu không, vé bị ghi mà XP thì không, và lần thử lại bị coi là nộp trùng. Vé trùng thật thì vi phạm khóa chính, cả `batch()` bị hủy.
- Trần 300 đặt cả trong SQL (`MIN(300, …)`) để không bao giờ vượt.
- `weekly_stats.xp` tính lại từ tổng `daily_stats` của tuần trong cùng `batch()`, không cộng dồn riêng, nên hai bảng không lệch nhau.

Vé không cần ghi database lúc phát, nên bỏ dở không tốn dòng ghi. Không xin được vé (mất mạng) → vẫn chơi bình thường, lượt đó không có XP.

## BE kiểm tra

| Kiểm tra | Cách |
|---|---|
| Vé | Đúng chữ ký, đúng người, chưa dùng, chưa quá 2 giờ |
| Thời gian | Không nhanh hơn mức tối thiểu của từng loại (khởi điểm: 1,5 giây mỗi câu quiz; game đo khi làm) |
| Điểm | Không vượt điểm tối đa của màn, tính từ hằng số luật chơi |
| Sao | Khớp với số câu đúng, số mạng theo luật game |
| Lượt chồng nhau | Giờ bắt đầu của vé không sớm hơn lần nộp trước của người đó, để không xin nhiều vé rồi nộp cùng loạt |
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

- Test: vé giả, vé dùng hai lần cùng lúc, hai vé chồng giờ nộp cùng lúc (chỉ một vé được tính, không vượt trần, vé kia không bị ghi nửa chừng), xin nhiều vé rồi nộp loạt, đạt khi mất mạng rồi đạt lại, vé của người khác, quá nhanh, điểm quá cao, trần 300, qua nửa đêm, qua thứ Hai, chuỗi ngày đứt.
- Hai tab cùng làm quiz: lượt nộp sau bị từ chối tính XP nhưng tiến độ trên máy vẫn giữ.
- Chơi thật từng game ở tốc độ nhanh nhất mà không bị từ chối nhầm.
- e2e: phím bị chặn trong game, không bị chặn ở trang bài.
