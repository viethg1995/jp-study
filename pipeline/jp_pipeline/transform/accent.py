"""Ghép từ vựng với từ điển trọng âm (hàm thuần — plan/trong-am Q1).

Kiểu nhấn [n] = mora cuối còn cao giọng; 0 = không hạ giọng (平板).
UniDic là nguồn chính, Kanjium đối chiếu và bù. Không chắc → không tự chọn: đưa vào danh sách duyệt.
"""

from __future__ import annotations

import re
import unicodedata
from collections.abc import Callable, Iterable
from typing import Literal

from pydantic import BaseModel, ConfigDict, model_validator

from jp_pipeline.schemas import (
    Pitch,
    PitchItem,
    PitchPair,
    PitchPairMember,
    PitchSource,
    ReviewStatus,
    VocabEntry,
)

# agree: hai nguồn có kiểu chung · single: một nguồn · rule: quy tắc thể ます · conflict: hai nguồn lệch (tạm lấy UniDic)
# ambiguous: nhiều từ đồng âm / cách viết khác kiểu nhấn, không tự chọn · affix: ～さん, ～時… phụ thuộc từ đứng trước
# missing: không nguồn nào có · skipped: cách đọc không phải kana thuần (CD, ２，３日) hoặc mẫu ～が、～
AccentStatus = Literal["agree", "single", "rule", "conflict", "ambiguous", "affix", "missing", "skipped"]
NEEDS_REVIEW: frozenset[AccentStatus] = frozenset({"conflict", "ambiguous", "missing"})

_SMALL = frozenset("ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ")
_KANA = re.compile(r"[ぁ-ゖァ-ヺー]+")
_PAREN = re.compile(r"[（(\[［][^）)\]］]*[）)\]］]")
_SPLIT_KANA = re.compile(r"\s*[/／]\s*")
_SPLIT_WORD = re.compile(r"\s*[/／,，、]\s*")
_DROP = re.compile(r"[～〜~\s　。！？!?…]")
_VOWEL = {
    c: v
    for row, v in (
        ("あかさたなはまやらわがざだばぱゃぁゎ", "あ"),
        ("いきしちにひみりぎじぢびぴぃ", "い"),
        ("うくすつぬふむゆるぐずづぶぷゅぅゔ", "う"),
        ("えけせてねへめれげぜでべぺぇ", "え"),
        ("おこそとのほもよろをごぞどぼぽょぉ", "お"),
    )
    for c in row
}


class _Model(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class AccentSense(_Model):
    """Một từ trong từ điển trọng âm."""

    lemma: str  # UniDic: lemma, để tách từ đồng âm; Kanjium: ""
    pos: str  # UniDic: từ loại lớn (名詞, 動詞…); Kanjium: ""
    accents: list[int]


AccentIndex = dict[str, list[AccentSense]]  # khóa: index_key(chữ, cách đọc)


class AccentItem(_Model):
    word: str  # chữ đã tra
    kana: str
    accents: list[int]  # rỗng khi chưa quyết được
    status: AccentStatus
    unidic: list[int] = []  # kiểu nhấn gốc từng nguồn, để duyệt
    kanjium: list[int] = []
    candidates: list[str] = []  # ambiguous: "橋[2]"
    by_kana: bool = False  # từ có chữ Hán nhưng chỉ khớp theo kana → có thể nhầm từ đồng âm

    @model_validator(mode="after")
    def _check(self) -> AccentItem:
        n = len(split_moras(self.kana))
        for a in self.accents:
            if not 0 <= a <= n:
                raise ValueError(f"{self.word}（{self.kana}）: kiểu nhấn [{a}] ngoài 0…{n}")
        if len(set(self.accents)) != len(self.accents):
            raise ValueError(f"{self.word}: kiểu nhấn trùng {self.accents}")
        return self


class AutoAccent(_Model):
    id: str
    items: list[AccentItem]  # từ như thẻ hiện (thường 1; おっと/しゅじん → 2)
    dict_form: AccentItem | None = None  # động từ thể ます: thể từ điển


# ---------------------------------------------------------------- kana


def to_hira(s: str) -> str:
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in s)


def to_kata(s: str) -> str:
    return "".join(chr(ord(c) + 0x60) if "ぁ" <= c <= "ゖ" else c for c in s)


