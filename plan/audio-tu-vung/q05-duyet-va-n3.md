# Q5: Duyệt audio đợt 1 + sinh N3

Phần chung: [README.md](README.md).

## Việc làm

1. Pipeline xuất danh sách cần nghe: mọi mục `reading_ok: false` + mẫu ngẫu nhiên ~5% mỗi bài (lệnh `audio-review --lesson N` in ID, văn bản, đường dẫn file).
2. User nghe, ghi lỗi → `enrichment/audio/overrides.txt` (kèm ghi chú `review: user`).
3. Chạy lại `build-audio` (chỉ mục đổi hash được sinh lại).
4. Sau khi đợt 1 ổn: `build-audio --book n3`.
5. Cập nhật số liệu thật (số file, dung lượng) vào README.

## Sai khác so với spec

(ghi khi xong)
