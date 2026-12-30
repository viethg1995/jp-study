"""Bản dịch nội dung sang ngôn ngữ khác (plan/da-ngon-ngu Q4): enrichment/i18n/<lang>/<phần>/*.txt → data/i18n/<lang>/<phần>.json.

File dịch: mỗi dòng `khóa|bản dịch`; dòng `#` là ghi chú; `# by: ai|user` áp cho các dòng bên dưới (user = đã duyệt).
Bản dịch `-` = chưa chắc, để trống (web coi như chưa dịch).

Khóa (tính từ data/, không đặt tay):
  vocabulary   mn-01-001 · mn-01-001-e1 · pos/V1
  kanji        k-日 (mặc định KANJIDIC2) · word/大人/おとな (mặc định: từ vựng, JMdict) · radical/9 · part/亻 · picture/日
  conjugation  group/verb/name · group/verb/intro/0 · form/verb/te/{name,use} · form/verb/te/rule/0 · rule/<chuỗi gốc>
  counters     c-hon/{name,use,sound,question} · c-hon/{item,large,note}/0 · c-hon/reading/4 · c-hon-e01 · num-e01
               sound/h/{name,summary} · sound/h/rule/0 · num/intro/0 · num/<tab>/label · num/<mục>/{title,intro/0,item/0}
  connectives  fn/<id>/{label,hint} · cn-x/{meaning,connects,note} · cn-x-e01
  word-pairs   group/<id> · wp-x/{a,b,note} · wp-x-a (câu)
  translation  t-01-01/title · t-01-01/{focus,note}/0 · t-01-01/prompt/0 · p-n5-001/{title} · p-n5-001/{focus,s,note}/0
  shop         tp-x (nghĩa món hàng lấy từ từ vựng)
Khóa chứa chuỗi gốc (rule/…): sửa câu gốc thì khóa cũ thành khóa lạ → build dừng.

Mỗi bản dịch có mã băm câu gốc lúc dịch (`_meta/`, lệnh i18n-stamp). Câu gốc đổi → `stale`, i18n-status liệt kê.
Hàm thuần — I/O ở cli.py. Mọi lỗi → ValueError, pipeline dừng, không ghi data/.
"""

from __future__ import annotations

import hashlib
import re
from collections.abc import Iterable, Mapping
from typing import Any, Literal, NamedTuple

from jp_pipeline.schemas import I18nFile, I18nText

VIETNAMESE = re.compile(r"[àáảãạèéẻẽẹìíỉĩịòóỏõọùúủũụỳýỷỹỵăâđêôơưấầẩẫậắằẳẵặếềểễệốồổỗộớờởỡợứừửữự]", re.IGNORECASE)
# Từ mượn viết có dấu trong tiếng Anh
LOANWORDS = re.compile(r"\b(?:caf[eé]s?|fianc[eé]e?s?|t[eê]te-[aà]-t[eê]te|voil[aà]|d[eé]cor|clich[eé]s?|r[eé]sum[eé]s?|entr[eé]e|saut[eé]|pur[eé]e|d[eé]j[aà])\b", re.IGNORECASE)
PARTS = ("vocabulary", "kanji", "conjugation", "counters", "connectives", "word-pairs", "translation", "shop")
UNSURE = "-"


class Unit(NamedTuple):
    """Một chuỗi cần dịch: khóa, câu gốc tiếng Việt, ngữ cảnh tiếng Nhật; `group` để đếm độ phủ (vd 'n5 bài 01')."""

    key: str
    vi: str
    ja: str = ""
    group: str = ""


class Line(NamedTuple):
    key: str
    text: str
    reviewed: bool
    where: str


class Meta(NamedTuple):
    hash: str
    source: str


Doc = Mapping[str, Any]


def digest(u: Unit) -> str:
    return hashlib.sha1(f"{u.ja}\n{u.vi}".encode()).hexdigest()[:10]


def plain(ruby: str) -> str:
    """'[[{学生|がくせい}]]です' → '学生です'."""
    return re.sub(r"\{([^{}|]+)\|[^{}|]+\}", r"\1", ruby).replace("[[", "").replace("]]", "")


def _list(prefix: str, texts: Iterable[str | None], ja: str = "", group: str = "") -> list[Unit]:
    return [Unit(f"{prefix}/{i}", t, ja, group) for i, t in enumerate(texts) if t]


