---
name: create-video-game
description: "Quay video màn hình game của site (Phi thuyền chữ / Kanji, Bẻ ghi đường ray, Cửa hàng 数え) thành MP4 mượt 30 fps để đăng Facebook: bản dọc 9:16 cho Reels, bản ngang 16:9, kèm gate chống giật và caption. Dùng khi user muốn quay / quay lại video game, làm clip PR tính năng game, kiểm tra hay sửa video bị giật, viết caption đăng kèm. Không dùng để thiết kế hay sửa game."
---

# Quay video game để đăng Facebook

Video được quay **từng khung hình**: đồng hồ giả của Playwright tiến đúng 1/30 s, game vẽ xong mới chụp, rồi ghép lại. Máy này không có GPU, cảnh 3D vẽ bằng CPU, nên quay theo thời gian thực (`video: "on"` của Playwright) **luôn giật**, không dùng cách đó.

## Quy trình

Chạy từ thư mục gốc dự án. Đặt `S=.claude/skills/create-video-game/scripts`.

1. **Kiểm tra môi trường:** `bash $S/make-video.sh --check-env`
   - Thiếu `web/dist` hoặc có cảnh báo dist cũ → `cd web && npm run build`. Hỏi hoặc kiểm tra trước xem có session khác đang build không: hai bản build chạy cùng lúc làm `dist/` thiếu file.
   - Thiếu ffmpeg → cài không cần sudo: `uv venv ~/.venvs/ffmpeg && uv pip install --python ~/.venvs/ffmpeg/bin/python imageio-ffmpeg`. Lệnh này ghi file nên cần user duyệt.
2. **Quay thử** khi game hoặc bộ quay vừa đổi: `bash $S/make-video.sh reels --preview`. Khoảng 20 s video, ra file `-preview.mp4`.
3. **Quay thật:** `bash $S/make-video.sh all`
   - Một màn dài khoảng 47 s video. Quay hai bản song song mất khoảng 15–30 phút tùy máy đang tải nhiều hay ít, nên chạy nền.
   - Chọn game: `--game chu|kanji|rail|shop` (mặc định `chu`). Chọn nội dung: `--query "…"` (mặc định của từng game ở `make-video.sh`). Giữ `seed` để quay lại ra đúng màn cũ; Phi thuyền phải có `tra-loi=go` (bộ quay chơi bằng cách gõ).
4. **Xem bằng mắt:** mở `sheet-<bản>.jpg` mà script in ra (11 khung trải đều và khung cuối). Gate không biết bố cục có đẹp hay không: kiểm tra có tàu 3D, chữ không bị cắt, có cảnh trùm và màn kết quả.
5. **Báo user:** đường dẫn file, thời lượng, dung lượng, kết quả gate. Nói rõ video **không có tiếng**, cần chèn nhạc khi đăng.

| Bản | File ra (`$HOME`) | Kích thước |
|---|---|---|
| `reels` | `<tên>-reels.mp4` | 1080×1920 |
| `wide` | `<tên>.mp4` | 1920×1080 |

| `--game` | Bộ quay | `<tên>` | Kịch bản |
|---|---|---|---|
| `chu` / `kanji` | `record.spec.ts` | `phi-thuyen` / `phi-thuyen-kanji` | Gõ đáp án đúng mọi thiên thạch + trùm, thắng màn |
| `rail` | `record-rail.spec.ts` | `be-ghi-duong-ray` | Bẻ ghi đúng; **cố ý sai** ở ngã rẽ 3/15 và 9/15 → tàu đâm đường cụt + meme + bảng lời giải; Ôn lại trả lời đúng; vào ga 2★ |
| `shop` | `record-shop.spec.ts` | `cua-hang` | Quầy Bán hàng màn 1: lấy đúng số món rồi Giao hàng; **cố ý giao sai** khách 3/8 (game này không có meme, chỉ bảng báo sai); thắng màn |

Phần quay từng khung dùng chung ở `record-common.ts` (đồng hồ giả, `step`, cuộn êm, `advanceUntil` chờ tải không chụp). Đáp án tra lại từ dữ liệu như e2e của từng game, không đọc từ game. Quay thật **ghi đè** file cùng tên khi gate pass; muốn giữ bản cũ thì dùng `--out`.

