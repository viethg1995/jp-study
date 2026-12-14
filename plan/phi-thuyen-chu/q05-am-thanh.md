# Q5 — Âm thanh

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Việc làm

- **Chế độ Nghe:**
  - Phát clip `data/audio/vocab/<id>.mp3` (dùng `audioUrl` của `lib/audio.ts`) khi thiên thạch đề xuất hiện. Nút 🔊 / phím R để nghe lại.
  - Không có clip thì câu không vào chế độ Nghe (Q2 lọc), nên không cần dự phòng Web Speech ở chế độ này.
- **Chế độ khác:** sau khi bắn đúng, phát clip của từ đó, có công tắc "Đọc từ khi bắn trúng", mặc định bật. Đây là cách game giúp người học nghe phát âm, đúng lý do làm audio ([audio-tu-vung](../audio-tu-vung/README.md)).
- **SFX** (`lib/game/common/sfx.ts`): bắn, nổ, trúng tàu, combo, thắng / thua.
- Âm thanh chỉ bắt đầu sau tương tác đầu tiên (chính sách autoplay). Tắt âm thì lưu `sound:false` trong `jp:game:ship`.
- Credit "VOICEVOX:No.7" ở chân trang game (dùng `audioCredit`).

## Sai khác so với spec

- **Đọc từ khi bắn trúng:**
  - Từ có trong danh sách audio đã đối chiếu (`listenableIds`, bỏ câu ví dụ) thì phát file mp3.
  - Từ không có file, hoặc file lỗi, thì dùng Web Speech qua `audio-player.ts`.
- **Chế độ Nghe:** phát file mp3 của câu (`audio.src` trong deck) khi câu xuất hiện và khi sang câu trùm. Nút 🔊 / phím R để nghe lại.
- Credit "VOICEVOX:No.7" lấy từ `audioCredit`, ghi ở chân trang game.
