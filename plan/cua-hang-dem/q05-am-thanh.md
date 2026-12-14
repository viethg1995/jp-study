# Q5: Âm thanh + hiệu ứng

Phần chung: [README.md](README.md).

## Việc làm

1. **SFX bằng WebAudio** (`lib/game/sfx.ts`, sinh bằng oscillator, không file asset): đúng, sai, chuông cửa khách vào, xu rơi, combo. Chỉ khởi tạo `AudioContext` sau lần chạm đầu (trình duyệt chặn tự phát).
2. **Giọng khách (D3 giai đoạn 1):** Web Speech API `ja-JP` đọc câu đơn (kana). Không có giọng `ja` → ẩn nút 🔊, chỉ hiện chữ. Nút 🔊 đọc lại.
   - Tùy chọn "Chỉ nghe" (ẩn bong bóng chữ) ở chế độ Bán hàng → luyện nghe; chỉ bật được khi có giọng.
   - Nếu `lib/audio.ts` của [audio-tu-vung Q3](../audio-tu-vung/q03-web-phat-audio.md) đã có → dùng chung trình phát.
3. **Hiệu ứng:** hạt / xu khi đúng, rung nhẹ thẻ khi sai (CSS cho DOM, tween cho 3D); tắt hết khi `prefers-reduced-motion`.
4. Nút tắt / bật âm thanh trong game; lựa chọn chỉ giữ trong phiên ở task này (Q6 quyết định có lưu không).

## Giai đoạn 2 (chưa làm, cần user duyệt riêng)

- Sinh clip VOICEVOX No.7 cho câu đơn: ~25 món × 10 số × 1–2 mẫu ≈ 250–500 clip (~1,5–3MB), qua `build-audio` (thêm nguồn `data/game/shop.json`, manifest chung), ID clip theo `{template}-{item}-{n}`. Cùng quy trình kiểm cách đọc / override như audio từ vựng.

## Test

- Unit: chọn giọng `ja` từ danh sách giọng giả lập; không có → trả null.
- e2e: không lỗi JS khi trình duyệt không có `speechSynthesis`.

## Sai khác so với spec

Xong giai đoạn 1 2026-12-14. `lib/game/sfx.ts`: 7 hiệu ứng WebAudio (chuông khách vào, chọn, bỏ, đúng, sai, xu, thắng); giọng khách = Web Speech (`pickJaVoice` của `lib/audio.ts`), đọc kana (`speechFromRuby`), tự đọc khi khách vào; nút 🔊 nghe lại; "Chỉ nghe" làm mờ chữ tới khi trả lời.
- Âm thanh bật / tắt **được lưu** trong `jp:game:shop` (`sound`).
- **Chưa làm giai đoạn 2** (clip VOICEVOX) — cần user duyệt riêng.
