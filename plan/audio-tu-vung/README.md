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

## Quyết định cần user chốt

| # | Câu hỏi | Đề xuất |
|---|---|---|
| D1 | Engine TTS | **VOICEVOX** (miễn phí, chạy offline, trả về cách đọc kana để pipeline **tự kiểm** đọc đúng `kana` không, chỉnh được ngữ điệu; phải ghi credit giọng). Phương án B: Azure Neural (`ja-JP-NanamiNeural`, giọng tự nhiên, ép cách đọc bằng SSML `phoneme`), cần tài khoản + thẻ. Chốt sau khi nghe mẫu ở [Q1](q01-chon-engine.md) |
| D2 | Phạm vi đợt 1 | Từ + câu ví dụ **Minna N5–N4**; N3 làm sau khi user nghe duyệt đợt 1 |
| D3 | Định dạng | **mp3** (phát được trên mọi trình duyệt kể cả Safari/iOS cũ); không dùng opus/ogg |
| D4 | Máy không tải được file / từ chưa có audio | Dùng **Web Speech API** (`speechSynthesis`, giọng `ja-JP`) làm dự phòng; máy không có giọng tiếng Nhật → ẩn nút |
| D5 | Nơi đặt file | `data/audio/vocab/<id>.mp3` (từ), `data/audio/vocab/<id-ví-dụ>.mp3` (câu, vd `mn-01-001-e1.mp3`) + `data/audio/manifest.json`; web copy sang `dist/audio/` lúc build |

## Kiến trúc

1. **Văn bản đưa vào TTS** (hàm thuần trong pipeline):
   - Từ: dùng `kanji` nếu có (engine chọn đúng ngữ điệu theo từ điển, phân biệt 橋/箸), bỏ `～`; rồi **so cách đọc engine trả về với `kana`**. Lệch → dùng `kana` (hoặc override) và ghi vào báo cáo.
   - Câu ví dụ: bỏ `[[ ]]`, `{漢字|かな}` → giữ `漢字`, đồng thời có chuỗi kana đầy đủ để đối chiếu cách đọc.
2. **Manifest** `data/audio/manifest.json` (schema mới `AudioManifest` trong `schemas.py` + zod) — **không đổi `VocabEntry`**:
   `{ "version": 1, "engine": "...", "voice": "...", "items": { "<id>": { "file": "vocab/<id>.mp3", "text": "...", "hash": "<sha1 text+voice+engine version>", "source": "tts", "reading_ok": true } } }`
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
| [Q1](q01-chon-engine.md) | Thử 2 engine trên 40 từ + 10 câu khó, user nghe, chốt D1–D5 | | ⬜ |
| [Q2](q02-pipeline-build-audio.md) | Pipeline: chuẩn hoá văn bản, gọi TTS, manifest + hash, kiểm cách đọc, `build-audio` | Q1 | ⬜ |
| [Q3](q03-web-phat-audio.md) | Web: copy audio, `lib/audio.ts`, nút 🔊 ở thẻ từ + câu ví dụ, dự phòng Web Speech | Q2 (Web Speech làm trước được) | ⬜ |
| [Q4](q04-flashcard-quiz-nghe.md) | Flashcard tự đọc khi lật (tuỳ chọn) + quiz "Nghe → chọn từ" | Q3 | ⬜ |
| [Q5](q05-duyet-va-n3.md) | User nghe duyệt đợt 1, sửa override; sinh N3 | Q2 | ⬜ |
| [Q6](q06-e2e-credit.md) | e2e, credit giọng, cập nhật STATUS | Q3, Q4 | ⬜ |

Có thể làm Q3 (phần Web Speech + nút) song song với Q2.
