# Q2: Schema, build `data/`, lệnh `check-accent`

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-pipeline-ghep-tu-dien.md).

## Schema

`VocabEntry.pitch: Pitch | None = None`

| Trường | Ý nghĩa |
|---|---|
| `items` | Danh sách `{ kana, accents }`: thường một mục; mục ghi nhiều từ có nhiều mục. `accents` xếp kiểu phổ biến trước |
| `dict_form` | `{ kana, accents }` của thể từ điển (động từ), hoặc `null` |
| `source` | `unidic+kanjium` · `unidic` · `kanjium` · `user` |
| `review` | `ReviewStatus` sẵn có |

Validator: mỗi kiểu nhấn ≤ số mora của `kana`; `accents` không rỗng, không trùng.

## Thay đổi

| File | Việc |
|---|---|
| `schemas.py`, `data/_schema/` | Thêm `Pitch`; tăng `SCHEMA_VERSION` nếu quy ước hiện tại yêu cầu |
| `transform/vocab_build.py`, `n3_build.py` | Gắn `pitch` từ `_auto/`, rồi áp `enrichment/accent/overrides.txt` (người duyệt, script không ghi đè) |
| `cli.py` | `check-accent [--lesson N] [--book minna\|n3]`: in từ thiếu, lệch, một nguồn; lỗi **E** khi override sai ID hoặc sai số mora |
| `web/src/lib/schemas.ts` | zod đồng bộ |
| `.claude/hooks/approval-gate.mjs` | Thêm `check-accent` vào danh sách lệnh chỉ đọc |
| `.claude/rules/vocab-enrichment.md`, `CLAUDE.md` | Ghi lệnh, định dạng override |

Override: `id|kiểu nhấn|ghi chú`, vd `mn-01-037|1|NHK`; `-` = xác nhận để trống.

## Kiểm tra

- `pytest`, `build`, `check:schema`, `npm run build` pass.
- Diff `data/vocabulary/` chỉ thêm trường `pitch`, không đổi trường khác.
- Build hai lần cho kết quả giống hệt.

## Sai khác so với spec

- Kết quả build: 2.042/2.273 từ có trọng âm. `check-accent`: lỗi 0, chờ duyệt 147.
- 37 từ đồng âm do AI chọn theo nghĩa, ghi `# by: ai` trong `accent/overrides.txt`. AI chỉ chọn được kiểu có trong từ điển, build chặn giá trị khác. Còn `mn-31-025` バリ để trống.
- Thêm `data/pitch-pairs.json` (nhóm cùng kana khác trọng âm) cho Q5.
- Đã sửa 3 lỗi dữ liệu nêu ở Q1 bằng `_decisions/20-accent-kana.txt` và `21-accent-pos.txt`. `mn-45-011` 119番 vẫn ghi kana `119ばん`, chưa sửa.
- `dictionaries.py` dùng index đã cache khi thiếu file nguồn (máy không có `Unihan.zip`).
