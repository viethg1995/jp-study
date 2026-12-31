# CLAUDE.md — JP Learning Site

Website tĩnh học tiếng Nhật (từ vựng, Kanji, ngữ pháp, trợ số từ) cho người Việt, theo giáo trình **みんなの日本語** N5–N4 (50 bài).
Trang học là **HTML tĩnh** trên GitHub Pages + Cloudflare Pages, không VPS. Dữ liệu người dùng (tài khoản, tiến độ, xếp hạng) qua **`api/`** (Cloudflare Worker + D1), độc lập với `web/`; **trang học không được phụ thuộc `api/`** — BE lỗi thì vẫn học được.
Trạng thái từng hạng mục: [plan/STATUS.md](plan/STATUS.md) — cập nhật khi hoàn thành.

## Kiến trúc: luồng dữ liệu một chiều

```
sources/ ──▶ pipeline/ (Python) ──▶ data/ ──▶ web/ (Astro) ──▶ HTML tĩnh ──▶ GitHub Pages
```

- Mỗi tầng **chỉ đọc output của tầng ngay trước nó**. `web/` không bao giờ đọc `sources/`.
- `sources/` là dữ liệu thô, **không sửa tay**. Muốn sửa dữ liệu thì sửa trong pipeline (rule, mapping, file override), không sửa thẳng `data/`.
- `data/` là output của pipeline, **được commit lên git**. GitHub Actions **chỉ build `web/`** và không chạy pipeline, vì PDF và audio có bản quyền không có trên GitHub.

| Thư mục | Vai trò |
|---|---|
| `sources/` | Dữ liệu thô: `vocabulary/`, `grammar/`, `counters/`, `kanji/`, `tracking/`; gitignored: `books/`, `audio/`, `dictionaries/`, `_archives/`, `_extracted/` (sinh bởi pipeline) |
| `pipeline/jp_pipeline/` | `paths.py` (mọi hằng số đường dẫn), `schemas.py` (hợp đồng `data/`), `extract/`, `transform/`, `enrich/`, `validate.py`, `cli.py` |
| `pipeline/enrichment/` | Lớp bổ sung/duyệt dữ liệu (commit) |
| `data/` | Output chuẩn hóa: `_schema/`, `vocabulary/`, `kanji/`, `grammar/`, `counters.json`, `connectives.json` (từ nối), `pitch-pairs.json` (từ cùng kana khác trọng âm), `word-pairs.json` (cặp từ: đối ứng, trái nghĩa, tự / tha động từ) |
| `web/` | Astro + TypeScript + Preact island + Tailwind |
| `worker/` | Cloudflare Worker chấm bài luyện dịch (giữ API key AI, server OpenAI-compatible là nhà chính, fallback Gemini → Workers AI → Claude); đọc `data/translation.json` — xem `worker/README.md` |
| `api/` | BE tài khoản, tiến độ học (Cloudflare Worker `lu-jp-api` + D1), deploy riêng; hợp đồng với web ở `src/contract.ts` — xem `api/README.md`, kế hoạch `plan/tai-khoan/` |
| `plan/` | Kế hoạch, thiết kế, trạng thái |

Môi trường: Windows 11, Python 3.12 (venv `pipeline/.venv`, Pydantic v2, PyMuPDF), Node 22.

## ⛔ Sửa file phải được user duyệt (BẮT BUỘC)

- **Chỉ sửa file khi tin nhắn gần nhất của user có `APPLY` (viết hoa) hoặc `đồng ý`.** "không/chưa đồng ý" không tính.
- Mọi trường hợp khác: **không sửa**. Trình bày thay đổi dự định (file nào, sửa gì, vì sao) rồi hỏi xác nhận, ưu tiên `AskUserQuestion` có lựa chọn `APPLY`.
- "Sửa file" gồm: Edit/Write/NotebookEdit và lệnh shell ghi/xóa file (redirect `>`, `sed -i`, `rm`/`mv`/`cp`, `Set-Content`/`Out-File`, `git add/commit/checkout/reset…`, `npm install`, `jp_pipeline build`/`apply-*`/`extract-*`…). Đọc, tìm kiếm, chạy test/`npm run build`, `jp_pipeline status/show/check*` không cần duyệt.
- Duyệt chỉ có hiệu lực **trong lượt đó**; tin nhắn kế tiếp không có từ khóa → hết hiệu lực, phải hỏi lại.
- Hook `approval-gate.mjs` chặn cứng (exit 2) mọi lần tự ý sửa. Bị chặn → dừng và hỏi user, **không tìm cách lách**.
- Ngoài phạm vi: file ngoài thư mục dự án (scratchpad tạm, memory của Claude).

## ⛔ Không commit trực tiếp vào `main` (BẮT BUỘC)

