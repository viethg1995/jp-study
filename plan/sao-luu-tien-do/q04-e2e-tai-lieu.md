# Q4: e2e, thử máy thật, tài liệu

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-trang-sao-luu.md), [Q3](q03-chuyen-mot-cham.md).

## e2e (`web/e2e/backup.spec.ts`)

- Có tiến độ → tải file → context trình duyệt mới → nhập → trang chủ hiện "Học tiếp" và "Câu hay sai" đúng.
- Như trên bằng mã.
- Máy nhận có sẵn tiến độ → gộp đúng; nhập lần hai không đổi.
- Mở link `#import=…` → chưa bấm "Nhập" thì storage không đổi; thanh địa chỉ không còn mã.
- Mã hỏng → báo lỗi, tiến độ giữ nguyên.
- 375px, chế độ tối, không lỗi JS.
- Chuyển giữa hai origin (hai cổng localhost).

## Thử máy thật

Bảng thử ở Q3: ghi kết quả vào file này. Cần user thử trên điện thoại.

## Tài liệu

- Chính sách quyền riêng tư, mục 2: thêm rằng người dùng tự tải hoặc chuyển được tiến độ, dữ liệu không đi qua máy chủ của trang. Cập nhật `PRIVACY_UPDATED`.
- `.claude/rules/web.md`: key mới, và luật "key mới phải khai cách gộp ở `lib/backup.ts`".
- [STATUS.md](../STATUS.md) và mục 7, 11 (DOM-02) của [chiến lược SEO](../gg-adsense/lu-jp-adsense-seo-strategy.md).

## Xong khi

`npm run build` và `npm run test:e2e` pass; bảng thử máy thật đã điền.