def split_moras(kana: str) -> list[str]:
    """きょう → [きょ, う]; っ, ん, ー tính một mora."""
    out: list[str] = []
    for c in kana:
        if c in _SMALL and out:
            out[-1] += c
        else:
            out.append(c)
    return out


def norm_reading(kana: str) -> str:
    """Hiragana; ー → nguyên âm kéo dài theo chính tả (けー → けい, こー → こう)."""
    out = ""
    for c in to_hira(kana):
        if c == "ー" and out:
            v = _VOWEL.get(out[-1], "ー")
            c = {"え": "い", "お": "う"}.get(v, v)
        out += c
    return out


def index_key(word: str, reading: str) -> str:
    return f"{unicodedata.normalize('NFC', word)}|{norm_reading(reading)}"


# ---------------------------------------------------------------- tra và gộp

# Từ loại của ta → từ loại lớn UniDic được ưu tiên; không mục nào khớp thì dùng tất cả.
_POS: dict[str, frozenset[str]] = {
    "N": frozenset({"名詞"}), "PN": frozenset({"名詞"}), "Cnt": frozenset({"名詞"}),
    "Pro": frozenset({"代名詞", "名詞"}), "QP": frozenset({"代名詞", "名詞", "副詞"}),
    "QW": frozenset({"代名詞", "名詞", "副詞"}),
    "V1": frozenset({"動詞"}), "V2": frozenset({"動詞"}), "V3": frozenset({"動詞"}),
    "Ai": frozenset({"形容詞"}), "An": frozenset({"形状詞", "名詞"}),
    "Adv": frozenset({"副詞", "名詞", "形状詞"}), "Det": frozenset({"連体詞"}),
    "Conj": frozenset({"接続詞"}), "Int": frozenset({"感動詞"}),
}


def _senses(index: AccentIndex, word: str, kana: str, codes: Iterable[str]) -> list[AccentSense]:
    found = index.get(index_key(word, kana), [])
    want = frozenset[str]().union(*(_POS.get(c, frozenset()) for c in codes))
    return [s for s in found if s.pos in want] or found


def _union(senses: Iterable[AccentSense]) -> list[int]:
    return list(dict.fromkeys(a for s in senses for a in s.accents))


def _same_accent(senses: list[AccentSense]) -> bool:
    return len({frozenset(s.accents) for s in senses}) <= 1


def lookup(
    words: list[str], kana: str, codes: list[str], unidic: AccentIndex, kanjium: AccentIndex
) -> AccentItem:
    """Tra theo chữ trước, không có thì theo kana. `words` rỗng = từ viết kana."""
    shown = words[0] if words else kana
    keys = [w for w in words if w != kana]
    us = {w: _senses(unidic, w, kana, codes) for w in keys}
    ks = {w: _senses(kanjium, w, kana, []) for w in keys}
    by_kana = False
    if not any(us.values()) and not any(ks.values()):
        # Từ viết kana: thử đúng cách viết trước rồi mới đổi hiragana ↔ katakana (くらす ≠ クラス)
        for form in dict.fromkeys([kana, to_hira(kana), to_kata(kana)]):
            us = {form: _senses(unidic, form, kana, codes)}
            ks = {form: _senses(kanjium, form, kana, [])}
            if us[form] or ks[form]:
                by_kana = bool(keys)
                break

    flat = [(s.lemma or w, s) for w, ss in us.items() for s in ss]
    per_word = [AccentSense(lemma=w, pos="", accents=_union(ss)) for w, ss in ks.items() if ss]
    u, k = _union(s for _, s in flat), _union(per_word)
    if not _same_accent([s for _, s in flat]) or (not flat and not _same_accent(per_word)):
        named = flat or [(s.lemma, s) for s in per_word]
        cands = list(dict.fromkeys(f"{n}[{','.join(map(str, s.accents))}]" for n, s in named))
        return AccentItem(word=shown, kana=kana, accents=[], status="ambiguous", unidic=u, kanjium=k, candidates=cands, by_kana=by_kana)

    common = [a for a in u if a in k]
    status: AccentStatus = (
        "agree" if common else "conflict" if u and k else "single" if u or k else "missing"
    )
    return AccentItem(word=shown, kana=kana, accents=common or u or k, status=status, unidic=u, kanjium=k, by_kana=by_kana)


