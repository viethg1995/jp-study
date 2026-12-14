"""Game Cửa hàng 数え: món hàng lấy chữ/nghĩa từ từ vựng, kiểm trợ số từ, mẫu câu, id."""

import json
from typing import Any

import pytest

from jp_pipeline import paths
from jp_pipeline.schemas import CounterFile, VocabEntry, VocabLesson
from jp_pipeline.transform.shop import build_shop


def _vocab() -> list[VocabEntry]:
    entries: list[VocabEntry] = []
    for n in (2, 11):
        raw = json.loads((paths.OUT_VOCABULARY / f"lesson-{n:02d}.json").read_text(encoding="utf-8"))
        entries.extend(VocabLesson.model_validate(raw).entries)
    return entries


def _counters() -> list[Any]:
    return list(CounterFile.model_validate(json.loads(paths.OUT_COUNTERS.read_text(encoding="utf-8"))).counters)


def _item(**kw: Any) -> dict[str, Any]:
    base = {"id": "si-ringo", "vocab": "mn-11-022", "counter": "c-tsu", "also": ["c-ko"], "model": "apple",
            "source": "ai-draft", "review": "auto"}
    return {**base, **kw}


TEMPLATES = [
    {"id": "tp-kudasai", "mode": "sell", "ja": "{item}を{count}ください。", "vi": "Cho tôi {n} {item}.",
     "source": "ai-draft", "review": "auto"},
    {"id": "tp-arimasuka", "mode": "stock", "ja": "{item}は{question}ありますか。", "vi": "Có bao nhiêu {item}?",
     "source": "ai-draft", "review": "auto"},
    {"id": "tp-zenbu", "mode": "pay", "ja": "{全部|ぜんぶ}でいくらですか。", "vi": "Tất cả bao nhiêu tiền?",
     "source": "ai-draft", "review": "auto"},
]


def _spec(items: list[dict[str, Any]], templates: list[dict[str, Any]] | None = None) -> dict[str, Any]:
    return {"schema_version": 1, "items": items, "templates": TEMPLATES if templates is None else templates}


def test_item_from_vocab() -> None:
    doc = build_shop(_spec([_item(), _item(id="si-enpitsu", vocab="mn-02-015", counter="c-hon", also=[], model="pencil")]),
                     _vocab(), _counters())
    assert [i.id for i in doc.items] == ["si-enpitsu", "si-ringo"]
    ringo = doc.items[1]
    assert (ringo.kana, ringo.kanji, ringo.meaning_vi, ringo.vocab_lesson) == ("りんご", "林檎", "táo", 11)
    assert [t.id for t in doc.templates] == ["tp-arimasuka", "tp-kudasai", "tp-zenbu"]


@pytest.mark.parametrize(
    ("items", "templates", "msg"),
    [
        ([_item(vocab="mn-11-999")], None, "không có từ vựng"),
        ([_item(counter="c-xyz")], None, "không có trợ số từ c-xyz"),
        ([_item(also=["c-tsu"])], None, "also trùng"),
        ([_item(kana="りんご")], None, "không được ghi tay"),
        ([_item(), _item()], None, "trùng id món"),
        ([_item(id="ringo")], None, "si-slug"),
        ([_item(model="banana")], None, "model"),
        ([_item()], [TEMPLATES[0], TEMPLATES[2]], "thiếu mẫu câu chế độ stock"),
        ([_item()], [{**TEMPLATES[0], "ja": "{item}をください。"}, *TEMPLATES[1:]], "chỗ trống"),
        ([_item()], [{**TEMPLATES[0], "ja": "{item}を{count}{願}います。"}, *TEMPLATES[1:]], "ký tự không hợp lệ"),
        ([_item()], [{**TEMPLATES[0], "ja": "{item}を{count}お願いします。"}, *TEMPLATES[1:]], "kanji không có furigana"),
        ([], None, "chưa có món"),
    ],
)
def test_errors(items: list[dict[str, Any]], templates: list[dict[str, Any]] | None, msg: str) -> None:
    with pytest.raises(ValueError, match=msg):
        build_shop(_spec(items, templates), _vocab(), _counters())


def test_enrichment_file_builds() -> None:
    """File thật trong enrichment/ phải dựng được (gate giống build-shop)."""
    from jp_pipeline.schemas import VocabLesson as VL

    vocab = [e for f in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json"))
             for e in VL.model_validate(json.loads(f.read_text(encoding="utf-8"))).entries]
    doc = build_shop(json.loads(paths.ENRICH_SHOP.read_text(encoding="utf-8")), vocab, _counters())
    assert len(doc.items) >= 20
