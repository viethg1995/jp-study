# Q4: Duyệt từ lệch / thiếu, sửa audio nhấn sai

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-schema-build.md).

## Phần dữ liệu

1. `check-accent` xuất danh sách duyệt: 6 từ lệch, 38 từ đồng âm không tự chọn, 140 từ thiếu, 9 từ `by_kana`.
2. Từ thiếu chia ba nhóm:
   - **Cụm câu, mẫu câu** (お名前は？, 決して～ない): để `null`.
   - **Từ ghép, từ thường** (会議室, いつも, どうして): kèm gợi ý của VOICEVOX để user tra và duyệt.
   - **Tên riêng hư cấu, chữ Latin** (エドヤストア, ＡＫＣ): để `null` trừ khi user muốn điền.
3. User quyết định → `enrichment/accent/overrides.txt`, `source: user`.
4. 324 từ một nguồn: duyệt mẫu ngẫu nhiên khoảng 10%; sai nhiều thì duyệt hết.

## Phần audio

1. Lệnh `accent-audio-check` (cần engine): so trọng âm engine với `pitch`, ghi trang HTML nghe cho từ lệch (dùng lại khuôn `audio-review`).
   - Engine trả `accent = số mora` cho cả 平板 và 尾高: chấp nhận cả hai.
   - Từ tách nhiều cụm (163 từ) liệt kê riêng.
2. User nghe 45 từ lệch (郵便局, 誕生日, 何時, きっと…) và phân loại:
   - audio sai → thêm `id|aq:…|trọng âm` vào `enrichment/audio/overrides.txt`, chạy `build-audio`;
   - từ điển thiếu biến thể → thêm kiểu nhấn vào `accent/overrides.txt`.
3. Audio câu ví dụ chứa các từ này: nghe riêng, không sửa tự động.

Có thể làm cùng lượt nghe 548 mục còn chờ ở [audio-tu-vung Q5](../audio-tu-vung/q05-duyet-va-n3.md).

## Kiểm tra

- `check-accent` không còn từ lệch chưa duyệt.
- `accent-audio-check` về 0, trừ mục user chấp nhận có ghi chú.
- `build-audio` chỉ sinh lại mục đổi hash.

## Sai khác so với spec

- Ép trọng âm bằng `acc:<kiểu nhấn>:<văn bản>` (chữ giữ nguyên, gộp cụm), không cần viết tay `aq:`.
- `accent-audio-check --write` tự sửa 103 từ mà hai nguồn khớp hoặc theo quy tắc ます, ghi vào `enrichment/audio/accent-auto.txt`. Sau khi sinh lại: khớp 1.994 từ. `audio/overrides.txt` của user luôn thắng file này.
- **Còn 46 từ chỉ một nguồn lệch với engine, chờ user nghe** (郵便局, 誕生日, 何時, きっと…): `accent-audio-check --html <file ngoài repo>`.
- **Còn 147 mục chờ user duyệt trọng âm** và 37 từ AI chọn. Chưa duyệt mẫu 324 từ một nguồn.
- Audio câu ví dụ chưa đụng tới.
