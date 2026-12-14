# Q2 — Nguồn đề Kanji

Phụ thuộc: Q1. Phần chung: [README.md](README.md).

## Mục tiêu

`ship/sources/kanji.ts`: đổi deck quiz Kanji thành câu game (`ShipQuestion`). Hàm thuần, có unit test chạy trên dữ liệu thật.

## Nội dung

- **Chế độ:**

  | id | Nhãn | kind deck | Gõ |
  |---|---|---|---|
  | `hv` | Hán-Việt | `k-hv` | `hv` (không dấu) |
  | `doc` | Cách đọc | `k-read` | `kana` |
  | `nghia` | Nghĩa | `k-mean` | — |
  | `chu` | Chữ | `k-char` | — |

- **Cấp và cách xếp:**
  - Cấp N5 / N4 / N3. Cách xếp `gt` (mặc định) / `tv`.
  - Khoảng bài lấy theo `kanjiLessonRanges` (`lib/quiz/kanji.ts`), nhúng vào trang lúc build để không phải tải dữ liệu.
  - Đường dẫn chunk dùng `chunkPaths` / `chunkFile` của `lib/quiz/chunks.ts`, giống trang quiz Kanji.
- **Khóa gõ Hán-Việt (`hvKey`):**
  - Bỏ dấu (NFD, xóa dấu thanh / dấu mũ), `đ` → `d`, chữ thường, bỏ khoảng trắng.
  - Mọi âm trong `answer` + `accepted` đều là khóa.
  - Ô gõ ở chế độ này **không** đổi romaji → kana.
- **Bắn khi gõ Hán-Việt:**
  - Khóa khớp nhiều viên đang bay thì bắn viên gần tàu nhất.
  - Khóa đang gõ là tiền tố của khóa khác đang bay (vd `tu` / `tuc`) thì chờ Enter, không tự bắn. Quy tắc giống game từ vựng.
- **Chọn đề một màn:**
  - `roundWords` = 15. `minWords` = 12, vì bài gt N5 chỉ có 5 chữ.
  - Bù từ các bài liền trước cùng cấp. Bài đầu của cấp mà vẫn thiếu thì bù từ các bài liền sau (ghi rõ trong test).
  - Cách đọc: mỗi chữ tối đa 2 từ trong một màn, để màn không toàn một chữ.
- **Đọc khi trúng:**
  - Cách đọc: đọc đáp án (kana).
  - Chế độ khác: âm đầu tiên trên dòng `On:` hoặc `Kun:` của `explain`. Không có thì không đọc.
  - Đọc bằng Web Speech qua `audio-player`.
- **Câu hay sai:** `pickWrong` lọc store `jp:quiz:wrong` theo `k-*` của chế độ đang chọn.

## Unit test (`ship-kanji.test.ts`, dữ liệu thật)

- Mọi bài × cấp × cách xếp × chế độ có ít nhất `minWords` câu dùng được (sau khi bù).
- `k-hv`:
  - mọi câu có khóa gõ không rỗng, chỉ gồm `a–z`;
  - liệt kê các khóa trùng (kỳ vọng tối đa 9 chữ cùng khóa) và kiểm cách chọn viên gần nhất.
- `k-read`: tỉ lệ gõ được ≥ 99 %. Câu không gõ được được liệt kê, không loại im lặng.
- Cùng seed → cùng bộ đề.
- Không câu nào có đáp án đúng nằm trong các lựa chọn nhiễu (deck đã kiểm; test giữ lại để chặn hồi quy).

## Sai khác so với spec

Xong 2026-12-14.

- **Giới hạn mỗi chữ 2 từ** là trường `perGroup` của chế độ (`ShipModeDef`), không viết riêng cho Kanji. Nhóm là đoạn giữa của ID 3 đoạn (`k-read:k-一:…` → `k-一`).
- **Bù câu** từ bài sau chỉ khi bù từ bài trước không đủ. Bài gt N5 thường lấy 5 chữ của bài + 7 chữ ôn.
- **Gõ:**
  - `ShipSession` có tùy chọn `typing` (kana / hv); `inputKey` chọn cách chuẩn hóa theo đó.
  - Khóa Hán-Việt bỏ dấu, `đ` → `d`, bỏ khoảng trắng / `-` / `·`.
- **Đọc to khi trúng:** `kanjiSay` lấy âm On đầu tiên, không có thì âm Kun, bỏ `～`, `.`, phần trong ngoặc. Không có mp3 nên luôn dùng Web Speech.
- **Test `ship-kanji.test.ts`:** 31 test.
  - Mỗi cách xếp × cấp × 4 chế độ × mọi bài (gõ + chọn) có từ 12 đến 15 câu, không trùng, có câu của bài; đáp án không nằm trong các lựa chọn nhiễu.
  - Cách đọc: mỗi chữ tối đa 2 từ.
- **Khóa trùng đo trong từng cấp** (một màn chỉ có chữ một cấp), ngưỡng ≤ 12. Gộp cả 3 cấp thì khóa `tu` có 17 chữ.
