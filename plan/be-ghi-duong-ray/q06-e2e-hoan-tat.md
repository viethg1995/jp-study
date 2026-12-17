# Q6 — e2e và hoàn tất

Phụ thuộc: Q4, Q5. Phần chung: [README.md](README.md).

## `e2e/rail.spec.ts` (desktop 1280px, mobile 375px)

- Chơi trọn màn `te` bằng bàn phím → vào ga, 3★, lưu `jp:game:rail`, mở màn kế.
- Chơi bằng chạm trên mobile.
- Đổi ý trước điểm chốt: lấy lựa chọn cuối.
- Chọn sai: mất 1 mạng, hiện đáp án + quy tắc, thời gian dừng tới khi bấm "Tiếp tục", câu quay lại sau.
- Không chọn: tính sai. Sai 5 lần: thua, 0★. Sai 4 câu mà vẫn vào ga: 1★.
- Tiêu điểm ở biển + Enter: chỉ chọn, không chốt luôn. Chạm biển trái rồi → và Enter: chốt biển giữa.
- Giữ Enter lúc trật ray: lời giải thích không tắt.
- Một ca bật 3D: có canvas, hoặc tự về 2D khi máy không có WebGL; chơi được.
- Ba chế độ; Phân nhóm không hiện với tính từ.
- Câu sai xuất hiện ở "Câu hay sai" của `/chia-the/quiz/`.
- URL mở đúng màn, kể cả màn đang khóa; URL lạ về mặc định; `man=te&bai=5` → bài 14.
- 375px và cỡ chữ Đại: 3 biển không tràn, không đè nhau, không cuộn ngang.
- Giảm chuyển động → cảnh 2D. Ẩn tab → tạm dừng.
- Không lỗi JS / console (fixture có sẵn).

Test không chờ thời gian thật: dùng `seed`, `3d=0` và `page.clock`, theo cách `ship.spec.ts` đang làm.

## Hoàn tất

- Chạy **toàn bộ** e2e, không chỉ các game.
- Build thử với `BASE_PATH=/jp-study/`, rồi build lại bản thường.
- Cập nhật `plan/STATUS.md` (dòng 12f), bảng task ở README, "Sai khác so với spec" của từng task.
- Commit / push / PR chỉ khi user yêu cầu.

## Sai khác so với spec

- Dùng `page.clock.pauseAt` sau khi trang tải xong, thay vì chỉ `clock.install` như `ship.spec.ts`: `install` vẫn để đồng hồ chạy theo giờ thật nên kết quả phụ thuộc tốc độ máy.
- Test thay `requestAnimationFrame` bằng bước 96 ms: vẽ đủ 60 khung/giây với đồng hồ giả làm một ca mất tới 96 giây. Ca 3D chạy đồng hồ thật, chỉ trả lời một ngã rẽ.
- Đáp án tra lại từ bảng chia theo đề + thể đang hỏi, không đọc từ trạng thái game.
- Thêm ca: nút Back về thiết lập và không tính kết quả; lối vào từ `/chia-the/`, quiz, `/luyen-tap/`, trang từng thể.
- Không tự động hóa được: độ to của âm thanh, cảm giác tốc độ tàu, chạy trên điện thoại thật.

Kết quả 2026-12-17: 609 unit test đạt; e2e desktop 269 đạt, 1 lỗi, 13 bỏ qua; mobile 272 đạt, 11 bỏ qua; `BASE_PATH=/jp-study/` (rail, home, sidebar) 50 đạt, 4 bỏ qua.

Ca lỗi là `ship.spec.ts` "hạ trùm → đoạn kết…" (có từ trước): chạy riêng 8/8 đạt, chạy 4 worker 5/12 lỗi. Do `clock.install` như trên: máy bận thì đoạn kết 2 giây trôi hết trước khi test kiểm tra. Chưa sửa.
