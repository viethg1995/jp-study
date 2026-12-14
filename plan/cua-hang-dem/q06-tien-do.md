# Q6: Tiến độ, màn chơi, lối vào

Phần chung: [README.md](README.md).

## Việc làm

1. **Màn theo bài Minna:** Màn 1 = bài 11 (つ, 枚, 台 + món đã học tới bài 11), Màn 2 = bài 40 (+本, 杯, 個), Màn 3 = ngoài Minna (+冊, 匹, 着, 足), Màn 4 = trộn tất cả. Món chỉ vào màn khi `lesson` ≤ bài của màn.
   - Mở khóa: màn kế mở khi màn trước ≥ 1★ (có nút "Mở tất cả" cho người đã học xong, không bắt buộc cày).
2. **Key mới `jp:game:shop`** qua `lib/storage.ts`, đăng ký bảng ở `.claude/rules/web.md` (gate `check:storage`):
   `{"v":1,"stars":{"<màn>-<chế độ>":0..3},"best":{"<màn>-<chế độ>":điểm},"coins":số,"sound":true}`
   - Đọc lỗi / phiên bản lạ → coi như rỗng, không vỡ trang.
3. **Ghi câu hay sai:** mỗi lần trả lời ở chế độ Kiểm kho / Bán hàng ghi vào `jp:quiz:wrong` qua `lib/quiz/wrong.ts` với ID câu quiz đếm số sẵn có (`c-hon-6`) → hiện trong "Câu hay sai" ở `/dem-so/quiz/`. Kiểm ID trùng khớp với deck `n-ctr`.
4. **Lối vào:** thẻ "🛒 Cửa hàng 数え" ở `/dem-so/`, `/dem-so/quiz/`, `/luyen-tap/`; trang trợ số từ `/dem-so/<slug>/` có nút "Luyện trong cửa hàng" (mở màn chứa trợ số từ đó).

## Test

- Unit: mở khóa màn, đọc / ghi `jp:game:shop` (dữ liệu hỏng → rỗng).
- e2e: hoàn thành ca → sao giữ sau tải lại; câu sai hiện trong `/dem-so/quiz/?on=sai`; `check:storage` pass.

## Sai khác so với spec

Xong 2026-12-14.
- Màn 1 = つ・枚・台 (từ vựng ≤ bài 11, 13 món), Màn 2 = + 本・杯・個 (≤ bài 40), Màn 3 = + 冊・匹・着・足, Màn 4 = tất cả, 12 khách, kiên nhẫn ×0,7.
- `jp:game:shop` có thêm `unlockAll` (nút "Mở tất cả màn").
- Lỗi Bán hàng / Kiểm kho ghi `jp:quiz:wrong` với ID `n-ctr:c-hon-6` (đúng ID quiz đếm số) → tổng kết có link `/dem-so/quiz/?on=sai`.
- Lối vào: thẻ "Chơi game" ở `/dem-so/`, link ở `/luyen-tap/`, nút header `/dem-so/quiz/`, menu trái (Đếm số → Cửa hàng 数え), trang trợ số từ có trong game (`firstLevelOf`; ～円 → Thu ngân).
