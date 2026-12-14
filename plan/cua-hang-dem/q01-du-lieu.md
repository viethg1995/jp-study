# Q1: Dữ liệu món hàng + mẫu câu

Phần chung: [README.md](README.md).

## Việc làm

1. **File ghi tay** `pipeline/enrichment/game/shop-items.json` (user duyệt):
   ```json
   {
     "schema_version": 1,
     "items": [
       { "id": "si-ringo", "vocab": "mn-11-022", "counter": "c-tsu", "also": ["c-ko"], "model": "apple", "lesson": 11 },
       { "id": "si-enpitsu", "vocab": "mn-02-015", "counter": "c-hon", "also": [], "model": "pencil", "lesson": 40 }
     ],
     "templates": [
       { "id": "tp-kudasai", "mode": "sell", "ruby": "{item}を{count}ください。", "vi": "Cho tôi {count_vi} {item_vi}." },
       { "id": "tp-arimasuka", "mode": "stock", "ruby": "{item}は{question}ありますか。", "vi": "Có bao nhiêu {item_vi}?" }
     ]
   }
   ```
   - `id` món: `si-{slug}` cố định (là khóa lưu tiến độ, không sinh từ vị trí mảng).
   - `counter`: trợ số từ chính; `also`: trợ số từ cũng chấp nhận được (りんご: つ / 個). Chế độ "Chọn trợ số từ" coi mọi trợ số từ trong `counter` + `also` là đúng.
   - `lesson`: bài mở món (≥ bài của từ vựng và bài của trợ số từ; trợ số từ ngoài Minna → `null` = màn "Ngoài Minna").
   - `model`: khóa mẫu 3D (Q4 dựng), danh sách cố định trong schema (enum).
   - Bộ đầu ~25 món phủ 11 trợ số từ: つ (りんご, みかん, たまご), 個, 本 (えんぴつ, かさ, ボールペン, ビール), 枚 (きって, きっぷ, シャツ, しゃしん), 台 (くるま, じてんしゃ, テレビ), 杯 (コーヒー), 冊 (ほん, じしょ, ざっし, ノート), 匹 (いぬ, ねこ, さかな), 着 (うわぎ), 足 (くつ, くつした). Danh sách chốt khi user duyệt.
   - Mẫu câu: số chỗ trống cố định (`{item}`, `{count}`, `{question}`); câu đầy đủ ghép lúc build.
2. **Schema** `ShopFile` trong `schemas.py` + JSON Schema `data/_schema/shop.schema.json` + zod `web/src/lib/schemas.ts` (gate `check:schema`).
3. **`transform/shop.py`** (hàm thuần): đọc enrichment + `data/vocabulary/` + `data/counters.json`, ghi `data/game/shop.json`:
   - Mỗi món: `id`, `vocab`, `kanji`, `kana`, `meaning_vi` (lấy từ mục từ vựng, **không tự viết**), `counter`, `also`, `model`, `lesson`.
   - **Fail** (không lặng lẽ bỏ qua) khi: ID từ vựng không tồn tại, trợ số từ không tồn tại, thiếu cách đọc 1–10, `id` món trùng, mẫu câu sai chỗ trống.
4. Lệnh `python -m jp_pipeline build-shop` trong `cli.py` (I/O chỉ ở đây); path mới trong `paths.py`.

## Test

- `pytest`: món hợp lệ → đúng output; ID từ vựng / trợ số từ sai → lỗi; `id` trùng → lỗi.
- `cd web && npm run check:schema`.

## Cần user duyệt

- Danh sách món + trợ số từ chính / `also` (vd ビール: 本 hay 杯? → chính 本 (chai), `also` 杯 (ly)).
- Mẫu câu (ghi rõ `source` là mẫu ghép, không phải câu sách).

## Sai khác so với spec

Xong 2026-12-13 (dữ liệu **ai-draft, chờ user duyệt**):

- Bỏ trường `lesson` ghi tay. Output có `vocab_lesson` (bài của từ vựng); màn chơi (Q6) tính từ `vocab_lesson` + `lesson` của trợ số từ trong `counters.json` → không ghi trùng dữ liệu.
- Mẫu câu dùng trường `ja` (ruby + chỗ trống) thay `ruby`; câu Việt chỗ trống `{item}` (nghĩa món) và `{n}` (số, chỉ `sell`). Schema kiểm đủ chỗ trống theo chế độ; câu Nhật kiểm ruby sau khi bỏ chỗ trống.
- Output thêm `display` (kanji / kana như giáo trình) và `meaning_vi` = nghĩa đầu tiên (`senses[0].text`).
- Món phải là danh từ (`pos` N), không chứa `～`; mọi trợ số từ (chính + `also`) phải có đủ cách đọc 1–10.
- `build` đầy đủ cũng gọi `build-shop` sau `build-counters`.
- Bộ đầu: **39 món**, 10 trợ số từ (つ 4, 個 3, 本 6, 枚 6, 台 5, 杯 3, 冊 4, 匹 3, 着 3, 足 2); chưa có 人 (đếm khách, để Q6 nếu cần). 3 mẫu câu: `tp-kudasai` 「{item}を{count}ください。」, `tp-onegai` 「{item}を{count}お{願|ねが}いします。」, `tp-arimasuka` 「{item}は{question}ありますか。」.
- Test: `pipeline/tests/test_shop.py` (14 ca); `check:schema` có `shop.schema.json`.
- 2026-12-14 (Q7): schema `ShopMode` thêm `pay` (không chỗ trống), mẫu `tp-zenbu` 「{全部|ぜんぶ}でいくらですか。」 → 4 mẫu câu; `build-shop` bắt buộc đủ 3 chế độ sell / stock / pay.
