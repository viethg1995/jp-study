"""Cặp từ (plan/cap-tu Q1): đọc file, furigana, thể từ điển, mọi điều kiện làm build fail."""

from typing import Any

import pytest

from jp_pipeline.dictionaries import JmEntry
from jp_pipeline.schemas import ConjEntry, VocabEntry, WordPairFile
from jp_pipeline.transform.word_pairs import (
    build_word_pairs,
    check_transitivity,
    pair_ending,
    parse_word_pairs,
    suggest_pairs,
    swap_ending,
    to_ruby,
)


def _v(vid: str, kana: str, kanji: str | None, pos: str, lesson: int, trans: str | None = None, display: str = "kanji") -> VocabEntry:
    return VocabEntry.model_validate({
        "id": vid, "legacy_id": vid, "book": "n3" if vid.startswith("n3") else "minna", "lesson": lesson, "kana": kana,
        "kanji": kanji, "display": display if kanji else "kana", "han_viet": None, "meaning_vi": "x",
        "senses": [{"text": "x", "context": None}], "pos": {"code": pos, "label": "x"}, "kanji_refs": [], "same_word": [],
        "transitivity": trans, "provenance": {"kanji": None, "han_viet": None, "pos": "source", "meaning": "source"},
        "review": "user",
    })


def _c(vid: str, masu: str, te: str, plain: str, aliases: list[str] | None = None, plain_ruby: str | None = None) -> ConjEntry:
    forms: list[dict[str, Any]] = [
        {"form": f, "kana": k, "ruby": r, "rule": "", "irregular": False}
        for f, k, r in (("masu", masu, masu), ("te", te, te), ("dict", plain, plain_ruby or plain))
    ]
    return ConjEntry.model_validate({
        "vocab_id": vid, "book": "n3" if vid.startswith("n3") else "minna", "lesson": 1, "kind": "V1", "kana": masu,
        "ruby": masu, "meaning_vi": "x", "han_viet": None, "aliases": aliases or [], "forms": forms,
    })


VOCAB = [
    _v("mn-29-002", "しまります", "閉まります", "V1", 29),
    _v("mn-14-004", "しめます", "閉めます", "V2", 14),
    _v("mn-05-002", "きます", "来ます", "V3", 5),
    _v("mn-05-001", "いきます", "行きます", "V1", 5),
    _v("mn-09-033", "おっと/しゅじん", "夫 /主人", "N", 9),
    _v("mn-09-035", "つま/かない", "妻/家内", "N", 9),
    _v("mn-48-001", "おろします", "降ろします,下ろします", "V1", 48),
    _v("mn-08-011", "おおきい", "大きい", "Ai", 8),
    _v("mn-08-012", "ちいさい", "小さい", "Ai", 8),
    _v("mn-20-001", "おおきい", "大きい", "Ai", 20),
    _v("n3-170", "さがる", "下がる", "V1", 4, "自"),
    _v("n3-171", "さげる", "下げる", "V2", 4, "他"),
    _v("mn-43-004", "さがります", "下がります", "V1", 43),
]
CONJ = [
    _c("mn-29-002", "しまります", "しまって", "しまる"),
    _c("mn-14-004", "しめます", "しめて", "しめる"),
    _c("mn-05-002", "きます", "きて", "くる", plain_ruby="{来|く}る"),
    _c("mn-05-001", "いきます", "いって", "いく"),
    _c("mn-48-001", "おろします", "おろして", "おろす"),
    _c("n3-170", "さがります", "さがって", "さがる"),
    _c("n3-171", "さげます", "さげて", "さげる"),
    _c("mn-43-004", "さがります", "さがって", "さがる"),
]
DOOR = "wp-shimaru-shimeru|verb-pair|mn-29-002|cửa đóng|mn-14-004|đóng cửa|"
DOOR_A = "a: ドアが[[{閉|し}まります]]。|Cửa đóng."
DOOR_B = "b: ドアを[[{閉|し}めて]]ください。|Hãy đóng cửa."


def _build(kind: str, *lines: str, by: str = "ai") -> tuple[WordPairFile, list[str]]:
    doc, rep = build_word_pairs(parse_word_pairs(kind, "\n".join([f"# by: {by}", *lines])), VOCAB, CONJ)  # type: ignore[arg-type]
    return doc, rep.errors


