"""Đường dẫn chuẩn của dự án. Mọi module dùng các hằng số này, không hardcode path."""

from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

SOURCES = ROOT / "sources"
DATA = ROOT / "data"

SRC_VOCABULARY = SOURCES / "vocabulary"
SRC_GRAMMAR_MD = SOURCES / "grammar" / "md"
SRC_COUNTERS = SOURCES / "counters"
SRC_KANJI = SOURCES / "kanji"
SRC_AUDIO = SOURCES / "audio"
SRC_TRACKING = SOURCES / "tracking"
SRC_BOOKS = SOURCES / "books"
SRC_GRAMMAR_PDF = SOURCES / "grammar" / "pdf"

# Từ điển mở (tải về, gitignored) + index cache
SRC_DICT = SOURCES / "dictionaries"
DICT_JMDICT = SRC_DICT / "jmdict" / "JMdict_e.gz"
DICT_KANJIDIC = SRC_DICT / "kanjidic2" / "kanjidic2.xml.gz"
DICT_UNIHAN = SRC_DICT / "unihan" / "Unihan.zip"
DICT_JLPT = SRC_DICT / "jlpt"  # n1.csv … n5.csv — JLPT Waller (CC BY), kèm jmdict_seq (stephenmk/yomitan-jlpt-vocab)
DICT_KANJIVG = SRC_DICT / "kanjivg"  # kanjivg-YYYYMMDD-main.zip (CC BY-SA 3.0) — lấy bản mới nhất
DICT_UNIDIC = SRC_DICT / "unidic" / "unidic-lite-1.0.8.tar.gz"  # trọng âm, nguồn chính (BSD)
DICT_KANJIUM = SRC_DICT / "kanjium" / "accents.txt"  # trọng âm, đối chiếu (CC BY-SA 4.0)
DICT_INDEX = SRC_DICT / "_index"
JMDICT_ANTONYMS_INDEX = DICT_INDEX / "jmdict-antonyms-v1.json"
JMDICT_INDEX = DICT_INDEX / "jmdict-v3.json"  # v3: thêm JmEntry.common_reading (đổi cấu trúc → đổi tên để build lại cache)
DICT_TESSDATA = SRC_DICT / "tessdata"  # jpn.traineddata (tessdata_best) cho OCR
TESSERACT_DIR = Path(r"C:\Program Files\Tesseract-OCR")  # cài qua winget UB-Mannheim.TesseractOCR

# Lớp bổ sung dữ liệu (commit). _auto/ do script sinh (ghi đè được);
# file ngoài _auto/ do người/AI duyệt — script KHÔNG BAO GIỜ ghi đè.
ENRICH_VOCAB = ROOT / "pipeline" / "enrichment" / "vocabulary"
ENRICH_KANJI = ROOT / "pipeline" / "enrichment" / "kanji"
# ví dụ Kanji ghim (`字|từ|kana`) — thư mục con: mọi *.txt ở gốc ENRICH_KANJI bị đọc như file nghĩa
KANJI_PINNED_DIR = ENRICH_KANJI / "pinned"  # mọi *.txt, áp theo thứ tự tên
# Sửa bảng 214 bộ thủ trích từ PDF: 'số|trường|giá trị' (char, name_vi, meaning_vi, variants)
ENRICH_RADICAL_OVERRIDES = ENRICH_KANJI / "radicals" / "overrides.txt"
ENRICH_RADICAL_OVERRIDES_AI = ENRICH_KANJI / "radicals" / "overrides-ai.txt"  # đề xuất AI chưa duyệt, áp sau
ENRICH_CONJ = ROOT / "pipeline" / "enrichment" / "conjugation"  # forms.json: quy tắc chia thể
# counters.json (bảng trợ số từ), numbers.json (số đếm), sound-rules.json (biến âm), examples/*.txt (câu ví dụ)
ENRICH_COUNTERS = ROOT / "pipeline" / "enrichment" / "counters"
# exercises/lesson-LL.json: đề luyện dịch (người soạn/duyệt) → data/translation.json
ENRICH_TRANSLATION = ROOT / "pipeline" / "enrichment" / "translation"
ENRICH_TRANSLATION_EXERCISES = ENRICH_TRANSLATION / "exercises"  # câu đơn: lesson-LL.json
ENRICH_TRANSLATION_PASSAGES = ENRICH_TRANSLATION / "passages"  # đoạn văn: n5.json, n4.json, n3.json
# connectives.json (từ nối: nghĩa, cách nối, chức năng, thay thế được), examples/*.txt (câu ví dụ) → data/connectives.json
ENRICH_CONNECTIVES = ROOT / "pipeline" / "enrichment" / "connectives"
# Cặp từ (plan/cap-tu): counterpart.txt, antonym.txt, transitivity.txt → data/word-pairs.json
ENRICH_WORD_PAIRS = ROOT / "pipeline" / "enrichment" / "word-pairs"
# Game Cửa hàng 数え (plan/cua-hang-dem): món hàng (ID từ vựng + trợ số từ + mẫu 3D) + mẫu câu
ENRICH_SHOP = ROOT / "pipeline" / "enrichment" / "game" / "shop-items.json"
# Trọng âm (plan/trong-am): _auto/ do enrich-accent sinh; file ngoài _auto/ do người duyệt
ENRICH_ACCENT = ROOT / "pipeline" / "enrichment" / "accent"
ENRICH_ACCENT_AUTO = ENRICH_ACCENT / "_auto"
ENRICH_ACCENT_OVERRIDES = ENRICH_ACCENT / "overrides.txt"
ENRICH_AUDIO_ACCENT = ROOT / "pipeline" / "enrichment" / "audio" / "accent-auto.txt"  # accent-audio-check --write sinh
ENRICH_VOCAB_AUTO = ENRICH_VOCAB / "_auto"
ENRICH_VOCAB_DECISIONS = ENRICH_VOCAB / "_decisions"  # áp theo thứ tự tên file: 01-, 02-…

