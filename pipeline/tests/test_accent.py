import csv
import struct

import pytest

from jp_pipeline.dictionaries import unidic_features
from jp_pipeline.schemas import VocabEntry, pos_label
from jp_pipeline.transform.accent import (
    AccentItem,
    AccentOverride,
    accent_for,
    attach_pitch,
    build_pairs,
    norm_reading,
    parse_accent_overrides,
    parse_kanjium,
    parse_unidic,
    split_moras,
    to_pitch,
    worst,
)


def _entry(kana: str, kanji: str | None = None, pos: str = "N") -> VocabEntry:
    return VocabEntry.model_validate({
        "id": "mn-01-001", "legacy_id": "x", "lesson": 1, "kana": kana, "kanji": kanji,
        "display": "kanji" if kanji else "kana", "han_viet": None, "meaning_vi": "x",
        "senses": [{"text": "x", "context": None}], "pos": {"code": pos, "label": pos_label(pos)},
        "kanji_refs": [], "same_word": [], "examples": [],
        "provenance": {"kanji": None, "han_viet": None, "pos": "source", "meaning": "source"},
        "review": "auto",
    })


def _feature(orth: str, kana: str, accent: str, pos: str = "名詞", lemma: str = "", sub: str = "普通名詞",
             ctype: str = "*", cform: str = "*") -> str:
    a = ["*"] * 26
    a[0], a[1], a[4], a[5], a[7], a[8], a[17], a[23] = pos, sub, ctype, cform, lemma or orth, orth, kana, accent
    return ",".join(f'"{x}"' if "," in x else x for x in a)


VERB = {"pos": "動詞", "sub": "一般", "ctype": "五段", "cform": "終止形-一般"}
UNIDIC = parse_unidic(
    [
        _feature("箸", "ハシ", "1"), _feature("橋", "ハシ", "2"),
        _feature("はし", "ハシ", "1", lemma="箸"), _feature("はし", "ハシ", "2", lemma="橋"),
        _feature("韓国", "カンコク", "1", sub="固有名詞"),
        _feature("食べる", "タベル", "2", **VERB), _feature("切る", "キル", "1", **VERB),
        _feature("勉強", "ベンキョウ", "0"), _feature("結婚", "ケッコン", "0"), _feature("案内", "アンナイ", "3"),
        _feature("便利", "ベンリ", "1", pos="形状詞"),
        _feature("夫", "オット", "0"), _feature("主人", "シュジン", "1"),
        _feature("コーヒー", "コーヒー", "3"), _feature("卵", "タマゴ", "2,0"),
        _feature("人", "ヒト", "0"), _feature("早し", "ハヤシ", "1", pos="形容詞", ctype="文語形容詞-ク"),
        _feature("早く", "ハヤク", "2", pos="形容詞", ctype="形容詞", cform="連用形-一般"),
    ],
    lambda s: next(csv.reader([s]), []),
)
KANJIUM = parse_kanjium(["箸\tはし\t1", "橋\tはし\t2", "韓国\tかんこく\t0", "食べる\tたべる\t2",
                         "卵\tたまご\t0,2,1", "会社\tかいしゃ\t0", "コーヒー\t\t3"])


def _acc(e: VocabEntry, dict_form: tuple[str, str] | None = None):  # type: ignore[no-untyped-def]
    return accent_for(e, dict_form, UNIDIC, KANJIUM)


@pytest.mark.parametrize("kana,n", [("きょう", 2), ("がっこう", 4), ("コーヒー", 4), ("パーティー", 4), ("しんぶん", 4)])
def test_mora(kana: str, n: int) -> None:
    assert len(split_moras(kana)) == n


def test_norm_reading() -> None:
    assert norm_reading("コーヒー") == "こうひい"
    assert norm_reading("ケーキ") == "けいき"


def test_homophones_by_kanji() -> None:
    assert _acc(_entry("はし", "箸")).items[0].accents == [1]
    assert _acc(_entry("はし", "橋")).items[0].accents == [2]


def test_kana_homophones_not_guessed() -> None:
    i = _acc(_entry("はし")).items[0]
    assert (i.status, i.accents, i.candidates) == ("ambiguous", [], ["箸[1]", "橋[2]"])


def test_merge_sources() -> None:
    conflict = _acc(_entry("かんこく", "韓国")).items[0]
    assert (conflict.status, conflict.accents, conflict.kanjium) == ("conflict", [1], [0])
    assert _acc(_entry("たまご", "卵")).items[0].accents == [2, 0]  # kiểu chung, thứ tự UniDic
    assert _acc(_entry("かいしゃ", "会社")).items[0].status == "single"
    assert _acc(_entry("まぼろし", "幻")).items[0].status == "missing"


def test_masu_verb() -> None:
    a = _acc(_entry("たべます", "食べます", "V2"), ("食べる", "たべる"))
    assert a.dict_form is not None
    assert (a.items[0].accents, a.items[0].status, a.dict_form.accents) == ([3], "rule", [2])
    assert worst(a) == "agree"


def test_phrase_verb_stays_empty() -> None:
    a = _acc(_entry("きをつけます", "気をつけます", "V2"), ("気をつける", "きをつける"))
    assert a.items[0].accents == [] and worst(a) == "missing"


@pytest.mark.parametrize("noun,kana,n", [("勉強", "べんきょう", 0), ("案内", "あんない", 3)])
def test_suru(noun: str, kana: str, n: int) -> None:
    a = _acc(_entry(kana + "します", noun + "します", "V3"), (noun + "する", kana + "する"))
    assert a.dict_form is not None
    assert (a.dict_form.kana, a.dict_form.accents) == (kana + "する", [n])


