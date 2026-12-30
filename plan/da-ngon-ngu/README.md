# Đa ngôn ngữ: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-29)

Triển khai đa ngôn ngữ cho hệ thống. Ngôn ngữ thứ hai là tiếng Anh, mở dần từng phần học.

## Quyết định (user duyệt 2026-12-29)

| # | Quyết định | Lý do |
|---|---|---|
| D1 | Làm tiếng Anh trước | Có sẵn nguồn từ điển và font |
| D2 | Tiếng Việt giữ ở `/`, tiếng Anh ở `/en/…`, phần đường dẫn sau giữ nguyên (`/en/chia-the/`) | Không mất SEO, ghép cặp trang đơn giản |
| D3 | Bản dịch để riêng ở `data/i18n/en/`, khóa theo ID | Không đổi ID hay tiến độ học; thêm ngôn ngữ không sửa schema gốc |
| D4 | Bản tiếng Anh ẩn Hán-Việt, quiz Hán-Việt và mẹo nhớ | Chỉ có nghĩa với người Việt |
| D5 | Thiếu bản dịch → ẩn mục đó hoặc chưa mở trang, không hiện tiếng Việt thay thế | Tránh trang lẫn hai thứ tiếng |
| D6 | Từ điển giao diện tự viết bằng TypeScript, không thêm thư viện | Thiếu khóa dịch → lỗi type khi build |
| D7 | Không tự chuyển trang theo ngôn ngữ trình duyệt, chỉ có nút chọn | Tốt cho SEO, không cần key `localStorage` mới |

## Hiện trạng (đo 2026-12-29)

**Giao diện:** 1.451 dòng code có chữ Việt có dấu, trong 123 file `web/src/` (pages 609 dòng, lib 420, components 414, layouts 8). Đã bỏ comment và test. Chuỗi không dấu ("Kanji", "Nghe") không nằm trong số này.

**Dữ liệu** (mục có chữ Việt có dấu / số chuỗi khác nhau):

| Nội dung | Mục | Khác nhau |
|---|---|---|
| Nghĩa từ vựng Minna / N3 | 1.537 / 681 | 1.508 / 667 |
| Câu ví dụ Minna / N3 | 1.569 / 686 | 1.550 / 686 |
| Nghĩa từ ví dụ Kanji | 8.237 | 6.405 |
| Quy tắc áp dụng ở từng từ chia thể (`rule`) | 8.913 | **79** |
| Nhãn từ loại Minna / N3 | 1.587 / 686 | **20 / 11** |
| Nghĩa thành phần Kanji | 2.032 | 513 |
| Câu ví dụ từ nối / trợ số từ | 227 / 261 | 226 / 261 |
| Câu đoạn văn luyện dịch | 460 | 460 |
| Mẹo nhớ Kanji (không dịch, D4) | 1.085 | 1.085 |

**Tiếng Anh có sẵn trong `data/`:** nghĩa Kanji 1.085/1.085 chữ (`meanings_en`); từ ví dụ Kanji 5.785/8.339 (`meaning_en`). Nghĩa Anh của từ vựng lấy từ JMdict (`sources/dictionaries/jmdict/`).

**Dung lượng:** `dist/` 7.633 file, 239 MB. Mỗi ngôn ngữ đủ trang thêm khoảng 2.800 file HTML/JSON và 190 MB (mp3 dùng chung).

| Hosting | Giới hạn (tra 2026-12-29) |
|---|---|
| [Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) Free | 20.000 file, 25 MiB/file, build 20 phút |
| [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits) | 1 GB, deploy quá 10 phút thì hủy |

→ Trần lý thuyết là thêm 4 ngôn ngữ đủ trang, sát cả hai giới hạn. Vượt 2 ngôn ngữ thêm thì phải giảm cỡ trang Kanji trước (133 MB).

## Ràng buộc

- URL và nội dung trang tiếng Việt không đổi trong suốt plan.
- Không đổi ID, không đổi key `jp:*`; tiến độ học dùng chung giữa các ngôn ngữ.
- Bản dịch AI ghi `ai-draft`, user duyệt mới mở trang (CLAUDE.md luật 5). Nghĩa lấy từ JMdict ghi nguồn `jmdict`, credit theo CC BY-SA (luật 4).
- Bản dịch ghép trong pipeline / lúc build, web không tính lúc runtime (luật 6).
- Trang chưa đủ bản dịch không build ở `/en/`, không nằm trong sitemap.

## Phạm vi trang

| Nhóm | Bản tiếng Anh |
|---|---|
| Trang chủ, từ vựng, Kanji, quiz, Liên hệ, Chính sách | Q6 (N5 trước) |
| N4, N3, chia thể, đếm số, từ nối, cặp từ, trọng âm, `/luyen-tap/` | Q7 |
| Luyện dịch | Q8 |
| 4 game | Q9 |
| Sensei, Mời cà phê | Không, chỉ tiếng Việt |

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-do-va-chot.md) | Danh mục chuỗi, danh sách trang, bảng thuật ngữ | | ✅ 2026-12-29, user đã duyệt [thuật ngữ](thuat-ngu.md) |
| [Q2](q02-khung-i18n.md) | Từ điển, hàm link, route `[...lang]` | Q1 | ✅ 2026-12-29 |
| [Q3](q03-tach-chuoi.md) | Tách chuỗi giao diện | Q2 | ✅ 2026-12-30 |
| [Q4](q04-du-lieu-dich.md) | Schema, build, báo cáo độ phủ bản dịch | Q1 | ✅ 2026-12-30 |
| [Q5](q05-tu-vung-n5.md) | Nội dung tiếng Anh từ vựng N5 | Q4 | 🟡 2026-12-30 AI dịch xong (kèm N4, N3, ngữ pháp, luyện dịch), chờ user duyệt |
| [Q6](q06-mo-ban-anh.md) | Mở `/en/`: N5, nút đổi ngôn ngữ, SEO | Q3, Q5 | ✅ 2026-12-30 code, chờ duyệt bản dịch |
| [Q7](q07-mo-rong.md) | N4, N3 và các phần còn lại | Q6 | ✅ 2026-12-30 code, chờ duyệt bản dịch |
| [Q8](q08-luyen-dich.md) | Luyện dịch, Worker | Q6 | 🟡 2026-12-30 code xong, chưa thử chấm bằng AI thật |
| [Q9](q09-game.md) | 4 game | Q6; riêng đường ray, cửa hàng cần Q7 | ✅ 2026-12-30 code, chờ duyệt bản dịch |

## Trước khi lên trang công khai

Code Q1–Q9 nằm ở nhánh `feat/da-ngon-ngu`, chưa push, chưa deploy. Merge vào `main` là mở luôn mọi trang tiếng Anh, nên cần xong ba việc:

1. User duyệt bản dịch ở `pipeline/enrichment/i18n/en/` (tất cả đang là `ai-draft`, trừ nhãn từ loại). Muốn mở dần: bỏ `"en"` của phần chưa duyệt trong `OPENED` (`web/src/i18n/availability.ts`).
2. Thử chấm vài bài dịch tiếng Anh bằng AI thật, user xem chất lượng (Q8).
3. Deploy Worker trước, web sau.

Dung lượng `dist/` khi mở đủ hai ngôn ngữ: khoảng 10.400 file, 431 MB (giới hạn tự đặt 12.000 file, 500 MB).
