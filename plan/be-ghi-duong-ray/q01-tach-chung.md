# Q1 — Tách phần dùng chung của Phi thuyền

Phụ thuộc: không. Phần chung: [README.md](README.md).

## Mục tiêu

Game mới dùng lại được tốc độ, toàn màn hình và công tắc âm thanh mà không chép code từ `ship/controller.ts`. Hai game Phi thuyền **không đổi hành vi**.

## Nội dung

| Tách ra | Từ | Gồm |
|---|---|---|
| `common/speed.ts` | `ship/levels.ts` | `SPEEDS`, `DEFAULT_SPEED`, `SLOW_MAX_STARS`, `isSpeed`, `speedFactor`, kiểu tốc độ |
| `common/fullscreen.ts` | `ship/controller.ts` (`isFull`, `enterFull`, `leaveFull`) | Vào / thoát toàn trang, nút Back của trình duyệt |
| `common/audio-settings.ts` | `ship/controller.ts` (`audioOn`, `applyAudio`) | 3 công tắc Nhạc nền / Hiệu ứng / Đọc từ, đồng bộ các ô công tắc trên trang |

- `ship/levels.ts` re-export phần tốc độ để các import cũ vẫn chạy.
- Không đổi dạng dữ liệu `jp:game:ship`, `jp:game:ship-kanji`.
- CSS toàn trang: tách phần thu khung trang (header, sidebar, main, footer, dock) từ `ShipGame.astro` ra `styles/game-full.css`, dùng class chung `html.game-full`. Phi thuyền gắn cả `game-full` lẫn `ship-full` (e2e đang kiểm `ship-full`); phần CSS riêng của Phi thuyền vẫn ở `ShipGame.astro`.

## Kiểm

- `npm run build` pass.
- e2e `ship.spec.ts`, `ship-kanji.spec.ts`, `shop.spec.ts` pass, **không sửa test**.

## Sai khác so với spec

Xong 2026-12-16. Build và e2e `ship`, `ship-kanji`, `shop`, `sidebar` pass, không sửa test.

- Kiểu tốc độ chung tên `GameSpeed`; `ship/levels.ts` re-export thành `ShipSpeed`.
- `createFullscreen(onBack, extraClass)` tự nghe nút Back; Phi thuyền truyền `"ship-full"`. Trạng thái lịch sử đổi từ `shipFull` sang `gameFull`.
- `mountAudioSettings({ root, button, get, set, onSpeakOff })`: nút 🔊 trên HUD là bắt buộc, nên Q5 gọi hàm này cùng lúc thêm nút.
- Game mới phải import `styles/game-full.css` trong component của mình.
