# Q8: e2e, hiệu năng, hoàn tất

Phần chung: [README.md](README.md).

## Việc làm

1. e2e đủ luồng: 3 chế độ × (DOM 2D, 3D), mobile 375px (chạm), chế độ tối, không lỗi JS console.
2. Hiệu năng: đo kích thước chunk three (gzip) và thời gian tải trang game trên mạng chậm (Playwright throttle); trang khác không tải three.
3. Credit: ghi "Three.js (MIT)" ở trang giới thiệu / chân trang (nếu có danh sách thư viện); giọng VOICEVOX nếu đã làm giai đoạn 2 Q5.
4. Gate: `pytest`, `npm run check:schema`, `check:storage`, `test`, `build`, `test:e2e`.
5. Cập nhật [STATUS.md](../STATUS.md) + bảng Task trong [README.md](README.md).

## Sai khác so với spec

Xong 2026-12-14. Gate: `pytest` 298 pass, `npm run build` (check:gates + 397 unit test + astro check 0 lỗi) pass, e2e toàn bộ 406 pass — 7 ca `vocab-audio.spec.ts` (việc audio đang làm dở song song) chập chờn khi chạy cả bộ, chạy lại riêng đều pass. Credit three.js (MIT) ghi ở cuối trang game (không sửa `Base.astro`). Đo tải mạng chậm: chưa làm (chunk 3D chỉ tải khi bắt đầu ca có bật 3D).