- **Nghiêm cấm mọi hành vi đưa commit thẳng vào `main`**: `git commit` khi đang ở `main`, `git merge` / `cherry-pick` / `rebase` vào `main` trên máy, `git push origin main` (kể cả `<nhánh>:main`, `--force`).
- Cách duy nhất đưa thay đổi vào `main`: commit ở nhánh riêng (`feat/…`, `fix/…`) → push nhánh → tạo PR → merge PR trên GitHub. Push `main` là deploy ngay lên trang công khai.
- Trước mỗi lần commit: chạy `git branch --show-current`. Đang ở `main` → **dừng, hỏi user tên nhánh**, không tự đặt nhánh mới và không commit tạm vào `main`.
- `APPLY` / `đồng ý` không cho phép bỏ qua luật này. Push, tạo PR, merge PR chỉ làm khi user yêu cầu.
- `main` trên máy chỉ cập nhật bằng `git pull --ff-only`.
- Git hook `check-main.mjs` chặn cứng commit, merge tạo commit và push vào `main`. Bị chặn → chuyển sang nhánh riêng, **không dùng `--no-verify`**. Merge fast-forward và cherry-pick trên máy không kích hoạt các hook này, chỉ bị chặn ở bước push.

## ⛔ Truy cập `sources/` (BẮT BUỘC)

`sources/` chứa ~1.500 trang PDF + ~280MB audio. **Mọi truy cập phải đi qua pipeline.** Nghiêm cấm:

- Đọc trực tiếp PDF, audio, video, zip trong `sources/` (Read, Grep, hay script tự viết như `python -c "fitz.open(...)"`).
- Xem ảnh trong `sources/` **ngoài** `ai_queue/`; AI chỉ đọc ảnh **sau khi user duyệt ước tính token**, tối đa 10 trang/lượt.
- Đọc nguyên file `content.md` > 40KB, hoặc `cat` / `Get-Content` cả file đó — dùng `show "<tên>" --page N`.
- Liệt kê đệ quy toàn bộ `sources/` — dùng `python -m jp_pipeline status`.

Ngoại lệ: dữ liệu lõi nhỏ (`sources/vocabulary/*.json`, `sources/grammar/md/*.md`) đọc trực tiếp được, chỉ đọc file cần dùng.
Quy trình chi tiết: `.claude/rules/pdf-extract.md`.

## Luật cốt lõi

1. **Học không cần backend.** Mọi tính năng học chạy client-side hoặc sinh lúc build, không đăng nhập vẫn dùng đủ. Chỉ dữ liệu người dùng đi qua `api/`; việc khác cần server → nói rõ và đề xuất dịch vụ free (vd Cloudflare Workers).
2. **ID cố định, ghi cứng trong data**, không bao giờ sinh từ vị trí mảng. Từ vựng Minna `mn-01-003`, N3 `n3-001` (số thứ tự sách), Kanji `k-日`, Ngữ pháp `g-01-2`, Trợ số từ `c-{slug}`, Từ nối `cn-{slug}` (ví dụ `cn-{slug}-eNN`), Cặp từ `wp-{slug}`, Luyện dịch câu đơn `t-01-01` / đoạn văn `p-n5-001`. ID là khóa `localStorage` (tiến độ SRS) — đổi ID phải kèm migration.
3. **Schema là hợp đồng.** `pipeline/jp_pipeline/schemas.py` là nguồn chuẩn; zod ở `web/src/lib/schemas.ts` phải đồng bộ (gate `check:schema`). Pipeline phải **fail** khi dữ liệu không qua validate, không lặng lẽ bỏ qua.
4. **Bản quyền.** Không commit `sources/books/`, `sources/audio/`, `*.pdf`, `*.mp3`, `*.m4a`, `*.mp4` (phải có trong `.gitignore`). Bản public chỉ dùng dữ liệu tự tổng hợp, KANJIDIC2/KanjiVG (credit CC BY-SA), audio TTS.
5. **Không bịa dữ liệu tiếng Nhật.** Không tự điền nghĩa, cách đọc, âm Hán-Việt, ví dụ khi không có nguồn. Dữ liệu AI sinh phải đánh dấu `"source": "ai-draft"`; không chắc → `null`, không đoán.
6. **Liên kết hai chiều** (Từ vựng ↔ Kanji ↔ Bài ↔ Ngữ pháp) tính trong pipeline, ghi vào `data/`. Web chỉ đọc, không tính lúc runtime.
7. **localStorage:** chỉ truy cập qua `web/src/lib/storage.ts`; key có prefix `jp:` và phải đăng ký trong bảng ở `.claude/rules/web.md` (gate `check:storage`).

## Rule theo lĩnh vực

Các file dưới tự nạp khi đụng file khớp `paths:`. Nếu task chạm lĩnh vực đó mà chưa nạp → **đọc file rule trước khi làm**.

| Khi làm việc với | Đọc |
|---|---|
| Trích PDF, route, ai_queue | `.claude/rules/pdf-extract.md` |
| Kanji/Hán-Việt/từ loại/trọng âm từ vựng, file `_decisions/`, cặp từ (`enrichment/word-pairs/`, `build-word-pairs`) | `.claude/rules/vocab-enrichment.md` |
| Câu ví dụ, cú pháp ruby `{漢字\|かな}` | `.claude/rules/vocab-examples.md` |
| `data/kanji/`, bộ thủ | `.claude/rules/kanji.md` |
| Dữ liệu N3 (zip, parser theo bố cục, `data/vocabulary/n3/`) | `.claude/rules/n3.md` |
| `web/` (Astro, zod, localStorage) | `.claude/rules/web.md` |
| `api/` (Worker, D1, hợp đồng FE – BE) | `api/README.md` |

