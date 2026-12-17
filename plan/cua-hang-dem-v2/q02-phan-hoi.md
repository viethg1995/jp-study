# Q2: Phản hồi trên cảnh + tự sang khách

Phần chung: [README.md](README.md). Chữa H1, H8. Phụ thuộc Q1.

## Việc làm

1. **Thông báo thay hộp cảnh báo:** phản hồi hiện thành dải gọn **trên cảnh, phía trên khay đáp án** (không chèn thêm khối làm khay nhảy chỗ).
   - Đúng: "✓ ありがとうございます！ +15 🪙" (câu cảm ơn đang dùng sẵn trong game), xu bay về ô xu ở HUD.
   - Sai: "✗ Khách cần: りんご 8つ — やっつ" + link "Xem bảng cách đọc", lựa chọn đúng sáng viền xanh như hiện tại.
   - Hết giờ: "⏰ Khách đã đi mất" + đáp án.
2. **Tự sang khách (D1):** đúng → sau **1.200ms** tự gọi `next()`; có nút "Tiếp →" nhỏ để bấm sớm. Sai / hết giờ → dừng, nút "Khách tiếp →" (Enter / Space) như cũ.
   - Hẹn giờ tự chuyển bị hủy khi tạm dừng (Q1), mở lại khi tiếp tục; hủy khi thoát ca.
   - `prefers-reduced-motion`: vẫn tự chuyển (không phải chuyển động), chỉ tắt hiệu ứng bay xu.
3. Trình đọc màn hình: dải phản hồi là `aria-live="polite"`; tiêu điểm chuyển về khay khi sang khách mới.

## Test

- e2e: trả lời đúng → không bấm gì, sau ~1,5s đã sang "Khách 2/8"; trả lời sai → sau 2s vẫn ở khách 1, có nút "Khách tiếp"; tạm dừng trong 1,2s sau khi đúng → không tự chuyển cho tới khi tiếp tục.
- Test hiện có dùng nút "Khách tiếp" cho đơn đúng phải sửa theo luồng mới.

## Sai khác so với spec

Xong 2026-12-17.
- Phản hồi giữ khối hiện có (Q1 đã đặt nó nổi ở đáy khu cảnh, ngay trên khay), không làm "dải" mới. Đúng: "✓ ありがとうございます！ +N 🪙" (+ "(cao điểm ×2)" khi Q5), nút nhỏ "Tiếp →"; hết giờ: "⏰ Khách đã đi mất".
- Tự chuyển 1.200ms (`AUTO_NEXT_MS`) bị hủy khi tạm dừng / thoát / kết thúc ca, đặt lại đủ 1.200ms khi tiếp tục. Bấm "Tiếp" hoặc Enter trước hạn → sang ngay, hẹn giờ bị hủy.
- Tiêu điểm khi sang khách (chỉ khi đang ở nút "Tiếp"): lựa chọn đầu tiên, Bán hàng thì khay (`tabindex=-1`).
- e2e: `playRound` không bấm "Khách tiếp" khi trả lời đúng (chờ tự chuyển); ca mới kiểm đúng → tự chuyển, sai → đứng, tạm dừng → không chuyển.
