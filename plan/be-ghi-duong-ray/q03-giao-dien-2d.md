# Q3 — Trang game và cảnh 2D

Phụ thuộc: Q2. Phần chung: [README.md](README.md).

## Mục tiêu

Trang `/chia-the/duong-ray/` chơi được trọn một màn trên PC và điện thoại bằng cảnh Canvas 2D. Cảnh 3D thêm ở Q4 theo cùng hợp đồng.

## File

| File | Nội dung |
|---|---|
| `pages/chia-the/duong-ray/index.astro` | Trang, SEO, nhúng danh sách tuyến / màn |
| `components/game/RailGame.astro` | Khung thiết lập, HUD, biển, bảng đáp án, tổng kết + CSS |
| `lib/game/rail/controller.ts` | Nối DOM ↔ session ↔ cảnh |
| `lib/game/rail/scene-types.ts` | Hợp đồng cảnh + vị trí đường ray (2D và 3D dùng chung) |
| `lib/game/rail/render2d.ts` | Cảnh Canvas 2D |
| `lib/game/rail/progress.ts` | Tiến độ `jp:game:rail`: sao, điểm, mở khóa, tốc độ |

## Màn hình

1. **Thiết lập:** nhóm từ → chế độ → màn (kèm sao, khóa) → từ vựng (từ bài của màn tới bài 50, hoặc N3) → tốc độ. Chế độ Phân nhóm chỉ hiện với động từ và không có dòng từ vựng (vốn từ theo màn).
2. **Đang chơi:**
   - HUD: mạng, điểm, combo, chặng, ngã rẽ 7/15 (câu quay lại: "Ôn lại"), nút tạm dừng. Nút âm thanh thêm ở Q5.
   - Bảng đề nổi bật: từ gốc + thể cần chia, vd `書きます → Thể て`. Nhận thể: dạng đã chia + "Đây là thể nào?".
   - 3 biển chữ (DOM, `<button>`) đặt trên 3 nhánh; nhánh đang chọn có viền + dấu ✓, không chỉ phân biệt bằng màu.
   - Thanh thời gian tới điểm chốt.
3. **Trật ray:** lớp phủ hiện nhánh đã chọn, đáp án đúng, quy tắc, nghĩa của từ; nút "Tiếp tục" nhận sẵn tiêu điểm.
4. **Tổng kết:** sao, điểm, số câu đúng, combo, danh sách câu sai (đề → đáp án + link bảng chia), "Chơi lại", "Màn tiếp", "Đổi tùy chọn".

## URL

`?nhom=dong-tu&che-do=chia&man=te&bai=14` và `&sach=n3`. Giá trị lạ thì về mặc định; `bai` thấp hơn bài của màn thì nâng lên bài của màn. Màn đang khóa vẫn mở được từ URL.

Thêm, như Phi thuyền: `toc-do`, `seed` (cố định bộ câu, cho e2e), `3d=0` (ép cảnh 2D; ở Q3 chưa có tác dụng).

## Tiến độ: `jp:game:rail`

```json
{"v":1,"stars":{"dong-tu-te-chia":3},"best":{"dong-tu-te-chia":240},"music":true,"sfx":true,"speakHit":true,"unlockAll":false,"speed":"vua"}
```

- Slot = `<nhóm từ>-<màn>-<chế độ>` (Phân nhóm: `dong-tu-nhom-14-nhom`). Từ N3 và giới hạn bài khác mặc định vẫn tính vào cùng slot.
- Ba trường âm thanh có sẵn từ đây để Q5 không phải đổi dạng dữ liệu.
- Hỏng / sai phiên bản → rỗng. Ghi kết quả chỉ giữ giá trị tốt nhất.
- Mở khóa theo README, gồm chuỗi riêng của Phân nhóm.
- Đăng ký trong `lib/storage.ts` (`KEYS`) và bảng ở `.claude/rules/web.md`.

## Cảnh 2D

Nhìn từ trên chéo xuống: đường ray chạy dọc, tàu ở dưới, ghi chia 3 nhánh ở trên. Cần: tàu chạy, ghi chuyển khi đổi nhánh, tàu vào nhánh, đường cụt, vào ga.

## Trợ năng

- Chơi trọn màn chỉ bằng bàn phím. Esc = tạm dừng.
- Phím tắt chung bỏ qua Enter / Space khi tiêu điểm đang ở một nút, để một lần nhấn không vừa chọn vừa chốt.
- ← → và 1 / 2 / 3 chuyển cả tiêu điểm sang biển vừa chọn; nếu không, Enter sẽ chọn lại biển cũ đã chạm trước đó.
- Bỏ qua phím giữ lặp (`event.repeat`). Nút "Tiếp tục" chỉ nhận sau 0,4 giây, để Enter bấm đúng lúc trật ray không tắt mất lời giải thích.
- Kết quả mỗi ngã rẽ đọc qua vùng `aria-live`.
- Ẩn tab thì tự tạm dừng.

## Kiểm

- Chụp màn hình 1280px và 375px, sáng / tối, cỡ chữ Đại: biển dài nhất (`楽しみにしていませんでした`, `ハンサムじゃありませんでした`, "Quá khứ phủ định thể thường") tối đa 3 dòng, không tràn, không dưới 12px.
- Token màu mới có đủ giá trị sáng + tối (`theme-tokens.test.ts`, `check:tokens`).
- Chơi thử mỗi chế độ một màn, chỉnh bảng thời gian ở Q2 nếu quá gấp.
- Unit test `progress`: dữ liệu hỏng, slot lạ, giữ kết quả tốt nhất, mở khóa.
- `check:storage` và `npm run build` pass.

## Sai khác so với spec

Xong 2026-12-16. Build pass; đã chơi thử bằng trình duyệt tự động ở 1280px và 375px, sáng / tối, cỡ chữ Tiểu / Đại.

- **Cảnh nhìn thẳng từ trên xuống**, không chéo. Tàu đứng yên trên màn hình, đường ray trôi; ghi hiện ra ở khoảng nửa sau quãng đường. 3 biển treo cố định phía trên.
- **Chưa bẻ ghi:** tàu phanh ngay trước ghi, không vào nhánh nào (vào nhánh giữa thì dễ hiểu nhầm khi nhánh giữa là đáp án đúng).
- Thêm `lib/game/rail/sign-text.ts`: chỗ ngắt dòng và cỡ chữ của biển, có unit test trên mọi dạng chia.
- Bộ màu `--color-rail-*` (13 màu, sáng + tối) trong `tokens.css`, canvas đọc trực tiếp.
- Nhấn Enter khi tiêu điểm ở biển đang chọn = chốt (bấm nút lần hai). Sang ngã rẽ mới, tiêu điểm về khung chơi.
- Điện thoại không hiện số 1–3 trên biển. Dòng hướng dẫn chỉ hiện ở 2 ngã rẽ đầu.
- `3d=0` được giữ trên URL nhưng chưa có tác dụng (Q4).
- Chưa ghi câu sai vào `jp:quiz:wrong`, chưa có âm thanh và lối vào (Q5).
