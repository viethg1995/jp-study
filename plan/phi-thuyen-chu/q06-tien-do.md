# Q6 — Tiến độ, màn, lối vào

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Key `jp:game:ship`

```json
{"v":1,"stars":{"<cấp>-<bài>-<chế độ>":0..3},"best":{"<cấp>-<bài>-<chế độ>":điểm},"answer":"type|pick|null","sound":true,"speakHit":true,"unlockAll":false}
```

- `answer: null` → theo mặc định thiết bị (D2).
- Hỏng hoặc sai phiên bản → rỗng, giống `progress.ts` game 1.
- Đăng ký trong bảng ở `.claude/rules/web.md` (gate `check:storage`). Key thêm vào `KEYS` trong `lib/storage.ts`.

## Mở khóa

- Bài 1 của mỗi cấp luôn mở. Bài N mở khi bài N−1 (cùng cấp, chế độ bất kỳ) có ≥ 1★, hoặc khi bật `unlockAll` (nút "Mở tất cả bài").
- Không chặn N3 theo N5/N4.

## Câu hay sai

- Mỗi câu trả lời được ghi vào `jp:quiz:wrong` qua `lib/quiz/wrong.ts`, đúng ID câu deck (`v-read:mn-05-001`, `v-word:…`, `v-listen:…`), nên hiện ở chế độ "Câu hay sai" của `/vocabulary/quiz/`.
- Đúng 3 lần liên tiếp thì xóa khỏi danh sách theo luật sẵn có.
- Game có chế độ màn **"Từ hay sai"**: đề lấy từ `jp:quiz:wrong` (chỉ ID `v-read`/`v-word`/`v-listen`).

## Lối vào

- `/vocabulary/` (thẻ game), trang bài `/vocabulary/[lesson]` (link "Bắn từ bài này" → `?bai=N`), `/vocabulary/quiz/` (link đầu trang), `/luyen-tap/`, `lib/nav.ts`.

## Sai khác so với spec

- Màn "Từ hay sai" là nút trên màn thiết lập (đếm theo loại câu của chế độ đang chọn). Bấm vào sẽ tải mọi chunk của cấp đó, lấy tối đa 20 câu đã sai, sai nhiều xếp trước. Màn này **không ghi sao**.
- Kết quả lần đầu của mỗi từ được ghi vào `jp:quiz:wrong` khi màn kết thúc, kể cả khi bấm "Kết thúc" giữa chừng.
- `answer` được lưu khi người chơi đổi lựa chọn. URL `?tra-loi=` ghi đè trong phiên đó.
- **Lối vào:**
  - `/vocabulary/`: thẻ dưới 3 thẻ cấp;
  - trang bài (Minna + N3): nút "🚀 Bắn từ bài này" → `?cap=…&bai=N`;
  - header `/vocabulary/quiz/`;
  - `/luyen-tap/`;
  - `lib/nav.ts`: "Phi thuyền chữ (game)".
