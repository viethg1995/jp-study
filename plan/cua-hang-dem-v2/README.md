# Cửa hàng 数え v2: nhịp chơi + giao diện game (phần chung)

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.
Game gốc: [cua-hang-dem/](../cua-hang-dem/README.md) (Q1–Q8 đã xong 2026-12-14).

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-17)

Game đơn điệu, chưa cuốn hút. User chọn làm **gói P1 (nhịp chơi + cảm giác)** và **sửa giao diện theo skill `threejs-game-ui-designer`**. Gói P2 (thêm nội dung: đơn nhiều món, khách đặc biệt, ca hỗn hợp, thêm mẫu câu) và P3 (tiêu xu nâng cấp cửa hàng, nhiệm vụ ngày, bộ sưu tập tem, chế độ vô tận) **chưa làm**, chờ đánh giá sau P1.

## Hiện trạng (đo 2026-12-17, ảnh chụp bản build 1280×900 và 375×800)

| # | Vấn đề | Bằng chứng |
|---|---|---|
| H1 | Nhịp đứt: mỗi khách phải bấm "Khách tiếp →", kể cả khi trả lời đúng | `controller.ts` `onResult` → chờ `next()` |
| H2 | Màn chơi không vừa một màn hình | 375×800: trang cao ~1.250px (cảnh 3D → bong bóng → kệ → giỏ → phản hồi); nút "Khách tiếp" nằm dưới mép màn hình, phải cuộn khi đồng hồ đang chạy. 1280×900: nút "Giao hàng" sát đáy |
| H3 | Thiếu trạng thái game | Không tạm dừng, toàn màn hình, nhạc nền, chỉnh âm thanh trong lúc chơi; không có banner mốc combo. Phi thuyền / Đường ray đã có `common/fullscreen.ts`, `common/music.ts` |
| H4 | Thông tin chính nằm xa khách | Câu gọi món ở dưới cảnh 3D; thanh kiên nhẫn là progress bar web mảnh, không gắn với khách |
| H5 | Cùng một lựa chọn ở hai chỗ | Bật 3D: 6 món vừa trên kệ 3D vừa ở hàng nút chip bên dưới |
| H6 | HUD kiểu hàng chữ web | ♥ / "Khách 1/8" / xu là chữ thường xếp ngang; combo bị ẩn khi ≤ 1 |
| H7 | Màn thiết lập là form web | Thẻ radio + 5 checkbox |
| H8 | Phản hồi là hộp cảnh báo | Hộp hồng chèn dưới khay, che lựa chọn tiếp, bắt buộc bấm; chip giỏ dạng viên thuốc |
| H9 | Bấm cơ học | Đơn やっつ = bấm 8 lần cùng một món, không luyện gì thêm |
| H10 | Lỗi chữ | Câu dịch "Cho tôi 8 Táo." (nghĩa món giữ chữ hoa đầu khi chèn giữa câu) |

Điểm tốt giữ nguyên: lõi game hàm thuần (`session.ts`), cảnh 3D và nút DOM gọi cùng hàm; bản 2D dự phòng; tôn trọng `prefers-reduced-motion`.

## Quyết định cần user chốt

| # | Đề xuất | Lựa chọn khác |
|---|---|---|
| D1 | Trả lời **đúng** → tự sang khách sau **1,2 giây**; **sai / hết giờ** → dừng, chờ bấm (để đọc giải thích) | Luôn tự chuyển; giữ như cũ |
| D2 | **Đếm to khi bỏ vào giỏ** chỉ bật ở **Màn 1–2**; Màn 3–4 và khi bật "Chỉ nghe" thì không đếm lúc chơi, chỉ đếm lại sau khi giao (lý do: đếm to lúc chơi biến đề nghe thành "bấm tới khi nghe giống câu khách nói") | Đếm ở mọi màn; tùy chọn trong ⚙ |
| D3 | **Giờ cao điểm** khi combo ≥ 5: xu cơ bản ×2 tới khi sai; **không ảnh hưởng sao** | Cộng thêm thời gian; chỉ hiệu ứng, không thưởng |
| D4 | **Nhạc nền** dùng lại `common/music.ts`, mặc định bật, lưu trong `jp:game:shop` (thêm trường `music`, giữ `v: 1`, thiếu trường → mặc định) | Không thêm nhạc |
| D5 | Vào ca là **toàn trang** (`createFullscreen`, như Phi thuyền); nút Back trình duyệt = về màn thiết lập | Nút ⛶ tùy chọn |

## Kiến trúc (không đổi luồng)

- Luật mới (giờ cao điểm, tâm trạng khách, nhãn đếm) là **hàm thuần** trong `lib/game/shop/`, có unit test; controller / cảnh 3D chỉ hiển thị.
- **Không thêm dữ liệu tiếng Nhật mới.** Đếm to dùng `readings` sẵn có trong `data/game/shop.json` (từ `counters.json`). Chữ mới trên giao diện viết tiếng Việt; không tự đặt câu tiếng Nhật mới (CLAUDE.md luật 5).
- Không key localStorage mới (chỉ thêm trường vào `jp:game:shop`) → `check:storage` không đổi bảng. Không đổi schema `data/` → `check:schema` không đổi.
- Mọi thao tác vẫn có nút DOM / phím tương đương; bản 2D vẫn chơi trọn vẹn.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-khung-choi.md) | Khung chơi cố định một màn hình: toàn trang, HUD đè cảnh, bong bóng cạnh khách, khay đáp án ở đáy, tạm dừng, ⚙, nhạc nền; bỏ hàng nút trùng khi 3D | | ✅ 2026-12-17 (⚙ gộp vào màn tạm dừng) |
| [Q2](q02-phan-hoi.md) | Phản hồi dạng thông báo trên cảnh + tự sang khách khi đúng (D1) | Q1 | ✅ 2026-12-17 |
| [Q3](q03-dem-to.md) | Đếm to khi bỏ hàng vào giỏ (D2) | Q1 | ✅ 2026-12-17 |
| [Q4](q04-tam-trang-khach.md) | Mặt khách đổi theo kiên nhẫn, thay thanh tiến trình | Q1 | ✅ 2026-12-17 |
| [Q5](q05-gio-cao-diem.md) | Giờ cao điểm combo ≥ 5: banner, nhạc nhanh, xu ×2 (D3) | Q1, Q2 | ✅ 2026-12-17 |
| [Q6](q06-man-thiet-lap.md) | Màn thiết lập kiểu mặt tiền cửa hàng; tùy chọn chuyển vào ⚙ | Q1 | ✅ 2026-12-17 |
| [Q7](q07-hoan-tat.md) | Sửa lỗi chữ hoa, e2e (gồm 375px), chụp kiểm tra theo skill, STATUS | Q1–Q6 | ✅ 2026-12-17 |

Q2, Q3, Q4, Q6 làm song song được sau Q1.