# ---------------------------------------------------------------- một mục từ vựng


def _clean(s: str) -> str:
    return _DROP.sub("", _PAREN.sub("", s))


def _cut(words: list[str], kana: str, tails: tuple[str, ...]) -> tuple[list[str], str] | None:
    for t in tails:
        if kana.endswith(t) and kana != t:
            return [w.removesuffix(t) for w in words], kana.removesuffix(t)
    return None


def _find(words: list[str], kana: str, codes: list[str], u: AccentIndex, k: AccentIndex) -> AccentItem:
    """Tra nguyên từ; không có thì bỏ する / な, kiểu nhấn của phần gốc giữ nguyên cho cả cụm."""
    whole = lookup(words, kana, codes, u, k)
    if whole.status != "missing":
        return whole
    cut, stem_codes = None, codes
    if "V3" in codes:
        cut, stem_codes = _cut(words, kana, ("する",)), ["N", "Adv"]
    elif "An" in codes:
        cut = _cut(words, kana, ("な", "だ"))
    if cut is None:
        return whole
    stem = lookup(*cut, stem_codes, u, k)
    return stem.model_copy(update={"word": whole.word, "kana": kana})


def accent_for(
    entry: VocabEntry, dict_form: tuple[str, str] | None, unidic: AccentIndex, kanjium: AccentIndex
) -> AutoAccent:
    """dict_form: (chữ, kana) thể từ điển — chỉ truyền cho động từ dạng ます."""
    codes = entry.pos.code.split("/")
    kanas = [_clean(x) for x in _SPLIT_KANA.split(entry.kana)]
    words = [_clean(x) for x in _SPLIT_WORD.split(entry.kanji)] if entry.kanji else []

    if "～" in entry.kana.strip("～") or not all(_KANA.fullmatch(k) for k in kanas):
        item = AccentItem(word=entry.kanji or entry.kana, kana=entry.kana, accents=[], status="skipped")
        return AutoAccent(id=entry.id, items=[item])

    if dict_form:
        word, kana = dict_form
        base = _find([word] if word != kana else [], kana, codes, unidic, kanjium)
        masu = kanas[0]
        # ます luôn hạ giọng sau ま; cụm nhiều từ (気をつけます) không tra được → không áp quy tắc
        ok = base.status != "missing"
        shown = AccentItem(
            word=words[0] if words else masu, kana=masu,
            accents=[len(split_moras(masu)) - 1] if ok else [], status="rule" if ok else "missing",
        )
        return AutoAccent(id=entry.id, items=[shown], dict_form=base)

    if entry.kana.startswith("～"):
        items = [AccentItem(word=entry.kanji or entry.kana, kana=kanas[0], accents=[], status="affix")]
    elif len(kanas) == 1:
        found = _find([*words, *(_clean(v) for v in entry.variants)], kanas[0], codes, unidic, kanjium)
        items = [found.model_copy(update={"word": words[0] if words else kanas[0]})]
    else:
        each = words if len(words) == len(kanas) else [""] * len(kanas)
        items = [_find([w] if w else [], k, codes, unidic, kanjium) for w, k in zip(each, kanas, strict=True)]
    return AutoAccent(id=entry.id, items=items)


def worst(auto: AutoAccent) -> AccentStatus:
    """Trạng thái của mục = trạng thái cần chú ý nhất trong các phần."""
    order: list[AccentStatus] = ["ambiguous", "conflict", "missing", "affix", "skipped", "single", "agree", "rule"]
    parts = [*auto.items, *([auto.dict_form] if auto.dict_form else [])]
    return min((p.status for p in parts), key=order.index)


# ---------------------------------------------------------------- parser nguồn


def add_sense(index: AccentIndex, key: str, sense: AccentSense) -> None:
    """Cùng lemma + từ loại ở cùng khóa → gộp kiểu nhấn."""
    row = index.setdefault(key, [])
    for i, s in enumerate(row):
        if (s.lemma, s.pos) == (sense.lemma, sense.pos):
            row[i] = s.model_copy(update={"accents": list(dict.fromkeys([*s.accents, *sense.accents]))})
            return
    row.append(sense)


def parse_accents(raw: str) -> list[int]:
    """'0,2' → [0, 2]; '(副)0,(名)3' → [0, 3]; '*' → []."""
    return list(dict.fromkeys(int(x) for x in re.findall(r"\d+", raw)))


