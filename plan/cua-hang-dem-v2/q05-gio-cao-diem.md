# Q5: Giờ cao điểm (combo ≥ 5)

Phần chung: [README.md](README.md). Chữa H6 (combo không có cảm giác). Phụ thuộc Q1, Q2.

## Việc làm

1. **Lõi (`session.ts`):** hằng `RUSH_COMBO = 5`, getter `isRush` (`combo >= RUSH_COMBO`). Trong `finish()` khi đúng và đang rush (tính **sau** khi tăng combo): phần `BASE_COINS` nhân 2; thưởng combo và thời gian giữ nguyên. Sai → combo về 0 → hết rush. **Sao không đổi** (D3).
2. `OrderResult` thêm `rush: boolean` để giao diện biết đơn này được nhân xu.
3. **Giao diện:**
   - vào rush: banner ngắn "Giờ cao điểm! Xu ×2" ở giữa phía trên cảnh (1 lần, 1,2s, không che khay); SFX `win`;
   - trong rush: ô combo ở HUD đổi màu nhấn + viền nhấp nháy nhẹ; nhạc nhanh hơn (`setMusicIntensity` mức cao);
   - mất rush: ô combo về bình thường, nhạc về mức thường; không banner.
4. `prefers-reduced-motion`: không nhấp nháy, banner hiện tĩnh.

## Test

- Unit: combo 4 → đơn đúng thứ 5 được ×2 phần cơ bản; đơn sai giữa chừng → đơn đúng kế tiếp không ×2; tổng xu cả ca khớp công thức; `summarize` / sao không đổi so với trước.
- e2e: seed cố định, trả lời đúng 5 đơn liền → banner xuất hiện, ô combo có `data-rush="1"`.

## Sai khác so với spec

Xong 2026-12-17. `session.ts`: `RUSH_COMBO = 5`, `isRush`, `OrderResult.rush`; xu cơ bản ×2, combo / thời gian giữ nguyên; sao không đổi (unit test).
- Banner "🔥 Giờ cao điểm! Xu ×2" 1,4s dưới HUD; SFX `win`; nhạc `setMusicIntensity(2)` (116 bpm), sai → về mức 0. Cụm combo + xu ở HUD viền màu `notice` nhấp nháy (tắt khi giảm chuyển động).
