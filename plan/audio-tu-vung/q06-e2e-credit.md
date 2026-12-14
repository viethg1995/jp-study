# Q6: e2e, credit, STATUS

Phần chung: [README.md](README.md).

## Việc làm

1. e2e (Playwright):
   - Thẻ từ có nút 🔊; bấm không lật thẻ; gửi request tới `/audio/vocab/<id>.mp3`.
   - Ví dụ có nút 🔊.
   - 375px không cuộn ngang; cỡ chữ Đại; chế độ tối.
   - Không lỗi JS khi trình duyệt không có `speechSynthesis`.
2. Credit: trang giới thiệu / chân trang ghi engine + giọng theo điều khoản (vd "Audio: VOICEVOX:<tên giọng>").
3. Cập nhật [STATUS.md](../STATUS.md) và bảng task ở README.

## Kết quả (2026-12-14)

- e2e `web/e2e/vocab-audio.spec.ts`: 7 test × desktop/mobile (nút từ + câu ví dụ, không lật thẻ, phím P, N3 + file hỏng → không lỗi JS, không cuộn ngang, tự đọc, quiz nghe, credit). Toàn bộ e2e 415 pass.
- Credit "Âm thanh: giọng đọc tổng hợp VOICEVOX:No.7" cuối trang bài từ vựng (Minna + N3) và trang quiz từ vựng (`audioCredit` từ manifest).
- **Điều khoản No.7** (policy trong engine + voiceseven.com): phi thương mại dùng tự do khi ghi "VOICEVOX:No.7"; thương mại phải hỏi trước No.7製作委員会. Mục đích giáo dục "tùy nội dung có thể miễn phí kể cả thương mại — cần trao đổi trước". Site miễn phí, có trang "Mời cà phê" (ủng hộ tự nguyện) → nhiều khả năng là phi thương mại, nhưng điều khoản không nói rõ về nút ủng hộ → **user cân nhắc hỏi No.7製作委員会** nếu muốn chắc chắn.

## Sai khác so với spec

- Credit đặt cuối các trang có audio thay vì chân trang toàn site (`Base.astro` đang được phiên khác sửa).
- Chưa chạy e2e với `BASE_PATH=/jp-study/` (URL audio ghép `BASE_URL`, có unit test).
