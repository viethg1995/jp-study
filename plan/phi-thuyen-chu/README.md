# Game "Phi thuyền chữ": phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-13, chọn làm game 2 ngày 2026-12-14)

- Luyện tập chỉ có trắc nghiệm / gõ đáp án, đơn điệu. Game 1 [Cửa hàng 数え](../cua-hang-dem/README.md) đã xong.
- Game 2: **Phi thuyền chữ**, luyện **từ vựng** (phần được dùng nhiều nhất). Thiên thạch mang đề bay về phía phi thuyền. Người chơi trả lời đúng thì bắn hạ thiên thạch. Thiên thạch chạm tàu thì mất mạng.

## Số liệu (đo 2026-12-14)

- Từ vựng: Minna **1.587** từ (`data/vocabulary/lesson-01..50.json`), N3 **686** từ (`data/vocabulary/n3/`).
- Audio TTS: **4.530** clip (`data/audio/vocab/<id>.mp3`), kiểm bằng `hasAudio()` / `listenableIds()` (`lib/audio-index.ts`).
- Deck quiz từ vựng có sẵn, chia chunk (`lib/quiz/chunks.ts`, endpoint `vocabulary/quiz/[deck].json.ts`). Câu `v-read` (chữ → cách đọc, nhiễu là lỗi đọc máy sinh), `v-mean` (từ → nghĩa), `v-word`, `v-listen` (nghe → nghĩa) đã có **đáp án nhiễu đã kiểm** (`validate.ts`).
- Dùng lại được:
  - `lib/quiz/romaji.ts` `toKana()` (romaji → kana khi gõ);
  - `lib/quiz/typing.ts` `readingOf` / cách chấm câu gõ;
  - `lib/quiz/random.ts` (`mulberry32`, `shuffle`, `sample`);
  - `lib/quiz/wrong.ts` (`jp:quiz:wrong`);
  - game 1: `lib/game/sfx.ts`, cách tải lười three.js, `webglAvailable()`, xử lý ẩn tab / mất context / theme.
- Gõ kana trong quiz đang **tạm ẩn** (`TYPING_ENABLED = false`, user 2026-11-16). Công tắc đó chỉ áp dụng cho QuizRunner. Game này có cách trả lời riêng (D2).

## Quyết định (user chốt 2026-12-14)

| # | Quyết định |
|---|---|
| D1 | **Không dữ liệu mới, không pipeline:** đề lấy từ **deck quiz từ vựng sẵn có** (cùng ID câu `v-read:mn-05-001`…). Không tự viết từ / nghĩa / cách đọc |
| D2 | **Cả hai cách trả lời:** PC mặc định **gõ romaji → kana**, mobile (màn hẹp / thiết bị cảm ứng) mặc định **chọn** (bắn 1 trong 3–4 thiên thạch). Có công tắc đổi, lưu vào tiến độ |
| D3 | **Phạm vi: Minna + N3**, màn theo bài: Minna 1–50, N3 theo bài |
| D4 | Three.js tải động như game 1; mẫu low-poly tự dựng bằng code (không asset); về 2D khi không có WebGL / bật giảm chuyển động / người dùng tắt 3D |
| D5 | Route `/vocabulary/phi-thuyen/` (nằm trong phần Từ vựng). Key tiến độ `jp:game:ship` |

## Kiến trúc

```
data/vocabulary/ ─▶ deck quiz từ vựng (endpoint sẵn có, chia chunk) ─┐
data/audio/vocab/*.mp3 (chế độ Nghe) ─────────────────────────────────┼─▶ lib/game/ship/ ─▶ /vocabulary/phi-thuyen/
lib/game/common/ (tách từ game 1: sfx, WebGL, vòng vẽ) ───────────────┘
```

1. **Lõi game (Q2)** là hàm thuần trong `web/src/lib/game/ship/`: chọn câu theo màn, sinh sóng thiên thạch theo seed, chấm (gõ hoặc chọn), mạng, combo, boss, sao. **Không phụ thuộc cách vẽ.**
2. **Hai lớp hiển thị cùng một trạng thái** (giống game 1):
   - DOM 2D (Q3): chơi được hoàn toàn bằng bàn phím / nút. Đây là bản dự phòng và là chỗ chạy e2e.
   - Cảnh 3D (Q4): chỉ là lớp trình bày.
