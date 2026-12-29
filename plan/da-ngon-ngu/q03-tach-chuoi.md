# Q3: Tách chuỗi giao diện

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-khung-i18n.md).

## Thứ tự

1. Khung: `Base`, `Sidebar`, `nav.ts`, `CornerDock`, `DisplayPicker`, `seo.ts`.
2. Từ vựng, Kanji, bộ thủ.
3. Quiz: `QuizRunner`, `lib/quiz/`, trang câu hay sai.
4. Chia thể, đếm số, từ nối, cặp từ, trọng âm.

Game để ở [Q9](q09-game.md), luyện dịch ở [Q8](q08-luyen-dich.md).

## Quy ước

- Hàm thuần trong `lib/` nhận từ điển hoặc nhãn qua tham số, không tự đọc ngôn ngữ toàn cục.
- Script trình duyệt chỉ nhận chuỗi nó cần (JSON nhúng trong trang), không import cả hai từ điển.
- `aria-label`, `title`, `alt`, thông báo lỗi cũng phải tách.
- Sau mỗi nhóm so `dist/` với bản trước, gồm cả thứ tự `<link>` CSS (xem ghi chú [Q2](q02-khung-i18n.md#ghi-chú-khi-làm)).
- Giá trị trên URL (`?pham-vi=`, `?on=sai`) giữ nguyên ở mọi ngôn ngữ.

## Xong khi

Mỗi nhóm một PR; trang Việt không đổi chữ nào; e2e hiện có pass mà không phải sửa selector.
