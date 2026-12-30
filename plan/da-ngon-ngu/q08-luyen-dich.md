# Q8: Luyện dịch tiếng Anh

Phần chung: [README.md](README.md). Phụ thuộc: [Q6](q06-mo-ban-anh.md).

## Dữ liệu

- Đoạn văn: bản tiếng Anh của câu, tiêu đề, trọng tâm, ghi chú.
- Câu đơn: bản Anh hiện đề `prompt_lang: "en"`; đề tiếng Việt cần thêm bản tiếng Anh cùng ID.

## Worker

- Nhận `lang` (`vi` mặc định, `en`); giá trị lạ → 400. Client cũ không gửi `lang` vẫn chạy.
- Prompt tiếng Anh cho hai chiều: sang tiếng Nhật, và Nhật → Anh.
- Khóa cache thêm `lang` khi khác `vi`, để giữ cache tiếng Việt đang có.
- Trường kết quả `explanation_vi`, `summary_vi` giữ tên cũ trong đợt này, nội dung theo `lang`.
- Thông báo lỗi trả mã, web tự dịch.

## Thứ tự deploy

Worker trước, web sau.

## Xong khi

Cùng ID và bài làm, hai `lang` cho hai kết quả riêng; chạy thử một bộ bài mẫu, user xem chất lượng chấm tiếng Anh.

## Kết quả (2026-12-30)

- Worker: `src/prompt-en.ts`, `lang` lạ → 400, khóa cache tiếng Việt giữ nguyên; test ở `worker/test/`.
- **Chưa làm:** thử bộ bài mẫu với AI thật và user xem chất lượng. Test hiện chỉ dùng máy chấm giả.
