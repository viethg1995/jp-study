# Q6: Mở bản tiếng Anh đầu tiên

Phần chung: [README.md](README.md). Phụ thuộc: [Q3](q03-tach-chuoi.md), [Q5](q05-tu-vung-n5.md).

## Trang

Trang chủ, từ vựng N5, Kanji N5, bộ thủ, quiz của các phần này, Liên hệ, Chính sách. Menu, `CornerDock` và thẻ trang chủ chỉ hiện phần đã mở; bỏ link Sensei, Mời cà phê (trang không có bản Anh).

## Nút đổi ngôn ngữ

Ở header, link thường tới cùng trang ở ngôn ngữ kia. Trang chưa có bản kia → về trang chủ ngôn ngữ đó.

## Ẩn ở bản Anh (D4)

Hán-Việt, quiz Hán-Việt, tên bộ thủ Hán-Việt, mẹo nhớ. Quiz lọc bỏ các loại câu này; URL trỏ tới loại câu đã ẩn thì dùng mặc định.

## Quiz

- `meaningKeys` cho tiếng Anh: bỏ "to", mạo từ, ngoặc; so theo ` / ` và `, `.
- `checkDeck` chạy trên toàn bộ deck tiếng Anh.
- ID câu giữ nguyên → câu hay sai dùng chung hai ngôn ngữ. Câu chỉ có ở bản Việt thì bỏ qua khi ôn ở bản Anh.

## SEO

- `hreflang` `vi`, `en`, `x-default` (→ tiếng Việt), hai chiều, chỉ khi cả hai trang có thật.
- Canonical mỗi trang trỏ về chính nó; sitemap có trang `/en/`.
- `check:seo` thêm luật: `hreflang` thiếu chiều ngược, `lang` sai, trang `/en/` còn chữ Việt có dấu (trừ danh sách cho phép, ví dụ tên nút "Tiếng Việt").

## Xong khi

Gate pass; e2e riêng cho đổi ngôn ngữ, quiz tiếng Anh, mobile 375px. Kiểm tra bản preview trước khi merge.