def vocabulary_units(entries: Iterable[Doc], pos_labels: Mapping[str, str]) -> list[Unit]:
    out = [Unit(f"pos/{code}", label, "", "từ loại") for code, label in pos_labels.items()]
    for e in entries:
        group = f"{e['book']} bài {e['lesson']:02d}"
        word = e["kana"] if not e["kanji"] else f"{e['kanji']} ({e['kana']})"
        out.append(Unit(e["id"], e["meaning_vi"], word, group))
        out += [Unit(x["id"], x["vi"], plain(x["ruby"]), group) for x in e["examples"]]
    return out


def word_key(word: str, kana: str) -> str:
    return f"word/{word}/{kana}"


def kanji_units(kanji: Iterable[Doc], radicals: Iterable[Doc], strokes: Iterable[Doc], pictures: Iterable[Doc]) -> list[Unit]:
    out: dict[str, Unit] = {}
    for k in kanji:
        if k["meaning_vi"]:
            out[k["id"]] = Unit(k["id"], k["meaning_vi"], k["char"], "chữ")
        for x in k["examples"]:
            key = word_key(x["word"], x["kana"])
            out.setdefault(key, Unit(key, x["meaning_vi"] or "", f"{x['word']} ({x['kana']})", "từ ví dụ"))
    for r in radicals:
        if r["meaning_vi"]:
            out[f"radical/{r['number']}"] = Unit(f"radical/{r['number']}", r["meaning_vi"], r["char"], "bộ thủ")
    for s in strokes:
        for c in s["components"]:
            if c["meaning_vi"]:
                key = f"part/{c['original'] or c['char']}"
                out.setdefault(key, Unit(key, c["meaning_vi"], c["original"] or c["char"], "thành phần"))
    for p in pictures:
        out[f"picture/{p['char']}"] = Unit(f"picture/{p['char']}", p["label_vi"], p["char"], "hình")
    return list(out.values())


def conjugation_units(doc: Doc) -> list[Unit]:
    out: list[Unit] = []
    for g in doc["groups"]:
        out.append(Unit(f"group/{g['id']}/name", g["name_vi"], "", "nhóm"))
        out += _list(f"group/{g['id']}/intro", g["intro_vi"], "", "nhóm")
    for f in doc["forms"]:
        base = f"form/{f['group']}/{f['id']}"
        out.append(Unit(f"{base}/name", f["name_vi"], f["name_ja"], "thể"))
        out.append(Unit(f"{base}/use", f["use_vi"], f["name_ja"], "thể"))
        out += _list(f"{base}/rule", (r["text"] for r in f["rules"]), f["name_ja"], "thể")
    rules = sorted({v["rule"] for e in doc["entries"] for v in e["forms"]})
    # Quy tắc chỉ có chữ Nhật (き → か + ない): dùng chung mọi ngôn ngữ
    return out + [Unit(f"rule/{r}", r, "", "quy tắc") for r in rules if VIETNAMESE.search(r)]


def counter_units(doc: Doc) -> list[Unit]:
    out: list[Unit] = []
    for c in doc["counters"]:
        i, ja = c["id"], c["char"]
        out += [Unit(f"{i}/name", c["name_vi"], ja, "trợ số từ"), Unit(f"{i}/use", c["use_vi"], ja, "trợ số từ"),
                Unit(f"{i}/sound", c["sound_note_vi"], ja, "trợ số từ")]
        if c["question"]["note"]:
            out.append(Unit(f"{i}/question", c["question"]["note"], ja, "trợ số từ"))
        out += _list(f"{i}/item", c["items_vi"], ja, "trợ số từ")
        out += _list(f"{i}/large", c["large_vi"], ja, "trợ số từ")
        out += _list(f"{i}/note", c["notes_vi"], ja, "trợ số từ")
        out += [Unit(f"{i}/reading/{r['n']}", r["note"], r["kana"], "trợ số từ") for r in c["readings"] if r["note"]]
        out += [Unit(x["id"], x["vi"], plain(x["ruby"]), "câu ví dụ") for x in c["examples"]]
    for s in doc["sound_rules"]:
        base = f"sound/{s['group']}"
        out += [Unit(f"{base}/name", s["name_vi"], "", "biến âm"), Unit(f"{base}/summary", s["summary_vi"], "", "biến âm")]
        out += _list(f"{base}/rule", s["rule_vi"], "", "biến âm")
    numbers = doc["numbers"]
    out += _list("num/intro", numbers["intro_vi"], "", "số đếm")
    for t in numbers["tabs"]:
        out.append(Unit(f"num/{t['id']}/label", t["label"], "", "số đếm"))
        out += [Unit(x["id"], x["vi"], plain(x["ruby"]), "câu ví dụ") for x in t["examples"]]
        for s in t["sections"]:
            base = f"num/{t['id']}/{s['id']}"
            out.append(Unit(f"{base}/title", s["title_vi"], "", "số đếm"))
            out += _list(f"{base}/intro", s["intro_vi"], "", "số đếm")
            out += [Unit(f"{base}/item/{x['display']}", x["note"], x["kana"], "số đếm") for x in s["items"] if x["note"]]
    return out


