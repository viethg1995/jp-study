# Q1 — Tách phần dùng chung của game 1

Phụ thuộc: không. Phần chung: [README.md](README.md).

## Mục tiêu

Game 2 dùng lại hạ tầng của [Cửa hàng 数え](../cua-hang-dem/README.md) mà không copy code. Tách ra `web/src/lib/game/common/`, **game 1 giữ nguyên hành vi** (e2e `shop.spec.ts` vẫn pass, không sửa test).

## Việc làm

1. `lib/game/sfx.ts` → `lib/game/common/sfx.ts`.
   - Thêm âm `shoot`, `boom`, `hit` (tàu trúng) bằng WebAudio sinh code, không file.
   - Giữ export cũ (re-export) hoặc sửa import ở game 1.
2. `webglAvailable()` và phần khung renderer trong `lib/game/shop/scene3d.ts` → `lib/game/common/three-host.ts`. Phần khung gồm:
   - tạo renderer, DPR ≤ 2;
   - `ResizeObserver`;
   - `IntersectionObserver` / `visibilitychange` dừng vòng vẽ;
   - `webglcontextlost` → `onFail`;
   - lấy màu nền từ `--color-canvas` + theo dõi `data-theme`;
   - `dispose`.

   API dự kiến: `createHost(container, { onFail }) → { renderer, scene, camera, onFrame(cb), dispose }`.
3. Logic chọn 2D/3D (`prefers-reduced-motion`, URL `3d=0`, tải lười `import()`) → `lib/game/common/mode3d.ts`.
4. Hàm thuần `starsOf()` dùng chung nếu hai game cùng công thức sao (game 1: `summarize()` trong `shop/session.ts`).

## Kiểm tra

- `npm run build` (unit + astro check), `check:tokens`.
- `shop.spec.ts` 24/24 pass.
- Chunk scene3d game 1 không to thêm quá ~2 KB gzip.

## Sai khác so với spec

- `lib/game/sfx.ts` chuyển hẳn sang `lib/game/common/sfx.ts` (không re-export, sửa import ở game 1). Thêm âm `shoot`, `boom`, `hit`, `lose` và hàm `soundEnabled()`.
- **Không tạo `mode3d.ts`**. Phần chung không cần three gom vào `lib/game/common/env.ts`:
  - `webglAvailable`, `reducedMotion`, `touchFirst`;
  - `el`, `rubyNodes`;
  - `starsOf`: công thức sao chung, `shop/session.ts` đã chuyển sang dùng.

  Bước "tải lười + chọn 2D/3D" vẫn nằm trong controller từng game, vì hai game khác nhau ở chỗ dựng cảnh.
- `lib/game/common/three-host.ts` lo:
  - `createHost(container, camera, opts)`: renderer DPR ≤ 2, nền theo token / `data-theme`, `ResizeObserver`, dừng vòng vẽ khi ẩn tab hoặc ra ngoài màn hình, mất context thì `onFail`, `pause` / `start`, `dispose`;
  - `disposeTree`, `cssColor`;
  - tùy chọn `background` (nền cố định).

  `shop/scene3d.ts` đã chuyển sang dùng host.
- Kích thước: three nằm trong chunk chung `three-host` (≈ 133,6 KB gzip), hai game cùng dùng. Riêng phần cảnh của game 1 (`scene3d`) chỉ còn ≈ 5,5 KB gzip.
- Kết quả: `shop.spec.ts` 24/24 pass, không sửa test.
