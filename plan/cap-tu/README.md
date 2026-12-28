# Cặp từ vựng: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-24)

Thêm cách học từ vựng theo cặp:

- Cặp đối ứng: tôi – bạn, vợ – chồng, vợ người ta – chồng người ta.
- Cặp trái nghĩa: đóng – mở, bật – tắt.
- Cặp tự động từ – tha động từ: 閉まる – 閉める.

## Hiện trạng dữ liệu (xem 2026-12-24)

| | Hiện có |
|---|---|
| Từ vựng | Minna 1.587 mục, N3 686 mục |
| Cặp tự / tha | Khoảng 29 cặp đủ hai vế trong Minna, 14 cặp trong N3 (đếm bằng mắt, chốt ở Q2) |
| `transitivity` | Minna để trống hết; N3 có 35 mục |
| `antonyms` | Chỉ 22 mục N3, nhiều giá trị dính chữ rác từ PDF (n3-589 結ぶ → "ほどく結んでもらう。・…"). Rác này đang hiện ở dòng "Trái nghĩa" trên thẻ từ |

→ Không dựng cặp từ hai trường trên. Cặp là dữ liệu riêng, có duyệt.

## Quyết định (user duyệt 2026-12-24)

| # | Quyết định |
|---|---|
| D1 | Phạm vi N5, N4, N3. Chỉ lấy cặp có **đủ hai vế** trong từ vựng của site |
| D2 | Câu ví dụ dùng lại câu đã có của từng từ. Riêng cặp tự / tha soạn thêm câu ngắn が / を, `source: "ai-draft"`, chờ user duyệt |
| D3 | Động từ hiện thể ます, kèm thể từ điển |
| D4 | Game nối cặp: để sau, ngoài phạm vi plan này |

## Quy ước nội dung

- **Ba loại cặp:** `counterpart` (đối ứng) · `antonym` (trái nghĩa) · `transitivity` (tự / tha).
- **Tự động từ không phải thể bị động.** 閉まる = "cửa đóng (lại)"; "bị ai đó đóng" là 閉められる. Không dùng chữ "bị" làm nhãn của tự động từ. Nghĩa riêng từng từ vẫn có thể dùng "bị" khi tiếng Việt tự nhiên (壊れる = bị hỏng).
- **Nghĩa ngắn riêng trong cặp.** Nghĩa trên thẻ của 閉まります và 閉めます đều là "Đóng", không phân biệt được. Mỗi vế có `gloss_vi`, vd "cửa đóng" / "đóng cửa".
- **Người của mình / người của người khác** là hai cặp riêng: 夫 – 妻 và ご主人 – 奥さん.
- **Bài của cặp** = bài lớn hơn trong hai vế, để không gặp từ chưa học. Có vế N3 → cặp thuộc N3.

## Ràng buộc

- Không bịa: từ trong cặp lấy từ `data/vocabulary/`; cặp do AI chọn ghi `ai-draft` (CLAUDE.md luật 5).
- Liên kết tính trong pipeline, web chỉ đọc `data/word-pairs.json` (luật 6).
- ID cặp `wp-{slug}` cố định (luật 2). Không dùng `p-` (đã là đoạn văn luyện dịch), không dùng tên `pair` trơn (đã là cặp trọng âm: `lib/quiz/pair.ts`, kind `v-pair`).
- Không thêm key `localStorage`; câu sai dùng `jp:quiz:wrong` sẵn có.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-schema-build.md) | Schema, build `data/word-pairs.json`, zod | | ✅ 2026-12-24 |
| [Q2](q02-soan-duyet-cap.md) | Soạn cặp, câu が / を, user duyệt | Q1 | ✅ 2026-12-28 (soạn 2026-12-24, user duyệt 2026-12-28) |
| [Q3](q03-trang-cap-tu.md) | Trang `/vocabulary/cap-tu/` | Q2 | ✅ 2026-12-24 |
| [Q4](q04-the-tu-vung.md) | Link cặp trên thẻ từ, bỏ dòng "Trái nghĩa" bị rác | Q2 | ✅ 2026-12-25 |
| [Q5](q05-quiz.md) | Quiz cặp từ | Q2 | ✅ 2026-12-25 |
| [Q6](q06-e2e-hoan-tat.md) | e2e, mobile, chế độ tối, tài liệu | Q3–Q5 | ✅ 2026-12-25 |

Ưu tiên Q1 → Q2 → Q3 để có trang học sớm.

## Lưu ý khi merge

Nhánh `feat/quiz-dau-truong` (chưa merge lúc viết plan) cũng sửa `web/src/lib/nav.ts`, `.claude/rules/web.md`, `plan/STATUS.md`, `luyen-tap/index.astro`. Nhánh nào merge sau thì cập nhật từ `main` trước.
