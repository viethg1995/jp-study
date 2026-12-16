# Q5: Luyện tập trọng âm

Phần chung: [README.md](README.md). Phụ thuộc: [Q3](q03-web-hien-thi.md), [Q4](q04-duyet-va-audio.md).

## Hai loại câu mới trong quiz từ vựng

| Loại | Hỏi | Đáp án |
|---|---|---|
| `v-pitch` | Hiện từ + kana, chọn hình trọng âm đúng | Các kiểu nhấn khác của cùng từ làm nhiễu (tối đa 4 lựa chọn) |
| `v-pair` | Nghe, chọn từ đúng trong nhóm cùng kana (箸 / 橋) | Các từ cùng nhóm |

## Quy tắc

- Chỉ dùng từ hai nguồn khớp hoặc user đã duyệt. Từ một nguồn không ra đề.
- Từ có nhiều kiểu nhấn: kiểu còn lại tính là cũng đúng, không làm nhiễu.
- Từ một mora chỉ có 2 lựa chọn, vẫn hợp lệ.
- `v-pair` bỏ nhóm mà các từ có chung một kiểu nhấn. Giới hạn theo bài đã học của bộ lọc.

## Audio có が

平板 và 尾高 đọc riêng không phân biệt được, nên `v-pair` cần audio "từ + が" (động từ, tính từ giữ nguyên).

- Pipeline sinh thêm cho từ thuộc các nhóm dễ nhầm: `data/audio/vocab/<id>-ga.mp3`, trọng âm ép bằng `aq:` theo `pitch`.
- Số file nhỏ (17 nhóm), thêm vào manifest như mục thường.

## Kiểm tra

- Unit: đáp án nhiễu không trùng đáp án đúng hay kiểu cũng đúng; không có đề từ từ chưa duyệt.
- User nghe hết audio có が trước khi đưa lên.
- ID câu mới không đụng ID cũ trong `jp:quiz:wrong`.

## Sai khác so với spec

- File nghe kèm が đặt tên `<id>-p.mp3` (không phải `-ga`), vì động từ nghe thể từ điển, không có が.
- `v-pair` nằm trên trang `/vocabulary/trong-am/`, không ở quiz từ vựng và không lọc theo bài: chỉ có 8 nhóm, 16 câu.
- Từ AI chọn không ra đề ở cả hai loại câu. Nhóm 歯 / 葉 vì vậy tạm vắng; user duyệt 葉 thì tự có lại sau khi build và sinh audio.
- **16 file `-p` chưa có ai nghe duyệt.**
