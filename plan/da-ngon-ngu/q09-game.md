# Q9: Game

Phần chung: [README.md](README.md). Phụ thuộc: [Q6](q06-mo-ban-anh.md); Bẻ ghi đường ray và Cửa hàng 数え cần thêm [Q7](q07-mo-rong.md) đợt 2, 3.

## Theo game

| Game | Việc riêng |
|---|---|
| Phi thuyền chữ | Đề từ deck quiz tiếng Anh; bỏ loại Hán-Việt |
| Phi thuyền Kanji | Bỏ chế độ gõ Hán-Việt; đề dùng nghĩa hoặc cách đọc |
| Bẻ ghi đường ray | Tên thể, lời giải thích theo từ điển |
| Cửa hàng 数え | Mẫu câu đơn hàng viết lại cho tiếng Anh, có số ít / số nhiều (`lowerFirst` hiện theo luật tiếng Việt) |

## Lưu ý

- Chữ tiếng Anh có thể dài hơn: kiểm tra nhãn trong cảnh và bảng điểm ở 375px, cỡ chữ "Đại".
- Chữ vẽ trong canvas / texture cũng phải tách.
- Tiến độ `jp:game:*` dùng chung hai ngôn ngữ; màn chỉ có ở bản Việt không tính vào tổng của bản Anh.

## Xong khi

e2e 4 game pass ở cả hai ngôn ngữ, có ảnh chụp mobile cho user xem.

## Sai khác so với spec (2026-12-30)

- Chữ của game ở nhánh từ điển `game`. Component nhúng JSON cho script, kiểu ở `web/src/lib/game/text.ts`. Hằng số màn / chế độ / tàu chỉ còn khóa.
- Phi thuyền Kanji tiếng Anh có 3 chế độ (Reading, Meaning, Character). Sao của chế độ Hán-Việt vẫn lưu nhưng không tính vào tổng mở tàu.
- Cửa hàng: tên món khi đếm ở `enrichment/i18n/en/shop/items.txt`, dạng `cup of coffee ; cups of coffee`. Pipeline báo lỗi nếu thiếu một trong hai dạng.
- Không có chữ tiếng Việt nào vẽ trong canvas.
- e2e tiếng Anh chơi thử từng game ở cảnh 2D, máy tính và 375px. Cảnh 3D dùng chung code với bản Việt, không có test riêng cho tiếng Anh.
