# Q6: e2e và hoàn tất

Phần chung: [README.md](README.md). Phụ thuộc: Q3, Q4, Q5.

## Việc làm

1. e2e trọng âm:
   - thẻ 花 hiện `[2]` và が mờ; thẻ động từ có dòng thể từ điển; từ `null` hiện kana như cũ;
   - công tắc tắt / bật, tải lại trang vẫn nhớ;
   - trang giải thích mở được, nút 🔊 chạy;
   - quiz `v-pitch`, `v-pair`: trả lời, chấm, tổng kết.
2. Không tràn ngang ở 375px, tương phản đạt ở chế độ sáng và tối, không lỗi JS.
3. e2e cũ (quiz, hai game phi thuyền, cửa hàng) vẫn pass.
4. Kiểm credit UniDic và Kanjium có trên bản build.
5. Cập nhật số liệu thật vào README, trạng thái vào [STATUS.md](../STATUS.md).

## Để sau (ngoài phạm vi đợt này)

- Trọng âm câu ví dụ.
- Trọng âm các thể chia (て, ない, た…) ở trang chia thể.
- Trọng âm trợ số từ và số đếm.

## Sai khác so với spec

- `web/e2e/pitch.spec.ts`: 6 test, chạy ở 1280px và 375px, gồm cỡ chữ lớn và chế độ tối. Không có phép đo tương phản tự động; đã xem ảnh chụp hai chế độ.
- Chạy cả bộ e2e: 488 pass, 1 trượt. Test trượt là `ship.spec.ts` "hạ trùm → đoạn kết", lúc được lúc không trên máy đang tải nặng; bản HEAD trước đợt này cũng trượt như vậy.
