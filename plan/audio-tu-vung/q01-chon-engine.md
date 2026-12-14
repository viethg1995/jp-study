# Q1: Chọn engine TTS

Phần chung: [README.md](README.md).

## Mục tiêu

Nghe thử trước khi đầu tư pipeline, chốt D1–D5.

## Việc làm

1. Chọn bộ mẫu ~40 từ + 10 câu ví dụ dễ sai:
   - Đồng âm khác ngữ điệu: はし (橋/箸), あめ (雨/飴), かみ (紙/髪).
   - Có `～`: ～さん, ～じん, ～ご.
   - Âm dài, âm ngắt, âm mũi: きって, がっこう, せんせい, こんにちは.
   - Katakana, số đếm: コンピューター, いっぽん, はつか.
   - Câu ví dụ có `[[ ]]` và furigana.
2. Sinh audio mẫu bằng script trong scratchpad, **không commit**:
   - VOICEVOX (engine chạy local, `localhost:50021`): 2–3 giọng trung tính.
   - Azure Neural (`ja-JP-NanamiNeural`, `ja-JP-KeitaNeural`) nếu user có tài khoản.
3. Ghi bảng so sánh: đúng cách đọc / đúng ngữ điệu / độ tự nhiên / tốc độ / dung lượng file.
4. Kiểm điều khoản giọng: VOICEVOX — điều khoản từng nhân vật (credit "VOICEVOX:<tên>", được dùng cho web công khai miễn phí?); Azure — điều khoản dùng output.

## Kết quả cần có

- User nghe và chốt D1 (engine + giọng), D2–D5.
- Ghi quyết định vào README (bảng "Quyết định cần user chốt" → "Quyết định (user chốt <ngày>)").

## Kết quả (2026-12-13)

- Chỉ thử **VOICEVOX** (user không dùng Azure). Docker Desktop trên máy lỗi cấu hình mạng → dùng bản engine Linux CPU chính thức (GitHub release 0.26.2, ~2,2GB) đặt ở `~/.local/share/voicevox-engine/app`.
- Mẫu: 36 từ + 10 câu ví dụ × 4 giọng (No.7 アナウンス 30, 冥鳴ひまり 14, 青山龍星 13, 春日部つむぎ 8), tốc độ 0,95. User chọn **30**.
- Ngữ điệu đồng âm đúng từ điển: 箸 ハ'シ / 橋 ハシ', 雨 ア'メ, 先生 センセ'エ.
- Đọc chữ sai 4/46, đều bị phát hiện bằng cách so mora (chữ) với mora (kana): 人 (～人) → ひと, 語 (～語) → かたり, 後 (～後) → あと, １日 → いちにち.
- So mora phải chuẩn hoá: は/へ/を trợ từ ≡ わ/え/お, âm dài えい≡ええ, おう≡おお; kana có số (`９じ`) → không đối chiếu được.
- Thời lượng trung bình 1,0 s; mp3 48 kbps 5,4 KB, 32 kbps 3,6 KB. User chọn **48 kbps**.

## Sai khác so với spec

- Không so sánh Azure; không có ffmpeg/sudo → mã hoá mp3 bằng `lameenc`.
