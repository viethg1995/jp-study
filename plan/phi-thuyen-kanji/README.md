# Game "Phi thuyền Kanji": phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-14)

- Game [Phi thuyền chữ](../phi-thuyen-chu/README.md) (từ vựng) được phản hồi khá tích cực.
- Làm bản tương tự cho phần **Kanji**: thiên thạch mang đề Kanji bay về phía phi thuyền, trả lời đúng thì bắn hạ.

## Số liệu (đo 2026-12-14 trên `web/dist/kanji/quiz/`)

- Deck quiz Kanji có sẵn, chia chunk (`lib/quiz/kanji.ts`, endpoint `pages/kanji/quiz/[deck].json.ts`).
  - Tên file: `<gt|tv>-<n5|n4|n3>-<hv|nghia|chu|doc>-<bài đầu>.json`.
  - Đáp án nhiễu đã kiểm (`validate.ts`): chữ giống hình, âm On/Kun khác, lỗi đọc máy sinh.
- Số chữ (deck `k-hv`):

  | Cách xếp | N5 | N4 | N3 |
  |---|---|---|---|
  | **Giáo trình Kanji (gt)** | 26 bài × 5 chữ = 130 | 24 bài, 6–9 chữ/bài = 177 | 36 bài, 2–11 chữ/bài = 301 |
  | **Bài từ vựng (tv)** | 25 bài, 4–39 chữ = 530 | 25 bài, 3–23 chữ = 321 | 14 bài, 4–26 chữ = 178 |

- Bài ít chữ (gt N5 chỉ 5 chữ) nên mỗi màn phải **bù chữ ôn từ các bài trước** (Q2).
- `k-read` (đọc từ có chữ đó, vd `[[大]]学` → だいがく): 1.700 câu (gt), **99,5 %** đáp án toàn hiragana, gõ được như game từ vựng.
- `k-hv`: chỉ 5/608 câu có nhiều âm Hán-Việt (`accepted`). Bỏ dấu thì còn 325 khóa khác nhau; trùng nhiều nhất 9 chữ cùng khóa (`tu`, `van`).
- `k-mean`: nghĩa dài trung bình 10,5 ký tự, dài nhất 37 ký tự.
- Engine game từ vựng (`lib/game/ship/`) gắn cứng vào từ vựng ở các chỗ:
  - `levels.ts`: `SHIP_MODES` doc / nghia / nghe, `VOCAB_LEVELS`, `LEVEL_LESSONS`;
  - `deck.ts`: `lessonChunkPaths` / `levelChunkPaths` đọc `vocabulary/quiz/`;
  - `progress.ts`: key `jp:game:ship`, kiểu `VocabLevel`;
  - `controller.ts`: `audioIds` và đọc từ khi bắn trúng.

  Lõi `session.ts`, cảnh `render2d.ts` / `scene3d.ts`, `layout.ts`, HUD và chế độ toàn trang **không phụ thuộc từ vựng**.

## Quyết định (user chốt 2026-12-14)

| # | Quyết định |
|---|---|
| D1 | **Không dữ liệu mới, không pipeline:** đề lấy từ **deck quiz Kanji sẵn có**, giữ nguyên ID câu (`k-hv:k-学`, `k-read:k-一:一昨日`…). Không tự viết âm / nghĩa / cách đọc |
| D2 | **4 chế độ:** Hán-Việt (`k-hv`), Cách đọc (`k-read`), Nghĩa (`k-mean`), Chữ (`k-char`) |
| D3 | **Gõ Hán-Việt không dấu:** gõ `hoc` là trúng HỌC (bỏ dấu, `đ`→`d`, không phân biệt hoa thường). Gõ đúng khóa mà nhiều viên cùng khóa thì bắn viên gần tàu nhất. Nghĩa và Chữ **chỉ có kiểu chọn**. Cách đọc gõ romaji → kana như game từ vựng |
| D4 | **Cả hai cách xếp bài, có nút đổi:** Giáo trình Kanji (mặc định) / Bài từ vựng, giống trang quiz Kanji |
| D5 | **Dùng chung engine:** tách `lib/game/ship/` thành lõi + "nguồn đề" (Q1). Game từ vựng không đổi hành vi, e2e cũ vẫn pass |
| D6 | Route `/kanji/phi-thuyen/`. Key tiến độ mới **`jp:game:ship-kanji`** (không gộp vào `jp:game:ship`, vì mã chế độ `nghia` trùng và cấp / bài khác nghĩa) |

## Kiến trúc

