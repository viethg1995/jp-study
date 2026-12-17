# Q3: Đếm to khi bỏ hàng vào giỏ

Phần chung: [README.md](README.md). Chữa H9. Phụ thuộc Q1.

## Ý tưởng

Mỗi lần bỏ một món vào giỏ, nhân viên (người chơi) đếm theo đúng trợ số từ của món: いっぽん → にほん → さんぼん… Thao tác bấm lặp lại thành luyện nghe / nhìn biến âm.

## Việc làm

1. Hàm thuần `countLabel(data, item, n): string` trong `lib/game/shop/` → kana đọc của `n` với trợ số từ của món, lấy từ `data.counters[...].readings` (dữ liệu sẵn có, không viết luật đọc mới). `n > 10` không xảy ra (`MAX_PER_ITEM`).
2. Khi `add()` thành công:
   - nhãn kana nổi lên trên giỏ (3D: nhãn DOM chiếu tại giỏ; 2D: cạnh chip giỏ), mờ dần 0,8s;
   - đọc bằng `speakJa` (hủy câu đếm trước nếu còn đang đọc, tốc độ nhanh hơn câu khách).
   - Bỏ món ra → đếm lại số còn lại (không đọc khi về 0).
3. **Khi nào bật (D2):** Màn 1–2 và không bật "Chỉ nghe" → đếm khi chơi. Màn 3–4 hoặc "Chỉ nghe" → không đếm khi chơi; **sau khi giao** (đúng hay sai) đếm nhanh lại số món khách cần để củng cố.
4. Không có giọng `ja` → chỉ hiện nhãn, không đọc. Tắt âm thanh → chỉ hiện nhãn.

## Test

- Unit: `countLabel` của 本 với 1, 3, 6, 8, 10 khớp `readings` trong dữ liệu (không ghi cứng kana trong test, so với dữ liệu); món đếm bằng つ.
- e2e: Màn 1, bỏ 3 lần cùng món → nhãn cuối khớp cách đọc 3 trong dữ liệu; Màn 3 → không hiện nhãn khi đang chơi.

## Sai khác so với spec

Xong 2026-12-17. `lib/game/shop/count.ts`: `countLabel`, `countSequence`, `countWhilePlaying` (`COUNT_ALOUD_MAX_LEVEL = 2`).
- Nhãn đếm: 3D nổi tại giỏ trên quầy (`scene.bubbleAnchor` → thêm `basketAnchor()`), 2D trên thanh giỏ ở khay. Giọng `speakJa` tốc độ 1,15.
- **Sau khi giao:** chỉ **đọc** lại chuỗi 1 → n khi **sai / hết giờ** (khi đúng, Q2 tự chuyển sau 1,2s sẽ cắt ngang chuỗi đếm dài). Khi đúng ở Màn 3–4 / "Chỉ nghe": hiện nhãn số cuối (không đọc).
- Đọc lại sau khi sai áp dụng **mọi màn** (không riêng Màn 3–4) — để củng cố đúng lúc người chơi đang đọc giải thích.
- e2e đọc nhãn cuối qua `data-count-last` trên khung game.
