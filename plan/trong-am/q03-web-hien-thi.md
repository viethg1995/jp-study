# Q3: Hiện trọng âm trên web

Phần chung: [README.md](README.md). Phụ thuộc: [Q2](q02-schema-build.md).

## Thay đổi

| File | Việc |
|---|---|
| `lib/pitch.ts` (mới) | Hàm thuần: tách mora, tính cao / thấp từng mora, tên kiểu nhấn |
| `components/jp/PitchAccent.astro` (mới) | Vẽ kana + đường trọng âm + `[n]` bằng CSS, không JS |
| `components/vocab/WordCard.astro` | Mặt trước: thay dòng kana bằng `PitchAccent` khi có `pitch`. Động từ thêm dòng thể từ điển |
| `components/vocab/LessonView.astro` | Công tắc "Trọng âm", mặc định bật |
| `lib/storage.ts`, `.claude/rules/web.md` | Đăng ký key `jp:pitch:show` |
| `pages/vocabulary/trong-am.astro` (mới) | Giải thích: mora, 4 kiểu nhấn, cách đọc ký hiệu, thể ます, các cặp dễ nhầm có nút 🔊. Link từ công tắc và `/vocabulary/` |
| `layouts/Base.astro` | Credit UniDic và Kanjium ở chân trang |

## Hiển thị

- Đường kẻ trên mora cao, nét dọc xuống ở chỗ hạ giọng. Thẻ chỉ hiện kiểu đầu; kiểu khác ghi nhỏ "cũng đọc [0]".
- Danh từ: thêm が mờ để phân biệt 平板 và 尾高. Từ loại khác không thêm.
- `pitch: null` → hiện kana như cũ.
- Không chỉ dựa vào màu. Trình đọc màn hình đọc kana bình thường, kèm nhãn kiểu "trọng âm 2, hạ giọng sau mora thứ hai".
- Chữ không được nhảy vị trí khi bật / tắt.

## Kiểm tra

- Unit `pitch.test.ts`: cao / thấp của 花, 鼻, 箸, 橋, きょう, コーヒー, たべます.
- Xem từ dài nhất và từ xuống dòng ở 375px, chế độ tối, cỡ chữ lớn, "Nhấn mạnh kana / kanji", Lưới và Từng thẻ.
- `npm run build`, `test`, `check:storage` pass.

## Sai khác so với spec

- Từ có nhiều kiểu: thẻ ghi các số liền nhau `[0][3]`, không ghi chữ "cũng đọc"; chi tiết nằm ở tooltip.
- `[n]` và が mờ là `::after`, nên chữ copy và trình đọc màn hình chỉ có kana.
- Từ dài xuống dòng giữa hai mora. Bản đầu dùng `nowrap` làm 22 trang cuộn ngang ở 375px với cỡ chữ lớn.
- Trang giải thích cũng là nơi đặt quiz nghe phân biệt. Nguồn dữ liệu và thông báo bản quyền BSD nằm ở `/chinh-sach-quyen-rieng-tu/#giay-phep` (user yêu cầu chuyển). Có link trong menu Từ vựng.
- Sau khi user hỏi độ dễ nhìn (2026-12-16): đường kẻ 1px → 2px và nhấc khỏi đầu chữ, kana trên thẻ 14px xám → 20px màu chữ chính, が mờ 1,8:1 → 5,4:1 (dark 2,4 → 7,2). `pitch.spec.ts` chặn tụt dưới mức này ở cả light và dark.