3. **Tiến độ (Q6):** `jp:game:ship` qua `lib/storage.ts`. Lỗi ghi vào `jp:quiz:wrong` theo **ID câu quiz từ vựng** (`v-read:mn-05-001`), nên hiện ở "Câu hay sai" của `/vocabulary/quiz/`.

### Ba chế độ chơi

| Chế độ | Thiên thạch mang | Trả lời gõ (PC) | Trả lời chọn (mobile) | ID câu |
|---|---|---|---|---|
| **Đọc chữ** | Chữ, vd 学生 | Gõ `gakusei` → がくせい | 4 thiên thạch mang 4 cách đọc (nhiễu `v-read`) | `v-read:*` |
| **Nghĩa → từ** | Nghĩa tiếng Việt "học sinh" | Gõ cách đọc | 4 thiên thạch mang 4 từ (nhiễu `v-word`) | `v-word:*` |
| **Nghe** | Không chữ, phát audio TTS | (không gõ) | Bắn thiên thạch mang nghĩa đúng (nhiễu `v-listen`) | `v-listen:*` |

- **Chế độ gõ:** nhiều thiên thạch cùng bay. Gõ xong một cách đọc thì tàu tự khóa vào viên khớp gần nhất và bắn. Gõ sai thì mất combo, không mất mạng. Thiên thạch chạm tàu thì mất 1 mạng.
- **Một màn:** khoảng 20 từ trong 3 sóng, tốc độ tăng dần. Cuối màn có **boss**: một thiên thạch lớn mang lần lượt các từ đã sai trong màn, bắn hết thì thắng. Không sai từ nào thì boss mang 5 từ ngẫu nhiên.
- Có 3 mạng và combo. Cuối màn chấm 1–3★ giống game 1: thua thì 0★, qua màn thì 1★, đúng ≥ 80% thì 2★, không sai và không để thiên thạch nào chạm tàu thì 3★.

## Ràng buộc

- **Không backend**, không bảng xếp hạng ở đợt này.
- **Không bịa dữ liệu:** mọi chữ / kana / nghĩa / đáp án nhiễu lấy từ deck quiz đã build. Câu thiếu audio thì không vào chế độ Nghe.
- **Hiệu năng:**
  - three.js chỉ tải trên trang game. Chunk deck tải theo bài đã chọn (không tải cả cấp).
  - `devicePixelRatio` ≤ 2; dừng vòng vẽ khi ẩn tab; dọn GPU khi rời trang.
  - Số thiên thạch hiện cùng lúc ≤ 6.
- **Mobile 375px:** chơi được bằng chạm. Ô gõ không bị bàn phím ảo che mục tiêu (chế độ chọn là mặc định).
- **Truy cập:** mọi thao tác có tương đương DOM / bàn phím; có nút tạm dừng; tôn trọng `prefers-reduced-motion`.
- localStorage chỉ qua `lib/storage.ts`, key đăng ký ở `.claude/rules/web.md` (gate `check:storage`). Design token only (`check:tokens`).

## Phạm vi

- Web:
  - `lib/game/common/*` (tách từ game 1, không đổi hành vi game 1);
  - `lib/game/ship/*`;
  - `components/game/ShipGame.astro`;
  - `pages/vocabulary/phi-thuyen/index.astro`;
  - `lib/storage.ts`, `.claude/rules/web.md`, link vào game, e2e `ship.spec.ts`.
- **Không** đụng pipeline, `data/`, schema.

## Làm lại giao diện (user phản hồi 2026-12-14)

User xem bản 2D: "xấu, đơn điệu, thiên thạch nhìn củ chuối, phi thuyền đứng một chỗ". User chốt: tàu **tự lái**, làm lại **cả 2D và 3D**.

- **Giao diện "buồng lái" tối:**
  - Thêm token `--color-space-*` trong `tokens.css`, như nhau ở hai chế độ sáng / tối (`SAME_IN_BOTH` + cặp tương phản trong `theme-tokens.test.ts`).
  - Màn thiết lập, màn chơi, tổng kết, các nút, ô gõ, lựa chọn đều theo phong cách này.
  - HUD là thanh trên khung chơi. Bảng điều khiển (lựa chọn / ô gõ / nhật ký) nằm dưới khung.
