# Game "Bẻ ghi đường ray": phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-16)

- Làm game tiếp theo trong danh sách đã đề xuất: **luyện chia thể**. Phần này mới chỉ có trắc nghiệm.
- Tàu chở một từ chạy tới ngã rẽ; người chơi bẻ ghi vào nhánh có dạng chia đúng.

## Số liệu (đo 2026-12-16 trên `data/conjugation.json`)

| Nhóm từ | Minna | N3 | Số thể |
|---|---|---|---|
| Động từ | 339 (nhóm I 169, II 98, III 72) | 252 (I 136, II 90, III 26) | 20 |
| Tính từ い | 72 | 21 | 11 |
| Tính từ な | 36 | 59 | 12 |

**Số dạng "chia sai" thật** (`badForms`, từ Minna):

- Động từ nhóm I ở thể て / た / たら: từ 2 dạng trở lên (書いで, 書って, 書んで…).
- Đa số ô còn lại: đúng **1** dạng (書かない → 書きない).
- **Không có dạng nào:**
  - nhóm I ở các thể ます / ません / ました / ませんでした / ましょう / たい;
  - nhóm II ở thể từ điển, khả năng, cấm chỉ, ば, bị động;
  - 来ます và 4 từ cùng kiểu ở các thể từ điển, khả năng, cấm chỉ, ば, bị động.

→ Không thể chỉ dùng dạng chia sai làm nhánh. Phải bù bằng **thể khác của chính từ đó**, như quiz chia thể đang làm.

**Độ dài:** dạng dài nhất 14 ký tự (động từ ませんでした, tính từ な じゃありませんでした).

**File tải:** bảng chia đã có sẵn tại `/chia-the/quiz/<nhóm>-<sách>.json` (`conjPath`). File lớn nhất là `dong-tu-minna.json`, 476 KB chưa nén.

## Quyết định (user chốt 2026-12-16)

| # | Quyết định |
|---|---|
| D1 | **Không dữ liệu mới, không pipeline.** Câu sinh bằng `conjItems` (`lib/quiz/conjugation.ts`), giữ nguyên ID (`c-to:mn-06-007:te`, `c-which:…`, `c-group:…`) để ghi chung vào `jp:quiz:wrong` |
| D2 | **3 chế độ:** Chia thể (`c-to`), Nhận thể (`c-which`), Phân nhóm (`c-group`, chỉ động từ) |
| D3 | **Màn xếp theo nhóm thể**, không theo 50 bài (bảng "Tuyến và màn") |
| D4 | Từ lấy tới bài học thể của màn (mặc định, cũng là mức thấp nhất), người chơi nâng được tới bài 50; có lựa chọn từ N3 |
| D5 | Luật chơi viết riêng ở `lib/game/rail/`, không ép vào `ShipSession`. Tốc độ, toàn màn hình, công tắc âm thanh tách ra `lib/game/common/` (Q1) |
| D6 | Cảnh 3D (three.js tải động) + Canvas 2D dự phòng. Route `/chia-the/duong-ray/`, key tiến độ `jp:game:rail` |

## Luật chơi

