# Q5 — Âm thanh, câu hay sai, lối vào

Phụ thuộc: Q3. Phần chung: [README.md](README.md).

## Âm thanh

- **Nhạc nền:** dùng lại `common/music.ts`, nhanh dần theo chặng, nhỏ lại khi đọc từ.
- **Hiệu ứng** (thêm vào `common/sfx.ts`, tổng hợp bằng WebAudio, không file ngoài): bẻ ghi "cạch", còi tàu khi vào chặng mới, đúng, trật ray, vào ga. Mức âm lượng theo phần đã chỉnh ở Phi thuyền: hiệu ứng trả lời không lấn nhạc.
- **Đọc từ:** đúng thì đọc dạng đã chia; trật ray thì đọc dạng đúng. Nhận thể: đọc phần đề (đáp án là tên thể tiếng Việt). Dùng Web Speech, vì không có mp3 cho dạng chia. Phát bằng `play(null, kana, …)` của `lib/audio-player.ts` như Phi thuyền Kanji; không dùng `speakJa` vì hàm đó im lặng khi tắt Hiệu ứng. Máy không có giọng Nhật thì bỏ qua, không báo lỗi. Phân nhóm: đọc từ gốc.
- 3 công tắc Nhạc nền / Hiệu ứng / Đọc từ, dùng `common/audio-settings.ts`, lưu vào `jp:game:rail` (trường có sẵn từ Q3); thêm nút âm thanh trên HUD.

## Câu hay sai

- Kết quả **lần đầu** của mỗi câu ghi vào `jp:quiz:wrong` bằng `recordAnswer`, ID câu giữ nguyên.
- Thêm màn "Câu hay sai" cho từng nhóm từ × chế độ khi có ≥ 1 câu. Ít hơn 15 câu thì màn ngắn lại; màn này không tính sao.
- Câu sai có thể từ cả Minna lẫn N3, ở mọi bài: tải cả hai file bảng chia của nhóm từ, sinh câu với `upTo: 50` (Minna) và mọi bài N3, rồi lọc theo ID trong `jp:quiz:wrong`. Không hiện dòng chọn từ vựng.
- ID câu không cho biết động từ hay tính từ: nhúng bảng tra ID tính từ vào trang như `/chia-the/quiz/` (`adj`) để đếm câu sai trước khi tải bảng chia.
- URL: `man=hay-sai`.

## Lối vào

- Menu `lib/nav.ts`, mục Chia thể: "Bẻ ghi đường ray (game)".
- `/chia-the/`: thẻ giới thiệu. `/chia-the/quiz/`: link "🚂 Game" ở đầu trang. `/luyen-tap/`: một dòng cạnh các game khác.
- Trang từng thể `/chia-the/the/<nhóm>/<thể>/`: "Luyện thể này bằng game" → mở đúng màn chứa thể đó. Thể có ở nhiều màn → màn riêng, không phải `tong-hop`. Thể không có màn (thể ます; thể thường của tính từ い) thì không hiện link.

## Kiểm

- Unit test "Câu hay sai": trộn ID Minna + N3 đều sinh lại được câu.
- `check:storage` và `npm run build` pass.
- **User nghe thử** âm lượng: không kiểm được bằng test.

## Sai khác so với spec

Làm 2026-12-16.

- "Câu hay sai" là nút "Câu hay sai (N)" cạnh "Khởi hành", không phải ga trên tuyến: màn này không có sao, không khóa. N = 0 thì nút mờ. Một lượt tối đa 15 câu, câu sai nhiều lần lấy trước.
- Link `man=hay-sai` đưa tiêu điểm vào nút này, không tự chạy (trình duyệt chặn âm thanh trước khi người chơi bấm).
- Nút âm thanh trên HUD mở màn Tạm dừng, có 3 công tắc.
- Thêm nút 🔊 nghe lại dạng đúng ở bảng giải thích khi trật ray; ẩn khi máy không có giọng Nhật.
- Tổng kết có link sang "Câu hay sai" của quiz chia thể.
- Nhạc nhỏ lại theo thời gian ước tính từ độ dài từ, vì `audio-player.ts` không báo lúc đọc xong.
- Trang thể của danh từ cũng không có link: game không có nhóm danh từ.
