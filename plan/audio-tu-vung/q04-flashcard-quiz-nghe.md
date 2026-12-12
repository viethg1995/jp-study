# Q4: Flashcard tự đọc + quiz nghe

Phần chung: [README.md](README.md).

## Việc làm

1. **Flashcard tự đọc** (chế độ Từng thẻ): tuỳ chọn "Tự đọc khi sang thẻ" (mặc định tắt).
   - Lưu lựa chọn → key mới `jp:audio:auto` (`"1"`/`"0"`), qua `lib/storage.ts`, đăng ký bảng ở `.claude/rules/web.md` (gate `check:storage`).
   - Trình duyệt chặn tự phát trước khi người dùng tương tác → chỉ tự đọc sau lần bấm đầu tiên.
2. **Quiz "Nghe → chọn từ"** trên `/vocabulary/quiz/`: loại câu mới (vd `v-listen`), đề là nút 🔊 phát audio, 4 lựa chọn là từ (kanji + kana) hoặc nghĩa.
   - Chỉ sinh câu cho từ có audio `reading_ok`.
   - Nhiễu không trùng cách đọc với đáp án (đồng âm như はし 橋/箸 → loại khỏi nhiễu).
   - ID câu theo quy ước quiz (là khóa `jp:quiz:wrong`).
3. (Mở rộng, không thuộc đợt này) Luyện nói: `SpeechRecognition` (chủ yếu Chrome, cần mạng) so với kana — ghi lại ý tưởng, chưa làm.

## Test

- Unit test sinh deck nghe (`checkDeck`, nhiễu không đồng âm).
- e2e: bật tự đọc giữ sau tải lại; quiz nghe chấm đúng.

## Sai khác so với spec

(ghi khi xong)
