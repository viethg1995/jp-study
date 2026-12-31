# Q8: Bảng xếp hạng và trang chủ mới

Phần chung: [README.md](README.md). Phụ thuộc: [Q7](q07-xp-chong-gian-lan.md). Chốt PR #40 (đa ngôn ngữ) trước, vì cùng sửa trang chủ.

## Trang chủ

Thứ tự từ trên xuống:

1. Banner, tiêu đề và nút học như hiện nay.
2. **Khối của bạn** (đã đăng nhập): chuỗi ngày học, XP hôm nay, bài đang học, hạng tuần này. Chưa đăng nhập: một dòng mời tạo tài khoản.
3. **Hai bảng**, mỗi bảng 5 người, có link "Xem tất cả":

```
Chuyên cần (30 ngày)        Kinh nghiệm tuần này
1 🙂 Mai        28 ngày      1 🙂 Tuấn      1.240 XP
2 🙂 Hùng       26 ngày      2 🙂 Mai         980 XP
```

4. Câu chào, ôn câu hay sai, nội dung học như hiện nay.

Điện thoại: hai bảng xếp dọc. Nút học phải thấy được mà không cần cuộn.

## Trang `/leaderboard/`

- Tab: Chuyên cần, Kinh nghiệm tuần, từng game. Mỗi bảng 50 người.
- Dòng của mình được tô nền; ngoài top 100 thì ghi "Ngoài top 100".
- `noindex`, vì nội dung chỉ là danh sách tên.

## Luật xếp

| Bảng | Xếp theo | Bằng nhau thì |
|---|---|---|
| Chuyên cần | Số ngày học trong 30 ngày qua (gồm D16) | XP trong 30 ngày |
| Kinh nghiệm tuần | XP từ thứ Hai | Ai đạt trước (`reached_at`) |
| Từng game | Tổng sao | Tổng điểm |

- Chỉ người bật công khai và không bị ẩn. Dưới 5 người → ẩn bảng ở trang chủ.
- Người có thứ hạng nhưng chưa bật công khai thấy lời mời bật, chỉ mình họ thấy.

## Tính sẵn

- Kinh nghiệm tuần: cron 10 phút, đọc `weekly_stats` theo chỉ mục tới khi đủ 100 người công khai và không bị ẩn. Ít người bật công khai thì phải đọc cả tuần: 1.000 người là khoảng 2.000 dòng mỗi lần (kèm bảng `users`), 288.000 dòng/ngày, vẫn trong hạn mức.
- Chuyên cần và từng game: cron 1 giờ. Quét 30 ngày của 1.000 người học đều là khoảng 15.000 dòng; mỗi giờ một lần là 360.000 dòng/ngày. Nếu 10 phút một lần thì hơn 2 triệu, quá gần hạn mức 5 triệu.
- Kết quả ghi vào `leaderboard`. `GET /v1/leaderboard` đọc 1 dòng, cho trình duyệt lưu 5 phút (hàm `json()` của Q1 mặc định `no-store`, cần cho ghi đè).
- Cron cũng dọn `rounds` cũ hơn 1 ngày, `seen` của ngày đã qua, `daily_stats` cũ hơn 400 ngày.

## Kỹ thuật

- Trang chủ vẫn là HTML tĩnh; bảng tải sau khi trang hiện xong. Chừa sẵn chiều cao để trang không giật.
- BE lỗi → ẩn bảng, không báo lỗi.
- Bảng không trả về tên đăng nhập, tên thật hay id. Hạng của mình lấy bằng yêu cầu riêng có token.

## Xong khi

- Test: bằng điểm, người bị ẩn, người tắt công khai, dưới 5 người, tuần mới.
- `check:seo` pass; đo tốc độ trang chủ trước và sau.
- e2e: đăng nhập, chưa đăng nhập, BE lỗi, 375px, chế độ tối.
