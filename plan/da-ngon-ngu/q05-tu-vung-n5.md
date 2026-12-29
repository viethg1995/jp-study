# Q5: Nội dung tiếng Anh từ vựng N5

Phần chung: [README.md](README.md). Phụ thuộc: [Q4](q04-du-lieu-dich.md).

## Phạm vi

Minna bài 1–25 (845 từ, 838 câu ví dụ): nghĩa từ, ngữ cảnh, câu ví dụ; nhãn từ loại; nghĩa từ ví dụ của Kanji N5 còn thiếu `meaning_en`; nghĩa bộ thủ và thành phần Kanji.

## Cách làm

1. Khớp từ với JMdict theo kanji + kana, liệt kê các nghĩa ứng viên.
2. AI chọn nghĩa đúng với `meaning_vi` và câu ví dụ, rút gọn cho vừa thẻ.
3. Không khớp JMdict (cụm chào hỏi, tên riêng) → AI dịch, ghi `ai-draft`; không chắc → `null`.
4. Câu ví dụ dịch từ câu tiếng Nhật, đối chiếu bản Việt.
5. User duyệt theo bài, bài 1 trước để chốt văn phong.

## Quy ước

- Động từ bắt đầu bằng "to". Khác nghĩa ngăn bằng ` / `, sát nghĩa ngăn bằng `, `, như dữ liệu tiếng Việt.
- Giữ `～` và `[ngữ cảnh]`.
- Không chép bản dịch tiếng Anh của sách Minna.

## Xong khi

25 bài đủ 100% và đã duyệt; hai từ khác nghĩa không có cùng nghĩa tiếng Anh, trừ khi là đồng nghĩa thật.
