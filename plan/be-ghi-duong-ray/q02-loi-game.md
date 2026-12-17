# Q2 — Lõi game

Phụ thuộc: Q1. Phần chung: [README.md](README.md).

## Mục tiêu

`lib/game/rail/`: danh sách màn, chọn câu, chọn 3 nhánh, máy trạng thái. Hàm thuần, không DOM, không `Date.now()`, thời gian truyền qua `tick(ms)` như `ShipSession`.

## File

| File | Nội dung |
|---|---|
| `stages.ts` | Tuyến (`verb`, `adj-i`, `adj-na`), chế độ (`chia`, `nhan`, `nhom`), màn (id, nhãn, thể, bài mặc định = bài thấp nhất) theo bảng ở README |
| `deck.ts` | Màn + lựa chọn từ → `ConjOptions` → `conjItems` → 15 câu; `branches()` chọn 3 nhánh |
| `session.ts` | `RailSession` |

## Chọn 15 câu

- Không lặp một từ quá 2 lần trong màn, trừ khi không đủ câu.
- Màn nhiều thể: chia đều số câu theo thể.
- Nhận thể ở màn có 1–2 thể: 10 câu thể của màn + 5 câu thể của các màn trước trong tuyến (chia đều theo thể), chỉ lấy thể đã học tới `upTo`.
- `upTo` thấp hơn bài của màn → nâng lên bài của màn; cao hơn 50 → 50.
- Màn Chia thể / Nhận thể của động từ: có đủ nhóm I, II, III khi dữ liệu cho phép.
- Cùng seed → cùng bộ câu và cùng thứ tự nhánh.

## Máy trạng thái

```
run ──(tới điểm chốt)──▶ locked ──(tới ghi)──▶ đúng: pass ──(0,7 s)──▶ run (ngã rẽ kế)
                                           └─▶ sai / chưa chọn: derail ──resume()──▶ run
                                                                    └─ hết mạng ──▶ over
hết ngã rẽ và hết câu quay lại ──▶ arrive ──(2 s)──▶ over (thắng)
```

- Trạng thái: `progress` 0..1 tới ghi, `selected` 0 / 1 / 2 / null, `lives`, `score`, `combo`, `results`, hàng đợi câu quay lại.
- Hàm: `tick(dt)`, `select(i)`, `shift(-1 | 1)`, `commit()`, `resume()`, `quit()`. Mỗi hàm trả danh sách sự kiện: `junction`, `switch`, `lock`, `pass`, `derail`, `arrive`, `over`.
- `shift` khi chưa chọn gì: ← chọn nhánh trái, → chọn nhánh phải.
- Sau điểm chốt, `select` không có tác dụng.
- `commit()` khi chưa chọn nhánh: bỏ qua.
- `pass` (0,7 s) và `arrive` (2 s) chạy bằng `tick`, không nhận lựa chọn; đồng hồ câu mới chỉ chạy từ `run`. Hai khoảng này không nhân hệ số tốc độ.
- Trạng thái `derail` không trôi thời gian.
- Điểm: 10 + 2 × bậc combo, tối đa 10 bậc.
- 5 mạng (`START_LIVES` riêng của game này).
- Hàng đợi câu quay lại là FIFO, mỗi lúc một câu; "sau 3 ngã rẽ" chỉ đếm ngã rẽ chính.
- Câu quay lại: sai mất mạng, đúng không cộng điểm, không đổi combo và không ghi lại kết quả; chạy với tốc độ của chặng hiện tại.

**Thời gian tới ghi** (tốc độ Vừa; hệ số từ `common/speed.ts`), điểm chốt ở 92 %:

| Chặng | Chia thể, Nhận thể | Phân nhóm |
|---|---|---|
| 1 | 10 s | 7 s |
| 2 | 8 s | 5,5 s |
| 3 | 6,5 s | 4,5 s |

Đây là giá trị khởi điểm, chỉnh lại khi chơi thử ở Q3.

## Unit test (`rail.test.ts`, dữ liệu thật)

- Mọi tuyến × màn × chế độ × sách: đủ 15 câu (không màn nào bị ẩn).
- Nhận thể: mọi màn có ít nhất 2 đáp án khác nhau; màn 1–2 thể đúng tỉ lệ 10 + 5.
- Giới hạn bài: `te` với `upTo` 13 → dùng bài 14, vẫn đủ 15 câu.
- Mọi câu của mọi màn: đúng 3 nhánh, chữ hiển thị khác nhau, **đúng một** nhánh được `isCorrect` chấp nhận.
- Chia thể: câu có `badForms` thì có ít nhất 1 nhánh là dạng chia sai.
- Không nhánh nào là ら抜き.
- Nhận thể `tu-dien-ta` ở bài 19: không có câu なかった.
- Session: `pass` không tính giờ, `arrive` tự sang `over`, `commit` khi chưa chọn, đổi ý trước điểm chốt, khóa sau điểm chốt, chưa chọn = sai, câu sai quay lại sau 3 ngã rẽ và chỉ 1 lần, câu quay lại không cộng điểm nhưng sai vẫn mất mạng, kết quả tính lần đầu, hết 5 mạng, đủ 1 / 2 / 3★, giới hạn 2★ khi chậm.

## Sai khác so với spec

Xong 2026-12-16. `rail.test.ts` 107 test pass trên dữ liệu thật.

- Thêm `start()`: ra ngã rẽ đầu tiên. `select` đúng nhánh đang chọn không làm gì; "chạm lại = chốt" do controller (Q3) gọi `commit()`.
- Chốt sớm: phần đường còn lại chạy nhanh gấp 5 (`BOOST`).
- Tỉ lệ nhóm động từ I : II : III trong màn là 3 : 2 : 1, vì nhóm III ít từ và dễ.
- Thứ tự 3 nhánh được trộn lại khi câu sai quay lại.
- `quit()` = thua, 0★.
- Màn "Câu hay sai" chưa có trong `deck.ts`, làm ở Q5; dùng lại `toRailQuestion()` và `branches()`.
