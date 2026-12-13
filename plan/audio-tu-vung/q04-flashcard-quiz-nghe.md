# Q4: Flashcard tự đọc + quiz nghe

Phần chung: [README.md](README.md).

## Việc làm

1. **Flashcard tự đọc** (chế độ Từng thẻ): tuỳ chọn "Tự đọc khi sang thẻ" (mặc định tắt).
   - Lưu lựa chọn → key mới `jp:audio:auto` (`"1"`/`"0"`), qua `lib/storage.ts`, đăng ký bảng ở `.claude/rules/web.md` (gate `check:storage`).
   - Trình duyệt chặn tự phát trước khi người dùng tương tác → chỉ tự đọc sau lần bấm đầu tiên.
2. **Quiz "Nghe → chọn từ"** trên `/vocabulary/quiz/`: loại câu mới (vd `v-listen`), đề là nút 🔊 phát audio, 4 lựa chọn là từ (kanji + kana) hoặc nghĩa.
   - Chỉ sinh câu cho từ có audio `mode` ≠ `text-unchecked` (hoặc đã `review: user`).
   - Nhiễu không trùng cách đọc với đáp án (đồng âm như はし 橋/箸 → loại khỏi nhiễu).
   - ID câu theo quy ước quiz (là khóa `jp:quiz:wrong`).
3. (Mở rộng, không thuộc đợt này) Luyện nói: `SpeechRecognition` (chủ yếu Chrome, cần mạng) so với kana — ghi lại ý tưởng, chưa làm.

## Test

- Unit test sinh deck nghe (`checkDeck`, nhiễu không đồng âm).
- e2e: bật tự đọc giữ sau tải lại; quiz nghe chấm đúng.

## Kết quả (2026-12-14)

- Công tắc **"Tự đọc khi sang thẻ (Từng thẻ)"** (`#toggle-autoplay`, LessonView), nhớ bằng `jp:audio:auto` (`lib/audio-auto.ts`, đã đăng ký ở `.claude/rules/web.md`). `card-deck.ts` phát sự kiện `deck:show` khi đổi thẻ; WordCard đọc thẻ mới nếu đang Từng thẻ và người dùng đã tương tác (`navigator.userActivation`). Trình duyệt chặn tự phát (`NotAllowedError`) → im lặng, không chuyển Web Speech.
- Quiz **Nghe** (`v-listen`, URL `loai=nghe`): nghe → chọn **nghĩa**. Câu chỉ sinh cho từ có audio với `mode` ≠ `text-unchecked` (`listenableIds()`); `QuizItem.audio = { src, say }`. Runner hiện nút 🔊 lớn thay đề, tự phát khi hiện câu, phím **P** nghe lại; từ (đề) chỉ hiện sau khi trả lời. Từ đồng âm (cùng kana, vd はし 箸/橋) → nghĩa của nhau vào "Cũng đúng", không làm nhiễu.
- Test: `lib/quiz/vocab.test.ts` (18 deck + 2 test nghe), `chunks.test.ts` truyền id audio (`src/test/audio-data.ts`); e2e `vocab-audio.spec.ts` (tự đọc nhớ sau tải lại; quiz nghe).

## Sai khác so với spec

- Đáp án quiz nghe là **nghĩa** (không phải từ): chọn từ có furigana thì chỉ là so kana, quá dễ.
- Trang tổng `/luyen-tap/` chưa trộn câu Nghe (`mix.ts` giữ danh sách loại cũ).
