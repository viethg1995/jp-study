# Q6: e2e, hoàn tất

Phần chung: [README.md](README.md). Phụ thuộc: Q3–Q5.

## e2e (`web/e2e/word-pairs.spec.ts`)

- Đổi tab, lọc cấp, che / mở một vế.
- Mở thẳng `#wp-…` ở tab khác → đúng tab, thấy đúng thẻ.
- Từ thẻ từ vựng bấm link cặp → tới đúng cặp; thẻ không lật.
- Quiz: làm hết một lượt, có câu `v-trans` 2 lựa chọn.
- 375px không tràn ngang, cỡ chữ Đại, chế độ tối.

## Tài liệu

- `CLAUDE.md`: ID `wp-{slug}`, `data/word-pairs.json`, lệnh `build-word-pairs`.
- `.claude/rules/vocab-enrichment.md`: định dạng file cặp, quy ước tự / tha.
- `plan/STATUS.md` và bảng task trong README.

## Xong khi

`pytest`, `npm run build`, `npm run test:e2e` pass; thử thêm với `BASE_PATH=/jp-study/`.

## Ghi chú khi làm

- E2e chia hai file: `word-pairs.spec.ts` (trang, thẻ từ) và `word-pairs-quiz.spec.ts` (quiz).
- Sửa thêm: nút "Chia thể" / "Cách đếm" ở chế độ Từng thẻ bị kéo hết chiều ngang → ôm chữ, canh giữa.
- `theme.spec.ts` đo thời gian animation: chạy chung khi máy tải nặng có thể fail, chạy riêng để kiểm lại.
