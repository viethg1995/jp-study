# Q4 — Cảnh 3D

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Mục tiêu

`lib/game/rail/scene3d.ts`: cùng hợp đồng `scene-types.ts` với cảnh 2D, dựng bằng three.js qua `common/three-host.ts`, tải bằng `import()` động.

## Nội dung

- **Camera** đặt sau và trên tàu, nhìn về phía ghi. Cả 3 nhánh và 3 biển phải nằm trong khung ở tỉ lệ dọc của điện thoại.
- **Vật thể low-poly tự dựng** (không tải mô hình ngoài): đầu máy + 2 toa, ray + tà vẹt, ghi, cột biển, cây, đồi, đường hầm giữa các chặng, nhà ga. Vật lặp lại dùng `InstancedMesh`.
- **Đường vô tận:** tàu đứng gần gốc tọa độ, cảnh trôi về phía sau và dùng lại theo đoạn.
- **Chuyển động:**
  - bẻ ghi: lưỡi ghi trượt, mũi tên chỉ nhánh đang chọn;
  - đúng: tàu nghiêng nhẹ vào nhánh, camera theo, nhánh đó thành đường chính;
  - sai: tàu đâm ụ chắn ở đường cụt, khói bụi, rung ngắn; "Tiếp tục" → lùi về đường chính;
  - thắng: tàu giảm tốc, vào ga, pháo giấy.
- **Chữ vẫn là DOM:** biển đặt theo tọa độ chiếu từ 3D xuống, để furigana nét và bấm được.
- **Sáng / tối:** ban ngày / ban đêm (đèn pha, cửa sổ toa sáng).
- **Công tắc "Cảnh 3D"** ở thiết lập: mặc định bật, tắt sẵn khi giảm chuyển động hoặc URL có `3d=0`; không lưu, như Phi thuyền.
- **Dự phòng:** không có WebGL, mất context, lỗi tải hoặc giảm chuyển động → cảnh 2D, không mất ván đang chơi.

## Kiểm

- Chụp 1280px và 375px, sáng / tối: đứng yên, bẻ ghi, trật ray, vào ga. Biển khớp nhánh.
- Chơi 3 màn liên tiếp: số geometry / texture của renderer không tăng dần.
- three.js không nằm trong bundle của trang khác.

## Sai khác so với spec

Làm 2026-12-16. Hình khối đường ray tách ra `lib/game/rail/track3d.ts`.

- Biển chữ không chiếu từ 3D xuống mà đứng yên thành hàng ở trên như cảnh 2D: biển chiếu theo phối cảnh quá nhỏ lúc tàu còn xa, đúng lúc người chơi cần đọc. Thay vào đó độ rộng ba nhánh tính theo khung hình để gần thẳng hàng với biển khi tàu tới ghi; hàng biển ở cảnh 3D hẹp lại còn 44rem (`SIGN_ROW_PX`).
- Camera lệch sang phải một chút để đầu máy không bị toa che.
- Mỗi nhánh có đèn hiệu: xanh dương = đang chọn, xanh lá = nhánh đúng, đỏ = nhánh sai đã chọn.
- Hợp đồng `scene-types.ts` thêm tham số: `junction(newLeg)` (đường hầm khi sang chặng) và `derail(branch, correct)` (tàu lùi về rồi chạy tiếp vào nhánh đúng).
- Màu trời và đồi xa là hằng số trong `scene3d.ts`; màu còn lại lấy từ token.
- `canvas.dataset.gpu` ghi số geometry / texture lúc vào ván, để Q6 kiểm rò rỉ. Đo 4 ván liền: 41/0 không đổi.
