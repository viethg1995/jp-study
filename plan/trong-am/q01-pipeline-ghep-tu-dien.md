# Q1: Ghép từ vựng với từ điển trọng âm

Phần chung: [README.md](README.md). Phụ thuộc: không.

## Mục tiêu

Với mỗi từ, tìm các kiểu nhấn trong UniDic và Kanjium, ghi kết quả kèm nguồn vào `pipeline/enrichment/accent/_auto/`.

## Thay đổi

| File | Việc |
|---|---|
| `paths.py` | `DICT_UNIDIC`, `DICT_KANJIUM` (trong `sources/dictionaries/`), `ENRICH_ACCENT` |
| `dictionaries.py` | Đọc hai nguồn thành index `(chữ, cách đọc) → [kiểu nhấn]`, cache trong `_index/` |
| `transform/accent.py` (mới) | Hàm thuần: đếm mora, chuẩn hóa cách đọc, chọn khóa tra, gộp hai nguồn |
| `cli.py` | Lệnh `enrich-accent`: ghi `_auto/`, in bảng độ phủ |
| `tests/test_accent.py` (mới) | Test hàm thuần |

## Quy tắc ghép

1. **Khóa tra:** chữ Hán + kana trước; không có thì kana + kana. Từ kana có nhiều từ đồng âm khác kiểu nhấn → không tự chọn, đưa vào danh sách duyệt.
2. **Chuẩn hóa:** katakana ≡ hiragana, ー ≡ nguyên âm kéo dài, bỏ `～` và dấu câu. Mục ghi nhiều từ (おっと/しゅじん) → mỗi từ một kết quả.
3. **Động từ thể ます:** tra thể từ điển lấy từ `data/conjugation.json`; thể ます đặt theo quy tắc (hạ sau ま).
4. **N + します / する:** tra danh từ; chỉ gán cho danh từ. Trọng âm cả cụm: 平板 + する vẫn `[0]`, kiểu khác giữ chỗ hạ của danh từ.
5. **Tính từ な:** tra phần bỏ な / だ.
6. **UniDic:** chỉ nhận dạng không biến đổi và 終止形.
7. **Gộp nguồn:** khớp → kiểu chung, kiểu UniDic đứng đầu · một nguồn → lấy nguồn đó · lệch → lấy UniDic, đánh dấu cần duyệt · không có → `null`.

## Kiểm tra

- Đếm mora: きょう = 2, がっこう = 4, コーヒー = 4, パーティー = 4.
- 箸 [1] / 橋 [2], 花 [2] / 鼻 [0], 切る [1] / 着る [0].
- 勉強します tra ra 勉強; 食べます tra ra 食べる.
- Mọi kiểu nhấn nằm trong khoảng 0 … số mora; sai → lỗi, không bỏ qua.
- Độ phủ xấp xỉ bảng ở README; lệch nhiều thì phải giải thích.

## Rủi ro

`unidic-lite` chỉ có file nhị phân `sys.dic`; script đo đọc được phần đặc trưng, nhưng phải ghim đúng phiên bản 1.0.8 và báo lỗi khi cấu trúc khác.

## Kết quả (2026-12-16)

Lệnh `python -m jp_pipeline enrich-accent`: 2.273 từ → `enrichment/accent/_auto/lesson-LL.json`, `n3-lesson-LL.json`, `review.json`.

| Trạng thái | Minna | N3 | Tổng | Ý nghĩa |
|---|---|---|---|---|
| `agree` | 1.097 | 577 | **1.674** | Hai nguồn có kiểu chung |
| `single` | 249 | 75 | **324** | Một nguồn |
| `conflict` | 5 | 1 | **6** | Lệch, tạm lấy UniDic: 韓国, 中国, これ, それ, 君, たった |
| `ambiguous` | 29 | 9 | **38** | Đồng âm hoặc cách viết khác kiểu nhấn, để trống |
| `affix` | 68 | 0 | **68** | ～さん, ～時…: trọng âm phụ thuộc từ đứng trước, để trống |
| `missing` | 125 | 15 | **140** | Không nguồn nào có |
| `skipped` | 14 | 9 | **23** | Có số / chữ Latin, hoặc mẫu ～ ở giữa |

Có trọng âm: 2.004 từ (88%). Cần duyệt: 184 mục (`conflict` + `ambiguous` + `missing`).

## Sai khác so với spec

- **Từ bắt đầu bằng `～` để trống** (`affix`), không lấy giá trị từ điển: UniDic không ghi trọng âm riêng cho hậu tố. Vì vậy độ phủ thấp hơn bảng đo ban đầu (92%).
- **Đồng âm tách theo lemma và từ loại UniDic**; lần đo đầu gộp chung nên đếm 38 từ này là có kết quả.
- **Trạng thái `rule`** cho trọng âm thể ます (đặt theo quy tắc, không phải từ từ điển).
- **`by_kana: true`** ở 9 từ có chữ Hán nhưng chỉ khớp theo kana (ひとりで, お弁当…): nên xem lại ở Q4.
- Lưu kèm kiểu nhấn gốc của từng nguồn (`unidic`, `kanjium`): Q5 cần để không lấy biến thể làm đáp án nhiễu.
- UniDic được kiểm SHA-256 và cấu trúc `sys.dic`; khác → báo lỗi.

## Lỗi dữ liệu từ vựng phát hiện thêm (chưa sửa)

- `mn-49-004` 過ごします đang là V3 nên bảng chia thể ra 過ごする; đúng là V1, 過ごす.
- `mn-22-014` chữ お弁当 nhưng kana là べんとう.
- `mn-45-010` 110番 có kana `110はん`.
