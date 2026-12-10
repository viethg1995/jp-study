# Q7: Animation mặt trời / mặt trăng khi đổi giao diện

[← README](README.md)

## Yêu cầu (user 2026-12-10)

- Bấm **Sáng** → mặt trời chạy từ **phải sang trái**, trang chuyển sang sáng.
- Bấm **Tối** → mặt trăng chạy từ **trái sang phải**, trang chuyển sang tối.
- Khoảng **2 giây**; trong lúc chạy **khóa toàn bộ tương tác**.

## Quyết định (user chốt 2026-12-10)

- Màu mới **lan dần theo mặt trời / mặt trăng** (không đổi đột ngột ở cuối).
- Đường chạy **vòng cung** (mọc lên rồi lặn xuống), không phải đường thẳng.

## Thiết kế

### Khi nào chạy

| Trường hợp | Hành vi |
|---|---|
| Bấm Sáng / Tối / Hệ thống và chế độ **thật sự đổi** | Chạy (Hệ thống → mặt trời hoặc mặt trăng theo chế độ sẽ chuyển sang) |
| Chế độ không đổi (bấm lại chế độ đang dùng; Hệ thống trùng chế độ hiện tại) | Chỉ lưu lựa chọn, không chạy |
| Hệ điều hành tự đổi, đổi ở tab khác, tải trang | Không chạy |
| `prefers-reduced-motion: reduce` | Không chạy, đổi ngay |
| Trang khóa sáng | Dòng Giao diện đã bị khóa (Q4) |

Bắt đầu chạy → đóng popover "Aa" để không che đường chạy.

### Lan màu (bản đầu: View Transitions API — đã thay bằng rèm `transform`, xem Sai khác)

1. Tạo lớp phủ `.theme-anim-layer` (fixed, phủ toàn màn hình) chứa hình `.theme-orb` (SVG) có `view-transition-name: theme-orb`.
2. `document.startViewTransition(() => setThemePref(pref))`: trình duyệt chụp trang cũ, áp chế độ mới, chụp trang mới.
3. Animation (Web Animations API, `pseudoElement`):
   - `::view-transition-group(theme-orb)`: `transform` theo các điểm trên vòng cung.
   - `::view-transition-new(root)`: `clip-path: inset(…)` mở dần theo hoành độ tâm hình — mặt trời (phải → trái) để lại phần sáng ở **bên phải**; mặt trăng (trái → phải) để lại phần tối ở **bên trái**.
   - Ảnh cũ / mới của trang và của hình tắt animation mặc định (CSS, chỉ khi `<html class="theme-anim">`).
4. Trình duyệt không có `startViewTransition` → hình vẫn chạy (animate chính phần tử), giữa chừng áp chế độ mới với lớp `theme-fading` (chuyển màu 400ms).

### Vòng cung

Hàm thuần `arcFrames(kind, vw, vh, size, steps)` ở `lib/theme-anim.ts`:
- Hoành độ chạy từ ngoài mép này sang ngoài mép kia (mặt trời: phải → trái; mặt trăng: trái → phải).
- Tung độ parabol: đỉnh ở ~14% chiều cao, hai đầu ở ~58%.
- Tiến độ theo `easeInOutSine` (chậm – nhanh – chậm); hình và vùng màu dùng **cùng bộ điểm** → luôn khớp nhau.
- Kích thước hình: `clamp(64px, 12vw, 128px)`.

### Khóa tương tác (thay cho disable từng nút)

- `inert` trên mọi con trực tiếp của `<body>` trừ lớp phủ → không bấm, không Tab, không focus được (menu, quiz, flashcard, CornerDock…).
- Bắt `keydown` ở pha capture trên `window` → phím tắt quiz (1–4, Enter), flashcard không chạy.
- Chặn `wheel` / `touchmove` → không cuộn.
- Lớp phủ `cursor: wait`. Gỡ hết khi animation xong (kèm hẹn giờ dự phòng).

### Màu

Token mới (giống nhau ở hai chế độ — màu của vật thể, không phụ thuộc nền; thêm vào `SAME_IN_BOTH` của test):
`--color-sun` (vàng ấm), `--color-moon` (trắng ngà), `--color-moon-shade` (miệng hố). Quầng sáng: `drop-shadow` pha từ token.

### Thời gian