def test_ruby_and_dict_form() -> None:
    assert to_ruby("閉まります", "しまります") == "{閉|し}まります"
    assert to_ruby("お父さん", "おとうさん") == "お{父|とう}さん"
    assert to_ruby("夫", "おっと") == "{夫|おっと}"
    assert to_ruby("つけます", "つけます") == "つけます"
    assert swap_ending("閉まります", "しまります", "しまる") == "閉まる"
    assert swap_ending("来ます", "きます", "くる") is None


def test_transitivity_ok() -> None:
    doc, errors = _build("transitivity", DOOR, DOOR_A, DOOR_B)
    assert errors == []
    [p] = doc.pairs
    assert (p.level, p.lesson, p.particle_contrast, p.source, p.review) == ("n4", 29, True, "ai-draft", "auto")
    assert p.a.ruby == "{閉|し}まります" and p.a.dict_form and p.a.dict_form.ruby == "{閉|し}まる"
    assert p.b.example and p.b.example.vi == "Hãy đóng cửa."


def test_member_forms_also_and_order() -> None:
    doc, errors = _build(
        "antonym",
        "wp-iku-kuru|action|mn-05-001|đi|mn-05-002|đến|",
        "wp-ookii-chiisai|adjective|mn-08-011+mn-20-001|to|mn-08-012|nhỏ|",
        by="user",
    )
    assert errors == []
    assert [p.id for p in doc.pairs] == ["wp-ookii-chiisai", "wp-iku-kuru"]  # theo thứ tự nhóm
    assert doc.pairs[0].a.also == ["mn-20-001"] and doc.pairs[0].review == "user"
    kuru = doc.pairs[1].b.dict_form
    assert kuru and kuru.ruby == "{来|く}る"


def test_n3_dictionary_entry_shown_as_masu() -> None:
    doc, errors = _build(
        "transitivity", "wp-sagaru-sageru|verb-pair|n3-170+mn-43-004|giảm|n3-171|hạ|",
        "a: {熱|ねつ}が[[{下|さ}がります]]。|x", "b: {熱|ねつ}を[[{下|さ}げます]]。|x",
    )
    assert errors == []
    [p] = doc.pairs
    assert (p.level, p.lesson) == ("n3", 4)
    assert p.a.word == "下がります" and p.a.dict_form and p.a.dict_form.word == "下がる"


def test_combined_entry_needs_word() -> None:
    ok = "wp-otto-tsuma|family-own|mn-09-033=夫/おっと|chồng|mn-09-035=妻/つま|vợ|"
    doc, errors = _build("counterpart", ok)
    assert errors == [] and doc.pairs[0].a.ruby == "{夫|おっと}" and doc.pairs[0].a.dict_form is None
    assert "gộp nhiều từ" in _build("counterpart", ok.replace("=夫/おっと", ""))[1][0]
    assert "không có trong mục" in _build("counterpart", ok.replace("夫/おっと", "夫/しゅじん"))[1][0]


@pytest.mark.parametrize(("kind", "lines", "message"), [
    ("antonym", ["wp-a-b|adjective|mn-99-001|x|mn-08-012|y|"], "không có trong từ vựng"),
    ("antonym", ["wp-a-b|adjective|mn-08-011+mn-99-001|x|mn-08-012|y|"], "không có trong từ vựng"),
    ("antonym", ["wp-a-b|adjective|mn-08-011+mn-08-012|x|mn-08-012|y|"], "không cùng từ"),
    ("antonym", ["wp-a-b|adjective|mn-08-011|x|mn-08-011|y|"], "cùng một mục"),
    ("antonym", ["wp-a-b|adjective|mn-08-011|x|mn-20-001|y|"], "cùng một từ"),
    ("antonym", ["wp_A|adjective|mn-08-011|x|mn-08-012|y|"], "wp-{slug}"),
    ("antonym", ["wp-a-b|adjective|mn-08-011||mn-08-012|y|"], "gloss_vi"),
    ("antonym", ["wp-a-b|pronoun|mn-08-011|x|mn-08-012|y|"], "không thuộc loại"),
    ("antonym", ["wp-a-b|adjective|mn-08-011|x|mn-08-012|y|"] * 2, "id trùng"),
    ("antonym", ["wp-a-b|adjective|mn-08-011|x|mn-08-012|y|", "wp-b-a|adjective|mn-08-012|y|mn-20-001|x|"], "trùng hai từ"),
    ("antonym", ["wp-a-b|adjective|mn-08-011|x|mn-08-012|y|", "a: [[{大|おお}きい]]。|x"], "chỉ cặp tự / tha"),
    ("transitivity", [DOOR, DOOR_A], "đủ câu ví dụ"),
    ("transitivity", [DOOR, DOOR_A, DOOR_B.replace("{閉|し}めて", "{開|あ}けて")], "không phải thể nào"),
    ("transitivity", [DOOR, DOOR_A, DOOR_B.replace("ドアを", "ドアは")], "phải có ghi chú"),
    ("transitivity", [DOOR, DOOR_A, DOOR_B.replace("{閉|し}", "閉")], "furigana"),
    ("transitivity", ["wp-a-b|verb-pair|mn-08-011|x|mn-08-012|y|", "a: [[{大|おお}きい]]。|x", "b: [[{小|ちい}さい]]。|x"], "không phải động từ"),
    ("transitivity", ["wp-a-b|verb-pair|n3-171|x|n3-170|y|", "a: [[{下|さ}げる]]。|x", "b: [[{下|さ}がる]]。|x"], "không phải (自)"),
])
def test_build_errors(kind: str, lines: list[str], message: str) -> None:
    _, errors = _build(kind, *lines)
    assert errors and message in errors[0], errors