- **Một màn = 15 ngã rẽ**, chia 3 chặng × 5, chặng sau nhanh hơn. Mỗi lúc chỉ có **một** ngã rẽ cần trả lời.
- **Mỗi ngã rẽ 3 nhánh:** trái / giữa / phải, vị trí trộn ngẫu nhiên, đúng một nhánh đúng.
- **Bẻ ghi:** ← → chuyển nhánh, 1 / 2 / 3 chọn thẳng, hoặc chạm vào biển. Đổi ý được tới **điểm chốt** (ngay trước ghi). Enter / chạm lại nhánh đang chọn = chốt sớm, tàu tăng tốc; chưa chọn nhánh nào thì Enter không có tác dụng.
- **Đúng:** 10 điểm + 2 cho mỗi bậc combo (tối đa 10 bậc, như Phi thuyền), tàu chạy tiếp, đọc to dạng đã chia. Có 0,7 giây chuyển cảnh không tính giờ trước ngã rẽ kế.
- **Sai, hoặc tới ghi mà chưa chọn:** tàu vào đường cụt, mất 1 mạng (có **5**), mất combo. Game **dừng thời gian**, hiện đáp án đúng + quy tắc (`explain`), bấm "Tiếp tục" mới chạy. Chọn sai (không tính trường hợp chưa bẻ ghi) → giữa khung hiện meme ảnh Shiba (dùng chung với luyện viết Kanji) + "Đường cụt chứ phải đường vào tim crush đâu mà đâm vào" 2,5 giây rồi mờ dần 1 giây (user thêm 2026-12-17); không chặn thao tác, "Tiếp tục" tắt luôn.
- **Câu sai quay lại** sau 3 ngã rẽ (hết ngã rẽ thì ngay cuối màn), câu sai trước ra trước. Mỗi câu quay lại tối đa 1 lần. Câu quay lại: sai vẫn mất mạng, đúng không cộng điểm và không đổi combo, không tính vào số ngã rẽ (HUD hiện "Ôn lại" thay cho "7/15"). Kết quả chấm sao và `jp:quiz:wrong` tính theo **lần đầu**.
- **Kết màn:** tàu vào ga (thắng) / dừng ở đường cụt (hết mạng). Sao dùng `starsOf`: qua màn 1★, đúng ≥ 80 % 2★, đúng hết 3★. Phải có 5 mạng thì mới đạt được 1★: sai 3 câu còn 80 % (2★), sai 4 câu còn 73 % (1★); với 3 mạng, cứ qua màn là đúng ≥ 87 %. Tốc độ chậm hơn "Vừa" tối đa 2★, như Phi thuyền.

## Tuyến và màn

"Từ tới bài" là giới hạn từ mặc định, **đồng thời là mức thấp nhất**: `upTo` của `conjItems` lọc cả từ lẫn thể, nên thấp hơn bài học thể thì màn thiếu hoặc hết câu (màn `te` ở bài 13: 0 câu). Người chơi chỉ nâng lên được, tối đa bài 50. Số từ đếm trên Minna.

### Động từ: Chia thể, Nhận thể

| Màn | Thể | Từ tới bài | Số từ |
|---|---|---|---|
| `lich-su` | ません, ました, ませんでした, ましょう, たい | 13 | 40 |
| `te` | て | 14 | 61 |
| `nai` | ない, なかった | 20 | 107 |
| `tu-dien-ta` | từ điển, た | 19 | 104 |
| `kha-nang` | khả năng | 27 | 144 |
| `y-dinh` | ý chí | 31 | 190 |
| `menh-lenh` | mệnh lệnh, cấm chỉ | 33 | 215 |
| `dieu-kien` | たら, ば | 35 | 231 |
| `bi-dong` | bị động | 37 | 250 |
| `sai-khien` | sai khiến, bị sai khiến | 50 | 334 |
| `tong-hop` | mọi thể trên | 50 | 339 |

- Số từ là số từ Minna ra được câu Chia thể ở màn đó (đo lại 2026-12-16 bằng `conjItems`). Vài từ không có thể khả năng / ý chí / bị động / sai khiến nên bị bỏ.
- Mọi màn × chế độ đều đủ 15 câu, với cả từ Minna lẫn N3; không màn nào phải ẩn.
- Thể bị sai khiến là thể ngoài giáo trình, quiz chỉ hỏi khi "đã học tới bài 50", nên màn `sai-khien` đặt bài 50.
- **Nhận thể ở màn có 1–2 thể:** 10 câu thể của màn + 5 câu thể của các màn trước trong cùng tuyến, chỉ lấy thể đã học tới bài đang chọn (vd `tu-dien-ta` ở bài 19 không có なかった của bài 20). Không trộn thì màn một thể (`te`, `kha-nang`, `y-dinh`, `bi-dong`, và `tu-dien-ta` với từ N3) có cả 15 câu cùng một đáp án. Chia thể không trộn.

### Động từ: Phân nhóm

| Màn | Từ | Số từ |
|---|---|---|
| `nhom-14` | Minna tới bài 14 | 61 |
| `nhom-25` | Minna tới bài 25 | 138 |
| `nhom-50` | Minna tới bài 50 | 339 |
| `nhom-n3` | N3 | 252 |

