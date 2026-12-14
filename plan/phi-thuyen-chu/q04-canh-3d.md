# Q4 — Cảnh 3D

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Mục tiêu

Lớp trình bày 3D trên cùng trạng thái `ShipSession`, dùng `lib/game/common/three-host.ts` (Q1). Tải lười bằng `import()` chỉ khi bắt đầu màn có bật 3D.

## Nội dung

- **Nền:** trường sao (`Points`, vài trăm điểm, trôi chậm, parallax nhẹ). Màu theo token (sáng / tối).
- **Phi thuyền:** low-poly tự dựng (thân + cánh + động cơ phát sáng) ở đáy màn hình, nghiêng nhẹ về phía mục tiêu.
- **Thiên thạch:** icosahedron biến dạng ngẫu nhiên theo seed, tự xoay. **Nhãn chữ là DOM** (ruby khi cần), chiếu theo vị trí 3D giống nhãn kệ ở game 1, nên chữ Nhật nét và đọc được bằng trình đọc màn hình.
- **Hiệu ứng:**
  - bắn: tia laser vẽ bằng line hoặc mesh mảnh, khoảng 150 ms;
  - trúng: nổ hạt (pool tái sử dụng, không tạo mới mỗi lần);
  - trúng tàu: rung camera ngắn (tắt khi giảm chuyển động).
- **Boss:** thiên thạch lớn, thanh máu = số từ còn lại.
- Chạm / bấm thiên thạch ở chế độ chọn đi qua cùng `session.choose()` như nút DOM.

## Hiệu năng

- Bản 2D và e2e dùng chung lịch sóng; 3D chỉ nội suy vị trí từ `tick`.
- Chunk cảnh 3D ≤ ~150 KB gzip (gồm three). Trang khác không tải three (e2e kiểm).
- Vòng vẽ dừng khi ẩn tab hoặc tạm dừng. Dọn geometry / material khi rời màn.

## Sai khác so với spec

- **Camera nhìn thẳng mặt phẳng z = 0**, nên phép chiếu tuyến tính: nhãn DOM đặt theo % (`layout.ts`) khớp vị trí mesh mà không phải chiếu từng khung.
  - Ở chế độ 3D, nhãn nằm ngay dưới khối đá (không che đá).
  - Ở chế độ 2D, nhãn chính là "viên đá" (chip bo tròn).
- **Nền 3D là màu không gian cố định** ở cả hai giao diện sáng / tối (thay cho token nền như spec). Nhãn DOM vẫn dùng token nên vẫn đọc rõ.
- Tàu chớp đỏ khi trúng. Trùm thu nhỏ dần theo máu.
- Hạt nổ: mỗi lần tạo 28 điểm rồi dọn sau 650 ms (không dùng pool cố định).
- **Kích thước:** cảnh ≈ 2,2 KB gzip + three dùng chung ≈ 133,6 KB gzip. Trang khác không tải (e2e kiểm).