def test_motion_verb_with_note_has_no_contrast() -> None:
    doc, errors = _build("transitivity", DOOR + "Đi với を.", DOOR_A.replace("ドアが", "ドアを"), DOOR_B)
    assert errors == [] and doc.pairs[0].particle_contrast is False


@pytest.mark.parametrize("text", [
    DOOR,  # thiếu # by:
    "# by: bot\n" + DOOR,
    "# by: ai\nwp-a-b|adjective|mn-08-011|x|mn-08-012|y",  # 6 cột
    "# by: ai\nwp-a-b|adjective|mn-08-011=大きい|x|mn-08-012|y|",  # thiếu kana
    "# by: ai\n" + DOOR_A,  # câu không có cặp phía trên
    f"# by: ai\n{DOOR}\n{DOOR_A}\n{DOOR_A}",
])
def test_parse_errors(text: str) -> None:
    with pytest.raises(ValueError):
        parse_word_pairs("transitivity", text)


def _jm(kanji: str, tag: str) -> list[JmEntry]:
    return [JmEntry(seq=1, kanji=[kanji], common=True, uk=False, pos=["Godan verb", tag], gloss=[])]


def test_check_and_suggest_from_jmdict() -> None:
    jm = {"しまる": _jm("閉まる", "intransitive verb"), "しめる": _jm("閉める", "transitive verb"),
          "さがる": _jm("下がる", "intransitive verb"), "さげる": _jm("下げる", "transitive verb")}
    doc, _ = _build("transitivity", DOOR, DOOR_A, DOOR_B)
    assert check_transitivity(doc, jm) == []
    assert check_transitivity(doc, {**jm, "しまる": jm["しめる"]}) == ["wp-shimaru-shimeru: 閉まる — JMdict ghi không có, cặp ghi 自"]
    ants, trans = suggest_pairs(doc, VOCAB, CONJ, jm, {"大きい": ["小さい", "細かい"], "小さい": ["大きい"]})
    assert ants == ["大きい (mn-08-011) – 小さい (mn-08-012)"]  # 細かい không có trong từ vựng; không lặp hai chiều
    assert trans == ["下がる (n3-170) – 下げる (n3-171)"]  # cặp đã có không gợi ý lại


@pytest.mark.parametrize(("a", "b", "want"), [
    ("しまる", "しめる", "aru-eru"), ("かわる", "かえる", "aru-eru"), ("あく", "あける", "u-eru"), ("たつ", "たてる", "u-eru"),
    ("やける", "やく", "eru-u"), ("われる", "わる", "eru-u"), ("なおる", "なおす", "su"), ("きえる", "けす", "su"),
    ("はいる", "いれる", "other"), ("つかまる", "つかまえる", "other"), ("うまれる", "うむ", "other"), ("にえる", "にる", "other"),
])
def test_pair_ending(a: str, b: str, want: str) -> None:
    assert pair_ending(a, b) == want


def test_ending_only_for_transitivity() -> None:
    doc, _ = _build("transitivity", DOOR, DOOR_A, DOOR_B)
    assert doc.pairs[0].ending == "aru-eru"
    doc, errors = _build("antonym", "wp-ookii-chiisai|adjective|mn-08-011|to|mn-08-012|nhỏ|")
    assert errors == [] and doc.pairs[0].ending is None
