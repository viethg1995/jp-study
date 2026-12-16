# Trọng âm từ vựng: phần chung

Thư mục này gồm **README** (phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-15)

Từ vựng chưa có phần nhấn trọng âm; phát âm sai có thể làm sai ý nghĩa câu. Cần rà toàn bộ từ vựng và bổ sung trọng âm.

## Số liệu (đo 2026-12-15 trên `data/vocabulary/`, script tạm ngoài repo)

Đối chiếu UniDic 2.1.2 (gói `unidic-lite` 1.0.8) và Kanjium `accents.txt` (124.129 dòng). "Khớp" = hai nguồn có ít nhất một kiểu nhấn chung.

| | Minna | N3 | Tổng |
|---|---|---|---|
| Hai nguồn khớp | 1.153 | 582 | **1.735 (76%)** |
| Chỉ một nguồn có | 282 | 78 | **360 (16%)** |
| Hai nguồn lệch | 6 | 2 | **8** |
| Không nguồn nào có | 146 | 24 | **170 (7,5%)** |
| Tổng | 1.587 | 686 | **2.273** |

- 8 từ lệch: 韓国, 中国, これ, ～人（にん）, 頃（ごろ）, ～君（くん）, お礼, たった.
- 170 từ thiếu: cụm câu, từ ghép (会議室), tên riêng, mẫu câu (決して～ない), một số từ thường (いつも, どうして).
- 17 nhóm cùng kana khác trọng âm, vd 箸 [1] / 橋 [2], 切る [1] / 着る [0], 花 [2] / 鼻 [0].
- Audio VOICEVOX: so được 1.633 từ, **45 lệch** (2,8%); 163 từ engine tách thành nhiều cụm nên chưa so. 297/297 động từ thể ます so được đều nhấn ở ま.

Đây là số đo ban đầu. Số chính thức sau khi ghép trong pipeline ở [Q1](q01-pipeline-ghep-tu-dien.md): 2.004 từ có trọng âm (88%), 184 từ cần duyệt. Sau Q2: 2.042 từ (90%), 147 mục chờ duyệt.

## Quy ước

- Số `[n]` = mora cuối cùng còn cao giọng; `[0]` = không hạ giọng. Đếm theo **mora**: ゃゅょ và ァィゥェォ nhỏ gộp với kana trước; っ, ん, ー tính một mora.
- 4 kiểu: 平板 `[0]` · 頭高 `[1]` · 中高 (giữa) · 尾高 (`n` = số mora). 平板 và 尾高 chỉ phân biệt được khi có trợ từ theo sau.
- Thể ます luôn hạ giọng sau ま. Trọng âm riêng của động từ nằm ở thể từ điển.

## Quyết định (user duyệt 2026-12-16)

| # | Quyết định |
|---|---|
| D1 | Nguồn chính **UniDic** (BSD), **Kanjium** (CC BY-SA 4.0) đối chiếu và bù |
| D2 | Đường kẻ trên kana, gãy xuống ở chỗ hạ giọng, kèm số `[n]`; danh từ thêm が mờ |
| D3 | Trường `pitch` trong `VocabEntry` (mặc định `null`); ID không đổi, không cần migration |
| D4 | Không có nguồn → `null`, web không hiện gì. VOICEVOX chỉ gợi ý cho user duyệt, không tự thành dữ liệu |
| D5 | Làm cho từ trước; câu ví dụ để sau |

## Ràng buộc

- Không bịa: mỗi `pitch` ghi rõ nguồn và trạng thái duyệt (CLAUDE.md luật 5).
- File từ điển ở `sources/dictionaries/` (gitignored), chỉ đọc qua pipeline. Kết quả ghép commit ở `pipeline/enrichment/accent/`.
- Web chỉ đọc `data/`, không tính trọng âm từ từ điển lúc runtime.
- Credit đủ: UniDic Consortium (kèm thông báo bản quyền BSD), Kanjium / Uros O.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-pipeline-ghep-tu-dien.md) | Đọc hai từ điển, ghép với từ vựng | | ✅ 2026-12-16 |
| [Q2](q02-schema-build.md) | Schema, build `data/`, lệnh `check-accent` | Q1 | ✅ 2026-12-16 |
| [Q3](q03-web-hien-thi.md) | Hiện trên thẻ từ, công tắc, trang giải thích, credit | Q2 | ✅ 2026-12-16 |
| [Q4](q04-duyet-va-audio.md) | Duyệt từ lệch / thiếu, sửa audio nhấn sai | Q2 | 🔶 xong phần máy làm, chờ user nghe và duyệt |
| [Q5](q05-luyen-tap.md) | Quiz kiểu nhấn, nghe phân biệt cặp dễ nhầm | Q3, Q4 | ✅ 2026-12-16 (chờ nghe 16 file `-p`) |
| [Q6](q06-e2e-hoan-tat.md) | e2e, mobile, chế độ tối, STATUS | Q3–Q5 | ✅ 2026-12-16 |

Ưu tiên Q1 → Q2 → Q3 để người học thấy trọng âm sớm.
