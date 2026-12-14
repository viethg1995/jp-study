# Q7: Luyện viết trong modal thẻ 2 mặt, ẩn mọi gợi ý về chữ

## Vấn đề (user báo 2026-12-13)

- Khối Luyện viết nằm dưới khối "Cách viết" ở cột phải trang `/kanji/字/` làm trang bị hở một khoảng trống lớn và nhìn thô.
- Khi luyện viết phải ẩn toàn bộ gợi ý về chữ để người học nhớ lâu hơn. Bản cũ vẫn hiện chữ mờ trong khung, và ở trang theo bài còn hiện chữ to bên cạnh khung lẫn trên dãy chữ.

## Spec (user duyệt 2026-12-13)

**Trang chữ.**
- Bỏ khối Luyện viết. Thanh nút của khối Cách viết (slot `actions` của `StrokeOrder`) có thêm nút **✍ Luyện viết** và **🖨 In giấy luyện**.
- Bấm Luyện viết sẽ mở `WritingModal` (`<dialog>`, trên điện thoại < 40rem thì toàn màn hình, backdrop làm mờ trang). Đóng bằng ✕, Esc hoặc bấm ra ngoài (chỉ đóng khi cả lúc nhấn lẫn lúc nhả đều ở ngoài, nên kéo nét lỡ ra ngoài không đóng modal). Đóng rồi mở lại vẫn giữ tiến độ.

**Thẻ 2 mặt** (`WritingFlipCard.astro` + `lib/writing-card.ts`, dùng chung cho modal và trang theo bài), lật 3D bằng rotateY; khi bật `prefers-reduced-motion` thì đổi mặt tức thì:
- **Mặt viết** (mở trước): đề "Hán-Việt · nghĩa · số nét", **không hiện chữ**, **bỏ hẳn nút Chữ mờ** (nét chuẩn vẫn nằm trong `.wp-ghost` nhưng luôn ẩn); các nút Gợi ý nét, ↻ Viết lại, ⇄ Xem cách viết.
- **Mặt cách viết**: hình động và từng nét một màu, có số thứ tự, do JS vẽ theo chữ đang luyện; nút ⇄ Quay lại viết và ↻ Xem lại hình động. Mặt đang ẩn có `inert` + `aria-hidden`.

**Ảnh nhắc.** Có hai bộ đếm riêng, về 0 khi Viết lại hoặc đổi chữ:
- bấm Gợi ý nét từ lần thứ 3 (như Q6);
- lật sang mặt cách viết từ lần thứ 3: ảnh hiện **lúc lật về mặt viết**, vì lớp phủ nằm ở khung viết.

**Trang theo bài.**
- Dãy chữ chỉ hiện số thứ tự 1…N; chữ chỉ hiện ra sau khi đã viết xong, kèm ✓ hoặc số lần sai.
- Bỏ chữ to bên cạnh khung viết. Dùng thẻ 2 mặt; slot `nav` dưới khung chứa ← Chữ trước / Chữ sau → và "Chữ i/N".
- Nút In cả bài vẫn giữ (in là thao tác chủ động nên được phép lộ chữ).

## Thay đổi code

- Mới: `WritingFlipCard.astro`, `WritingModal.astro`, `lib/writing-card.ts`.
- Xóa: `WritingPad.astro`.
- `WritingPadController.nag()` chuyển thành hàm public.
- `WritingCanvas`: bỏ phần CSS bật/tắt chữ mờ.

## Test

E2E `kanji-writing.spec.ts`, chạy cả desktop và mobile:
- modal: không lộ chữ, không có nút Chữ mờ, mặt sau có `aria-hidden`;
- viết hoàn thành → Esc → mở lại vẫn giữ tiến độ → Viết lại;
- sai thứ tự / ngược chiều / tự gợi ý;
- lật sang mặt cách viết thấy 4 nét và số 1–4; ✕ đóng được; bấm ngoài đóng được (chỉ kiểm trên desktop);
- ảnh nhắc theo số lần gợi ý và theo số lần lật;
- trang theo bài: dãy số không lộ chữ, đề NHẤT; viết hết bài thì chip hiện chữ.

Khi test, tọa độ nét được đo bằng một path tạm, vì `.wp-ghost` bị `display: none`.

## Sai khác so với spec

- Q8 (2026-12-13): bỏ luật lật ≥ 3 lần thì hiện ảnh; ảnh nhắc chuyển sang gợi ý ≥ 4 lần hoặc tổng sai ≥ 3 lần.
- Sửa lag (2026-12-13, user báo "hơi lag"): backdrop dùng `backdrop-filter: blur(6px)` làm trình duyệt phải làm mờ lại cả trang ở mỗi khung hình khi vẽ trong modal. Đo bằng Playwright: trung bình 58–76ms/khung (13–17 fps, có khung tới 183ms); bỏ blur thì còn 16,7ms (60 fps). Lật 3D không ảnh hưởng. Đã bỏ blur, thay bằng nền màu `canvas` đục 92% (vẫn che được chữ phía sau).
- `WritingPadController`: tính ma trận tọa độ (`getScreenCTM().inverse()`) một lần lúc đặt bút, không tính lại ở mỗi `pointermove`.