def parse_kanjium(lines: Iterable[str]) -> AccentIndex:
    """Mỗi dòng: chữ TAB cách đọc (trống = chính chữ) TAB kiểu nhấn. Sai định dạng → ValueError."""
    out: AccentIndex = {}
    for n, line in enumerate(lines, 1):
        if not line.strip():
            continue
        cols = line.rstrip("\r\n").split("\t")
        if len(cols) != 3 or not parse_accents(cols[2]):
            raise ValueError(f"Kanjium dòng {n}: cần 'chữ TAB cách đọc TAB số': {line!r}")
        add_sense(out, index_key(cols[0], cols[1] or cols[0]), AccentSense(lemma="", pos="", accents=parse_accents(cols[2])))
    return out


def parse_unidic(features: Iterable[str], split: Callable[[str], list[str]]) -> AccentIndex:
    """Chuỗi đặc trưng UniDic 2.1.2 (26 cột) → index. Chỉ nhận dạng gốc, bỏ ký hiệu, văn ngữ, tên riêng có từ thường."""
    out: AccentIndex = {}
    proper: AccentIndex = {}
    for f in features:
        a = split(f)
        if len(a) != 26:
            continue
        pos, sub, ctype, cform, lemma, orth, kana, accent = a[0], a[1], a[4], a[5], a[7], a[8], a[17], a[23]
        accents = parse_accents(accent)
        if not accents or not kana or pos in ("記号", "補助記号") or ctype.startswith("文語"):
            continue
        if cform not in ("*", "") and cform != "終止形-一般":
            continue
        target = proper if sub == "固有名詞" else out
        add_sense(target, index_key(orth, kana), AccentSense(lemma=lemma, pos=pos, accents=accents))
    return {**proper, **out}


# ---------------------------------------------------------------- _auto/ + override → Pitch (Q2)


class AccentOverride(_Model):
    id: str
    accents: list[int]  # rỗng = xác nhận để trống
    by: Literal["ai", "user"]


def parse_accent_overrides(text: str) -> dict[str, AccentOverride]:
    """'id|kiểu nhấn|ghi chú'; '# by: ai|user' áp cho các dòng bên dưới. Sai định dạng / trùng id → ValueError."""
    out: dict[str, AccentOverride] = {}
    by: Literal["ai", "user"] = "ai"
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if m := re.fullmatch(r"#\s*by:\s*(ai|user)", line):
            by = "user" if m[1] == "user" else "ai"
        if not line or line.startswith("#"):
            continue
        cols = [c.strip() for c in line.split("|")]
        if len(cols) < 2 or not re.fullmatch(r"-|\d+(\s*,\s*\d+)*", cols[1]):
            raise ValueError(f"accent/overrides dòng {n}: cần 'id|kiểu nhấn|ghi chú': {line!r}")
        if cols[0] in out:
            raise ValueError(f"accent/overrides dòng {n}: trùng id {cols[0]}")
        out[cols[0]] = AccentOverride(id=cols[0], accents=parse_accents(cols[1]), by=by)
    return out


def _pitch_item(i: AccentItem, accents: list[int], by: str | None) -> PitchItem:
    in_u, in_k = (set(accents) <= set(x) for x in (i.unidic, i.kanjium))
    source: PitchSource
    if i.status == "rule":
        source = "rule"
    elif in_u and in_k:
        source = "unidic+kanjium"
    elif in_u:
        source = "unidic"
    elif in_k:
        source = "kanjium"
    elif by == "user":
        source = "user"
    else:
        raise ValueError(f"{i.word}（{i.kana}）: kiểu nhấn {accents} không có trong UniDic / Kanjium — chỉ user được nhập")
    # đồng âm (ambiguous): kiểu còn lại thuộc từ khác, không phải biến thể của từ này
    rest = [] if i.status == "ambiguous" else [a for a in dict.fromkeys([*i.unidic, *i.kanjium]) if a not in accents]
    return PitchItem(word=i.word, kana=i.kana, accents=accents, also=rest, source=source)