# Kết quả trích xuất trung gian (PDF → Markdown). Có bản quyền nên gitignored.
EXTRACTED = SOURCES / "_extracted"
SRC_ARCHIVES = SOURCES / "_archives"  # zip/rar gốc — chỉ lưu trữ (gitignored)
EXTRACTED_MANIFEST = EXTRACTED / "manifest.json"
ROUTING_SUMMARY = EXTRACTED / "routing.json"  # tóm tắt route theo từng PDF — AI đọc file này

# Ghi đè route thủ công: {"books/N5/Nhập môn.pdf": {"1-10": "script", "21": "ai"}}
PIPELINE_CONFIG = ROOT / "pipeline" / "config"
ROUTE_OVERRIDES = PIPELINE_CONFIG / "route_overrides.json"

OUT_VOCABULARY = DATA / "vocabulary"
OUT_VOCAB_N3 = OUT_VOCABULARY / "n3"  # từ vựng N3: lesson-LL.json
OUT_KANJI = DATA / "kanji"
OUT_GRAMMAR = DATA / "grammar"
OUT_COUNTERS = DATA / "counters.json"
OUT_CONJUGATION = DATA / "conjugation.json"
OUT_TRANSLATION = DATA / "translation.json"
OUT_CONNECTIVES = DATA / "connectives.json"
OUT_PITCH_PAIRS = DATA / "pitch-pairs.json"  # từ cùng kana khác trọng âm (plan/trong-am Q5)
OUT_WORD_PAIRS = DATA / "word-pairs.json"
OUT_SHOP = DATA / "game" / "shop.json"
# Audio TTS từ vựng (plan/audio-tu-vung): vocab/<id>.mp3 + manifest.json — commit (ngoại lệ *.mp3 trong .gitignore)
OUT_AUDIO = DATA / "audio"
OUT_AUDIO_VOCAB = OUT_AUDIO / "vocab"
OUT_AUDIO_MANIFEST = OUT_AUDIO / "manifest.json"
# Ép văn bản/ngữ điệu cho mục engine đọc sai: 'id|văn bản|ghi chú' (văn bản 'aq:...' = ký hiệu AquesTalk)
ENRICH_AUDIO_OVERRIDES = ROOT / "pipeline" / "enrichment" / "audio" / "overrides.txt"
# Đã nghe duyệt, đọc đúng: 'id hash' (hash của file đã nghe) → manifest review = "user"
ENRICH_AUDIO_REVIEWED = ROOT / "pipeline" / "enrichment" / "audio" / "reviewed.txt"
# Bản dịch nội dung (plan/da-ngon-ngu Q4): <lang>/<phần>/*.txt soạn tay, <lang>/_meta/<phần>.json do i18n-stamp sinh
ENRICH_I18N = ROOT / "pipeline" / "enrichment" / "i18n"
OUT_I18N = DATA / "i18n"  # <lang>/<phần>.json
DATA_SCHEMA = DATA / "_schema"  # JSON Schema xuất từ schemas.py — web dùng để kiểm tra đồng bộ
