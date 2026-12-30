# Xuất / nhập tiến độ học: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Vì sao cần

- Tiến độ học nằm trong `localStorage`, gắn với từng domain. Chuyển từ `lu-jp.pages.dev` sang domain riêng thì người dùng cũ thấy tiến độ về 0 ([chiến lược SEO](../gg-adsense/lu-jp-adsense-seo-strategy.md) mục 7).
- Sau khi chuyển domain vẫn có ích: đổi máy, đổi trình duyệt, phòng khi xóa dữ liệu trình duyệt.

## Hai cách chuyển

| Cách | Dùng khi | Người dùng làm gì |
|---|---|---|
| **Chuyển một chạm** (Q3) | Đổi domain, cùng trình duyệt | Bấm một nút ở trang cũ, xác nhận ở trang mới |
| **File hoặc mã** (Q2) | Đổi máy, đổi trình duyệt | Tải file `.json` hoặc sao chép mã, rồi nhập ở máy kia |

Chuyển một chạm là cách chính khi đổi domain. Nhiều người vào từ Facebook, có thể đang dùng trình duyệt trong ứng dụng, nơi tải file có thể không chạy. Mã sao chép là đường dự phòng.

## Dữ liệu nào được chuyển

| Key | Chuyển | Cách gộp khi máy nhận đã có dữ liệu |
|---|---|---|
| `jp:quiz:wrong` | Có | Theo từng câu: giữ bản có `t` mới hơn; bằng nhau → `w` lớn hơn. Quá 1.000 câu → bỏ câu cũ nhất, như hiện nay |
| `jp:game:shop` | Có | `stars`, `best`: lớn hơn thắng, theo từng màn. `coins`: lấy số lớn hơn, **không cộng**. `unlockAll`: một bên bật thì bật. Âm thanh: giữ của máy nhận nếu đã có |
| `jp:game:ship`, `jp:game:ship-kanji`, `jp:game:rail` | Có | `stars`, `best`, `unlockAll` như trên. Cài đặt (âm thanh, tốc độ, tàu, cách trả lời): giữ của máy nhận nếu đã có |
| `jp:pairs:learned` | Có | Hợp hai danh sách |
| `jp:last-lesson` | Có | Giữ của máy nhận; chưa có thì lấy từ bản nhập (key này không lưu thời điểm) |
| `jp:theme`, `jp:font-scale`, `jp:pitch:show`, `jp:audio:auto` | Có | Như `jp:last-lesson` |
| `jp:known` | Không | `sessionStorage`, chỉ sống trong một trang |
| `jp:probe` | Không | Khóa thử, xóa ngay |

**Nhập hai lần phải ra kết quả như một lần.** Vì vậy xu lấy số lớn hơn chứ không cộng.

Giới hạn đã biết: câu đã nhớ (đã xóa khỏi danh sách sai) ở máy nhận có thể xuất hiện lại nếu bản nhập còn giữ, vì dữ liệu không ghi lại việc xóa. Cặp từ đã bỏ dấu "Đã nhớ" cũng vậy. Chấp nhận.

## Định dạng

```json
{
  "app": "lu-jp",
  "v": 1,
  "exportedAt": "2027-01-05T08:00:00.000Z",
  "data": { "jp:quiz:wrong": "<chuỗi đúng như trong localStorage>" }
}
```

- `data` giữ chuỗi gốc. Khi nhập, mỗi key đi qua hàm parse sẵn có (`parseStore`, `parseProgress`, `parseLearned`…), nên mục hỏng tự bị bỏ.
- Key lạ → bỏ qua và báo số mục bị bỏ. `v` lớn hơn bản đang chạy → từ chối, nhắc tải lại trang.
- **Mã** = JSON trên, nén gzip, đổi sang base64url, tiền tố `1g.`. Trình duyệt không có `CompressionStream` → không nén, tiền tố `1j.`.
- Kích thước ước tính trên dữ liệu giả lập (câu sai + 192 màn game), sau nén: 300 câu sai ≈ 6,4 KB; tối đa 1.000 câu ≈ 15,5 KB. Phải thử truyền qua URL trên máy thật (Q3).

## Quyết định

| # | Nội dung | Trạng thái |
|---|---|---|
| D1 | Khi nhập **chỉ gộp**, không có lựa chọn ghi đè | User chốt 2026-12-30 |
| D2 | Trang `/backup/`, tên "Sao lưu tiến độ" (tiếng Anh: "Back up progress"); link ở chân trang và cạnh "Câu hay sai" ở trang chủ. Tên URL trung tính vì bản `/en/` giữ nguyên phần đường dẫn | User chốt 2026-12-30 |
| D3 | Khi đổi domain, chỉ người **có tiến độ** ở domain cũ thấy lời nhắc | Đề xuất, chờ duyệt |
| D4 | Sau khi bật 301, domain cũ **giữ riêng `/backup/`** để người quay lại muộn vẫn lấy được tiến độ | User chốt 2026-12-30; phải thử cấu hình Cloudflare (Q5) |

## Ràng buộc

- Không backend: dữ liệu chỉ đi giữa các trình duyệt của người dùng. Phần sau `#` của URL không nằm trong yêu cầu gửi lên máy chủ.
- **Không bao giờ tự nhập từ link.** Ai cũng tạo được link có `#…`, nên luôn hiện tóm tắt và chờ người dùng bấm xác nhận.
- Nội dung nhập là dữ liệu không tin cậy: giới hạn 1 MB (tính cả sau giải nén), hiển thị bằng `textContent`.
- Truy cập storage chỉ qua `lib/storage.ts` (luật 7). Không đổi ID (luật 2).
- Mọi key trong `KEYS` phải được khai là "chuyển" hoặc "không chuyển"; sót thì test fail. Nhờ vậy key mới không bị quên.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-loi-sao-luu.md) | Lõi: đóng gói, đọc, gộp, ghi an toàn + test | | ✅ 2026-12-30 |
| [Q2](q02-trang-sao-luu.md) | Trang `/backup/`: file và mã | Q1 | ✅ 2026-12-30 |
| [Q3](q03-chuyen-mot-cham.md) | Chuyển một chạm giữa hai domain, lời nhắc | Q2, D3 | |
| [Q4](q04-e2e-tai-lieu.md) | e2e, thử máy thật, chính sách, tài liệu | Q2, Q3 | |
| [Q5](q05-doi-domain.md) | Quy trình đổi domain và bật 301 | Q4, đã mua domain | |

Q1 → Q2 dùng được ngay, không cần chờ domain. Q3 viết và test được trước, chỉ bật khi có domain.

## Lưu ý khi merge

- `feat/da-ngon-ngu` (PR #40) chưa merge và không cần chờ. Trang `/backup/` làm trên `main`, mọi chữ giao diện gom ở một chỗ (`lib/backup-text.ts`). Khi PR đó merge: chuyển trang vào `pages/[...lang]/` và đưa chữ vào `i18n/vi.ts`, `en.ts`.
- `feat/quiz-dau-truong` thêm key `jp:game:arena`: nhánh nào merge sau thì khai cách gộp cho key đó.
