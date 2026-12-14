# Q2 — Lõi game thuần TS

Phụ thuộc: Q1. Phần chung: [README.md](README.md).

## Mục tiêu

`web/src/lib/game/ship/` chứa toàn bộ luật chơi, là hàm / class thuần, không DOM, không three. Có unit test.

## File

| File | Nội dung |
|---|---|
| `deck.ts` | Nạp câu từ **deck quiz từ vựng sẵn có** (dùng `chunkPaths` của `lib/quiz/chunks.ts`, gộp `uniqueById`), lọc theo bài + chế độ: Đọc chữ → `v-read`, Nghĩa → từ → `v-word`, Nghe → `v-listen` (chỉ câu `hasAudio`). Rút gọn thành `ShipQuestion { id, prompt, answer, reading, choices, audioId }` |
| `levels.ts` | Màn = 1 bài (Minna 1–50, N3 theo bài). Hằng số: 20 từ/màn, 3 sóng, tốc độ / khoảng cách sinh theo sóng; thiên thạch cùng lúc ≤ 6 (gõ) hoặc 1 đề + 4 lựa chọn (chọn) |
| `waves.ts` | Sinh lịch thiên thạch theo seed (`mulberry32`): thời điểm xuất hiện, làn, tốc độ. Cùng seed → cùng màn (e2e cố định được) |
| `session.ts` | `ShipSession`: `tick(dt)`, `type(text)` (chế độ gõ: khớp **cách đọc kana** sau `toKana(..., true)` + chuẩn hóa như `lib/quiz/typing.ts`; chấp nhận mọi cách đọc / biến thể có trong deck), `choose(i)` (chế độ chọn), `pause/resume`, `quit`; 3 mạng; combo; boss cuối màn (các từ sai trong màn, không sai → 5 từ ngẫu nhiên); getter `isOver`, `targets`, `summary()` |
| `progress.ts` | Parse / ghi `jp:game:ship` (Q6 dùng) |

## Luật chấm

- **Gõ:** gõ xong (Enter / Space) một cách đọc trùng với thiên thạch nào đang bay thì bắn viên gần tàu nhất trong số khớp.
  - Không khớp viên nào thì tính là gõ sai: mất combo và ô gõ rung, không mất mạng.
  - Từ nhiều cách đọc: dùng đúng `answer` của câu deck. Nếu deck đã có gợi ý "nghĩa: …" thì hiện kèm.
- **Chọn:** chọn sai thì mất combo và thiên thạch đề tăng tốc một bậc. Chọn đúng thì bắn.
- Thiên thạch chạm tàu: mất 1 mạng, câu tính sai.
- Hết mạng thì thua. Hết các sóng và boss thì qua màn.
- Sao: thua 0★; qua màn 1★; đúng ≥ 80% 2★; không sai + không trúng tàu 3★.

## Unit test (`ship.test.ts`)

- Chạy `deck.ts` trên **toàn bộ** deck Minna + N3: mọi câu có `answer` gõ được bằng `toKana`. Câu không gõ được thì liệt kê và loại khỏi chế độ gõ, không loại im lặng.
- Seed cố định → lịch sóng ổn định; số thiên thạch đồng thời ≤ 6.
- Chấm gõ: đúng, sai, gõ trùng hai viên, romaji chưa xong (n / nn).
- Mạng, combo, boss gồm đúng các từ sai, sao.

## Sai khác so với spec

- **File thực tế:**
  - `levels.ts`: chế độ, sóng, trùm, hằng số;
  - `deck.ts`: đổi câu deck thành `ShipQuestion` + chọn từ cho màn;
  - `session.ts`;
  - `progress.ts`;
  - `layout.ts`: vị trí phân số, dùng chung cho DOM và 3D.

  **Không có `waves.ts`**: lịch sóng do `session.tick` tính theo bảng `WAVES` và rng có seed.
- **Gõ được:** phần đọc của `answer` và mọi `accepted` phải toàn hiragana sau chuẩn hóa (`typingForm`). Câu không đạt thì bị loại khỏi chế độ gõ, vẫn chơi được ở chế độ chọn. Test kiểm hơn 90% câu Đọc / Từ gõ được.
- **Số từ một màn:** tối đa 20. Bài ít từ được bù từ các bài liền trước cho đủ 10. Đo trên dữ liệu thật, mọi bài có ít nhất 10 từ; N3 Đọc chữ ít nhất 13.
- **Chế độ chọn:** mỗi lúc chỉ 1 thiên thạch. Chọn sai thì câu tính sai, nút bị khóa, thiên thạch bay nhanh hơn (×0,75, tối thiểu 2,5 s), người chơi chọn lại đến khi đúng.
- **Chế độ gõ:** Enter mà không khớp viên nào thì tính là gõ sai (mất combo, không mất mạng). Gõ trùng cách đọc của hai viên thì bắn viên gần tàu hơn.
- **Trùm:**
  - Tiến dần về tàu (12 s nếu gõ, 9 s nếu chọn). Mỗi câu đúng đẩy lùi 0,3.
  - Chạm tàu thì mất 1 mạng và trùm lùi về 0,35, tiếp tục đánh.
  - Trả lời sai thì câu đó xuống cuối hàng đợi.
  - Câu trả lời ở trùm không tính vào % đúng.
- **Điểm:** 10 điểm mỗi viên, cộng 2 cho mỗi bậc combo (tối đa +20). Câu đúng ở trùm được 20.
- Test `ship.test.ts`: 23 test, chạy trên deck thật của cả 3 cấp × 3 chế độ.
