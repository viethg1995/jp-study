# Q1: Danh mục chuỗi, danh sách trang, thuật ngữ

Phần chung: [README.md](README.md). Thuật ngữ: [thuat-ngu.md](thuat-ngu.md).

Trạng thái: ✅ xong, user duyệt 2026-12-29.

## Chuỗi giao diện theo nhóm

Số dòng code có chữ Việt có dấu, đã bỏ comment và test. Một dòng có thể chứa nhiều chuỗi.

| Nhóm | File | Dòng | Task |
|---|---|---|---|
| Khung + SEO (gồm trang chủ, 404) | 10 | 115 | Q3 |
| Từ vựng | 10 | 74 | Q3 |
| Kanji, bộ thủ, luyện viết | 21 | 206 | Q3 |
| Quiz | 20 | 278 | Q3 |
| Chia thể | 6 | 70 | Q3 |
| Đếm số | 6 | 65 | Q3 |
| Từ nối | 3 | 22 | Q3 |
| Cặp từ, trọng âm | 5 | 94 | Q3 |
| Dùng chung khác | 7 | 19 | Q3 |
| Liên hệ, Chính sách | 2 | 53 | Q6 |
| Luyện dịch | 7 | 78 | Q8 |
| Game | 24 | 302 | Q9 |
| Sensei, Mời cà phê | 2 | 75 | Không dịch |
| **Tổng** | **123** | **1.451** | |

Q3 xử lý 943 dòng. `lib/seo-audit.ts` (8 dòng) là thông báo của gate, giữ tiếng Việt.

Chuỗi không dấu ("Nghe", "Kanji", "Menu") chưa đếm được bằng cách dò dấu. Q3 phải đọc từng file khi tách; Q6 không bắt được loại này bằng gate.

## Chuỗi chạy trong trình duyệt

Dò import từ `<script>` của mọi trang: 83 module, trong đó **37 module có chữ Việt, 312 dòng**. Nhiều nhất là controller và màn chơi của 3 game, `lib/quiz/vocab.ts`, `lib/quiz/runner.ts`, `lib/translation.ts`.

Một số module (`lib/quiz/vocab.ts`, `lib/kanji.ts`, `lib/counters.ts`) dùng cả lúc build lẫn trên trình duyệt: hàm phải nhận nhãn qua tham số, không import thẳng từ điển.

## Logic phụ thuộc tiếng Việt

| Chỗ | Đang làm gì | Cần làm |
|---|---|---|
| `lib/quiz/vocab.ts` `meaningKeys`, `synonymous`, `equivalent` | Tách nghĩa theo `, ; /` rồi so trùng để loại nhiễu | Luật tiếng Anh: bỏ "to", mạo từ |
| `lib/quiz/kanji.ts` `charItems` | Đề "Hán-Việt · nghĩa → chữ"; chỉ lấy chữ có Hán-Việt | Đề chỉ có nghĩa → nhiều chữ trùng đề hơn, phải tính lại đáp án "Cũng đúng" |
| `lib/quiz/kanji.ts` `radName` và câu bộ thủ | Tên = Hán-Việt + nghĩa, loại nhiễu theo `name_vi` | Tên = nghĩa tiếng Anh, loại nhiễu theo nghĩa |
| `pages/kanji/quiz/index.astro:74` | Loại câu mặc định là Hán-Việt | Bản Anh mặc định "Nghĩa" |
| `lib/quiz/mix.ts` `KANJI_SLUGS` | `/luyen-tap/` luôn trộn câu Hán-Việt | Bỏ `hv` ở bản Anh |
| `lib/quiz/word-pairs.ts:66` `register` | Tìm chữ "(mình)", "(người khác)" trong nghĩa | Chuyển thành trường dữ liệu, không dò chữ |
| `lib/quiz/runner.ts:260` | Sửa dòng tóm tắt bằng regex `Số câu: …` | Lưu riêng phần số câu, không sửa bằng regex |
| `lib/game/shop/orders.ts` `lowerFirst` | Hạ chữ đầu của món hàng khi chèn giữa câu | Tiếng Anh cần thêm mạo từ, số nhiều |
| `lib/conjugation.ts` `seoMeaning`; `lib/quiz/kanji.ts` `radName` | Hạ chữ đầu của nghĩa | Không hạ với danh từ riêng tiếng Anh (English, Japan) |
| `lib/conjugation.ts` `ruleLines` | Tách quy tắc theo `. `, `: `, `; ` | Bản dịch giữ đúng cấu trúc dấu câu này; kiểm tra lúc build |
| `lib/game/ship/deck.ts` `hvKey`, `hvKeys` | Gõ Hán-Việt không dấu | Ẩn chế độ ở bản Anh |
| `components/ui/Combobox.astro:109` | Tìm không dấu | Dùng được luôn |
| `promptLang: "ja" \| "vi"` (quiz, game) | Gắn thuộc tính `lang` cho đề | Thêm `"en"` |
| Title trang Kanji | Có Hán-Việt trong title | Mẫu title riêng; `check:seo` bắt title trùng |

`SAME_SENSE` ở `lib/quiz/word-pairs.ts` ghi bằng từ tiếng Nhật nên dùng chung được.

## Khối lượng Q5

Minna bài 1–25: 845 từ, 838 câu ví dụ.

## Đã chốt (user duyệt 2026-12-29)

1. Bảng [thuat-ngu.md](thuat-ngu.md), nhất là tên 4 game.
2. Phạm vi trang ở [README.md](README.md#phạm-vi-trang).
3. Quiz Kanji bản Anh, loại câu "nghĩa → chữ": bỏ Hán-Việt khỏi đề làm nhiều chữ trùng nghĩa. Vẫn giữ loại câu này, thêm cách đọc On/Kun làm gợi ý trong đề.
