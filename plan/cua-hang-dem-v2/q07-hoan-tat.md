# Q7: Sửa lỗi chữ + kiểm tra hoàn tất

Phần chung: [README.md](README.md). Chữa H10. Phụ thuộc Q1–Q6.

## Việc làm

1. **Lỗi chữ hoa (H10):** khi chèn nghĩa món vào **giữa** câu dịch (`fill` trong `orders.ts`), hạ chữ cái đầu của `{item}` ("Cho tôi 8 táo."). Ở đầu câu giữ nguyên. Không sửa dữ liệu từ vựng (nghĩa đứng riêng vẫn viết hoa).
2. **Chụp kiểm tra theo skill `threejs-game-ui-designer`** (1280×900, 375×800, chế độ sáng + tối), mỗi trạng thái: thiết lập, đang chơi (4 chế độ), tạm dừng, ⚙, phản hồi đúng / sai / hết giờ, giờ cao điểm, tổng kết. Soát: chữ không tràn với giá trị dài nhất (xu 4–5 chữ số, số tiền dài nhất ở Thu ngân, tên món dài nhất), HUD không nhảy khi số đổi, không che khách / khay, safe-area, vùng chạm ≥ 44px. Ghi kết quả vào "Sai khác so với spec".
3. **e2e:** rà `shop.spec.ts` theo luồng mới (Q1–Q6), giữ test 375px và test không lỗi JS; bản 2D (`?3d=0`) chơi hết một ca.
4. **Gate:** `npm run test`, `npm run build`, `npm run test:e2e`, `check:storage`.
5. Cập nhật [STATUS.md](../STATUS.md) (mục 12b) và bảng task trong README.

## Test

- Unit: `fill` câu dịch: `{item}` giữa câu → chữ thường; đầu câu → giữ nguyên.

## Sai khác so với spec

Xong 2026-12-17.
- `fillVi` (orders.ts) hạ chữ đầu của `{item}` giữa câu, giữ viết tắt ("TV"); áp dụng cả câu "Đếm {item} bằng trợ số từ nào?" của chế độ Chọn trợ số từ (lỗi cùng loại, thấy khi chụp: "Đếm Ảnh…").
- Gate: `npm run build` pass (617 unit test, `astro check` 0 lỗi, gate schema / localStorage / tokens); **toàn bộ e2e 560/560** (desktop + mobile).
- Chụp kiểm tra (1280×900, 375×800, sáng + tối): thiết lập, đang chơi (Bán hàng 2D/3D, Chọn trợ số từ, Thu ngân), tạm dừng, phản hồi đúng / sai, giờ cao điểm, đếm to, tổng kết. Không thấy chữ tràn / chồng; HUD một hàng ở 375px (xu 3 chữ số); nút HUD 44px; nút chính trong khung nhìn.
- Còn lại: chưa thử trên điện thoại thật (safe-area tai thỏ, giọng Web Speech trên iOS); số xu 5 chữ số trở lên ở 375px chưa thử (ô xu tối thiểu 3ch, sẽ giãn); khoảng trống dưới cảnh 3D ở màn dọc vẫn còn.