def test_na_adjective_and_katakana() -> None:
    assert _acc(_entry("べんりな", "便利な", "An")).items[0].accents == [1]
    assert _acc(_entry("コーヒー")).items[0].status == "agree"


def test_two_words() -> None:
    a = _acc(_entry("おっと/しゅじん", "夫 /主人"))
    assert [(i.word, i.accents) for i in a.items] == [("夫", [0]), ("主人", [1])]


@pytest.mark.parametrize("kana,status", [("～さん", "affix"), ("CD", "skipped"), ("やっと～た", "skipped")])
def test_no_own_accent(kana: str, status: str) -> None:
    i = _acc(_entry(kana)).items[0]
    assert (i.status, i.accents) == (status, [])


def test_unidic_filters_forms() -> None:
    assert not any(k.startswith(("早し|", "早く|")) for k in UNIDIC)


def test_accent_out_of_range_fails() -> None:
    with pytest.raises(ValueError, match="ngoài"):
        AccentItem(word="花", kana="はな", accents=[3], status="single")


def test_bad_sources_fail() -> None:
    with pytest.raises(ValueError, match="dòng 1"):
        parse_kanjium(["花 はな 2"])
    with pytest.raises(ValueError, match="lạ"):
        unidic_features(struct.pack("<10I", 0, 101, *[0] * 8) + b"utf8".ljust(32, b"\0"))


def test_unidic_features() -> None:
    body = b"a,b\0c,d\0"
    dic = struct.pack("<10I", 0, 102, 0, 0, 0, 0, 2, 1, len(body), 0) + b"utf8".ljust(32, b"\0") + b"xxx" + body
    assert unidic_features(dic) == ["a,b", "c,d", ""]


# ---------------------------------------------------------------- override → Pitch (Q2)


def _ov(accents: list[int], by: str = "ai") -> AccentOverride:
    return AccentOverride(id="mn-01-001", accents=accents, by=by)  # type: ignore[arg-type]


def test_parse_overrides() -> None:
    got = parse_accent_overrides("# by: ai\na|0,3|ghi chú\n# by: user\nb|-\n")
    assert got["a"].accents == [0, 3] and got["a"].by == "ai"
    assert got["b"].accents == [] and got["b"].by == "user"


@pytest.mark.parametrize("text", ["a|x", "a", "a|0\na|1"])
def test_parse_overrides_fails(text: str) -> None:
    with pytest.raises(ValueError, match="accent/overrides dòng"):
        parse_accent_overrides(text)


def test_to_pitch_auto() -> None:
    p = to_pitch(_acc(_entry("はし", "箸")), None)
    assert p is not None
    assert (p.items[0].accents, p.items[0].source, p.review) == ([1], "unidic+kanjium", "auto")


def test_to_pitch_verb_override_goes_to_dict_form() -> None:
    auto = _acc(_entry("たべます", "食べます", "V2"), ("食べる", "たべる"))
    p = to_pitch(auto, _ov([2]))
    assert p is not None and p.dict_form is not None
    assert p.items[0].accents == [3] and p.items[0].source == "rule"
    assert p.dict_form.accents == [2] and p.review == "ai"


def test_to_pitch_homophone() -> None:
    auto = _acc(_entry("はし"))
    assert to_pitch(auto, None) is None  # đồng âm, chưa ai chọn → để trống
    p = to_pitch(auto, _ov([2]))
    assert p is not None and p.items[0].accents == [2] and p.items[0].also == []


def test_ai_cannot_invent_accent() -> None:
    auto = _acc(_entry("べんきょう", "勉強"))
    with pytest.raises(ValueError, match="chỉ user"):
        to_pitch(auto, _ov([4]))
    p = to_pitch(auto, _ov([4], "user"))
    assert p is not None and p.items[0].source == "user"
    with pytest.raises(ValueError, match="ngoài 0"):
        to_pitch(auto, _ov([5], "user"))
    assert to_pitch(auto, _ov([], "user")) is None


def test_attach_pitch_stale_and_unknown() -> None:
    e = _entry("はし", "箸")
    ok, errors, stale = attach_pitch([e], {e.id: _acc(e)}, {})
    assert ok[0].pitch is not None and errors == [] and stale == []
    old, errors, stale = attach_pitch([e], {e.id: _acc(_entry("はな", "花"))}, {"mn-99-999": _ov([0])})
    assert old[0].pitch is None and stale == [e.id] and len(errors) == 1


def test_build_pairs() -> None:
    def made(vid: str, kanji: str, accent: int, review: str = "auto", pos: str = "N") -> VocabEntry:
        item = {"word": kanji, "kana": "はし", "accents": [accent], "also": [], "source": "unidic+kanjium"}
        raw = _entry("はし", kanji, pos).model_dump() | {"id": vid, "pitch": {"items": [item], "review": review}}
        return VocabEntry.model_validate(raw)

    chop, bridge = made("mn-01-001", "箸", 1), made("mn-01-002", "橋", 2)
    (pair,) = build_pairs([chop, bridge])
    assert pair.particle == "が" and [m.audio_id for m in pair.members] == ["mn-01-001-p", "mn-01-002-p"]
    assert build_pairs([chop, made("mn-01-002", "橋", 1)]) == []  # cùng kiểu nhấn
    assert build_pairs([chop, made("mn-01-002", "橋", 2, review="ai")]) == []  # AI chọn, chưa ai duyệt
