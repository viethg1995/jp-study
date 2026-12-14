# Q5: Duyệt audio đợt 1 + sinh N3

Phần chung: [README.md](README.md).

## Việc làm

1. Pipeline xuất danh sách cần nghe: mọi mục `reading_ok: false` + mẫu ngẫu nhiên ~5% mỗi bài (lệnh `audio-review --lesson N` in ID, văn bản, đường dẫn file).
2. User nghe, ghi lỗi → `enrichment/audio/overrides.txt` (kèm ghi chú `review: user`).
3. Chạy lại `build-audio` (chỉ mục đổi hash được sinh lại).
4. Sau khi đợt 1 ổn: `build-audio --book n3`.
5. Cập nhật số liệu thật (số file, dung lượng) vào README.

## Kết quả (2026-12-14)

- **N3 đã sinh** (user APPLY "các phần còn lại"): 1.372 mục (686 từ + 686 câu), 14 bài × ~1 phút. Tổng manifest **4.530 mục**.
- Lệnh `python -m jp_pipeline audio-review [--book minna|n3|all] [--lesson N] [--sample 0.05] [--html <file>]`: chọn mọi mục `kana-fallback` / `text-unchecked` / `override` chưa duyệt + mẫu ngẫu nhiên 5% mỗi bài (cố định theo seed), in danh sách và ghi trang HTML nghe (nút phát + dòng `id hash` để chép).
- Đã duyệt → `enrichment/audio/reviewed.txt` (`id hash`); `build-audio` đặt `review: user` khi hash còn khớp (file sinh lại tự về `auto`). Không cần engine khi chỉ cập nhật trạng thái duyệt.
- Lần chạy đầu: cần nghe **548 mục** (239 kana-fallback, 95 text-unchecked, 214 mẫu).

## Sai khác so với spec

- Sinh N3 trước khi user nghe đợt 1 (user duyệt làm hết). Bước user nghe + sửa override **chưa làm** — chờ user.
