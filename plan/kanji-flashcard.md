# Flashcard Kanji theo bài

Trạng thái: **Xong 2026-12-08** (user duyệt plan + APPLY cùng ngày).

## Mục tiêu
Menu Kanji có quiz nhưng chưa có màn hình học từng thẻ. Thêm flashcard cho **mỗi bài** của cả 2 cách xếp trên trang
`/kanji/<cấp>/` (Giáo trình Kanji / Bài từ vựng), cùng trải nghiệm với flashcard từ vựng.

## Thiết kế
- **URL tĩnh mỗi bài:** `/kanji/<cấp>/<gt|tv>-<bài>/` (vd `/kanji/n5/gt-3/`) — 149 trang, sinh lúc build
  (`pages/kanji/[level]/[deck].astro`). Chữ mỗi bài lấy từ `levelGroups` → luôn khớp trang cấp (`lib/kanji.ts` `kanjiDeckPages`).
- **Thẻ** (`components/kanji/KanjiCard.astro`): mặt trước = chữ Hán (to) + số nét; mặt sau = HÁN-VIỆT · nghĩa · On / Kun
  (`kunReadings`) · ≤ 3 từ ví dụ (`deckExamples`: ưu tiên từ giáo trình, chỉ từ có nghĩa VI/EN) · link "Chi tiết →" góc phải. Bố cục mặt sau (chốt 2026-12-08, phương án A): đầu thẻ căn giữa (chữ nhỏ · HÁN-VIỆT · nghĩa), khối On/Kun + ví dụ căn trái rộng cố định, ví dụ thẳng cột từ | cách đọc | nghĩa, không ngoặc
  (`/kanji/字/?ds=<nhóm>.<bài>` để trước/sau trên trang chi tiết theo đúng bài). Chỉ dùng dữ liệu đã có trong `data/kanji`.
- **Cơ chế dùng chung với từ vựng:** script `components/ui/card-deck.ts` (chuyển nguyên văn từ `LessonView`) + `ui/CardNav.astro`
  + CSS `.word-list / .word-card` ở `global.css`: Lưới / Từng thẻ, lật thẻ, Trước/Sau quay vòng, Tuần tự / Ngẫu nhiên, vuốt,
  học theo phần (bài > 20 chữ chia 2–3 phần như từ vựng, `?phan=N`), "Đã thuộc" + "Chưa thuộc (N)".
- **Đã thuộc:** dùng lại key `jp:known` (sessionStorage, chỉ nhớ 1 bài), mã bài `kanji/<cấp>/<gt|tv>-<bài>` — không thêm key.
- Nút "Luyện tập bài này →" sang quiz lọc đúng bài. Quiz Kanji không lọc theo phần → chỉ link có `data-part-quiz`
  (từ vựng) mới đổi thành "Luyện tập phần này".
- **Lối vào:** link "Flashcard →" cạnh "Luyện tập →" ở từng bài trên `/kanji/n5|n4|n3/`; header trang flashcard: bài trước /
  Danh sách (`#gt-n5-3`) / bài sau.

## Mặt sau 2 cột trên PC (2026-12-09, user duyệt)
- Chỉ ở **Từng thẻ** và màn **≥ 1024px**; Lưới và màn hẹp giữ bố cục 1 cột (≤ 3 ví dụ). Flashcard vẫn dùng được trên điện thoại.
- Thẻ Kanji rộng 60rem (thẻ từ vựng giữ 48rem). Mặt sau chia **2 : 3**:
  - **3 khung viền bo góc** (2026-12-09): trái trên chữ (72px) · HÁN-VIỆT · nghĩa; trái dưới On / Kun; phải là khung ví dụ,
    mỗi nhóm âm có dải tiêu đề nền xám nhạt (`surface-sunken`) kẻ ngang trên/dưới. "Chi tiết →" ở góc phải trên mặt sau (như bố cục 1 cột).
  - **Bảng + hình động (2026-12-09):** khung On/Kun và khung ví dụ dạng bảng, mỗi dòng kẻ dưới (dòng cuối mỗi nhóm không kẻ).
    Khung trái trên: **hình động cách viết** (KanjiVG, component dùng chung `StrokeAnim.astro` với trang chi tiết) + "N nét"
    thay chữ tĩnh; bỏ dòng "Nét" ở khung On/Kun. Hình động chạy lại mỗi lần lật sang mặt sau (thuần CSS: lật → biến
    `--so-draw` đổi keyframes) và khi bấm "↻" (JS ở KanjiDeckView, không lật thẻ). Chữ không có dữ liệu nét → giữ chữ tĩnh.
    Trang chỉ mang nét của chữ trong bài (~2,6KB/chữ).
  - Thẻ Kanji PC cao `clamp(28rem, 70vh, 40rem)` (thẻ từ vựng `clamp(24rem, 62vh, 34rem)`) — đủ 8 ví dụ + 3 nhóm (一) không phải cuộn ở màn ≥ 800px cao.
  - phải: **≤ 8 ví dụ nhóm theo âm** On → Kun → Cách đọc đặc biệt (`deckExampleGroups`): mỗi nhóm có trước tối đa 2 từ,
    phần còn lại theo ưu tiên chung (từ giáo trình trước, rồi thứ tự dữ liệu). Tiêu đề nhóm ghi kèm các âm.
  - Một lưới chung cho mọi nhóm (`display: contents`) → cột từ | cách đọc | nghĩa thẳng hàng giữa các nhóm.
  - Nghĩa chỉ hiện nghĩa đầu (trước " / ", `shortMeaning`), rê chuột xem đủ. Cột phải tự cuộn nếu vẫn quá cao.
- Số liệu lúc chốt: đa số chữ có 5–10 ví dụ (trung bình 4,8 On, 2,8 Kun), ~90 chữ ≥ 11 (tối đa 40).

## Kiểm thử
- Unit (`lib/kanji.test.ts`): mỗi bài trên trang cấp có đúng 1 trang flashcard, cùng danh sách chữ; không bài rỗng, không trùng
  URL/chữ; prev/next trỏ tới trang có thật; ví dụ ≤ 3, từ giáo trình đứng trước.
- Unit: `deckExampleGroups` ≤ 8, đúng thứ tự nhóm, mỗi nhóm ≥ min(2, số có) khi chữ đủ ví dụ, từ giáo trình trước; `shortMeaning`.
- E2E `e2e/kanji-flashcard.spec.ts` (desktop + mobile; ca 2 cột: tỉ lệ 2 : 3, 3 nhóm của 一, cột cách đọc thẳng hàng, không tràn; mobile vẫn 1 cột): link từ trang cấp, Lưới → Từng thẻ, lật, quay vòng, Đã thuộc / Chưa thuộc,
  chia phần + nút quiz không gắn `phan`, chuyển bài + về danh sách, không cuộn ngang.

## Để sau
- Thẻ đảo chiều (mặt trước Hán-Việt/nghĩa, đoán chữ).
- Lưu tiến độ lâu dài / SRS (cần key localStorage mới).
