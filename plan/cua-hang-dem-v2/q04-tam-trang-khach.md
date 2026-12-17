# Q4: Mặt khách đổi theo kiên nhẫn

Phần chung: [README.md](README.md). Chữa H4. Phụ thuộc Q1.

## Việc làm

1. Hàm thuần `moodOf(remainingMs, patienceMs): "happy" | "neutral" | "angry"`: > 60% → happy, 25–60% → neutral, < 25% → angry. Không giới hạn thời gian → luôn happy.
2. **3D:** khuôn mặt khách đổi biểu cảm (mắt / miệng bằng khối cơ bản, như mẫu low-poly hiện có), khách ở `angry` nhún / gõ chân nhẹ. Thêm `setMood(mood)` vào `ShopScene`.
3. **Thanh kiên nhẫn chuyển về cạnh khách:** vòng / thanh ngắn ngay trên đầu khách (3D: nhãn DOM chiếu theo đầu; 2D: quanh avatar) thay thanh mảnh trên đầu trang. Màu theo tâm trạng (`--color-success` / `--color-notice` / `--color-danger`).
4. **2D:** avatar đổi 🙂 → 😐 → 😠.
5. Phản ứng khi trả lời (đã có `react(ok)`) giữ nguyên.
6. Trình đọc màn hình: chỉ thông báo một lần khi chuyển sang `angry` ("Khách sắp hết kiên nhẫn"), không đọc liên tục.

## Test

- Unit: `moodOf` ở các mốc 61%, 60%, 25%, 24%, 0, `patienceMs = null`.
- e2e (đồng hồ giả `page.clock`): sau ~80% thời gian, `data-mood="angry"` trên khung khách.

## Sai khác so với spec

Xong 2026-12-17. `lib/game/shop/mood.ts` (`moodOf`, `MOOD_EMOJI`); `ShopScene.setMood` — miệng cười / thẳng / mếu + lông mày khi bực, khách bực nhún nhanh.
- **Thanh kiên nhẫn nằm ở mép trên bong bóng thoại** (bong bóng đã neo cạnh khách ở Q1), không làm vòng riêng trên đầu khách: một chỗ cho cả 2D và 3D, không phải chiếu thêm vị trí. Màu theo tâm trạng; viền bong bóng đỏ khi bực.
- Trình đọc màn hình: vùng `aria-live` riêng báo "Khách sắp hết kiên nhẫn" một lần.
- e2e dùng `page.clock` (đồng hồ giả) chạy 10s → neutral, 16,5s → angry.
