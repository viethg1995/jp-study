"""Game Cửa hàng 数え (plan/cua-hang-dem): enrichment/game/shop-items.json → ShopFile (data/game/shop.json).

File nguồn chỉ ghi: id món, ID từ vựng, trợ số từ (chính + also), mẫu 3D. Chữ / kana / nghĩa / bài
lấy từ data/vocabulary/ (không tự viết — CLAUDE.md luật 5); trợ số từ phải có trong data/counters.json
với đủ cách đọc 1–10 (game đếm 1–10, plan D4). Mẫu câu kiểm cú pháp ruby sau khi bỏ chỗ trống.

Hàm thuần — I/O ở cli.py. Mọi lỗi → ValueError, pipeline dừng, không ghi data/.
"""

from __future__ import annotations

from typing import Any

from pydantic import ValidationError

from jp_pipeline.schemas import SLOT, Counter, ShopFile, ShopItem, ShopTemplate, VocabEntry
from jp_pipeline.transform.examples import RubyError, parse_ruby

SHOP_NUMBERS = range(1, 11)  # số đếm của game (plan D4)
# Trường được ghi tay cho mỗi món — kana/kanji/nghĩa/bài sinh từ từ vựng
_ITEM_KEYS = {"id", "vocab", "counter", "also", "model", "source", "review"}


def _first_error(e: ValidationError) -> str:
    err = e.errors()[0]
    return f"{err['loc']} — {err['msg']}"


def _items(raw: list[Any], vocab: dict[str, VocabEntry], counters: dict[str, Counter], errors: list[str]) -> list[ShopItem]:
    out: list[ShopItem] = []
    for i, spec in enumerate(raw):
        where = f"items[{i}]"
        if not isinstance(spec, dict):
            errors.append(f"{where}: phải là object")
            continue
        where = f"{where} {spec.get('id', '?')}"
        extra = set(spec) - _ITEM_KEYS
        if extra:
            errors.append(f"{where}: trường không được ghi tay {sorted(extra)} (pipeline lấy từ từ vựng)")
            continue
        entry = vocab.get(str(spec.get("vocab")))
        if entry is None:
            errors.append(f"{where}: không có từ vựng {spec.get('vocab')!r}")
            continue
        if "～" in entry.kana or entry.pos.code.split("/")[0] != "N":
            errors.append(f"{where}: {entry.id} ({entry.kana}) không phải danh từ dùng được làm món hàng")
            continue
        try:
            item = ShopItem.model_validate({
                **spec,
                "kana": entry.kana,
                "kanji": entry.kanji,
                "display": entry.display,
                "meaning_vi": entry.senses[0].text if entry.senses else entry.meaning_vi,
                "vocab_lesson": entry.lesson,
            })
        except ValidationError as e:
            errors.append(f"{where}: {_first_error(e)}")
            continue
        for cid in (item.counter, *item.also):
            c = counters.get(cid)
            if c is None:
                errors.append(f"{where}: không có trợ số từ {cid}")
                continue
            have = {r.n for r in c.readings}
            missing = [n for n in SHOP_NUMBERS if n not in have]
            if missing:
                errors.append(f"{where}: {cid} thiếu cách đọc {missing}")
        out.append(item)
    return out


def _templates(raw: list[Any], errors: list[str]) -> list[ShopTemplate]:
    out: list[ShopTemplate] = []
    for i, spec in enumerate(raw):
        where = f"templates[{i}]"
        try:
            t = ShopTemplate.model_validate(spec)
        except ValidationError as e:
            errors.append(f"{where}: {_first_error(e)}")
            continue
        try:
            parse_ruby(SLOT.sub("", t.ja), targets=0)
        except RubyError as e:
            errors.append(f"{where} {t.id}: {e}")
            continue
        out.append(t)
    return out


def build_shop(spec: dict[str, Any], vocab: list[VocabEntry], counters: list[Counter]) -> ShopFile:
    """spec: nội dung shop-items.json ({items, templates}). Trả file đã sắp theo id."""
    errors: list[str] = []
    if set(spec) - {"schema_version", "note", "items", "templates"}:
        errors.append(f"khóa lạ ở gốc file: {sorted(set(spec) - {'schema_version', 'note', 'items', 'templates'})}")
    items = _items(list(spec.get("items") or []), {e.id: e for e in vocab}, {c.id: c for c in counters}, errors)
    templates = _templates(list(spec.get("templates") or []), errors)
    if not items:
        errors.append("chưa có món hàng nào")
    for mode in ("sell", "stock", "pay"):
        if not any(t.mode == mode for t in templates):
            errors.append(f"thiếu mẫu câu chế độ {mode}")
    for name, ids in (("món", [i.id for i in items]), ("mẫu câu", [t.id for t in templates])):
        dup = sorted({x for x in ids if ids.count(x) > 1})
        if dup:
            errors.append(f"trùng id {name}: {dup}")
    if errors:
        raise ValueError("; ".join(errors[:20]))
    return ShopFile(items=sorted(items, key=lambda i: i.id), templates=sorted(templates, key=lambda t: t.id))
