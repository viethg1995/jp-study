import io
import math
import struct
import wave

import pytest

from jp_pipeline.schemas import AudioItem, AudioManifest, VocabEntry, VocabExample
from jp_pipeline.transform.audio_text import (
    checkable,
    clean,
    example_text,
    parse_overrides,
    same_reading,
    source_hash,
    word_text,
)


def _entry(id_: str, kana: str, kanji: str | None, examples: list[VocabExample] | None = None) -> VocabEntry:
    return VocabEntry.model_validate({
        "id": id_, "legacy_id": "x", "lesson": int(id_[3:5]), "kana": kana, "kanji": kanji,
        "display": "kanji" if kanji else "kana", "han_viet": None, "meaning_vi": "x",
        "senses": [{"text": "x", "context": None}], "pos": {"code": "N", "label": "Danh từ"},
        "kanji_refs": [], "same_word": [], "examples": examples or [],
        "provenance": {"kanji": None, "han_viet": None, "pos": "source", "meaning": "source"},
        "review": "auto",
    })


def _ex(id_: str, ruby: str) -> VocabExample:
    return VocabExample(id=id_, ruby=ruby, vi="x", max_lesson=1, source="ai-draft", review="auto")


def test_clean() -> None:
    assert clean("～さん") == "さん"
    assert clean("～が、～") == "が"
    assert clean("夫 /主人") == "夫、主人"
    assert clean("おじいさん／ おじいちゃん") == "おじいさん、おじいちゃん"
    assert clean("もう すこし") == "もう すこし"


def test_checkable() -> None:
    assert checkable("じゅぎょうは、くじからです。")
    assert not checkable("じゅぎょうは９じからです。")
    assert not checkable("ATM")


def test_word_text_modes() -> None:
    assert word_text(_entry("mn-07-011", "はし", "箸"), {}).mode == "text"
    t = word_text(_entry("mn-01-005", "～さん", None), {})
    assert (t.text, t.mode) == ("さん", "kana")
    t = word_text(_entry("mn-01-007", "～じん", "～人"), {})
    assert (t.text, t.kana, t.mode) == ("人", "じん", "text")
    assert word_text(_entry("mn-02-022", "CD", None), {}).mode == "kana"
    assert word_text(_entry("mn-45-011", "119ばん", "119番"), {}).mode == "text-unchecked"
    t = word_text(_entry("mn-05-035", "ついたち", "１日"), {"mn-05-035": "ついたち"})
    assert (t.text, t.mode) == ("ついたち", "override")


def test_example_text() -> None:
    t = example_text(_ex("mn-01-001-e1", "[[{私|わたし}]]は{学生|がくせい}です。"), {})
    assert (t.text, t.kana, t.mode) == ("私は学生です。", "わたしはがくせいです。", "text")
    t = example_text(_ex("mn-30-013-e1", "[[{授業|じゅぎょう}]]は９{時|じ}からです。"), {})
    assert t.mode == "text-unchecked"


def test_hash_changes_with_inputs() -> None:
    t = word_text(_entry("mn-07-011", "はし", "箸"), {})
    h = source_hash(t, "VOICEVOX 0.26.2", 30, 0.95, 48)
    assert h == source_hash(t, "VOICEVOX 0.26.2", 30, 0.95, 48)
    assert h != source_hash(t, "VOICEVOX 0.26.2", 14, 0.95, 48)
    assert h != source_hash(word_text(_entry("mn-07-011", "はし", "橋"), {}), "VOICEVOX 0.26.2", 30, 0.95, 48)


def test_same_reading() -> None:
    # センセエ (engine đọc 先生) ≡ センセイ (engine đọc せんせい)
    assert same_reading([("s", "e"), ("", "N"), ("s", "e"), ("", "e")], [("s", "e"), ("", "N"), ("s", "e"), ("", "i")])
    # ワタシワ ≡ わたしは ; ギンコオエ ≡ ぎんこうへ ; ゴハンオ ≡ ごはんを
    assert same_reading([("w", "a"), ("t", "a"), ("sh", "I"), ("w", "a")], [("w", "a"), ("t", "a"), ("sh", "i"), ("h", "a")])
    assert same_reading([("k", "o"), ("", "o"), ("", "e")], [("k", "o"), ("", "u"), ("h", "e")])
    assert same_reading([("", "o")], [("w", "o")])
    # 人 ヒト ≠ じん
    assert not same_reading([("h", "i"), ("t", "o")], [("j", "i"), ("", "N")])


def test_parse_overrides() -> None:
    assert parse_overrides("# chú thích\n\nmn-05-035|ついたち|１日\nmn-07-011|aq:ハ'シ\n") == {
        "mn-05-035": "ついたち", "mn-07-011": "aq:ハ'シ"}
    with pytest.raises(ValueError):
        parse_overrides("mn-05-035")
    with pytest.raises(ValueError):
        parse_overrides("a|x\na|y")


def test_manifest_sorted_unique() -> None:
    item = AudioItem(id="mn-01-001", file="vocab/mn-01-001.mp3", text="私", kana="わたし",
                     mode="text", hash="0" * 16, review="auto")
    base = {"engine": "VOICEVOX", "voice": "v", "speaker": 30, "speed": 0.95, "kbps": 48}
    AudioManifest(**base, items=[item])
    with pytest.raises(ValueError):
        AudioManifest(**base, items=[item, item])
    with pytest.raises(ValueError):
        AudioItem(id="k-日", file="x", text="x", kana="x", mode="text", hash="x", review="auto")


