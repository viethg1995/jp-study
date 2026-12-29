# Q2: Khung i18n

Phần chung: [README.md](README.md). Phụ thuộc: [Q1](q01-do-va-chot.md).

## Thiết kế

- `web/src/i18n/`: `locales.ts` (`LOCALES`, `DEFAULT_LOCALE = "vi"`), `vi.ts` (bản gốc), `en.ts` (kiểu suy từ `vi.ts`, thiếu khóa → lỗi type).
- Chuỗi có tham số là hàm: `lessonTitle: (n: number) => string`. Không ghép câu từ mảnh.
- `localeHref(locale, path)`: thay cho cách ghép `BASE_URL` rải rác (79 dòng). Phải đúng với cả base `/<repo>/` và `/`.
- Trang song ngữ chuyển vào `pages/[...lang]/`; `getStaticPaths` trả `lang: undefined` (Việt) và `"en"`. Trang chỉ tiếng Việt giữ chỗ cũ.
- Endpoint JSON có nghĩa trong nội dung (deck quiz) cũng theo ngôn ngữ.
- `i18n/availability.ts`: phần nào đã mở ở ngôn ngữ nào. Q2 để trống tiếng Anh → không sinh trang `/en/`.
- `Base.astro`: `lang`, `og:locale` theo ngôn ngữ.

## Xong khi

- Danh sách file HTML/JSON trong `dist/` giống hệt trước khi đổi; HTML trang Việt không đổi ngoài tên file có hash.
- Unit test `localeHref` với hai kiểu base; `npm run build` và `test:e2e` pass.

## Rủi ro

Chuyển thư mục trang làm lệch import tương đối và thứ tự ưu tiên route. Chuyển từng nhóm, so `dist/` sau mỗi nhóm.

## Sai khác so với spec

- Trang và component dùng `pageBase(BASE_URL, pathname)`, trả gốc link theo ngôn ngữ của trang đang mở, thay thẳng cho biến `base` cũ. `localeHref` để dành cho nút đổi ngôn ngữ (Q6).
- Hàm link nhận `BASE_URL` qua tham số, để chạy được cả lúc build, trên trình duyệt và trong `node --test`.
- File tĩnh (ảnh, mp3, favicon, sitemap) tách riêng, không theo ngôn ngữ. `mountShip` thêm tham số `assets`.
- `getStaticPaths` của mọi trang song ngữ bọc bằng `withLocales(phần, …)` ở `i18n/availability.ts`.
- Chuỗi của `Base.astro` (menu, chân trang) chuyển luôn vào từ điển để thử cơ chế.

## Ghi chú khi làm

- **Thứ tự import ảnh hưởng thứ tự CSS.** Astro xếp file CSS theo vị trí import, nên thêm import lên đầu `Base.astro` làm CSS riêng của trang đứng trước `global.css` (153 trang). Cách giữ nguyên thứ tự cũ: import i18n để **cuối** trong `Base.astro` và component, để **đầu** trong trang. Còn `/tu-noi/` vẫn đổi: `global.css` nay đứng trước CSS riêng; so computed style mọi phần tử (1280px và 375px) không khác bản cũ. Q3 thêm import ở đâu cũng cần so lại thứ tự `<link>`.
- Build thử với mọi phần bật tiếng Anh, base `/jp-study`: 2.507 trang `/en/` sinh đủ, không lỗi. Link hỏng chỉ có Sensei và Mời cà phê (trang không dịch) → Q6 lọc menu, `CornerDock`, thẻ trang chủ.
- 3 trang chuyển hướng ở `chia-the/the/dong-tu/` còn ghi cứng `<html lang="vi">` → sửa ở Q3.