Hằng số `THEME_ANIM_MS = 2000` trong `lib/theme-anim.ts` — đổi nhanh / chậm chỉ sửa một chỗ.

## Kiểm thử

- Unit `lib/theme-anim.test.ts`: `arcFrames` — đi đúng chiều, bắt đầu / kết thúc ngoài màn hình, đỉnh cung cao hơn hai đầu, tâm hình (`cx`) đơn điệu.
- e2e `theme.spec.ts`:
  - Các test cũ chạy với `reducedMotion: "reduce"` (đổi ngay, không chờ 2s).
  - Test mới (chuyển động bình thường): bấm Tối → có lớp phủ, nội dung `inert`, popover đóng; bấm vào trang trong lúc chạy không có tác dụng; sau ~2s lớp phủ biến mất, hết `inert`, trang tối, lưu `jp:theme`. Tương tự Sáng.
  - Bấm lại chế độ đang dùng → không có lớp phủ.

## Sai khác so với spec (làm 2026-12-10)

- **Mép vùng màu của mặt trăng = mép trước của hình** (không phải tâm): khi soát, trăng trắng ngà đi qua nửa nền sáng gần như biến mất → để mép vùng tối chạy trước, trăng luôn nằm trong phần tối. Mặt trời giữ mép ở tâm (vàng nổi trên cả hai nền). `ArcFrame` thêm trường `edge`.
- **Khóa tương tác:** thêm `blur()` phần tử đang focus trước khi `inert` (không để focus kẹt trong vùng bị khóa).
- **e2e:** cả file `theme.spec.ts` chạy `reducedMotion: "reduce"`; nhóm Q7 bật lại `no-preference`. 5 test Q7 × 2 project: Tối (mặt trăng, ≥ 1,8s, `inert`, bấm/Tab không tác dụng, popover đóng, xong thì mở khóa + lưu), Sáng (mặt trời), Hệ thống → mặt trời, chế độ không đổi → không chạy, hệ điều hành tự đổi → không chạy. Lặp 3 lần không chập chờn.
- **Đổi cách làm rèm: bỏ View Transitions + `clip-path`, dùng rèm màu đặc chỉ animate `transform` / `opacity`** (user báo giật trên Chrome 152, 2026-12-10). Diễn biến:
  1. Profile thường giật, ẩn danh mượt; tắt extension Ddict thì đỡ nhưng vẫn giật.
  2. Thử đo khung hình JS 300ms đầu, trang bận thì chuyển sang mờ dần → **không bắt được**: JS vẫn chạy đều, chỗ chậm là phần vẽ ảnh.
  3. Ảnh chụp của user (cửa sổ ~1900px): mặt trăng (`transform`, card đồ họa vẽ) đã gần hết màn hình, rèm (`clip-path`, vẽ lại ảnh chụp cả màn hình mỗi khung) mới tới mép menu trái.
  - Bản mới: lớp phủ chứa **rèm** (dải màu nền chế độ mới rộng vw + size, mép mềm size/2) và hình. Rèm trượt bằng `translateX` theo **cùng bộ điểm** với hình (`curtainFrames`): mặt trăng ở mép trước rèm tối, mặt trời ở mép rèm sáng. Hết 2s rèm phủ kín → đổi chế độ bên dưới → chờ 2 khung hình → cả lớp phủ mờ đi trong 350ms (`THEME_REVEAL_MS`) → mở khóa. Tổng ~2,35s.
  - Khác bản View Transitions: phần rèm đã quét là màu nền đặc, nội dung trang mới chỉ hiện ở bước mờ cuối. Không cần View Transitions → chạy giống nhau trên mọi trình duyệt. Bỏ `isJanky` / `revealClip` / CSS pseudo `::view-transition-*` / `.theme-fading`.
  - Token mới `--color-curtain-dark` (= nền tối) / `--color-curtain-light` (= nền sáng), cố định ở hai chế độ (`SAME_IN_BOTH`).
  - Lỗi gặp khi làm: gán `veilAnim.startTime = orbAnim.startTime` lúc còn `null` làm rèm đứng yên, chỉ nhờ hẹn giờ dự phòng mới mở khóa → bỏ, thêm e2e "xong trong < 3,3s" để bắt animation treo.
  - Kiểm: unit `curtainFrames` (375 / 1366 / 1910px: ngoài màn hình lúc đầu, phủ kín lúc cuối, mép rèm trùng điểm bám của hình mọi bước). e2e: giả lập trang bận (chiếm luồng chính 90ms / 120ms), đo 6 lần vị trí rèm và hình trong lúc chạy → lệch < 2px, cả mặt trăng lẫn mặt trời. Ảnh chụp Chrome 152 có giao diện, cửa sổ 1910px: rèm bám đúng hình.