def connective_units(doc: Doc) -> list[Unit]:
    out: list[Unit] = []
    for f in doc["functions"]:
        out += [Unit(f"fn/{f['id']}/label", f["label_vi"], "", "nhóm"), Unit(f"fn/{f['id']}/hint", f["hint_vi"], "", "nhóm")]
    for c in doc["connectives"]:
        for name in ("meaning", "connects", "note"):
            text = c[f"{name}_vi"]
            if text and (name != "connects" or VIETNAMESE.search(text)):  # khung câu toàn chữ Nhật: dùng chung
                out.append(Unit(f"{c['id']}/{name}", text, c["text"], "từ nối"))
        out += [Unit(x["id"], x["vi"], plain(x["ruby"]), "câu ví dụ") for x in c["examples"]]
    return out


def word_pair_units(doc: Doc) -> list[Unit]:
    out = [Unit(f"group/{g['id']}", g["name_vi"], "", "nhóm") for g in doc["groups"]]
    for p in doc["pairs"]:
        for side in ("a", "b"):
            m = p[side]
            out.append(Unit(f"{p['id']}/{side}", m["gloss_vi"], (m["dict_form"] or m)["word"], p["kind"]))
            if m["example"]:
                out.append(Unit(f"{p['id']}-{side}", m["example"]["vi"], plain(m["example"]["ruby"]), p["kind"]))
        if p["note_vi"]:
            out.append(Unit(f"{p['id']}/note", p["note_vi"], f"{p['a']['word']} – {p['b']['word']}", p["kind"]))
    return out


def translation_units(doc: Doc) -> list[Unit]:
    out: list[Unit] = []
    for x in doc["exercises"]:
        i, group = x["id"], f"câu đơn bài {x['lesson']:02d}"
        out.append(Unit(f"{i}/title", x["title_vi"], "", group))
        out += _list(f"{i}/focus", x["focus_vi"], "", group)
        for n, s in enumerate(x["sentences"]):
            if x["prompt_lang"] == "vi":
                out.append(Unit(f"{i}/prompt/{n}", s["prompt"], s["references"][0], group))
            if s["note_vi"]:
                out.append(Unit(f"{i}/note/{n}", s["note_vi"], s["references"][0], group))
    for p in doc["passages"]:
        i, group = p["id"], f"đoạn văn {p['level']}"
        out.append(Unit(f"{i}/title", p["title_vi"], plain(p["title_ja"]), group))
        out += _list(f"{i}/focus", p["focus_vi"], "", group)
        for n, s in enumerate(p["sentences"]):
            out.append(Unit(f"{i}/s/{n}", s["vi"], s["ja_text"], group))
            if s["note_vi"]:
                out.append(Unit(f"{i}/note/{n}", s["note_vi"], s["ja_text"], group))
    return out


def shop_units(doc: Doc) -> list[Unit]:
    """Mẫu câu + tên món khi đếm: `si-hon/count` = "book ; books" (số ít ; số nhiều, kèm vật chứa: "cup of coffee ; cups of coffee")."""
    return ([Unit(t["id"], t["vi"], plain(t["ja"]), "mẫu câu") for t in doc["templates"]]
            + [Unit(f"{i['id']}/count", i["meaning_vi"], i["kanji"] or i["kana"], "món hàng") for i in doc["items"]])


def parse_lines(text: str, where: str) -> list[Line]:
    """Đọc một file dịch. Dòng thiếu '|' hoặc bản dịch rỗng → ValueError."""
    out: list[Line] = []
    reviewed = False
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line:
            continue
        if line.startswith("#"):
            m = re.match(r"#\s*by:\s*(\S+)", line)
            if m:
                if m[1] not in ("ai", "user"):
                    raise ValueError(f"{where}:{n}: '# by:' phải là ai hoặc user, không phải {m[1]!r}")
                reviewed = m[1] == "user"
            continue
        key, sep, value = line.partition("|")
        if not sep or not key.strip() or not value.strip():
            raise ValueError(f"{where}:{n}: cần dạng 'khóa|bản dịch': {line[:60]!r}")
        out.append(Line(key.strip(), value.strip(), reviewed, f"{where}:{n}"))
    return out