Vốn từ đã cố định theo màn nên chế độ này không hiện lựa chọn "từ tới bài".

### Tính từ い / な: Chia thể, Nhận thể

| Màn | Thể | Từ tới bài | い | な |
|---|---|---|---|---|
| `lich-su` | lịch sự: khẳng định, phủ định, quá khứ, quá khứ phủ định (な thêm bổ nghĩa danh từ) | 12 | 34 | 16 |
| `thuong` | thể thường: phủ định, quá khứ, quá khứ phủ định (な thêm khẳng định だ) | 20 | 43 | 19 |
| `noi` | て, trạng từ, điều kiện ば / なら | 35 | 51 | 26 |
| `tong-hop` | mọi thể trên | 50 | 72 | 36 |

Tính từ い không có câu thể thường khẳng định: dạng đó trùng với đề (悪い → 悪い) nên bộ sinh câu bỏ qua.

### Mở khóa

Màn đầu mỗi tuyến luôn mở. Màn sau mở khi màn trước có ≥ 1★ ở Chia thể hoặc Nhận thể. Phân nhóm là chuỗi riêng: `nhom-14` → `nhom-25` → `nhom-50`; `nhom-n3` luôn mở. Có công tắc "Mở tất cả", như Phi thuyền.

Màn ghi trên URL luôn chơi được dù đang khóa (link từ trang từng thể trỏ thẳng tới màn); kết quả vẫn lưu và mở màn kế như thường.

## Chọn 3 nhánh

Không gọi thẳng `makeOptions`: hàm này trộn đều các nhiễu gần nhất nên dạng chia sai có thể bị rơi mất.

| Chế độ | Hai nhánh sai |
|---|---|
| Chia thể | Ưu tiên `badForms` (có ≥ 2 thì lấy ngẫu nhiên 2); thiếu thì bù từ đầu `pool` của câu, bỏ mục đã dùng |
| Nhận thể | Bốc ngẫu nhiên 2 trong 4 tên thể đầu `pool` (đuôi giống nhất), để mỗi thể không luôn đi với đúng một cặp nhiễu. Thể trùng dạng (khả năng = bị động ở nhóm II) đã bị quiz loại khỏi `pool` |
| Phân nhóm | Cố định I / II / III theo thứ tự trái → phải, không trộn |

## Ràng buộc

- **Không backend, không bịa dữ liệu.** Đáp án đúng luôn từ `data/`. Dạng chia sai chỉ dùng làm nhánh sai, và khi báo lỗi phải hiện rõ dạng đúng.
- **Biển chữ ở 375px:** 3 cột, mỗi cột khoảng 115px. Một dòng chứa khoảng 8 ký tự, trong khi 300 dạng có phần đuôi ≥ 9 ký tự và tên thể dài tới 27 ký tự, nên cho **tối đa 3 dòng**: ngắt ở ranh giới chữ Hán / phần đuôi, và trước `じゃ`, `ありません`, `ません`, `でした`; tên thể ngắt theo từ. Chữ không nhỏ hơn 12px, không tràn. Trên điện thoại, chữ ở biển giữ cỡ gốc khi chọn cỡ chữ Trung / Đại.
- **Furigana luôn hiện** trên đề và biển.
- **Hiệu năng:** three.js chỉ tải trên trang game; chỉ tải bảng chia của nhóm từ × sách đang chọn.
- `prefers-reduced-motion`: dùng cảnh 2D, bỏ rung và lắc camera.
- localStorage qua `lib/storage.ts`, key đăng ký ở `.claude/rules/web.md`. Màu chỉ qua token (`check:tokens`).

## Giới hạn đã biết

- **来ます:** 来ない đọc こない (đúng) hay きない (sai) thì chữ hiển thị giống nhau nên bị loại. Game chưa luyện được lỗi này.
- **ら抜き** (食べれる, 来れる) không dùng làm nhánh sai (user chốt 2026-11-17 ở quiz chia thể).
- **Quy tắc chia** (`enrichment/conjugation/forms.json`) do AI soạn, đang chờ duyệt theo STATUS. Game dùng như trang quiz hiện nay; sửa quy tắc thì game tự theo.
- **Từ N3** làm đề bằng thể từ điển, nên màn `tu-dien-ta` với từ N3 chỉ hỏi thể た.