def test_wav_to_mp3() -> None:
    pytest.importorskip("lameenc")
    from jp_pipeline.enrich.tts import wav_to_mp3

    rate = 24000
    pcm = [0] * 4800 + [int(8000 * math.sin(i / 10)) for i in range(rate)] + [0] * 4800
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(struct.pack(f"<{len(pcm)}h", *pcm))
    mp3 = wav_to_mp3(buf.getvalue(), 48)
    assert mp3[:3] == b"ID3" or mp3[0] == 0xFF
    # 1 giây tiếng (đã cắt lặng 0,2s mỗi đầu) ở 48 kbps ≈ 6 KB
    assert 4000 < len(mp3) < 9000


def test_review_pick_and_reviewed() -> None:
    from jp_pipeline.transform.audio_text import ReviewRow, parse_reviewed, pick_review, review_html

    rows = [ReviewRow(f"mn-01-{i:03}", "Minna 1", "text", "x", "x", "x", f"vocab/mn-01-{i:03}.mp3", "h") for i in range(1, 41)]
    rows[0] = ReviewRow("mn-01-001", "Minna 1", "kana-fallback", "人", "じん", "người", "vocab/mn-01-001.mp3", "h")
    picked = pick_review(rows, set(), 0.05)
    assert rows[0] in picked and len(picked) == 1 + 2  # đáng ngờ + 5% của 39 ≈ 2
    assert pick_review(rows, set(), 0.05) == picked  # cố định theo seed
    assert rows[0] not in pick_review(rows, {"mn-01-001"}, 0.05)
    assert "mn-01-001 h" in review_html(picked, "file:///x")
    assert parse_reviewed("# c\nmn-01-001 abc  # ok\n") == {"mn-01-001": "abc"}
    with pytest.raises(ValueError):
        parse_reviewed("mn-01-001")


def test_force_accent() -> None:
    from jp_pipeline.enrich.tts import TtsError, force_accent

    phrases: list[dict[str, object]] = [{"moras": ["a", "b"]}, {"moras": ["c"]}]
    assert force_accent(phrases, 2)["accent"] == 2
    assert force_accent(phrases, 0) == {"moras": ["a", "b", "c"], "accent": 3, "pause_mora": None, "is_interrogative": False}
    for bad in (4, -1):
        with pytest.raises(TtsError):
            force_accent(phrases, bad)


def test_voice_accent_ok() -> None:
    from jp_pipeline.transform.audio_text import voice_accent_ok

    assert voice_accent_ok(3, 3, [0]) and voice_accent_ok(3, 3, [3])  # engine ghi 平板 và 尾高 giống nhau
    assert voice_accent_ok(1, 3, [1]) and not voice_accent_ok(1, 3, [0, 3])


def test_pair_text() -> None:
    from jp_pipeline.schemas import PitchPairMember
    from jp_pipeline.transform.audio_text import pair_text

    m = PitchPairMember(vocab_id="mn-07-011", word="箸", kana="はし", accent=1, meaning_vi="Đũa", audio_id="mn-07-011-p")
    assert (pair_text(m, "が").text, pair_text(m, "が").kana) == ("acc:1:箸が", "はしが")
    assert pair_text(m, None).text == "acc:1:箸"


def test_word_pair_sentences() -> None:
    """Câu cặp tự / tha: id <id cặp>-a / -b, bỏ [[ ]] và furigana; override theo id; cặp không có câu → rỗng."""
    from jp_pipeline.schemas import AUDIO_ID, WordPair
    from jp_pipeline.transform.audio_text import word_pair_texts

    def member(ruby: str | None) -> dict[str, object]:
        return {"word": "x", "kana": "x", "ruby": "x", "vocab_id": "mn-01-001", "also": [], "dict_form": None,
                "gloss_vi": "x", "example": {"ruby": ruby, "vi": "x"} if ruby else None}

    base = {"id": "wp-shimaru-shimeru", "level": "n4", "lesson": 29, "note_vi": None, "source": "user", "review": "user"}
    p = WordPair.model_validate({**base, "kind": "transitivity", "group": "verb-pair", "particle_contrast": True, "ending": "aru-eru",
                                 "a": member("ドアが[[{閉|し}まります]]。"), "b": member("ドアを[[{閉|し}めます]]。")})
    a, b = word_pair_texts(p, {"wp-shimaru-shimeru-b": "ドアを、閉めます。"})
    assert (a.id, a.text, a.kana, a.mode) == ("wp-shimaru-shimeru-a", "ドアが閉まります。", "ドアがしまります。", "text")
    assert (b.text, b.mode) == ("ドアを、閉めます。", "override")
    assert AUDIO_ID.match(a.id) and not AUDIO_ID.match("wp-shimaru-shimeru")
    q = WordPair.model_validate({**base, "kind": "antonym", "group": "noun", "particle_contrast": False, "ending": None,
                                 "a": member(None), "b": member(None)})
    assert word_pair_texts(q, {}) == []