## Gate (kiểm tra cứng — phải pass)

| Gate | Chặn gì | Chạy |
|---|---|---|
| Hook `guard-sources.mjs` + `deny` trong `.claude/settings.json` | Đọc trực tiếp `sources/` trái luật | tự động; kiểm thử: `node .claude/hooks/test-guard.mjs` |
| Hook `approval-gate.mjs` (UserPromptSubmit + PreToolUse + PostToolUse AskUserQuestion) | Sửa file khi user chưa chat `APPLY` / `đồng ý` | tự động; kiểm thử: `node .claude/hooks/test-approval-gate.mjs` |
| Git hook `.githooks/` (pre-commit + pre-push) + workflow `guard-copyright.yml` (mọi nhánh) | Commit/push file trong `sources/` ngoài dữ liệu lõi, `*.pdf`/`*.mp4`/`*.zip`…, mp3 ngoài `data/audio/`, file > 10MB, `.gitignore` mất khối chặn bản quyền | kích hoạt: `git config core.hooksPath .githooks` (tự chạy khi `npm install` trong `web/`); kiểm thử: `node --test .githooks/test-check-copyright.mjs` |
| Git hook `.githooks/check-main.mjs` (pre-commit, pre-merge-commit, pre-push) | Commit / merge / push thẳng vào `main` | kích hoạt như trên; kiểm thử: `node --test .githooks/test-check-main.mjs` |
| Validate Pydantic trong `build` | Dữ liệu sai schema → không ghi `data/`, exit 1 | `python -m jp_pipeline build` |
| `check-examples` | Lỗi **E** câu ví dụ (phải về 0) | `python -m jp_pipeline check-examples --lesson N` |
| `pytest` | Hồi quy pipeline | `cd pipeline && pytest` |
| `check:schema` | zod (`web/src/lib/schemas.ts`) lệch JSON Schema Pydantic (`data/_schema/`): trường, kiểu, nullable, enum, const | `cd web && npm run check:schema` |
| `check:storage` | Dùng `localStorage` ngoài `lib/storage.ts`, key thiếu `jp:`, key chưa đăng ký | `cd web && npm run check:storage` |
| `check:seo` | HTML đã build: title quá ngắn / trùng, thiếu description hoặc canonical, số `<h1>` khác 1, sitemap lệch trang index được, breadcrumb trỏ tới trang không có | `cd web && npm run check:seo` (cần build trước; tự chạy cuối `npm run build`) |
| `test` (web) | Hồi quy hàm thuần `web/src/lib/` (quiz: đáp án nhiễu không trùng đáp án đúng…) | `cd web && npm run test` |
| `test:e2e` (web) | Hành vi trang trên trình duyệt (quiz: chấm, tổng kết, bộ lọc URL, mobile 375px, lỗi JS) | `cd web && npm run build && npm run test:e2e` |
| `check` + `test` (api) | Lỗi kiểu BE, hợp đồng FE – BE lệch giữa `api/` và `web/`, hồi quy API trên D1 cục bộ | `cd api && npm run check && npm test` (CI: `api.yml`) |
| `astro check` + build | Lỗi type/zod/build web — phải pass trước khi push (đã gồm 2 gate trên) | `cd web && npm run build` |

## Coding conventions

- **Python:** type hints đầy đủ; truyền model Pydantic, không truyền `dict` thô. Mỗi bước là hàm thuần; I/O file chỉ ở `cli.py`. Không hardcode path ngoài `paths.py`. File luôn `encoding="utf-8"`; JSON `ensure_ascii=False, indent=2`, key ổn định. Đọc file không tin cậy bằng `python -I -X utf8`. Đổi logic chấm điểm PDF → tăng `SCORER_VERSION`.
- **Chung:** nội dung hiển thị và tài liệu viết **tiếng Việt**; tên biến, hàm, file viết tiếng Anh. Tên file data `kebab-case`, số bài pad 2 chữ số (`lesson-01.json`).

## Tiết kiệm token

- Ưu tiên `Grep` (có `head_limit`) và `Read` có `offset/limit` thay vì đọc cả file.
- Lọc output dài của shell (`| tail`, `| grep -v`), không in log progress.
- Không đọc lại file vừa ghi/sửa; không mở `score.json` lớn — dùng `status`.

## Lệnh chính

```bash
cd pipeline && .venv\Scripts\activate
python -m jp_pipeline build      # sources + enrichment → data/
python -m jp_pipeline check      # kiểm tra sources/ đủ chưa
python -m jp_pipeline status     # bảng tóm tắt route PDF + ước tính token AI
```

Lệnh chuyên biệt (score/extract/show/export-queue, enrich-vocab, apply-*, examples-*) nằm trong file rule tương ứng.
