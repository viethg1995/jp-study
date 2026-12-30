# Q4: Schema và build bản dịch

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-do-va-chot.md).

## Luồng

`pipeline/enrichment/i18n/en/` (soạn, duyệt) → `build` → `data/i18n/en/*.json` → web.

## Khóa

| Nội dung | Khóa |
|---|---|
| Từ vựng, câu ví dụ, từ nối, trợ số từ, cặp từ, đoạn văn | ID sẵn có |
| Nghĩa từ ví dụ Kanji | `từ` + `kana` (một từ nằm ở nhiều chữ) |
| Nghĩa Kanji | `k-字`, mặc định lấy `meanings_en` |
| Bộ thủ | Số bộ |
| Quy tắc chia thể theo từ | Chuỗi gốc (79 chuỗi) |
| Nhãn từ loại | Mã trong `POS_LABELS` |

Khóa bằng chuỗi gốc: sửa câu tiếng Việt thì bản dịch mất khớp → build phải báo lỗi, không lặng lẽ bỏ qua.

## Schema

- Mỗi bản dịch có `text`, `source` (`jmdict` / `kanjidic2` / `ai-draft` / `user`), `reviewed`.
- Lưu mã băm của câu tiếng Nhật + nghĩa Việt lúc dịch. Bản gốc đổi → đưa vào danh sách cần soát lại.
- Pydantic ở `schemas.py`, zod ở `web/src/lib/schemas.ts`, `check:schema` so cả hai.

## Lệnh

`python -m jp_pipeline i18n-status --lang en`: độ phủ và số mục đã duyệt theo phần, theo bài.

## Xong khi

ID lạ, trùng khóa, sai schema → build exit 1; có pytest cho từng trường hợp; `data/` hiện có không đổi.

## Kết quả (2026-12-30)

- Bản dịch soạn ở `pipeline/enrichment/i18n/en/<phần>/*.txt`, mỗi dòng `khóa|bản dịch`. Dòng `# by: ai` hoặc `# by: user` áp dụng cho các dòng sau nó. `-` = chưa chắc, web sẽ ẩn mục đó.
- 8 phần: `vocabulary`, `kanji`, `conjugation`, `counters`, `connectives`, `word-pairs`, `translation`, `shop`. Cú pháp khóa ghi ở đầu `transform/i18n.py`.
- Quy trình: sửa `.txt` → `i18n-stamp --lang en` (ghi mã băm câu gốc vào `_meta/`) → `build-i18n`. `build` cũng chạy bước này ở cuối.
- Câu gốc đổi sau khi dịch → mục đó thành `stale`. Soát lại xong thì chạy `i18n-stamp --refresh <tiền tố khóa>`.
- Duyệt: chuyển dòng sang dưới `# by: user` rồi stamp lại.