## Gate (không được bỏ qua)

| Gate | Chặn gì |
|---|---|
| Môi trường | Thiếu ffmpeg / Playwright / `dist`, thư mục đích nằm trong repo |
| Khi quay | Cảnh 3D không hiện, trang có lỗi JS, phi thuyền bị hạ hoặc không tới màn tổng kết |
| Chống giật (`check_video.py`) | Bảng ngưỡng dưới, cùng codec H.264, 30 fps, đúng kích thước, thời lượng tối thiểu |

| Chỉ số | Bản mượt | Bản giật | Ngưỡng |
|---|---|---|---|
| Thời lượng bị khựng ngắn (một hình đứng 2–9 khung) | 0–0,6% | 41–65% | ≤ 3% |
| Khung hình khác nhau | 89% | 13–40% | ≥ 70% |
| Đứng hình lâu nhất, không tính đoạn kết | 1,1–1,2 s | 1,6–2,3 s | ≤ 1,5 s |

Gate fail thì file đích không bị đụng tới, bản lỗi nằm trong thư mục tạm. **Không nới ngưỡng để cho qua**; tìm nguyên nhân rồi quay lại.

```bash
~/.venvs/ffmpeg/bin/python $S/check_video.py video.mp4 --size 1080x1920   # kiểm tra một video bất kỳ
~/.venvs/ffmpeg/bin/python $S/check_video.py --self-test                  # sau khi sửa gate
```

## Lỗi đã gặp

| Triệu chứng | Nguyên nhân | Cách xử lý |
|---|---|---|
| Video giật | Quay theo thời gian thực trên máy vẽ 3D bằng CPU | Quay từng khung. Tăng fps khi convert không cứu được |
| Phi thuyền bị hạ, 0/20 | Chỉ gọi `clock.install()`, giờ giả vẫn trôi theo giờ thật | Phải gọi thêm `clock.pauseAt()` rồi chỉ tiến bằng `runFor` |
| Nửa đầu video không có 3D | Bắt đầu quay trước khi cảnh 3D tải xong | Chờ `.is-3d` (`[data-ship]`, `[data-screen="play"]` của Bẻ ghi, `[data-shop]`) |
| Kẹt ở "Đang chuẩn bị…" (Bẻ ghi) | `start()` chờ `setTimeout` mà đồng hồ giả đang dừng | `advanceUntil()`: cho đồng hồ chạy, không chụp, tới khi vào màn chơi |
| `import.meta` lỗi khi chạy bộ quay | Playwright nạp spec dạng CommonJS | Dùng `__dirname` |
| Hiệu ứng CSS nhảy cóc | CSS animation không theo đồng hồ giả | Bật / tắt qua CDP `Animation.setPlaybackRate` |
| Cuộn trang giật | Smooth scroll của trình duyệt chạy theo giờ thật | Tự cuộn từng khung với `behavior: "instant"` |
| `serve-dist` báo chưa có `web/dist` | Session khác đang build | Chờ build xong rồi chạy lại |

## Quy tắc

- Không commit `*.mp4`, `*.webm` hay khung hình; video để ngoài repo.
- Sửa file trong dự án vẫn phải có `APPLY`. Thông báo tác vụ nền xong cũng tính là lượt mới, nên ghi mọi file cần thiết **trước** khi chạy nền.
- Chỉ cần đổi WebM sang MP4: `~/.venvs/ffmpeg/bin/python pipeline/scripts/webm2mp4.py input.webm`. Script này không làm video hết giật.
- Không tự đăng lên Facebook; giao file và caption cho user.

## Caption

Tiếng Việt, ngắn gọn, đưa trong chat. Cấu trúc: một câu mở gây tò mò → 2–3 dòng về cách chơi và lợi ích học → lời mời chơi thử kèm link → 3–5 hashtag. Chỉ nêu tính năng có thật trong game; không bịa số người dùng hay lời khen. Không chắc link site thì hỏi user.