- **Bản 2D không còn là DOM xám.** `render2d.ts` vẽ bằng Canvas 2D:
  - nền gradient + tinh vân, 3 lớp sao trôi (nhanh dần theo sóng);
  - thiên thạch đá đa giác có hố, đổ bóng, vệt lửa; viền đỏ khi sắp chạm;
  - phi thuyền vẽ tay: thân, buồng lái kính, cánh, 2 động cơ có lửa nhấp nháy + vệt khói;
  - laser phát sáng, nổ = tia lửa + mảnh đá + vòng xung kích, chớp đỏ + rung khi trúng tàu;
  - trùm: đá tím có vết nứt đỏ phát sáng.
- **3D (`scene3d.ts`):**
  - thiên thạch icosahedron chia mịn + nhiễu theo seed, màu đỉnh, vệt lửa;
  - tàu dựng lathe + extrude, lửa sprite, vệt hạt;
  - tinh vân sprite, 2 lớp sao;
  - laser dạng trụ phát sáng; nổ có mảnh đá + vòng;
  - trùm có lõi đỏ + đèn điểm.
- **Tàu tự lái** (`Pilot` trong `scene-types.ts`): lò xo giảm chấn tới thiên thạch gần tàu nhất (trùm: giữa khung), nghiêng cánh theo vận tốc, lơ lửng nhẹ, giật lùi khi bắn.
- **Chữ vẫn là DOM**: nhãn đề nằm ngay dưới thiên thạch (biến `--rock-r` / `--boss-r`).
  - Bỏ khung "đề lớn" trùng với nhãn.
  - Đề trùm hiện ở nhãn dưới trùm.
  - Nút 🔊 ở bảng điều khiển.
- Giảm chuyển động: vẫn là cảnh không gian (2D), sao gần như đứng yên, không rung.
- **Kích thước:** three + phần dùng chung ≈ 144 KB gzip, cảnh 3D ≈ 4 KB gzip. Vẫn chỉ tải khi bật 3D.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-tach-chung.md) | Tách phần dùng chung của game 1 ra `lib/game/common/` (sfx, WebGL, vòng vẽ, theme), game 1 không đổi hành vi | | ✅ 2026-12-14 |
| [Q2](q02-loi-game.md) | Lõi game thuần TS: nạp đề từ deck, sóng / tốc độ theo seed, chấm gõ + chọn, mạng, combo, boss, sao; unit test | Q1 | ✅ 2026-12-14 |
| [Q3](q03-giao-dien-dom.md) | Trang `/vocabulary/phi-thuyen/` chơi được bằng DOM 2D (ô gõ, nút chọn, phím tắt, tạm dừng) | Q2 | ✅ 2026-12-14 |
| [Q4](q04-canh-3d.md) | Cảnh 3D: nền sao, phi thuyền + thiên thạch low-poly mang nhãn chữ, laser, nổ hạt, boss | Q3 | ✅ 2026-12-14 |
| [Q5](q05-am-thanh.md) | Âm thanh: clip TTS cho chế độ Nghe (dự phòng Web Speech), SFX bắn / nổ / trúng tàu | Q3 | ✅ 2026-12-14 |
| [Q6](q06-tien-do.md) | Màn theo bài, sao, `jp:game:ship`, ghi câu hay sai, link vào game | Q3 | ✅ 2026-12-14 |
| [Q7](q07-e2e-hoan-tat.md) | e2e đầy đủ (gồm 375px), hiệu năng, credit, STATUS | Q4–Q6 | ✅ 2026-12-14 |

## Chế độ toàn trang (user yêu cầu 2026-12-14)

User: "khi chuyển sang chế độ chơi, menu đóng lại, UI mở full page, header cũng đóng lại (có animation), thoát game mới về bố cục hiện tại".

- Bấm "Cất cánh" → controller gắn `html.ship-full`. CSS trong `ShipGame.astro` làm phần còn lại, chỉ áp dụng trên trang game, không sửa `Base.astro`:
  - header trượt lên;
  - menu trái thu bề rộng về 0;
  - bỏ lề trang; ẩn tiêu đề / giới thiệu / chân trang / nút nổi góc (class `ship-chrome` ở trang);
  - màn chơi phủ `100dvh`, khung bay co giãn theo chiều cao;
  - animation 0,4 s, tắt khi giảm chuyển động.
