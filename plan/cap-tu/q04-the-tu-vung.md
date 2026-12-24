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