## Rà giao diện theo skill (2026-12-17)

Rà bằng `threejs-game-ui-designer` + `frontend-design` (máy tính / điện thoại, sáng / tối, cỡ chữ Đại), user duyệt sửa cả 10 mục:

1. Biển chọn sai: dấu ✗ đỏ + nền đỏ nhạt thay cho ✓ (✓ dễ đọc thành "đúng").
2. Chữ Nhật không bị bẻ giữa từ: danh sách "Cần ôn" (`white-space: nowrap` từng từ), tên màn (`word-break: keep-all`).
3. Tổng kết không có "Màn tiếp" → "Chơi lại" là nút nền đặc.
4. Điện thoại: "Khởi hành" + "Câu hay sai" ghim ở đáy màn thiết lập (chừa chỗ cho nút nổi CornerDock).
5. Cảnh 2D màn dọc: lúc trật ray tàu đẩy lên cao hơn (`DERAIL_Y_PORTRAIT`) để bảng lời giải không che cú đâm. Cảnh 3D chưa chỉnh.
6. Gợi ý phím / chạm nằm ngay dưới hàng biển, không đè đuôi tàu.
7. Tạm dừng: nền đường ray che kín cảnh, khung giữa kiểu biển tên ga, nút chính trước, công tắc âm thanh sau.
8. Tiêu đề "Vào đường cụt!" to hơn một bậc.
9. Mạng = 5 toa tàu nhỏ thay cho vạch xanh.
10. Sao ở hàng chọn màn to hơn, sao đạt màu vàng, sao thiếu xám đủ tương phản.

Thử cảnh 3D trên khung điện thoại (2026-12-17): màn dọc ổn. Màn ngang thấp (`orientation: landscape` và cao < 30rem) sửa thêm, chỉ CSS: bảng lời giải thành cột bên phải cao hết khung, hàng biển co sang trái (vẫn thấy ✗ / ✓ và tàu đâm); meme xếp ngang, ảnh theo chiều cao khung. HUD / bảng đề cho màn ngang chưa sắp lại (để sau nếu có phản ánh).

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-tach-chung.md) | Tách tốc độ, toàn màn hình, công tắc âm thanh của Phi thuyền ra `common/` | — | ✅ 2026-12-16 |
| [Q2](q02-loi-game.md) | Lõi game: màn, chọn 3 nhánh, máy trạng thái; unit test trên dữ liệu thật | Q1 | ✅ 2026-12-16 |
| [Q3](q03-giao-dien-2d.md) | Trang `/chia-the/duong-ray/`: thiết lập, HUD, cảnh 2D, tổng kết, tiến độ + mở khóa; chơi được trọn màn | Q2 | ✅ 2026-12-16 |
| [Q4](q04-canh-3d.md) | Cảnh 3D: tàu, ghi chuyển động, đường cụt, vào ga | Q3 | ✅ 2026-12-16 |
| [Q5](q05-am-thanh-tien-do.md) | Âm thanh, đọc từ, câu hay sai, lối vào | Q3 | ✅ 2026-12-16 |
| [Q6](q06-e2e-hoan-tat.md) | e2e, chạy lại toàn bộ e2e, STATUS | Q4, Q5 | ✅ 2026-12-17 |

## Phạm vi

- **Web:** `lib/game/common/*`, `lib/game/ship/*` (chỉ phần tách ở Q1), `lib/game/rail/*`, `components/game/RailGame.astro`, `pages/chia-the/duong-ray/index.astro`, `lib/storage.ts`, `lib/nav.ts`, `styles/tokens.css` (token cảnh game, đủ giá trị sáng + tối), `styles/game-full.css` (Q1), link vào game, e2e, `.claude/rules/web.md`.
- **Không** đụng pipeline, `data/`, schema, cách sinh câu của quiz chia thể.
