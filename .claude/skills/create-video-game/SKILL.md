---
name: create-video-game
description: "Quay video màn hình game Phi thuyền (chữ / Kanji) của site thành MP4 mượt 30 fps để đăng Facebook: bản dọc 9:16 cho Reels, bản ngang 16:9, kèm gate chống giật và caption. Dùng khi user muốn quay / quay lại video game, làm clip PR tính năng game, kiểm tra hay sửa video bị giật, viết caption đăng kèm. Không dùng để thiết kế hay sửa game."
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
   - Chọn nội dung: `--game kanji`, `--query "cap=n5&bai=2&che-do=doc&tra-loi=go&seed=3"`. Giữ `tra-loi=go` (bộ quay chơi bằng cách gõ) và `seed` (để quay lại ra đúng màn cũ).
4. **Xem bằng mắt:** mở `sheet-<bản>.jpg` mà script in ra (11 khung trải đều và khung cuối). Gate không biết bố cục có đẹp hay không: kiểm tra có tàu 3D, chữ không bị cắt, có cảnh trùm và màn kết quả.
5. **Báo user:** đường dẫn file, thời lượng, dung lượng, kết quả gate. Nói rõ video **không có tiếng**, cần chèn nhạc khi đăng.

| Bản | File ra (`$HOME`) | Kích thước |
|---|---|---|
| `reels` | `phi-thuyen-reels.mp4` | 1080×1920 |
| `wide` | `phi-thuyen.mp4` | 1920×1080 |

Game Kanji dùng tên `phi-thuyen-kanji…`. Quay thật **ghi đè** file cùng tên khi gate pass; muốn giữ bản cũ thì dùng `--out`.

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
| Nửa đầu video không có 3D | Bắt đầu quay trước khi cảnh 3D tải xong | Chờ `[data-ship].is-3d` |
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