```
deck quiz Kanji (kanji/quiz/*.json) ──▶ ship/sources/kanji.ts ──┐
deck quiz từ vựng (vocabulary/quiz/) ─▶ ship/sources/vocab.ts ──┼─▶ lõi ship (session, cảnh 2D/3D, HUD, toàn trang)
                                                                │
                                ShipGame.astro (props nguồn) ◀──┘ ─▶ /vocabulary/phi-thuyen/ · /kanji/phi-thuyen/
```

**"Nguồn đề" (`ShipSource`, Q1)** gom mọi thứ khác nhau giữa hai game:
- danh sách chế độ (id, nhãn, kind deck, gõ được không, kiểu khóa gõ kana / Hán-Việt);
- cấp + khoảng bài (và cách xếp `gt`/`tv` cho Kanji);
- đường dẫn chunk theo bài / cả cấp;
- cách đọc khi bắn trúng (mp3 từ vựng / Web Speech);
- key localStorage tiến độ;
- link "Câu hay sai" sang trang quiz tương ứng.

### Bốn chế độ

| Chế độ | Thiên thạch mang | Gõ (PC) | Chọn (mobile) | ID câu |
|---|---|---|---|---|
| **Hán-Việt** | Chữ 学 | `hoc` (không dấu) | 4 âm HỌC / … (nhiễu chữ giống hình) | `k-hv:*` |
| **Cách đọc** | Từ `[[大]]学` (chữ đang học tô sáng) | `daigaku` → だいがく | 4 cách đọc | `k-read:*` |
| **Nghĩa** | Chữ 学 | — | 4 nghĩa | `k-mean:*` |
| **Chữ** | "HỌC · học" | — | 4 chữ giống hình (cỡ lớn) | `k-char:*` |

- Luật màn (3 sóng + trùm mang câu sai, 3 mạng, combo, 1–3★) giữ nguyên như game từ vựng.
- Bắn trúng thì đọc to: Cách đọc đọc cả từ; Hán-Việt / Nghĩa / Chữ đọc âm On/Kun đầu tiên trong `explain`. Đọc bằng Web Speech (Kanji không có mp3), tắt được bằng công tắc "Đọc khi trúng".

## Ràng buộc

- **Không backend**, không bảng xếp hạng.
- **Không bịa dữ liệu:** mọi chữ / âm / nghĩa / đáp án nhiễu lấy từ deck đã build. Câu không gõ được thì loại khỏi kiểu gõ, vẫn chơi ở kiểu chọn, và được liệt kê trong test.
- **Hiệu năng:** three.js chỉ tải trên trang game. Chunk deck tải theo bài đã chọn.
- **Mobile 375px:** chơi được bằng chạm. Chữ Hán trên thiên thạch và nút chọn đủ lớn để phân biệt chữ giống hình.
- localStorage chỉ qua `lib/storage.ts`, key đăng ký ở `.claude/rules/web.md`. Màu chỉ qua token (`check:tokens`).

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-nguon-de.md) | Tách engine thành lõi + `ShipSource`; game từ vựng chuyển sang dùng, không đổi hành vi | — | ✅ 2026-12-14 |
| [Q2](q02-nguon-kanji.md) | Nguồn đề Kanji: đổi deck Kanji thành câu game, khóa gõ Hán-Việt không dấu, chọn đề khi bài ít chữ; unit test trên dữ liệu thật | Q1 | ✅ 2026-12-14 |
| [Q3](q03-trang-kanji.md) | Trang `/kanji/phi-thuyen/`: chọn cấp / cách xếp / bài / chế độ, chữ Hán cỡ lớn, cảnh 2D/3D + HUD + toàn trang dùng chung | Q2 | ✅ 2026-12-14 |
| [Q4](q04-tien-do-loi-vao.md) | Tiến độ `jp:game:ship-kanji`, ghi `jp:quiz:wrong`, lối vào (`/kanji/`, quiz Kanji, trang chữ, `/luyen-tap/`, menu) | Q3 | ✅ 2026-12-14 |
| [Q5](q05-e2e-hoan-tat.md) | e2e `ship-kanji.spec.ts` (gồm 375px), chạy lại e2e game từ vựng, STATUS | Q4 | ✅ 2026-12-14 |

## Phạm vi

- Web:
  - `lib/game/ship/*` (tách nguồn đề, thêm `sources/`);
  - `components/game/ShipGame.astro` (nhận props nguồn đề);
  - `pages/kanji/phi-thuyen/index.astro`;
  - `lib/storage.ts`, `.claude/rules/web.md`, link vào game, e2e.
- **Không** đụng pipeline, `data/`, schema, deck quiz Kanji.
