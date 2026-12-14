# Q3 — Trang `/kanji/phi-thuyen/`

Phụ thuộc: Q2. Phần chung: [README.md](README.md).

## Mục tiêu

Trang game Kanji dùng lại `ShipGame.astro`, cảnh 2D/3D, HUD buồng lái và chế độ toàn trang của game từ vựng.

## Nội dung

- `pages/kanji/phi-thuyen/index.astro`:
  - `<h1>` "🚀 Phi thuyền Kanji", đoạn giới thiệu, `description` SEO;
  - nhúng khoảng bài của mọi cấp × cách xếp (tính lúc build);
  - footer credit three.js và KanjiVG / KANJIDIC2 giống trang Kanji.
- **Màn thiết lập:**
  - dòng Cấp (N5 / N4 / N3), dòng **Cách xếp** (Giáo trình Kanji / Bài từ vựng), lưới bài, 4 chế độ;
  - Nghĩa và Chữ tự khóa kiểu trả lời về "Chọn", giống chế độ Nghe ở game từ vựng.
- **Hiển thị chữ:**
  - nhãn thiên thạch là chữ Hán thì cỡ lớn hơn nhãn chữ Việt (font `Noto Sans JP`);
  - nút chọn ở chế độ Chữ hiện chữ cỡ lớn để phân biệt chữ giống hình;
  - đề Cách đọc tô sáng chữ đang học (`[[…]]` → class nhấn, giống QuizRunner);
  - nghĩa dài (tối đa 37 ký tự) xuống dòng trong nhãn, không tràn khung ở 375px.
- **Ô gõ:**
  - Hán-Việt: placeholder "gõ âm Hán-Việt, không dấu… (hoc)", không đổi kana;
  - Cách đọc: giống game từ vựng.
- **URL:** `?cap=n5&xep=gt&bai=3&che-do=hv&tra-loi=go`, cùng các tham số `seed`, `3d=0`, `on=sai`.

## Kiểm tra

- `npm run build` pass. Chơi tay 4 chế độ ở 1280px và 375px, chụp màn hình 2D + 3D.

## Sai khác so với spec

Xong 2026-12-14.

- **Khoảng bài thật:**

  | Cách xếp | N5 | N4 | N3 |
  |---|---|---|---|
  | gt | 1–26 | 1–24 | 1–35 |
  | tv | 1–25 | 26–50 | 1–14 |

- **Màn thiết lập:**
  - Dòng "Cách xếp bài" nằm trong cột Cấp độ.
  - Nút cấp của Kanji không ghi "Bài x–y" vì khoảng bài đổi theo cách xếp.
  - 4 chế độ xếp lưới 2 cột.
- **Hiển thị:**
  - Chữ đơn trên thiên thạch / trùm (Hán-Việt, Nghĩa) cỡ `1.9rem`; lựa chọn ở chế độ Chữ cỡ `1.7rem`.
  - Chữ đang học trong đề Cách đọc tô vàng (`.ship-hl`).
  - Nhãn tiếng Việt xuống dòng, rộng tối đa `min(14rem, 60vw)`.
- **Credit:** footer trang chỉ ghi three.js; KANJIDIC2 / KanjiVG đã có ở chân trang Base.
- **Ô gõ:** placeholder, `aria-label` và `lang` đổi theo chế độ lúc bắt đầu màn.