def to_pitch(auto: AutoAccent, override: AccentOverride | None) -> Pitch | None:
    """None khi có phần chưa quyết được. Override của động từ ます áp cho thể từ điển; của mục nhiều từ: không hỗ trợ."""
    by = override.by if override else None
    if override and not override.accents:
        return None
    if override and len(auto.items) > 1:
        raise ValueError(f"{auto.id}: mục ghi nhiều từ, chưa hỗ trợ override")
    review: ReviewStatus = by or "auto"
    main = auto.dict_form or auto.items[0]
    if override:
        n = len(split_moras(_clean(main.kana)))
        if max(override.accents) > n:
            raise ValueError(f"{auto.id}: kiểu nhấn {override.accents} ngoài 0…{n}")
    chosen = override.accents if override else main.accents
    if not chosen or any(not i.accents for i in auto.items[1:]):
        return None
    if auto.dict_form is None:
        first = _pitch_item(main.model_copy(update={"kana": _clean(main.kana)}), chosen, by)
        return Pitch(items=[first, *(_pitch_item(i, i.accents, None) for i in auto.items[1:])], review=review)
    masu = auto.items[0]
    shown = PitchItem(word=masu.word, kana=masu.kana, accents=[len(split_moras(masu.kana)) - 1], source="rule")
    return Pitch(items=[shown], dict_form=_pitch_item(main, chosen, by), review=review)


def shown_kanas(entry: VocabEntry) -> list[str]:
    return [_clean(x) for x in _SPLIT_KANA.split(entry.kana)]


def attach_pitch(
    entries: list[VocabEntry], autos: dict[str, AutoAccent], overrides: dict[str, AccentOverride]
) -> tuple[list[VocabEntry], list[str], list[str]]:
    """Gắn `pitch`; trả (entries, lỗi, id lệch kana với _auto/ — cần chạy lại enrich-accent, pitch để null)."""
    errors = [f"accent/overrides: id không tồn tại: {i}" for i in sorted(set(overrides) - {e.id for e in entries})]
    stale: list[str] = []
    out: list[VocabEntry] = []
    for e in entries:
        auto = autos.get(e.id)
        # skipped (CD, mẫu ～が、～) lưu nguyên kana gốc; còn lại lưu kana đã làm sạch
        if auto is None or (
            auto.items[0].kana != e.kana
            if auto.items[0].status == "skipped"
            else [i.kana for i in auto.items] != shown_kanas(e)
        ):
            stale.append(e.id)
            out.append(e)
            continue
        try:
            out.append(e.model_copy(update={"pitch": to_pitch(auto, overrides.get(e.id))}))
        except ValueError as ex:
            errors.append(str(ex))
            out.append(e)
    return out, errors, stale


# ---------------------------------------------------------------- nhóm từ cùng kana khác trọng âm (Q5)


def build_pairs(entries: list[VocabEntry]) -> list[PitchPair]:
    """Nhóm nghe phân biệt (箸 / 橋). Chỉ từ hai nguồn khớp hoặc user duyệt (không lấy từ đồng âm AI chọn); danh từ nghe kèm が, động từ / tính từ い
    nghe thể từ điển — không trộn hai loại vì đuôi khác nhau làm lộ đáp án."""
    groups: dict[tuple[str, str], list[tuple[PitchPairMember, set[int]]]] = {}
    for e in entries:
        p = e.pitch
        if p is None or len(p.items) != 1 or e.kanji is None:
            continue
        item = p.dict_form or p.items[0]
        if p.review != "user" and (item.source != "unidic+kanjium" or p.review == "ai"):
            continue
        kind = "noun" if e.pos.code == "N" else "plain" if e.pos.code in ("V1", "V2", "V3", "Ai") else None
        if kind is None:
            continue
        word = item.word
        row = groups.setdefault((norm_reading(item.kana), kind), [])
        mine = {*item.accents, *item.also}
        if any(m.word == word or mine & got for m, got in row):
            continue  # cùng từ, hoặc có kiểu nhấn chung với từ đã nhận → nghe không phân biệt chắc chắn
        row.append((PitchPairMember(vocab_id=e.id, word=word, kana=item.kana, accent=item.accents[0],
                                    meaning_vi=e.meaning_vi, audio_id=f"{e.id}-p"), mine))
    return [
        PitchPair(kana=kana, particle="が" if kind == "noun" else None, members=[m for m, _ in row])
        for (kana, kind), row in sorted(groups.items())
        if len(row) > 1
    ]
