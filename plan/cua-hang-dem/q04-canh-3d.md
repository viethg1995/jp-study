# Q4: Cảnh 3D (Three.js)

Phần chung: [README.md](README.md).

## Việc làm

1. `npm install three` (+ `@types/three`), ghi phiên bản cố định. Chỉ `import()` động trong trang game → không vào bundle trang khác (kiểm bằng kích thước `dist`).
2. **Phát hiện khả năng:** có WebGL + không `prefers-reduced-motion` + công tắc 3D bật → tải cảnh 3D; ngược lại giữ DOM 2D (Q3). Lỗi tải / mất context WebGL → tự quay về 2D, không vỡ trang.
3. **Cảnh** (`components/game/shop/scene.ts`):
   - Quầy, kệ 2–3 tầng, giỏ, khách (hình khối đơn giản, đổi màu áo mỗi khách), camera cố định hơi chéo; xoay nhẹ kệ bằng kéo.
   - **Mẫu low-poly tự dựng** (`models.ts`, mỗi khóa `model` của Q1 một hàm): táo (cầu + cuống), bút chì (trụ + nón), tem / vé / ảnh (hộp mỏng), sách (hộp + gáy màu), ô tô / xe đạp / tivi (ghép hộp + trụ), cốc, chó / mèo / cá, áo, đôi giày. Dùng chung geometry + material (instancing khi > 1 món giống nhau).
   - Kiểm kho: xếp đúng N món lên kệ, bố cục ngẫu nhiên theo seed, không chồng lấn để đếm được.
4. **Tương tác:** raycast chạm / click vật → gọi đúng `pick(itemId)` của lõi game (cùng hàm nút DOM); vật bay vào giỏ (tween), chạm vật trong giỏ để bỏ ra. Nút DOM vẫn còn (ẩn trực quan nhưng truy cập được) cho bàn phím / trình đọc màn hình.
5. **Hiệu năng:** `setPixelRatio(min(dpr, 2))`, chỉ vẽ khi có chuyển động (render on demand) hoặc tối đa 60fps, dừng khi `document.hidden`, `dispose()` khi rời trang (Astro view transitions nếu có).
6. Chế độ tối: màu nền / ánh sáng theo `<html data-theme>`.

## Test

- Unit: bố cục kệ theo seed không chồng lấn, đủ N món.
- e2e: có WebGL (Chromium headless) → canvas hiện, chạm vật vào giỏ cập nhật số; ép tắt WebGL / `reducedMotion: "reduce"` → về DOM 2D; trang khác không tải chunk three.

## Sai khác so với spec

Xong 2026-12-14. `three@0.187.0` (+ `@types/three`), chunk `scene3d` ~138KB gzip chỉ tải bằng `import()` khi bật 3D; trang khác không tải (e2e kiểm).
- `models.ts`: 39 mẫu low-poly, `layout.ts`: bố cục thuần (test không chồng nhau), `scene3d.ts`: kệ 2 tầng, quầy, giỏ, khách (đổi màu áo, đi vào, nhảy khi đúng / lắc khi sai), nhãn tên món (ruby) chiếu từ 3D ra DOM.
- Không có "xoay kệ bằng kéo" — camera cố định, chạm = chọn vật (kéo > 8px bị bỏ qua); màn hẹp tự lùi camera.
- Kiểm tay bằng ảnh chụp SwiftShader: PC + 375px, sáng + tối.
