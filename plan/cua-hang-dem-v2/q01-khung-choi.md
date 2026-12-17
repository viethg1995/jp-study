# Q1: Khung chơi cố định một màn hình

Phần chung: [README.md](README.md). Chữa H2, H3, H4, H5, H6.

## Việc làm

1. **Toàn trang (D5):** bấm "Mở cửa hàng" → `createFullscreen(backToSetup, "shop-full")` (`common/fullscreen.ts`, như Phi thuyền). Thoát: nút ✕ trong HUD, nút Back trình duyệt, kết thúc ca.
2. **Bố cục màn chơi** = một khung cao `100dvh` (trừ safe-area), không cuộn:
   - **Cảnh** chiếm phần còn lại (`flex: 1`), không còn `aspect-ratio` cố định.
   - **HUD đè lên góc cảnh** (lớp `pointer-events: none`, chỉ nút có `auto`):
     - trái trên: ♥ mạng + "Khách 3/8" (chữ số `tabular-nums`, ô rộng cố định);
     - phải trên: 🪙 xu (ô rộng cố định, đếm tăng) + nút ⏸ và ⚙ (≥ 44px);
     - combo luôn có chỗ (hiện "×0" mờ) để HUD không nhảy.
   - **Bong bóng thoại** neo cạnh khách (vị trí chiếu từ cảnh 3D; bản 2D: neo cạnh avatar). Nút 🔊 trong bong bóng.
   - **Khay đáp án ở đáy**: Bán hàng = giỏ + "Bỏ hết" + "Giao hàng"; chế độ chọn = lưới 2×2 lựa chọn. Chiều cao khay cố định theo chế độ.
3. **Bỏ hàng nút trùng khi 3D (H5):** kệ chỉ bấm trên cảnh. Hàng nút DOM vẫn còn nhưng chuyển `sr-only` (trình đọc màn hình, Tab), thêm phím **1–6** chọn ô kệ, **Backspace** bỏ món cuối, **Enter** giao. Bản 2D giữ nguyên lưới nút có hình.
4. **Tạm dừng:** nút ⏸, phím **Esc / P**, tự dừng khi ẩn tab (`visibilitychange`). Dừng đồng hồ kiên nhẫn, giọng khách, nhạc; lớp phủ "Đang tạm dừng" với Tiếp tục (chính) / Về màn chọn. Cần thêm `pause()` / `resume()` vào `ShopScene` (dừng vòng vẽ).
5. **⚙ trong game** (bảng nhỏ, cũng tạm dừng ca): Furigana, Âm thanh, Nhạc nền, Chỉ nghe. "Giới hạn thời gian" và "Cảnh 3D" chỉ đổi ở màn thiết lập (đổi giữa ca phức tạp, không cần).
6. **Nhạc nền (D4):** `musicStart()` khi vào ca, `musicStop()` khi thoát / tổng kết, `setMusicDucked(true)` khi khách nói. Trường `music` trong `jp:game:shop` (`progress.ts`, thiếu → `true`).

## Không đổi

`session.ts`, `orders.ts`, dữ liệu, schema.

## Test

- Unit (`shop.test.ts`): `parseProgress` thiếu `music` → `true`; giá trị sai kiểu → `true`.
- e2e (`shop.spec.ts`), desktop + mobile 375×800:
  - vào ca → `html.game-full`; nút Giao hàng / lựa chọn nằm trong khung nhìn **không cần cuộn**;
  - ⏸ → đồng hồ đứng (giá trị thanh không đổi sau 1s), Tiếp tục → chạy lại; Esc tạm dừng;
  - 3D bật: hàng nút kệ không hiển thị nhưng phím 1–6 thêm được món; Back trình duyệt → màn thiết lập;
  - không lỗi JS.

## Sai khác so với spec

Xong 2026-12-17. Gate: `npm run build` pass (unit 0 lỗi, `astro check` 0 lỗi); e2e `shop.spec.ts` 30/30 (desktop + mobile, gồm 3 ca mới của Q1).

- **Nút ⚙ riêng gộp vào màn tạm dừng:** ⏸ (Esc / P) mở lớp phủ có Tiếp tục, Thoát và 4 ô cài đặt (Furigana, Âm thanh, Nhạc nền, Chỉ nghe) — ô là bản sao của ô ở màn thiết lập (`data-mirror`), đổi ở đây đổi luôn ô gốc. Một nút thay hai nút trên HUD hẹp. "Giới hạn thời gian" / "Cảnh 3D" vẫn chỉ ở màn thiết lập.
- **Bong bóng thoại neo cạnh ngực khách, không phải đầu:** neo ở đầu thì bong bóng che cột trái của kệ (đã thấy che 卵 khi chụp). Neo ngực → bong bóng nằm trước mặt quầy, chỗ trống. Hàm cảnh `bubbleAnchor()`.
- **Điện thoại (< 40rem): bong bóng nằm ngay dưới cảnh**, không đè lên cảnh (cảnh hẹp, đè sẽ che kệ). Cảnh 3D ở màn dọc cao tối đa 105vw (cao hơn thì camera lùi xa, vật nhỏ xíu).
- **2D: HUD nằm trong luồng** (không đè), vì không có cảnh để đè; ở 375px HUD gọn lại (ẩn chữ "Combo") để một hàng.
- Combo luôn có chỗ trên HUD ("×0" mờ, ≥ 2 thì đậm màu nhấn).
- Phím ⌫ bỏ món **vừa lấy** gần nhất còn trong giỏ; thêm phím **R** nghe lại. Gợi ý phím hiện dưới khay (ẩn trên cảm ứng / màn hẹp); nút kệ 2D có số 1–6 ở góc.
- `speakJa` (`common/sfx.ts`) thêm tham số tùy chọn `onEnd` và trả về đã đọc hay chưa (để hạ nhạc khi khách nói); chỗ gọi cũ không đổi.
- e2e: helper `answerRight` / `answerWrong` lấy hàng bằng phím Enter trên nút kệ (khi 3D, hàng nút chỉ hiện lúc có tiêu điểm).

Chụp kiểm tra (1280×900, 375×800; Bán hàng 2D/3D, Thu ngân 3D, phản hồi sai, tạm dừng): nút Giao hàng / lựa chọn / "Khách tiếp" trong khung nhìn, HUD một hàng, không che kệ. Còn lại:
- Màn hình dọc bật 3D và màn 2D rộng: còn một khoảng trống giữa nội dung và khay (cảnh không giãn thêm được mà không làm vật nhỏ đi). Để Q4 / Q6 dùng (thanh kiên nhẫn quanh khách, kệ 2D lớn hơn).
- Chưa chụp chế độ tối và chưa thử trên điện thoại thật (Q7).