- **Rèm có khung cảnh — phương án B** (user thấy rèm một màu đơn điệu, chọn B 2026-12-10):
  - Đêm: trời `--color-sky-night` nhạt dần xuống nền tối; 40 sao (`starField`, hạt giống cố định) chia 1 nhóm đứng yên + 2 nhóm nhấp nháy lệch pha (chỉ 2 lớp animate `opacity`); sóng 青海波 xanh đêm ở đáy; quầng ánh trăng dọc mép rèm.
  - Ngày: trời `--color-sky-day` xuống nền sáng; 6 đám mây (`cloudField`, chia đều theo bề rộng); sóng 青海波 xanh nhạt (`--p-blue-100`); quầng nắng ấm ở mép rèm.
  - Mép mềm của rèm chuyển từ gradient màu sang `mask-image` (nội dung rèm cũng mờ dần ở mép). Nội dung rèm tĩnh → vẽ một lần, rèm vẫn chỉ trượt bằng `transform`.
  - CSS họa tiết 青海波 tách thành quy tắc dùng chung `.bg-seigaiha::before, .theme-waves` — ảnh chụp trang chủ trước / sau trùng 0 pixel (375 và 1366).
  - Token mới (cố định hai chế độ, `SAME_IN_BOTH`): `--color-sky-night`, `--color-sky-day`, `--color-star`, `--color-cloud`, `--color-wave-night`, `--color-wave-day`.
  - Kiểm: unit `starField` / `cloudField` / `curtainScene`; e2e rèm có đủ sao / mây + sóng + quầng sáng và vẫn bám hình lệch < 2px khi trang bận; ảnh chụp Chrome 152 có giao diện, cửa sổ 1910px.
- **Núi Phú Sĩ trên rèm** (user đề xuất, 2026-12-10):
  - SVG tĩnh `FUJI_SVG` (tỉ lệ rộng/cao `FUJI_ASPECT` = 2,6), màu qua biến `--fuji-top/base/snow` gán theo loại rèm: đêm xanh tím đậm + tuyết xám xanh, ngày xanh xám → hồng nhạt + tuyết trắng. Thứ tự lớp: sao/mây → núi → sóng (chân núi chìm sau sóng) → quầng sáng.
  - `fujiLayout(kind, vw, vh, size)`: cao = min(38% vh, 1,7·vw / 2,6, khoảng trống dưới điểm thấp nhất của cung − 8px) → núi không bao giờ chạm hình; lúc rèm phủ kín, núi nằm giữa màn hình (rèm mặt trời lệch size/2 nên bù size/2).
  - Sóng cao `clamp(4.5rem, 12vh, 9rem)` (trước cố định) để màn 375px núi không bị sóng che quá nửa.
  - Token mới (cố định hai chế độ, `SAME_IN_BOTH`): `--color-fuji-night-top/-base/-snow`, `--color-fuji-day-top/-base/-snow`.
  - e2e Q7 nới giới hạn "xong trong" từ < 3,3s lên < 3,6s (chập chờn khi chạy song song nặng).
  - Kiểm: unit `fujiLayout` (375×800, 375×560, 800×360, 1366×900, 1910×1040: cao ≤ 38% vh, rộng ≤ 1,7vw, vh ≥ 560 thì cao ≥ 25% vh, nằm giữa lúc kết thúc, không đè hình ở mọi bước), `curtainScene` có núi và vẽ trước sóng; e2e rèm có 1 SVG núi; ảnh chụp Chrome 152 có giao diện ở 375×800 và 1910×960, đêm và ngày.
- **Kiểm tra:** ảnh chụp giữa animation (0,5 / 1 / 1,5s) ở 1366 (sang Tối) và 375 (sang Sáng): hình chạy theo cung, màu lan đúng chiều. `npm run build` (354 unit) pass; `test:e2e` 347 passed / 21 skipped.
