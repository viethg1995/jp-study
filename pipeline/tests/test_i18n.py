"""Bản dịch nội dung (plan/da-ngon-ngu Q4): khóa, mã băm, lỗi dừng build, nguồn mặc định."""

import json

import pytest

from jp_pipeline import paths
from jp_pipeline.schemas import I18nFile, I18nText
from jp_pipeline.transform import i18n
from jp_pipeline.transform.i18n import Meta, Unit, build_part, digest, parse_lines

UNITS = [Unit("mn-01-001", "Tôi", "わたし"), Unit("mn-01-002", "Anh ～", "～さん"), Unit("rule/bỏ ます", "bỏ ます")]
STAMPED = {u.key: Meta(digest(u), "ai-draft") for u in UNITS}


def _build(text: str, units: list[Unit] = UNITS, meta: dict[str, Meta] = STAMPED) -> I18nFile:
    return build_part("en", "vocabulary", units, parse_lines(text, "x.txt"), meta)


def test_ok_sorted_and_reviewed() -> None:
    doc = _build("# by: user\nmn-01-002|Mr. ～\n# by: ai\nmn-01-001|I\n")
    assert [(i.key, i.text, i.reviewed, i.stale) for i in doc.items] == [
        ("mn-01-001", "I", False, False), ("mn-01-002", "Mr. ～", True, False)]


@pytest.mark.parametrize(("text", "message"), [
    ("mn-01-999|I", "khóa lạ"),
    ("mn-01-001|I\nmn-01-001|me", "trùng khóa"),
    ("mn-01-001|Tôi", "còn chữ tiếng Việt"),
    ("mn-01-002|Mr.", "phải giữ '～'"),
    ("mn-01-001", "cần dạng"),
    ("mn-01-001|", "cần dạng"),
    ("# by: bot\nmn-01-001|I", "phải là ai hoặc user"),
])
def test_bad_line_stops_build(text: str, message: str) -> None:
    with pytest.raises(ValueError, match=message):
        _build(text)


def test_missing_stamp_stops_build() -> None:
    with pytest.raises(ValueError, match="i18n-stamp"):
        _build("mn-01-001|I", meta={})


def test_source_changed_marks_stale_but_string_key_stops_build() -> None:
    changed = [Unit("mn-01-001", "Tôi, mình", "わたし"), Unit("rule/bỏ hẳn ます", "bỏ hẳn ます")]
    assert _build("mn-01-001|I", changed).items[0].stale
    with pytest.raises(ValueError, match="khóa lạ"):
        _build("rule/bỏ ます|drop ます", changed)


def test_unsure_is_left_out() -> None:
    assert _build("mn-01-001|-").items == []


def test_source_of_dictionary() -> None:
    glosses = ["to eat", "company; corporation", "this (indicating an item near the speaker)"]
    assert i18n.source_of("to eat", glosses) == "jmdict"
    assert i18n.source_of("company / corporation", glosses) == "jmdict"
    assert i18n.source_of("this", glosses) == "jmdict"
    assert i18n.source_of("to eat, to dine", glosses) == "ai-draft"


def test_kanji_defaults_prefer_course_words() -> None:
    kanji = [{"id": "k-大", "meanings_en": ["large", "big"], "examples": [
        {"word": "大人", "kana": "おとな", "vocab_id": "mn-01-001", "meaning_en": None},
        {"word": "大小", "kana": "だいしょう", "vocab_id": None, "meaning_en": "size; magnitude; volume; extent"},
        {"word": "大事", "kana": "だいじ", "vocab_id": "mn-09-999", "meaning_en": None}]}]
    vocab = {"mn-01-001": I18nText(key="mn-01-001", text="adult", source="jmdict", reviewed=True, stale=False)}
    got = i18n.kanji_defaults(kanji, vocab)
    assert {k: v.text for k, v in got.items()} == {
        "k-大": "large, big", "word/大人/おとな": "adult", "word/大小/だいしょう": "size, magnitude, volume"}


def test_file_rejects_duplicates_and_bad_schema() -> None:
    item = I18nText(key="a", text="x", source="user", reviewed=True, stale=False)
    with pytest.raises(ValueError, match="không trùng"):
        I18nFile(lang="en", part="shop", items=[item, item])
    with pytest.raises(ValueError):
        I18nText.model_validate({"key": "a", "text": "x", "source": "google", "reviewed": True, "stale": False})


def test_committed_translations_match_data() -> None:
    """data/i18n/ đã commit: đúng schema, không mục nào có bản gốc đã đổi."""
    for f in sorted(paths.OUT_I18N.glob("*/*.json")):
        doc = I18nFile.model_validate(json.loads(f.read_text(encoding="utf-8")))
        assert [i.key for i in doc.items if i.stale] == [], f.name


def test_shop_items_need_singular_and_plural() -> None:
    units = {"si-hon/count": Unit("si-hon/count", "quyển sách", "本", "món hàng")}
    lines = parse_lines("# by: ai\nsi-hon/count|book ; books\n", "x.txt")
    assert i18n.line_errors(units, lines) == []
    for bad in ("books", "book; books", "book ; ", "book ; books ; more"):
        lines = parse_lines(f"# by: ai\nsi-hon/count|{bad}\n", "x.txt")
        assert len(i18n.line_errors(units, lines)) == 1, bad
