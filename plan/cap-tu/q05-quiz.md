# Q5: Quiz cặp từ

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-soan-duyet-cap.md).

## Loại câu

| Kind | Đề | Đáp án | Nhiễu |
|---|---|---|---|
| `v-anto` | 大きい → từ trái nghĩa? | 小さい | Tính từ / động từ / danh từ cùng từ loại, bài gần |
| `v-mate` | ご主人 → từ đi cặp? | 奥さん | Từ cùng nhóm, ưu tiên bản "của mình" 妻 |
| `v-trans` | ドア＿＿＿閉まります。 | が | を |
| `v-trans-verb` | ドアを＿＿＿。 + câu dịch | 閉めます | 閉まります, động từ khác cùng thể |

- ID câu: `v-anto:wp-…:a` / `:b` (hỏi từ vế nào), cố định, dùng cho `jp:quiz:wrong`.
- Từ có nhiều từ trái nghĩa (高い: 安い / 低い): đề kèm `gloss_vi` làm gợi ý; từ kia vào `accepted` hoặc loại khỏi nhiễu.
- `v-trans` chỉ có 2 lựa chọn: khai báo ở `MIN_POOL_BY_KIND`. Loại các cặp có tự động từ chỉ di chuyển (渡る, 降りる, 出る, 入る).
- Đáp án nhiễu không được là từ đúng khác hoặc cách viết khác của đáp án.

## Trang

- `/vocabulary/cap-tu/quiz/`: `QuizRunner`, lọc cấp / bài / loại câu.
- Sinh câu ở `lib/quiz/word-pairs.ts` (hàm thuần). Khoảng 150 cặp → một file deck, không chia chunk.
- Trang tổng `/luyen-tap/`: thêm vào phần Từ vựng qua `lib/quiz/mix.ts`. Kind có tiền tố `v-` nên `balanceParts` tự xếp đúng phần.

## Xong khi

Unit test chạy trên toàn bộ dữ liệu + `checkDeck` không lỗi; e2e có file spec riêng.

## Ghi chú khi làm

- 616 câu: 226 trái nghĩa, 46 đi cặp, 170 が / を, 174 điền động từ. ID: `v-anto:wp-…:a` (chữ cuối = vế được hỏi, hoặc vế có câu ví dụ).
- Trang mặc định mọi cấp (N5 chỉ có 2 cặp tự / tha); chọn cấp mới hiện khoảng bài. File `vocabulary/cap-tu/quiz.json` ~33KB gzip.
- Nhiễu chỉ lấy từ các từ trong cặp đã soạn. Từ gần nghĩa bị loại theo: nghĩa ngắn trùng ý, cùng cách đọc, nối nhau qua cặp khác, và bảng `SAME_SENSE` ở `lib/quiz/word-pairs.ts` (do AI soạn; thêm cặp mới thì rà lại bảng này).
- `QuizItem.pin`: nhiễu luôn có mặt (閉まります khi đáp án là 閉めます; 妻 khi đáp án là 奥さん).
- `v-trans-verb` hỏi cả 渡る, 降りる (có câu dịch); chỉ `v-trans` bỏ các cặp này.
- `/luyen-tap/`: 4 loại câu cặp từ tính chung một nhóm khi chia đều (`subPartOf`), để không lấn câu đọc / nghĩa / điền từ. Chỉ lấy cặp Minna.
- Trang chủ, "Câu hay sai": thêm nhóm "Cặp từ".