- Màn tổng kết vẫn toàn trang.
- Thoát về bố cục thường bằng một trong ba cách: "Đổi bài / chế độ", nút mới "Thoát · đổi bài" trong màn tạm dừng (bỏ lượt, không tính kết quả), hoặc nút Back của trình duyệt (vào chơi có `pushState` một mục lịch sử).
- e2e: thêm 1 ca, chạy ở 2 project. `ship.spec.ts` hiện có 13 ca.

## HUD buồng lái (user yêu cầu 2026-12-14, skill threejs-game-ui-designer)

Màu vẫn chỉ dùng token `--color-space-*`, không thêm token mới.

- **Thứ tự HUD:** giáp → tiến độ → combo + điểm → nút. Mọi cụm vát góc (`--ship-chamfer`), không còn kiểu viên thuốc.
- **Giáp:** 3 ô lục giác. Còn 1 mạng thì ô đỏ nhấp nháy và viền khung bay ửng đỏ. Nhãn `aria-label` "Còn N mạng" giữ nguyên.
- **Tiến độ:** thanh 4 đoạn (3 sóng chia đều số từ + trùm) kèm nhãn "Sóng N · x/y" hoặc "Trùm · x/y".
- **Combo + điểm:** combo có ô cố định, nảy khi tăng, vàng từ ×5. Điểm dùng tabular-nums và đếm tăng dần.
- **Nút ⏸ / ▶ / ✕:** icon SVG 44px. `setPaused` đổi hình trong SVG, không ghi emoji.
- **Banner sự kiện** ở giữa phía trên khung bay: SÓNG N, ⚠ TRÙM XUẤT HIỆN, COMBO ×5/×10…
- **Gợi ý phím** dạng keycap, ẩn trên máy cảm ứng (`hover: none` / `pointer: coarse`). Ô gõ và nút Bắn vát góc.
- **Điện thoại:** thanh tiến độ xuống hàng riêng.
- **Toàn trang:** chừa `env(safe-area-inset-*)`. Chỉ có tác dụng khi `Base.astro` khai báo `viewport-fit=cover`; hiện chưa có.
- **e2e:** thêm ca "HUD", nên có 14 ca. Ca "thời gian" dùng `test.slow()` vì tua khoảng 70 giây giờ giả, máy không GPU mất 20–30 giây thật.

## Tốc độ thiên thạch (user yêu cầu 2026-12-15)

Trước đây tốc độ cố định trong `levels.ts` (`WAVES`, `BOSS`) và dùng chung cho game Từ vựng lẫn [Kanji](../phi-thuyen-kanji/README.md). User chốt:

- **4 mức:** Rất chậm ×2 · Chậm ×1,5 · **Vừa ×1** (mặc định, đúng bảng cũ) · Nhanh ×0,75.
  - Hệ số nhân vào thời gian bay, khoảng cách sinh, tốc độ trùm và mức sàn khi chọn sai (2,5 s).
  - 3 sóng vẫn nhanh dần như cũ.
- **Chậm hơn Vừa thì tối đa 2★.** Màn kết quả ghi tốc độ đã chơi.
- **Lưu và URL:**
  - Mức chọn lưu ở trường `speed` của `jp:game:ship` / `jp:game:ship-kanji`, mỗi game một mức. Dữ liệu cũ thiếu trường thì tính là Vừa, không đổi phiên bản.
  - URL có `?toc-do=rat-cham|cham|nhanh`.
- **Code:** `levels.ts` (`SPEEDS`, `speedFactor`, `SLOW_MAX_STARS`), `session.ts` (tùy chọn `speed`), `progress.ts`, `controller.ts`, `ShipGame.astro` (dòng "Tốc độ thiên thạch" trong cột Tùy chọn).
- **Test:** thêm 3 unit (`ship.test.ts`) và 1 ca e2e `ship.spec.ts`.

## Nhạc nền, phi thuyền, công tắc âm thanh (user yêu cầu 2026-12-15)

Trước đây chỉ có tiếng hiệu ứng khi bắn và một công tắc "Âm thanh" chung. User chốt (dùng chung game Từ vựng và [Kanji](../phi-thuyen-kanji/README.md); game Cửa hàng không đổi):

