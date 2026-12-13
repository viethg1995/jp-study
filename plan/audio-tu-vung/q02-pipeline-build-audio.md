# Q2: Pipeline `build-audio`

Phần chung: [README.md](README.md).

## Mục tiêu

`python -m jp_pipeline build-audio [--book minna|n3] [--lesson N] [--dry-run]` đọc `data/vocabulary/`, sinh `data/audio/vocab/*.mp3` + `data/audio/manifest.json`.

## Việc làm

1. `paths.py`: `DATA_AUDIO`, `DATA_AUDIO_MANIFEST`, `ENRICH_AUDIO_OVERRIDES`.
2. `schemas.py`: `AudioItem`, `AudioManifest` (strict); xuất JSON Schema sang `data/_schema/`; zod tương ứng ở `web/src/lib/schemas.ts` (gate `check:schema`).
3. `transform/audio_text.py` (hàm thuần, có pytest):
   - `word_tts_text(entry) -> TtsText` (text gửi engine + kana kỳ vọng): ưu tiên `kanji`, bỏ `～`/`〜`, xử lý mục nhiều cách viết (`／`, `・`).
   - `example_tts_text(example) -> TtsText`: bỏ `[[ ]]`, `{漢字|かな}` → `漢字`; kana kỳ vọng ghép từ phần `かな`.
   - `audio_hash(text, engine, voice, engine_version) -> str`.
4. `enrich/tts.py`: client engine đã chốt ở Q1 (timeout, retry, giới hạn tốc độ); trả về bytes + cách đọc engine hiểu (VOICEVOX: kana trong AudioQuery).
5. Kiểm cách đọc: so kana engine với kana kỳ vọng (chuẩn hoá hiragana/katakana, bỏ dấu câu). Lệch → thử lại bằng kana; vẫn lệch → `reading_ok: false`, liệt kê trong báo cáo, **không** lặng lẽ bỏ qua.
6. Override `enrichment/audio/overrides.txt` (id → cách đọc / ký hiệu ngữ điệu ép).
7. Ghi file: chỉ mục có hash đổi; xoá file mồ côi (ID không còn trong data); chuyển mp3 mono, chuẩn hoá âm lượng, cắt khoảng lặng đầu/cuối.
8. `.gitignore`: thêm `!data/audio/**/*.mp3` (đặt **sau** dòng `*.mp3`).
9. `validate.py`: mọi `items[].file` tồn tại; mọi từ trong phạm vi đã sinh có mục manifest.

## Test

- pytest cho `audio_text.py` (～, ruby, [[ ]], nhiều cách viết, katakana), hash ổn định.
- `build-audio --dry-run` in số mục sẽ sinh/giữ/xoá, không gọi engine.

## Cách chạy

```bash
~/.local/share/voicevox-engine/app/run --host 127.0.0.1 --port 50021 &   # engine
cd pipeline
python -m jp_pipeline build-audio --dry-run          # đếm mục cần sinh / giữ / xoá
python -m jp_pipeline build-audio                    # Minna (mặc định), chỉ sinh mục đổi hash
python -m jp_pipeline build-audio --book n3          # N3 (Q5)
```

Tốc độ: ~0,6 s/mục trên CPU (bài 1: 86 mục / 52 s; cả Minna 3.158 mục ≈ 30 phút).

## Sai khác so với spec

- Manifest dùng `mode` (5 giá trị) thay cho `reading_ok`; `items` là mảng sắp theo id (không phải object) để gate `check:schema` so được.
- Mã hoá mp3 bằng `lameenc` (extra `audio` trong `pyproject.toml`), không ffmpeg; không hạ mẫu (VOICEVOX xuất 24 kHz).
- Dự án không có `validate.py` → kiểm "mọi mục trong phạm vi có file" chạy cuối `build-audio` (exit 1 nếu thiếu).
- Câu ví dụ đọc sai chữ → đọc **cả câu** theo kana (ngữ điệu câu có thể kém hơn) — nghe lại ở Q5; sửa bằng override nếu cần.
- Đổi engine / giọng / tốc độ / bitrate khi chạy một phần (`--lesson`, `--book minna|n3`) → báo lỗi, bắt chạy `--book all` để manifest không lẫn giọng.
- Test: `tests/test_audio.py` (9 test, gồm mã hoá mp3).