def line_errors(units: Mapping[str, Unit], lines: Iterable[Line]) -> list[str]:
    errors: list[str] = []
    seen: dict[str, str] = {}
    for x in lines:
        if x.key in seen:
            errors.append(f"{x.where}: trùng khóa {x.key} (đã có ở {seen[x.key]})")
        seen[x.key] = x.where
        u = units.get(x.key)
        if u is None:
            errors.append(f"{x.where}: khóa lạ {x.key} (không có trong data/, hoặc câu gốc đã đổi)")
        elif VIETNAMESE.search(LOANWORDS.sub("", x.text)):
            errors.append(f"{x.where}: {x.key} còn chữ tiếng Việt: {x.text[:60]!r}")
        elif "～" in u.ja and "～" not in x.text and not x.text.startswith("(") and re.fullmatch(r"(mn|n3)-[\d-]+", x.key):
            errors.append(f"{x.where}: {x.key} phải giữ '～' như từ gốc {u.ja!r}: {x.text!r}")
        elif u.group == "món hàng" and not re.fullmatch(r"[^;]*[^; ] ; [^; ][^;]*", x.text):
            errors.append(f"{x.where}: {x.key} cần dạng 'số ít ; số nhiều': {x.text!r}")
    return errors


def norm_gloss(s: str) -> str:
    s = re.sub(r"\s*[(\[][^)\]]*[)\]]\s*", " ", s.lower())
    return re.sub(r"^(?:to be|to|an?|the)\s+", "", re.sub(r"\s+", " ", s).strip(" .!?～"))


def source_of(text: str, glosses: Iterable[str]) -> Literal["jmdict", "ai-draft"]:
    """Mọi nghĩa trong bản dịch đều có trong từ điển → jmdict; còn lại là AI viết."""
    known = {norm_gloss(p) for g in glosses for p in (g, *re.split(r"[;,]", g))}
    parts = [norm_gloss(p) for p in re.split(r"\s/\s|,", text)]
    return "jmdict" if parts and all(p and p in known for p in parts) else "ai-draft"


def build_part(lang: str, part: str, units: Iterable[Unit], lines: Iterable[Line], meta: Mapping[str, Meta],
               defaults: Mapping[str, I18nText] | None = None) -> I18nFile:
    """`defaults`: bản dịch lấy thẳng từ từ điển / từ vựng, file dịch ghi đè. Lỗi → ValueError gộp."""
    by_key = {u.key: u for u in units}
    rows = list(lines)
    errors = line_errors(by_key, rows)
    items = dict(defaults or {})
    for x in rows:
        if x.text == UNSURE:
            items.pop(x.key, None)
            continue
        m = meta.get(x.key)
        if m is None:
            errors.append(f"{x.where}: {x.key} chưa có mã băm — chạy: python -m jp_pipeline i18n-stamp --lang {lang}")
        elif x.key in by_key:
            items[x.key] = I18nText(key=x.key, text=x.text, source=m.source, reviewed=x.reviewed,  # type: ignore[arg-type]
                                    stale=m.hash != digest(by_key[x.key]))
    if errors:
        raise ValueError(f"{part}: {len(errors)} lỗi\n  - " + "\n  - ".join(errors[:20]))
    return I18nFile(lang=lang, part=part, items=sorted(items.values(), key=lambda i: i.key))  # type: ignore[arg-type]


def first_glosses(gloss: str, limit: int = 3) -> str:
    """'discussion; talk; chat; …' (JMdict) → 'discussion, talk, chat' cho vừa thẻ."""
    return ", ".join(p.strip() for p in gloss.split(";")[:limit])


def kanji_defaults(kanji: Iterable[Doc], vocab: Mapping[str, I18nText]) -> dict[str, I18nText]:
    """Nghĩa chữ từ KANJIDIC2; nghĩa từ ví dụ: từ trong giáo trình → bản dịch từ vựng, còn lại → JMdict."""
    out: dict[str, I18nText] = {}
    for k in kanji:
        if k["meanings_en"]:
            out[k["id"]] = I18nText(key=k["id"], text=", ".join(k["meanings_en"][:3]), source="kanjidic2", reviewed=False, stale=False)
        for x in k["examples"]:
            key = word_key(x["word"], x["kana"])
            v = vocab.get(x["vocab_id"] or "")
            if v:
                out[key] = v.model_copy(update={"key": key})
            elif x["meaning_en"] and key not in out:
                out[key] = I18nText(key=key, text=first_glosses(x["meaning_en"]), source="jmdict", reviewed=False, stale=False)
    return out
