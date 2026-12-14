# Q4 — Tiến độ + lối vào

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Tiến độ

- Key `jp:game:ship-kanji`, qua `lib/storage.ts` (`KEYS.gameShipKanji`). Đăng ký trong bảng `.claude/rules/web.md`.
- Dạng giống `jp:game:ship`: `{"v":1,"stars":{…},"best":{…},"answer":…,"sound":…,"speakHit":…,"unlockAll":…}`.
  - Khác ở slot: `"<xếp>-<cấp>-<bài>-<chế độ>"`, vd `gt-n5-3-hv`.
  - Mở khóa theo sao **trong cùng cách xếp**: bài đầu mỗi cấp luôn mở, bài sau cần bài trước ≥ 1★.
- Kết quả từng câu ghi vào `jp:quiz:wrong` theo ID câu Kanji (`k-hv:k-学`…). Nhờ vậy câu sai hiện ở "Câu hay sai" của `/kanji/quiz/`.
- Màn "Câu hay sai" của game: link sang `/kanji/quiz/?on=sai`.

## Lối vào

- `/kanji/` (trang tổng Kanji): thẻ game.
- `/kanji/quiz/`: link "🚀 Game" ở header, giống quiz từ vựng.
- Trang flashcard bài Kanji (`/kanji/<cấp>/<gt|tv>-<bài>/`): link "🚀 Bắn chữ bài này", trỏ đúng cấp / cách xếp / bài.
- `/luyen-tap/`: thêm vào đoạn lối vào game.
- Menu (`lib/nav.ts`): mục con "Phi thuyền Kanji (game)" dưới Kanji.

## Sai khác so với spec

Xong 2026-12-14.

- **Thuộc tính link:** link vào game Kanji ở `/kanji/`, `/kanji/quiz/`, `/luyen-tap/` dùng `data-ship-kanji-entry`, không phải `data-ship-entry`. Lý do: `/luyen-tap/` có cả link game Từ vựng, nên e2e cũ `[data-ship-entry]` sẽ khớp 2 phần tử.
- **Link trên trang flashcard bài** nằm trong `components/kanji/KanjiDeckView.astro`, cạnh "Luyện tập bài này".
- **Mở khóa:** `isUnlocked` / `lessonStars` nhận thêm khoảng bài và cách xếp, nên sao ở cách xếp gt không mở bài của tv.
