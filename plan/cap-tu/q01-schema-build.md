# Q1: Schema, build `data/word-pairs.json`

Phần chung: [README.md](README.md).

## Schema

`WordPairFile { schema_version: 1, pairs: WordPair[] }`

`WordPair`

| Trường | Ý nghĩa |
|---|---|
| `id` | `wp-{slug}`, romaji thể từ điển, vd `wp-shimaru-shimeru`, `wp-otto-tsuma` |
| `kind` | `counterpart` · `antonym` · `transitivity` |
| `group` | Nhóm hiển thị (gia đình, vị trí, tính từ, động từ…); mã cố định trong enum |
| `level`, `lesson` | Pipeline tính: bài lớn hơn trong hai vế; có vế N3 → `n3` + bài N3 |
| `a`, `b` | Hai vế (`PairMember`). Loại `transitivity`: `a` luôn là tự, `b` luôn là tha |
| `note_vi` | Ghi chú phân biệt, `null` nếu không cần |
| `source`, `review` | `ai-draft` / `user`; `ReviewStatus` sẵn có |

`PairMember`

| Trường | Ý nghĩa |
|---|---|
| `vocab_id` | Từ chính, ưu tiên bài sớm nhất |
| `also` | ID mục khác cùng từ (上げます có ở nhiều bài, từ vừa có ở Minna vừa có ở N3) → thẻ đó cũng có link cặp |
| `word`, `kana` | Chữ và cách đọc của riêng vế này. Mặc định lấy từ mục từ vựng; **bắt buộc ghi rõ** khi mục gộp nhiều từ (`夫 /主人`, `妻/家内`, `降ろします,下ろします`) |
| `dict_form` | Động từ: thể từ điển, lấy từ `data/conjugation.json` hoặc mục N3 |
| `gloss_vi` | Nghĩa ngắn trong cặp |
| `example` | Câu が / を (loại `transitivity`), cú pháp ruby có `[[…]]`; loại khác `null` → web lấy câu của từ |

## Build phải fail khi

- `vocab_id` / `also` không tồn tại; `id` trùng hoặc sai dạng; hai vế là cùng một từ.
- Cùng hai từ xuất hiện ở hai cặp cùng `kind`. Một từ có mặt ở nhiều cặp khác nhau thì được (開ける: tự / tha với 開く, trái nghĩa với 閉める).
- Mục gộp nhiều từ mà vế không ghi `word` + `kana`, hoặc `word` không có trong mục đó.
- `transitivity` có vế không phải động từ, thiếu `example`, hoặc trái với `transitivity` của mục N3.

## Thay đổi

| File | Việc |
|---|---|
| `pipeline/jp_pipeline/schemas.py` | `WordPairFile`, `WordPair`, `PairMember` |
| `pipeline/jp_pipeline/paths.py` | `ENRICH_WORD_PAIRS`, `OUT_WORD_PAIRS` |
| `pipeline/jp_pipeline/transform/word_pairs.py` | Hàm thuần: đọc spec + từ vựng + chia thể → `WordPairFile` |
| `pipeline/jp_pipeline/cli.py` | Gọi trong `build`; lệnh riêng `build-word-pairs` (theo mẫu `build-connectives`) |
| `pipeline/tests/test_word_pairs.py` | Mỗi điều kiện fail một test |
| `web/src/lib/schemas.ts`, `web/scripts/check-schema-sync.ts`, `web/src/test/data.ts` | zod, gate, hàm đọc cho test |

Dữ liệu thử: 3 cặp, mỗi loại một cặp.

## Xong khi

`pytest`, `build`, `npm run check:schema` pass; chạy build hai lần cho file giống hệt.

## Kết quả (2026-12-24) và sai khác so với spec

Gate pass: `pytest` 380, `build` đầy đủ (dữ liệu khác trong `data/` không đổi, `word-pairs.json` giống hệt khi build lại), `npm run build` (13 schema khớp, 617 test). Thử hàm dựng vế trên cả 2.273 mục từ vựng: không mục nào lỗi.

- Thêm `ruby` cho mỗi vế và thể từ điển, để web không phải ghép furigana. Động từ N3 (sách ghi thể từ điển) cũng đổi về thể ます.
- Thêm `particle_contrast`: `true` khi hai câu đúng mẫu …が`[[a]]` / …を`[[b]]`. Q5 dùng trường này để chọn câu hỏi trợ từ. `false` thì bắt buộc có ghi chú (động từ di chuyển: 橋を渡る).
- Thêm `groups` (nhãn 10 nhóm) vào file, web không ghi cứng nhãn.
- Kiểm thêm: `also` phải cùng cách đọc với từ chính; `[[…]]` trong câu phải là một thể của từ đó.
- Hai cặp cùng loại trùng nhau khi trùng cả **chữ và kana**, nên 治る / 治す và 直る / 直す là hai cặp riêng.
- File nguồn là `.txt`, định dạng ghi ở đầu `transform/word_pairs.py`: 7 cột, `+ID` = mục khác cùng từ, `=chữ/kana` = chọn từ trong mục gộp, câu ví dụ ở hai dòng `a:` / `b:`.
- `# by: ai` → `source: ai-draft`, `review: auto`; `# by: user` → cả hai là `user`.
