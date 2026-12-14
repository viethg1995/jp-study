# Q2: Lõi game (TS thuần)

Phần chung: [README.md](README.md).

## Việc làm

Thư mục `web/src/lib/game/shop/`, chỉ hàm thuần, không đụng DOM / Three.js.

1. **`orders.ts`**: sinh đơn hàng theo seed (`mulberry32` ở `lib/quiz/random.ts`).
   - Đầu vào: danh sách món của màn, chế độ, số khách, seed.
   - Bán hàng: chọn món + số `n` (1–10), câu từ mẫu `tp-kudasai`, số ghi bằng **kana** lấy từ `readingOf(counter, n)` (đọc `alt` nếu có).
   - Kiểm kho: chọn món + `n`, đáp án = kana + alt, nhiễu = `pool` của `counter-quiz.ts` (dùng lại, không viết lại luật nhiễu).
   - Chọn trợ số từ: đáp án = `counter` + `also`; nhiễu = trợ số từ khác trong màn, **loại mọi trợ số từ hợp lệ**.
   - Ưu tiên ô "cần nhớ" (biến âm / bất quy tắc) ~50% để không lặp toàn ô dễ.
   - Không lặp cùng (món, n) trong một ca.
2. **`session.ts`**: máy trạng thái một ca: `ready → serving(i) → feedback → … → summary`.
   - `pick(itemId)`, `remove(itemId)`, `submit()`, `choose(option)`; thời gian kiên nhẫn tính theo tick truyền vào (không gọi `Date.now()` bên trong → test được).
   - 3 mạng; combo ×1 → ×2 → ×3; tiền thưởng theo combo + thời gian còn lại.
   - Kết quả mỗi khách: `{ quizId: "c-hon-6", ok, mode }` (ID theo quy ước quiz đếm số, dùng ở Q6).
3. **`score.ts`**: sao cuối ca (1★ xong ca, 2★ ≥ 80% đúng, 3★ 100% đúng + không hết giờ).

## Test (`npm run test`)

- Cùng seed → cùng chuỗi đơn; mọi đơn có đáp án đúng nằm trong lựa chọn; nhiễu không trùng đáp án đúng / alt (chạy trên **toàn bộ** `data/game/shop.json`).
- Mất 3 mạng → `summary`; combo reset khi sai; tính sao đúng biên.

## Sai khác so với spec

Xong 2026-12-14. `web/src/lib/game/shop/`: `data.ts` (dữ liệu gọn nhúng trang, nhiễu lấy từ `counter-quiz.ts`), `levels.ts` (4 chế độ + 4 màn), `orders.ts`, `session.ts` (gồm `summarize` — gộp `score.ts` vào đây), `progress.ts`.
- Thêm chế độ thứ 4 **Thu ngân** (Q7) ngay trong lõi: tổng tiền bội số của 10, đọc bằng `numberKana` + えん; nhiễu = lỗi biến âm trăm / nghìn (さんひゃく, はちせん…) + số tiền gần đó.
- Chọn trợ số từ: đề chung 「〜は？」 sinh trong code (không cần mẫu câu); không ghi Câu hay sai (không có câu quiz tương ứng).
- Kiểm kho: nhiễu = 3 ngẫu nhiên trong 5 mục gần đúng nhất của `distractors()`.
- Combo: +5 xu mỗi bậc (tối đa +20) + xu thời gian còn lại (giây).
- Test: `shop.test.ts` (21 ca, chạy trên dữ liệu thật, nhiều seed).
