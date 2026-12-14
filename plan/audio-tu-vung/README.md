# Audio từ vựng: phần chung

Thư mục này gồm **README** (file này, chỉ chứa phần dùng chung) và **mỗi task một file** `qNN-*.md`.

Quy trình mỗi task: spec → **user duyệt** → làm → test → gate pass → ghi "Sai khác so với spec" vào file task → cập nhật [STATUS.md](../STATUS.md).

## Yêu cầu (user nêu 2026-12-12)

- Người học phản ánh: phần từ vựng chỉ có chữ, học xong **đọc và viết được nhưng không nói được** vì chưa từng nghe cách phát âm.
- Bổ sung audio cho từ vựng (và câu ví dụ) để nghe, nhại lại (shadowing).

## Số liệu (đo 2026-12-12 từ `data/vocabulary/`)

| | Từ | Câu ví dụ | Ký tự kana của từ | Ký tự câu ví dụ (bỏ furigana) |
|---|---|---|---|---|
| Minna N5–N4 (`lesson-*.json`) | 1.587 | 1.571 | ~6.500 | ~20.200 |
| N3 (`n3/*.json`) | 686 | 686 | ~2.600 | ~10.400 |
| **Tổng** | **2.273** | **2.257** | **~9.100** | **~30.600** |

Ước tính dung lượng (mp3 mono 32–48 kbps): từ ≈ 5KB, câu ≈ 12KB → tổng **~40MB, ~4.500 file**.
`web/dist` hiện 2.681 file → sau khi thêm ≈ 7.200 file: dưới giới hạn 20.000 file của Cloudflare Pages, dưới 1GB của GitHub Pages.

## Ràng buộc

- **Không dùng audio Minna gốc** (`sources/audio/`, có bản quyền). Bản public chỉ dùng **audio TTS** (CLAUDE.md luật 4).
- **Không backend.** Audio sinh **trong pipeline** (máy local, có engine TTS), commit vào `data/`; GitHub Actions chỉ copy file sang `web/dist`, không gọi TTS.
- **Luồng một chiều:** pipeline đọc `data/vocabulary/` → ghi `data/audio/`; web chỉ đọc `data/audio/`.
- **Không bịa:** audio là dữ liệu máy sinh → manifest ghi `engine`, `voice`, `source: "tts"`; từ engine đọc sai phải sửa bằng file override (không sửa tay file audio).
- `.gitignore` chặn `*.mp3` toàn repo → chỉ mở ngoại lệ đúng thư mục TTS: `!data/audio/**/*.mp3` (không mở `sources/`).

## Quyết định (user chốt 2026-12-13, sau khi nghe mẫu Q1)

| # | Quyết định |
|---|---|
| D1 | **VOICEVOX 0.26.2**, giọng **No.7（アナウンス）** (speaker 30), tốc độ 0,95. Engine chạy local (bản Linux CPU, `~/.local/share/voicevox-engine/app/run`); credit "VOICEVOX:No.7" |
| D2 | Đợt 1: từ + câu ví dụ **Minna N5–N4** (3.158 mục); N3 sau khi user nghe duyệt |
| D3 | **mp3 mono 48 kbps** (trung bình 5,4 KB/file ở mẫu Q1). Mã hoá bằng thư viện Python `lameenc` (không cần ffmpeg / sudo) |
| D4 | Dự phòng **Web Speech API** khi thiếu file / lỗi tải; máy không có giọng `ja` → ẩn nút |
| D5 | `data/audio/vocab/<id>.mp3` + `data/audio/manifest.json`; web copy sang `dist/audio/` lúc build |

## Kiến trúc

1. **Văn bản đưa vào TTS** (hàm thuần trong pipeline):
   - Từ: dùng `kanji` nếu có (engine chọn đúng ngữ điệu theo từ điển, phân biệt 橋/箸), bỏ `～`; rồi **so cách đọc engine trả về với `kana`**. Lệch → dùng `kana` (hoặc override) và ghi vào báo cáo.
   - Câu ví dụ: bỏ `[[ ]]`, `{漢字|かな}` → giữ `漢字`, đồng thời có chuỗi kana đầy đủ để đối chiếu cách đọc.
2. **Manifest** `data/audio/manifest.json` (schema mới `AudioManifest` trong `schemas.py` + zod) — **không đổi `VocabEntry`**:
   `{ "schema_version": 1, "engine": "VOICEVOX 0.26.2", "voice": "No.7（アナウンス）", "speaker": 30, "speed": 0.95, "kbps": 48, "items": [{ "id", "file": "vocab/<id>.mp3", "text", "kana", "mode", "hash", "source": "tts", "review" }] }`
   - `mode`: `text` (gửi chữ, cách đọc khớp kana) · `text-unchecked` (kana có số / chữ Latin, không đối chiếu được) · `kana` (từ không có kanji) · `kana-fallback` (engine đọc chữ sai → đọc theo kana) · `override`.
   - Sinh lại **chỉ** mục có `hash` đổi (sửa kana/kanji/câu, đổi giọng) → lệnh chạy lại nhanh, diff git nhỏ.
   - ID audio = ID từ / ID câu ví dụ có sẵn → không cần migration.
3. **Override** `pipeline/enrichment/audio/overrides.txt`: `<id> <TAB> <cách đọc/ngữ điệu ép>` cho từ engine đọc sai (ghi `review`).
4. **Web:** một trình phát chung (`lib/audio.ts`) — một `<audio>` duy nhất, bấm từ khác thì dừng từ cũ; nút 🔊 trên thẻ từ, câu ví dụ; phím tắt; dự phòng Web Speech (D4).

## Phạm vi

- Pipeline: `transform/audio_text.py` (thuần), `enrich/tts.py` (gọi engine), lệnh `build-audio`, `schemas.py`.
- Web: `lib/audio.ts`, `components/vocab/WordCard.astro`, `ExampleBlock.astro`, copy file lúc build, zod `schemas.ts`.
- `.gitignore`: thêm ngoại lệ D5. Trang giới thiệu/credit: ghi tên engine + giọng.

## Task

| Task | Nội dung | Phụ thuộc | Trạng thái |
|---|---|---|---|
| [Q1](q01-chon-engine.md) | Thử engine trên 36 từ + 10 câu khó, user nghe, chốt D1–D5 | | ✅ 2026-12-13 |
| [Q2](q02-pipeline-build-audio.md) | Pipeline: chuẩn hoá văn bản, gọi TTS, manifest + hash, kiểm cách đọc, `build-audio` | Q1 | ✅ 2026-12-13 |
| [Q3](q03-web-phat-audio.md) | Web: copy audio, `lib/audio.ts`, nút 🔊 ở thẻ từ + câu ví dụ, dự phòng Web Speech | Q2 (Web Speech làm trước được) | ✅ 2026-12-13 |
| [Q4](q04-flashcard-quiz-nghe.md) | Flashcard tự đọc khi lật (tuỳ chọn) + quiz "Nghe → chọn từ" | Q3 | ✅ 2026-12-14 |
| [Q5](q05-duyet-va-n3.md) | User nghe duyệt đợt 1, sửa override; sinh N3 | Q2 | 🔄 N3 + `audio-review` xong; chờ user nghe |
| [Q6](q06-e2e-credit.md) | e2e, credit giọng, cập nhật STATUS | Q3, Q4 | ✅ 2026-12-14 |

Có thể làm Q3 (phần Web Speech + nút) song song với Q2.
