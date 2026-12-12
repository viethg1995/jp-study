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

## Sai khác so với spec

(ghi khi xong)
