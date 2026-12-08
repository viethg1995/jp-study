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

## Kiểm thử
- Unit (`lib/kanji.test.ts`): mỗi bài trên trang cấp có đúng 1 trang flashcard, cùng danh sách chữ; không bài rỗng, không trùng
  URL/chữ; prev/next trỏ tới trang có thật; ví dụ ≤ 3, từ giáo trình đứng trước.
- E2E `e2e/kanji-flashcard.spec.ts` (desktop + mobile): link từ trang cấp, Lưới → Từng thẻ, lật, quay vòng, Đã thuộc / Chưa thuộc,
  chia phần + nút quiz không gắn `phan`, chuyển bài + về danh sách, không cuộn ngang.

## Để sau
- Thẻ đảo chiều (mặt trước Hán-Việt/nghĩa, đoán chữ).
- Lưu tiến độ lâu dài / SRS (cần key localStorage mới).
