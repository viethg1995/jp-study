# Q6: Kiểm tra bài và trạng thái đạt

Phần chung: [README.md](README.md). Phụ thuộc: [Q4](q04-dong-bo.md).

## Trạng thái

| Trạng thái | Điều kiện |
|---|---|
| Chưa học | Mặc định |
| Đang học | Xem ít nhất nửa số thẻ ở chế độ Từng thẻ, hoặc trả lời 10 câu của bài |
| **Đạt** | Kiểm tra bài đúng từ 80% |
| Vững | Đạt lại sau ít nhất 3 ngày kể từ lần đạt đầu |

Trạng thái không bao giờ tụt. Mở trang bài không tính là đã học.

## Bài nào được tính

- **Từ vựng:** Minna bài 1–50, N3 bài 1–14.
- **Kanji (D12):** mỗi bài ở cả hai cách xếp, "Giáo trình Kanji" và "Bài từ vựng". Không chỉ lấy giáo trình, vì 499/1.085 chữ không có trong đó. Chữ có ở cả hai được tính XP hai lần; chấp nhận, vì đã có trần 300 XP/ngày.
- Ngữ pháp: thêm khi có dữ liệu.

## Bài kiểm tra

- 20 câu; bài có ít câu hơn thì lấy hết. Số câu cần đúng = làm tròn lên 80%.
- Từ vựng: Đọc, Nghĩa, Từ, Nghe, chia đều. Kanji: Hán-Việt, Nghĩa, Chữ, Cách đọc, chia đều.
- Dùng lại deck và bộ sinh lựa chọn của quiz, không thêm dữ liệu.
- **Không báo đúng sai từng câu.** Bộ chạy quiz hiện chấm và hiện đáp án ngay sau mỗi câu, nên đây là chế độ làm bài mới trong `runner.ts`, không phải một tùy chọn có sẵn. Cuối bài hiện điểm và các câu sai kèm giải thích.
- Có nút "Không nghe được" → đổi các câu nghe còn lại sang loại khác.
- Thoát giữa chừng → không tính. Không cho quay lại câu trước.
- Trượt → "Ôn câu sai" và "Làm lại". Không giới hạn số lần, không khóa bài sau.
- Câu sai ghi vào `jp:quiz:wrong` như quiz.

## Hiển thị

- Trang bài: nhãn trạng thái và nút "Kiểm tra bài".
- Danh sách bài theo cấp: dấu trạng thái từng bài, dòng "Đạt 12/25 bài".
- Trạng thái có cả chữ hoặc hình, không chỉ dựa vào màu. Màu theo hệ thống thiết kế: đỏ chỉ dành cho lỗi.

## Lưu

- Trên máy: `jp:lessons`, để người chưa đăng nhập cũng dùng được.
- Đã đăng nhập: `jp:lessons` đồng bộ như mọi key khác (Q4), tăng `schema`. Q6 không cần API mới.
- Trạng thái hiện trên trang luôn lấy từ `jp:lessons`. Kết quả làm khi chưa đăng nhập hoặc mất mạng vẫn được nhận trạng thái, **không có XP**; làm lại khi có mạng thì được XP (Q7).
- Luật gộp: trạng thái cao hơn thắng, điểm cao hơn thắng, ngày đạt sớm hơn thắng.

## Xong khi

- Unit test trên **mọi bài thật**: đủ câu, không trùng câu, chia đều loại, bài ít nhất vẫn chạy (từ vựng: 9 từ; Kanji: 5 chữ theo giáo trình N5, 3 chữ theo bài từ vựng).
- Test chuyển trạng thái: 79%, 80%, đạt lại sau 2 ngày và sau 3 ngày.
- e2e: đạt, trượt, thoát giữa chừng, không nghe được, 375px.
