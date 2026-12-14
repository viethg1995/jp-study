# Game "Cửa hàng 数え": phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-13)

- Phần luyện tập hiện chỉ có trắc nghiệm / gõ đáp án (`QuizRunner`), đơn điệu, chưa giữ chân người dùng.
- Thêm game (3D nếu được) cho phần luyện tập. Game đầu tiên: **Cửa hàng 数え**, luyện **trợ số từ + biến âm**.
- Ý tưởng: người chơi là nhân viên một cửa hàng tạp hóa 3D. Khách gọi món bằng tiếng Nhật, người chơi lấy đúng món, đúng số lượng. Hình dạng món hàng trực quan hóa luật chọn trợ số từ (vật dài → 本, vật mỏng → 枚, máy móc → 台, con vật nhỏ → 匹…).

## Số liệu (đo 2026-12-13)

- `data/counters.json`: 26 trợ số từ, **cả 26 có đủ cách đọc 1–10** (`readings`), kèm `sound_group`, `lesson`, `items_vi`.
- Trợ số từ hợp với cửa hàng (11): つ, 個, 本, 枚, 台, 杯, 冊, 匹, 着, 足 + 人 (đếm khách). Bài Minna: 人/台/枚 bài 11, つ (dạy ở bài 11, `lesson` null trong data), 本/杯/個 bài 40; 冊/匹/着/足 ngoài Minna (`lesson: null`).
- Danh từ món hàng **có sẵn trong từ vựng Minna** (thử 30 món, thiếu mỗi バナナ): りんご `mn-11-022`, みかん `mn-11-023`, きって `mn-11-027`, えんぴつ `mn-02-015`, かさ `mn-02-020`, ほん `mn-02-007`, くるま `mn-02-027`, じてんしゃ `mn-05-014`, たまご `mn-06-017`, さかな `mn-06-019`, ビール `mn-06-027`, シャツ `mn-07-026`, きっぷ `mn-07-030`, いぬ `mn-10-008`, ねこ `mn-10-009`, くつ `mn-03-025`, くつした `mn-41-023`, コップ `mn-29-021`…
- Có thể dùng lại: `lib/counter-quiz.ts` (đáp án nhiễu theo lỗi biến âm, đã loại mọi kana/alt đúng), `lib/quiz/random.ts` (`mulberry32`, `shuffle`, `sample`), `lib/counters.ts` (`readingOf`), `lib/quiz/wrong.ts` (câu hay sai).

## Quyết định (user chốt 2026-12-13)

| # | Quyết định |
|---|---|
| D1 | **Three.js**, tải bằng `import()` động chỉ trên trang game. Viết TS thuần (web hiện không dùng Preact) |
| D2 | **Mẫu 3D tự dựng low-poly** bằng code từ khối cơ bản của Three.js: không file asset, không lo bản quyền |
| D3 | **Giọng khách:** đợt đầu Web Speech API (`ja-JP`, không có giọng → chỉ hiện chữ); về sau sinh clip VOICEVOX No.7 qua `build-audio` (cùng giọng với audio từ vựng, xem [audio-tu-vung](../audio-tu-vung/README.md)) |
| D4 | **Số đếm 1–10** ở bản đầu (đủ mọi ô biến âm khó: いっぽん, ろっぽん, はっぽん, じゅっぽん…). 11+ (thùng chục) để sau |
| D5 | Route `/dem-so/cua-hang/` (nằm trong phần Đếm số) |

## Kiến trúc

```
pipeline/enrichment/game/shop-items.json ─┐
data/vocabulary/ (danh từ) ───────────────┼─▶ build-shop ─▶ data/game/shop.json ─▶ web/
data/counters.json (cách đọc) ────────────┘
```

1. **Dữ liệu (Q1):** danh sách món hàng ghi tay, mỗi món trỏ tới **ID từ vựng có sẵn** + trợ số từ + mẫu 3D. Pipeline kiểm ID, ghép chữ/kana/nghĩa từ `data/vocabulary/`. Không tự viết danh từ / cách đọc (CLAUDE.md luật 5).
2. **Lõi game (Q2)** là hàm thuần trong `web/src/lib/game/shop/`: sinh đơn hàng theo seed, chấm, mạng, combo, sao. **Không phụ thuộc cách vẽ.**
3. **Hai lớp hiển thị cùng một trạng thái:**
   - DOM 2D (Q3): chơi được hoàn toàn bằng nút, là bản dự phòng (không WebGL, `prefers-reduced-motion`, người dùng tắt 3D) và là chỗ e2e test.
   - Cảnh 3D (Q4): chỉ là lớp trình bày, mọi thao tác 3D (chạm vật) đi qua cùng hàm của lõi game như nút DOM.
