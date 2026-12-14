# Q3: Ghi công nguồn dữ liệu

## Vấn đề

Giấy phép CC BY-SA bắt buộc ghi công, nhưng site đã public mà `web/` chưa có dòng ghi công nào cho KanjiVG hay KANJIDIC2. `.claude/rules/kanji.md` đã ghi việc này là "cần đặt trước khi public".

## Spec

Thêm một dòng chữ nhỏ ở chân trang `layouts/Base.astro` (hiện trên mọi trang):

> Nguồn dữ liệu: JMdict, KANJIDIC2 (© EDRDG, CC BY-SA 4.0) · nét viết KanjiVG (© Ulrich Apel, CC BY-SA 3.0) · Unihan (© Unicode, Inc., Unicode License).

Mỗi tên có link tới trang dự án hoặc giấy phép. JMdict được thêm vì ví dụ Kanji lấy từ JMdict; Unihan được thêm vì âm Hán-Việt dự phòng lấy từ Unihan. Trang in giấy luyện (Q2) cũng ghi công KanjiVG ở chân trang.

## Test

E2E: chân trang trang chủ có đủ JMdict, KANJIDIC2, KanjiVG, Unihan, CC BY-SA 4.0, CC BY-SA 3.0.

## Sai khác so với spec

Không có.
