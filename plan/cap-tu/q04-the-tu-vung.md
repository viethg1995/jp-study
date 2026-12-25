# Q4: Link cặp trên thẻ từ vựng

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-soan-duyet-cap.md), [Q3](q03-trang-cap-tu.md) (neo `#wp-…`).

## Việc

- Mặt sau thẻ từ (`WordCard.astro`) thêm dòng theo loại cặp, bấm vào mở cặp ở trang Cặp từ:
  - `Tha động từ: 閉める →` / `Tự động từ: 閉まる →`
  - `Trái nghĩa: 開ける →`
  - `Đi cặp với: 妻 →`
- Thẻ của mục nằm trong `also` cũng có link.
- Bỏ dòng "Trái nghĩa" lấy từ trường `antonyms`: nhiều giá trị là chữ rác. Từ N3 có trái nghĩa đúng nhưng không đủ hai vế (目上 – 目下) sẽ không hiện.
- Trang bài (`[lesson].astro`, Minna và N3) đọc `word-pairs.json`, lập bảng `vocab_id → cặp`, truyền vào thẻ.

## Để riêng

Sửa rác `antonyms` / `related` trong parser N3 là việc của `.claude/rules/n3.md`, không làm ở đây.

## Xong khi

Link hai chiều đúng trên toàn bộ dữ liệu (unit test); link trong thẻ không làm lật thẻ.

## Ghi chú khi làm

- Bảng `vocab_id → dòng link` ở `pairLines()` (`lib/word-pairs.ts`). Từ có nhiều cặp cùng loại gộp một dòng (`Đi cặp với: 姉 → 弟 →`).
- Động từ trong link hiện thể từ điển, có furigana (theo công tắc "Ẩn furigana").
- Chế độ Từng thẻ: dòng cặp canh giữa; dòng thông tin phụ của từ N3 (`.back-meta`) trước đây lệch trái, sửa luôn.
- 22 từ N3 có `antonyms`; 16 từ không nằm trong cặp nào nên không còn dòng "Trái nghĩa" (目上, 上司, 合格… và các giá trị rác).
