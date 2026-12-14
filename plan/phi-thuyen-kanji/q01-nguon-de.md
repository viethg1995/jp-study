# Q1 — Tách engine: lõi + nguồn đề

Phụ thuộc: —. Phần chung: [README.md](README.md).

## Mục tiêu

Tách `web/src/lib/game/ship/` thành lõi dùng chung và **nguồn đề** (`ShipSource`), để game Kanji chỉ phải thêm một nguồn mới. Game từ vựng không đổi hành vi: cùng URL, cùng key `jp:game:ship`, cùng ID câu, e2e `ship.spec.ts` pass nguyên vẹn.

## Thay đổi

| File | Việc |
|---|---|
| `ship/source.ts` (mới) | Kiểu `ShipSource` và `ShipModeDef` chung. Thông tin của nguồn: `id`, chế độ (id, nhãn, kind, `typing: "kana" \| "hv" \| null`), cấp + khoảng bài (có thể theo cách xếp), `lessonChunkPaths` / `levelChunkPaths`, `progressKey`, `quizHref` (link "Câu hay sai"), `say(q)` (đọc khi trúng) |
| `ship/sources/vocab.ts` (mới) | Chuyển phần từ vựng hiện có ra đây: `SHIP_MODES` doc / nghia / nghe, `VOCAB_LEVELS`, chunk `vocabulary/quiz/`, mp3 theo `audioIds` |
| `ship/levels.ts` | Chỉ còn hằng số luật chơi (`ROUND_WORDS`, `MIN_WORDS`, `WAVES`, `BOSS`…) |
| `ship/deck.ts` | `typingKeys` nhận kiểu khóa (`kana` giữ nguyên logic cũ). `pickRound` / `pickWrong` nhận `minWords` / `roundWords` từ nguồn |
| `ship/progress.ts` | Cấp / chế độ là `string`. Có thêm tham số cách xếp (`slotKey(level, lesson, mode, view?)`); từ vựng không có `view` thì slot giữ nguyên dạng cũ `n5-3-doc` |
| `ship/controller.ts` | `mountShip(root, source, base)`. Mọi chỗ đang gọi thẳng từ vựng chuyển sang dùng `source` |
| `ShipGame.astro` | Nhận prop `source` (id nguồn + dữ liệu nhúng như `audioIds`). Dựng ô chọn cấp / chế độ từ nguồn. Dòng "Cách xếp" chỉ hiện khi nguồn có nhiều cách xếp |

## Kiểm tra

- `ship.test.ts` (23 test) pass không sửa kỳ vọng; chỉ sửa đường import nếu cần.
- e2e `ship.spec.ts` (14 ca × 2 project) pass không sửa.
- Thêm test: `slotKey` từ vựng giữ đúng dạng cũ (tiến độ đã lưu của người chơi không mất).

## Sai khác so với spec

Xong 2026-12-14.

- **`source.ts` chỉ chứa dữ liệu** (`ShipSourceData`, nhúng JSON vào trang) và các hàm đọc nó: `rangeOf`, `lessonsIn`, `deckName`, `lessonChunkPaths`, `levelChunkPaths`, `roundConfig`.
  - Không có `say(q)` trong nguồn: hàm không nhúng JSON được. Controller rẽ nhánh theo `source.id` (Kanji đọc bằng Web Speech, xem Q2).
  - `ShipGame.astro` nhận cả `source` (gồm `audioIds`), không nhận id nguồn.
- **Chế độ, cấp, số câu một màn** chuyển sang `sources/vocab.ts` (`VOCAB_MODES`, `VOCAB_ROUND_WORDS`, `VOCAB_MIN_WORDS`). `levels.ts` chỉ còn luật chơi (sóng, trùm, mạng).
- **`pickRound` / `pickWrong`** nhận thêm tham số tùy chọn `RoundConfig`, mặc định là cấu hình Từ vựng. Lời gọi cũ chạy như trước, và thứ tự trộn được giữ nên cùng seed vẫn ra cùng màn.
- **`lessonChunkPaths`** tải bài lesson−4 … lesson+4 (để bài đầu cấp Kanji bù được từ bài sau). Game Từ vựng có thể tải thêm tối đa 1 chunk.
- **Chữ trên giao diện:**
  - "⌨️ Gõ cách đọc" → "⌨️ Gõ đáp án";
  - "Đọc từ khi bắn trúng" → "Đọc to khi bắn trúng";
  - phím `R` (nghe lại) chỉ hiện khi nguồn có chế độ Nghe.
- **`ship.test.ts`:** chỉ sửa import, kiểu `mode.deck` và `mode.typable` → `mode.typing !== null`, không sửa kỳ vọng. Thêm 1 test slot, nay có 24 test.
- **`ship.spec.ts`:** không sửa, pass 28/28.