4. **Tiến độ (Q6):** key `jp:game:shop` qua `lib/storage.ts`; lỗi ghi vào `jp:quiz:wrong` theo **ID câu quiz đếm số sẵn có** (`c-hon-3`) → hiện trong "Câu hay sai" ở `/dem-so/quiz/`.

### Ba chế độ chơi

| Chế độ | Đề | Người chơi làm | Luyện |
|---|---|---|---|
| **Bán hàng** | Khách nói / hiện bong bóng 「えんぴつを ろっぽん ください」 (số viết bằng **kana**, không hiện chữ số) | Lấy đúng món, đúng số lượng bỏ vào giỏ | Nghe / đọc cách đọc → hiểu số |
| **Kiểm kho** | Kệ có N món, quản lý hỏi 「えんぴつは なんぼん ありますか」 | Chọn 1/4 cách đọc (nhiễu từ `counter-quiz.ts`) | Nói đúng biến âm |
| **Chọn trợ số từ** | Một món trên quầy | Chọn trợ số từ (本/枚/台/匹…) | Phân loại đồ vật |

Một "ca làm" = 8–10 khách; khách có thanh kiên nhẫn; sai 3 lần hết ca; combo tăng tiền thưởng; cuối ca 1–3 sao.

## Ràng buộc

- **Không backend.** Mọi thứ chạy client-side; không bảng xếp hạng ở đợt này.
- **Không bịa dữ liệu:** danh từ lấy từ từ vựng Minna, cách đọc lấy từ `counters.json` (dữ liệu trợ số từ vẫn đang **ai, chờ duyệt** — STATUS 7b). Câu đơn hàng ghép từ **mẫu câu ghi tay** đã duyệt (Q1).
- **Hiệu năng:** Three.js chỉ tải trên trang game; giới hạn `devicePixelRatio` ≤ 2; dừng vòng vẽ khi ẩn tab; dọn GPU khi rời trang. Mobile 375px chơi được bằng chạm.
- **Truy cập:** mọi thao tác có nút DOM tương đương (bàn phím, trình đọc màn hình).
- localStorage chỉ qua `lib/storage.ts`, key đăng ký ở `.claude/rules/web.md` (gate `check:storage`). Schema mới phải đồng bộ zod (gate `check:schema`).

## Phạm vi

- Pipeline: `pipeline/enrichment/game/shop-items.json`, `schemas.py` (`ShopFile`), `transform/shop.py`, lệnh `build-shop`, `paths.py`, test.
- Web: `lib/game/shop/*`, trang `pages/dem-so/cua-hang/index.astro`, `components/game/shop/*`, zod `schemas.ts`, `package.json` (thêm `three`), link từ `/dem-so/` và `/luyen-tap/`.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-du-lieu.md) | Dữ liệu món hàng + mẫu câu: enrichment → `build-shop` → `data/game/shop.json`, schema + zod | | ✅ 2026-12-13 (39 món ai-draft, chờ duyệt) |
| [Q2](q02-loi-game.md) | Lõi game thuần TS: sinh đơn hàng, 3 chế độ, chấm, mạng, combo, sao; unit test | Q1 | ✅ 2026-12-14 |
| [Q3](q03-giao-dien-dom.md) | Trang `/dem-so/cua-hang/` chơi được bằng DOM 2D (bản dự phòng + e2e) | Q2 | ✅ 2026-12-14 |
| [Q4](q04-canh-3d.md) | Cảnh 3D Three.js: quầy, kệ, giỏ, mẫu low-poly, chạm nhặt vật, phát hiện WebGL | Q3 | ✅ 2026-12-14 |
| [Q5](q05-am-thanh.md) | Âm thanh + hiệu ứng: SFX WebAudio, giọng khách Web Speech, hạt / xu | Q3 | ✅ 2026-12-14 (giai đoạn 1; VOICEVOX chưa làm) |
| [Q6](q06-tien-do.md) | Màn theo bài, sao, `jp:game:shop`, ghi câu hay sai, link vào game | Q3 | ✅ 2026-12-14 |
| [Q7](q07-thanh-toan.md) | (Tùy chọn) Quầy thu ngân: đếm tiền 円 | Q6 | ✅ 2026-12-14 |
| [Q8](q08-e2e-hoan-tat.md) | e2e đầy đủ (gồm 375px), hiệu năng, credit, STATUS | Q4–Q6 | ✅ 2026-12-14 |

Q4, Q5, Q6 làm song song được sau Q3. Giọng VOICEVOX (D3 giai đoạn 2) ghi ở Q5.