- **Nhạc nền tự sinh bằng WebAudio** (`lib/game/common/music.ts`, không file asset):
  - Lớp đệm + bass + arpeggio + nhịp nhẹ, lặp vô hạn (vòng Am–F–C–G).
  - Nhịp nhanh dần theo sóng (96 → 126 bpm). Trùm: vòng căng hơn (Am–B♭–Am–E), 132 bpm.
  - Tạm dừng thì nhạc nhỏ lại; tab ẩn thì im hẳn; kết thúc màn hoặc về thiết lập thì dừng.
  - AudioContext riêng, không đụng `sfx.ts`.
- **3 phi thuyền mới mở theo tổng sao của game đang chơi** (`ship/ships.ts`):

  | Tàu | Mở khi | Đặc điểm |
  |---|---|---|
  | Tiên phong | có sẵn | tàu cũ |
  | Chim ưng | 10★ | cánh tam giác, một động cơ lớn, laser cam |
  | Tuần dương | 30★ | thân đôi, bắn 2 tia xanh lá |
  | Tinh vân | 60★ | vòng nhẫn năng lượng, laser hồng |

  - Tàu chỉ khác hình thức, luật chơi như nhau.
  - Có bản vẽ 2D (`drawShip2D`, dùng cả cho hình xem trước ở màn thiết lập) và 3D (`scene3d.ts`, dựng lại khi đổi tàu).
  - Lớp vẽ đọc tàu đang chọn qua `SceneOptions.ship()`.
  - "Mở tất cả bài" cũng mở mọi tàu. Tàu đã lưu mà chưa đủ sao thì về Tiên phong.
- **3 công tắc riêng:** 🎵 Nhạc nền · 💥 Hiệu ứng (bắn, nổ, trúng tàu, thắng/thua) · 🗣️ Đọc từ khi bắn trúng.
  - Ở màn thiết lập: dòng "Âm thanh" trong cột Tùy chọn.
  - Trong lúc chơi: nút 🔊 (44px) trên HUD tạm dừng game và mở bảng âm thanh trong màn tạm dừng.
  - Hai nơi đồng bộ với nhau. Tắt hết thì icon 🔊 mất sóng âm.
  - Chế độ Nghe vẫn phát câu hỏi dù tắt "Đọc từ", vì đó là đề bài.
- **Lưu:** thêm trường `music`, `sfx`, `ship` vào `jp:game:ship` / `jp:game:ship-kanji`.
  - Trường cũ `sound` được đọc thành `sfx`. Thiếu trường thì lấy mặc định (bật, Tiên phong), không đổi phiên bản.
- **Test:**
  - 5 unit (`ship.test.ts`): parse 3 công tắc + `sound` cũ, tàu lạ, ngưỡng mở 0/10/30/60, tổng sao, dữ liệu tàu.
  - 5 ca e2e `ship.spec.ts`: công tắc riêng + lưu, nút 🔊 HUD, dữ liệu cũ, chọn và khóa tàu, 3D mọi tàu.

## Đoạn kết trùm / tàu nổ (user yêu cầu 2026-12-15)

Trước đây bắn câu cuối của trùm thì `boss-hit` và `over` phát cùng lúc, controller chuyển ngay sang màn tổng kết và dừng cảnh, nên không thấy trùm nổ. Hết mạng cũng nhảy thẳng sang tổng kết.

- **Thắng:**
  - Trùm nổ 5 đợt trong khoảng 1 giây, có sóng xung kích lớn, chớp trắng (2D) hoặc đèn lóe (3D), rung màn hình.
  - Banner vàng "TRÙM BỊ HẠ!", tiếng nổ nối tiếp.
  - Khoảng 2 giây sau mới hiện màn tổng kết.
- **Thua (hết mạng):** phi thuyền nổ tung rồi biến mất, banner đỏ "PHI THUYỀN BỊ HẠ"; khoảng 1,5 giây sau mới tổng kết.
- **Bấm ✕ Kết thúc lượt:** tổng kết ngay, không có đoạn kết.
- **Giảm chuyển động:** chỉ nổ một đợt, chờ 0,6 giây.
- Trong đoạn kết, ô trả lời bị khóa và root có thuộc tính `data-finale="win|lose"`.
- **Code:** `ShipScene.bossDown()` / `shipDown()` (`scene-types.ts`, `render2d.ts`, `scene3d.ts`), `finale()` trong `controller.ts`.
- **Test:** 1 ca e2e `ship.spec.ts`, kiểm banner, ô gõ bị khóa, sau 1,5 giây chưa tổng kết, sau 2,1 giây thì có.

