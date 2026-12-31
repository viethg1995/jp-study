# Tài khoản, tiến độ học, bảng xếp hạng: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`. Đây là một nhánh của kế hoạch tổng thể [SEO + AdSense](../gg-adsense/lu-jp-adsense-seo-strategy.md) (ACC-01, ACC-02).

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-31)

- Đăng ký, đăng nhập bằng tài khoản và mật khẩu. BE là Cloudflare Worker, độc lập với FE.
- Lưu hồ sơ (tên, tên tiếng Nhật, biệt danh, avatar), trạng thái học từng bài (đã học, đã đạt), điểm các game.
- Trang chủ hiện người học chuyên cần và người có nhiều kinh nghiệm.
- Thay cho hướng `/backup/` đã hủy (PR #43 đã đóng, không merge).

## Liên quan tới AdSense

- **Giữ người học quay lại:** trạng thái bài, chuỗi ngày học, bảng xếp hạng.
- **Đổi domain không mất tiến độ:** người có tài khoản chỉ cần đăng nhập lại ở domain mới.
- Không làm tăng nội dung để xét duyệt. Ngữ pháp vẫn là nút thắt chính của chiến lược.
- Không đặt quảng cáo ở trang đăng ký, đăng nhập, tài khoản, xếp hạng, kiểm tra bài.

## Kiến trúc

```
web/ (HTML tĩnh) ──fetch + JWT──▶ api/ (Worker lu-jp-api) ──▶ D1 (SQLite)
       │                                   └─ cron: tính bảng xếp hạng, dọn dữ liệu cũ
       └─ localStorage: vẫn là nơi web đọc và ghi khi học
```

- `api/` có `package.json`, test, deploy riêng. FE và BE chỉ biết nhau qua hợp đồng JSON (Q1).
- **Không đăng nhập vẫn học được như hiện nay.** BE lỗi hay hết hạn mức thì trang học vẫn chạy.
- **Chỉ bản Cloudflare Pages có tài khoản (D15).** Bản GitHub Pages không nhận `PUBLIC_API_URL`, và BE không nhận origin của nó.
- Thiếu biến build `PUBLIC_API_URL` → mọi giao diện tài khoản ẩn. Nhờ vậy merge dần được mà chưa mở cho người dùng.

## Dữ liệu (D1)

Thứ cần xếp hạng hoặc lọc là cột; thứ chỉ đọc nguyên khối là JSON.

| Bảng | Khóa | Cột chính |
|---|---|---|
| `users` | `id` | `username`, `pw_ver`, `pw_salt`, `pw_hash`, `recovery_ver`, `recovery_hash`, `token_version`, `nickname`, `full_name`, `name_ja`, `avatar`, `is_public`, `is_hidden`, `streak`, `last_day`, `created_at` |
| `login_fails` | `username, kind` | số lần sai, khóa tới lúc nào; `kind`: đăng nhập hoặc khôi phục |
| `user_state` | `user_id` | `rev`, `write_id`, `schema`, `data` (tiến độ đã nén), `updated_at`; bản dự phòng `prev_data`, `prev_at` (Q4) |
| `lesson_progress` | `user_id, unit` | `best_pct`, `passed_at`, `solid_at`; chỉ kết quả đã kiểm chứng (Q7) |
| `game_progress` | `user_id, game` | `total_stars`, `total_score`, `slots` (JSON từng màn) |
| `daily_stats` | `day, user_id` | `xp`, `answers`, `studied` (D16), `seen` (câu đã tính XP hôm nay), `ver` (chống ghi đè, Q7) |
| `weekly_stats` | `week, user_id` | `xp`, `reached_at` (lúc đạt mức XP này, để xếp khi bằng điểm) |
| `rounds` | `id` | `user_id`, `finished_at`; chặn nộp trùng |
| `leaderboard` | `board` | JSON tính sẵn |

`unit`: `vocab:mn-05`, `vocab:n3-03`, `kanji:n5-gt-3`, `kanji:n5-tv-3`. Đây là ID cố định, đổi phải kèm migration.

**Hai loại dữ liệu, cố ý tách:**
- `user_state` giữ trạng thái bài, sao và điểm người dùng thấy trên trang, gồm cả phần có trước khi tạo tài khoản. Chưa kiểm chứng.
- `lesson_progress`, `game_progress` chỉ nhận lượt đã qua kiểm tra (Q7), dùng cho XP và xếp hạng. Mọi người bắt đầu từ 0.

**Dung lượng:** ước tính khoảng 50 KB cho người học nhiều sau một năm, gồm cả bản dự phòng; 500 MB đủ cho khoảng 10.000 người như vậy. Hạn mức miễn phí tra 2026-12-31: [500 MB mỗi database](https://developers.cloudflare.com/d1/platform/limits/), [5 triệu dòng đọc và 100.000 dòng ghi mỗi ngày](https://developers.cloudflare.com/d1/platform/pricing/), [100.000 yêu cầu mỗi ngày, 10 ms CPU mỗi yêu cầu](https://developers.cloudflare.com/workers/platform/limits/). Các hạn mức khác: [api/README.md](../../api/README.md).

**Tải (ước tính, chưa đo):** một người học đều tốn khoảng 50–60 yêu cầu mỗi ngày, nên khoảng 1.700 người mỗi ngày là chạm trần yêu cầu (chưa tính yêu cầu `OPTIONS`, có thể làm con số này thấp hơn), và trần này dùng chung với worker chấm bài. Mỗi lượt nộp ghi khoảng 6–8 dòng D1 (gồm chỉ mục và dọn dẹp). Đo lại ở Q5 và Q7.

## Quyết định

| # | Nội dung | Trạng thái |
|---|---|---|
| D1 | Tài khoản + mật khẩu, JWT; không đăng nhập bên thứ ba, không thu email | User chốt 2026-12-31 |
| D2 | Trình duyệt băm mật khẩu phần nặng, BE băm lần nữa với khóa bí mật | User duyệt 2026-12-31 |
| D3 | Quên mật khẩu bằng mã khôi phục đưa lúc đăng ký | User duyệt 2026-12-31 |
| D4 | Hai lớp chống gian lận: cản dev tools ở game và kiểm tra bài; kiểm tra ở BE | User duyệt 2026-12-31 |
| D5 | Chỉ biệt danh công khai; avatar chọn từ hình có sẵn, không upload | User chốt 2026-12-31 |
| D6 | Đạt bài: 20 câu, đúng từ 80%; Vững: đạt lại sau ít nhất 3 ngày | User chốt 2026-12-31 |
| D7 | Cách tính XP, tối đa 300 XP/ngày; bảng Chuyên cần và Kinh nghiệm tuần | User chốt 2026-12-31 |
| D8 | Không hỏi tuổi, không làm phần luật trẻ em | User chốt 2026-12-31 |
| D9 | Chưa mua domain; BE chạy ở `workers.dev` | User chốt 2026-12-31 |
| D10 | URL: `/register/`, `/login/`, `/account/`, `/leaderboard/` | User duyệt 2026-12-31 |
| D11 | Câu đúng trong game cũng được 1 XP như câu quiz | User duyệt 2026-12-31 (Q7) |
| D12 | Bài Kanji tính ở cả hai cách xếp ("Giáo trình Kanji" và "Bài từ vựng"), chấp nhận chữ trùng được XP hai lần | User duyệt 2026-12-31 (Q6) |
| D13 | Ngày và tuần tính theo giờ Việt Nam cho mọi người | User duyệt 2026-12-31 (Q7) |
| D14 | Đăng xuất thì xóa tiến độ trên máy đó, sau khi đã đồng bộ xong | User duyệt 2026-12-31 (Q4) |
| D15 | Tắt tài khoản ở bản GitHub Pages: `viethg1995.github.io` dùng chung `localStorage` cho mọi repo Pages, nên trang của repo khác đọc được token | User duyệt 2026-12-31 |
| D16 | Flashcard, luyện viết, luyện dịch được tính vào ngày học nhưng không có XP, vì BE không kiểm chứng được | User duyệt 2026-12-31 (Q7) |
| D17 | Sau Q5 xem số liệu rồi mới quyết làm Q7, Q8. Q6 vẫn làm, vì có ích cả khi chưa đăng nhập | User duyệt 2026-12-31 (Q5) |

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-nen-tang-be.md) | Nền tảng BE: Worker, D1, hợp đồng, CI | | Code ✅ 2026-12-31, chưa deploy |
| [Q2](q02-dang-ky-dang-nhap.md) | Đăng ký, đăng nhập, khôi phục | Q1 | Code ✅ 2026-12-31, chưa deploy, còn 3 mục đo trên bản thật |
| [Q3](q03-ho-so.md) | Hồ sơ, avatar, xóa tài khoản | Q2 | Code ✅ 2026-12-31, chưa deploy |
| [Q4](q04-dong-bo.md) | Đồng bộ tiến độ | Q2 | Code ✅ 2026-12-31, chưa deploy, còn thử Safari / Firefox |
| [Q5](q05-mo-cho-nguoi-dung.md) | Chính sách, thử máy thật, mở cho người dùng | Q3, Q4 | Phần code ✅ 2026-12-31; còn deploy, thử máy thật, đọc luật, bật |
| [Q6](q06-kiem-tra-bai.md) | Kiểm tra bài, trạng thái đạt | Q4 | |
| [Q7](q07-xp-chong-gian-lan.md) | XP, điểm game, chống gian lận | Q6, số liệu sau Q5 (D17) | |
| [Q8](q08-xep-hang-trang-chu.md) | Bảng xếp hạng, trang chủ mới | Q7, chốt PR #40 | |

Mở cho người dùng ở Q5: chỉ có đăng nhập mà chưa đồng bộ thì họ chưa được lợi gì.

## Ràng buộc

- Truy cập storage chỉ qua `lib/storage.ts`. Key mới: `jp:auth`, `jp:sync`, `jp:lessons`, đăng ký ở `.claude/rules/web.md`.
- Mọi chữ do người dùng nhập (biệt danh, tên) hiển thị bằng `textContent`. Token nằm trong `localStorage` nên một lỗi chèn mã là lộ token.
- Script bên thứ ba cũng đọc được token, kể cả AdSense ở trang ngữ pháp. Khi có domain riêng, đặt BE ở cùng domain và chuyển token sang cookie `HttpOnly` **trước khi bật quảng cáo** (Q5).
- Không ghi mật khẩu, token, mã khôi phục, IP vào log.
- Mọi câu SQL dùng tham số (`bind`), không ghép chuỗi.
- Chữ giao diện gom vào `lib/account-text.ts`, để đưa vào bản đa ngôn ngữ (PR #40) sau.
- Repo công khai: khóa bí mật chỉ đặt bằng `wrangler secret`.

## Luật dự án đã sửa (Q1)

`CLAUDE.md` trước đây ghi "không có backend". Nay là: trang học vẫn tĩnh; dữ liệu người dùng qua `api/`; trang học không được phụ thuộc vào `api/`.

## Lấy lại từ nhánh `feat/sao-luu-tien-do`

`web/src/lib/backup.ts`, `backup-code.ts` và test của chúng: luật gộp từng key, nén, kiểm tra dữ liệu lạ. Dùng ở Q4. Trang `/backup/` không lấy. Giữ nhánh đó đến khi Q4 xong.
