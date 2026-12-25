"""Cặp từ (plan/cap-tu): enrichment/word-pairs/{counterpart,antonym,transitivity}.txt + từ vựng + chia thể → WordPairFile.

Mỗi dòng một cặp, tên file = loại cặp:
  id|nhóm|từ a|nghĩa a|từ b|nghĩa b|ghi chú        (ghi chú để trống được)
  từ = ID từ vựng, thêm được:  +ID       mục khác cùng từ (bài khác / sách khác) → thẻ đó cũng có link cặp
                               =chữ/kana  bắt buộc khi mục gộp nhiều từ: mn-09-033=夫/おっと
Loại transitivity: a = tự động từ, b = tha động từ; kèm hai dòng câu ví dụ ngay dưới:
    a: ドアが[[{閉|し}まります]]。|Cửa đóng lại.
    b: ドアを[[{閉|し}めます]]。|Tôi đóng cửa.
Dòng "# by: ai" / "# by: user" áp cho các dòng bên dưới; dòng # khác là chú thích.

Hàm thuần — I/O ở cli.py. Sai định dạng → ValueError; sai dữ liệu → report.errors (cli không ghi data/).
"""

from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import get_args

from pydantic import ValidationError

from jp_pipeline.dictionaries import JmEntry
from jp_pipeline.schemas import (
    CJK,
    WORD_PAIR_GROUPS,
    ConjEntry,
    VocabEntry,
    WordForm,
    WordPair,
    WordPairEnding,
    WordPairExample,
    WordPairFile,
    WordPairGroupDef,
    WordPairKind,
    WordPairMember,
)
from jp_pipeline.transform.examples import RubyError, parse_ruby, reading_of

KINDS: tuple[WordPairKind, ...] = get_args(WordPairKind)
VERBS = {"V1", "V2", "V3"}
_BAR = re.compile(r"\|(?![^{}]*\})")  # dấu | ngoài {漢字|かな}
_REF = re.compile(r"^(?P<id>[a-z0-9-]+)(?P<also>(?:\+[a-z0-9-]+)*)(?:=(?P<word>[^/|]+)/(?P<kana>[^/|]+))?$")
_SPLIT = re.compile(r"\s*[,、/／]\s*")
_LEVELS = ("n5", "n4", "n3")


@dataclass(frozen=True)
class RawMember:
    vocab_id: str
    also: tuple[str, ...]
    word: str | None
    kana: str | None
    gloss: str


@dataclass
class RawPair:
    id: str
    kind: WordPairKind
    group: str
    a: RawMember
    b: RawMember
    note: str | None
    by: str  # ai | user
    examples: dict[str, tuple[str, str]] = field(default_factory=dict)  # "a" / "b" → (ruby, vi)


@dataclass
class WordPairReport:
    errors: list[str] = field(default_factory=list)


def _member(ref: str, gloss: str, where: str) -> RawMember:
    m = _REF.match(ref)
    if not m:
        raise ValueError(f"{where}: từ phải dạng 'ID[+ID…][=chữ/kana]': {ref!r}")
    also = tuple(x for x in m["also"].split("+") if x)
    return RawMember(m["id"], also, m["word"], m["kana"], gloss)


def parse_word_pairs(kind: WordPairKind, text: str) -> list[RawPair]:
    """Đọc một file. Sai định dạng → ValueError kèm số dòng."""
    out: list[RawPair] = []
    by: str | None = None
    for n, line in enumerate(text.splitlines(), 1):
        s, where = line.strip(), f"{kind}.txt dòng {n}"
        if not s:
            continue
        if s.startswith("#"):
            if m := re.match(r"#\s*by:\s*(\S+)", s):
                by = m[1]
                if by not in ("ai", "user"):
                    raise ValueError(f"{where}: '# by:' phải là ai hoặc user, có {by!r}")
            continue
        if ex := re.match(r"([ab]):\s*(.+)$", s):
            parts = [p.strip() for p in _BAR.split(ex[2])]
            if not out or len(parts) != 2 or not all(parts):
                raise ValueError(f"{where}: câu ví dụ phải dạng 'a: ruby|dịch', nằm dưới dòng cặp")
            if ex[1] in out[-1].examples:
                raise ValueError(f"{where}: {out[-1].id} có hai câu {ex[1]}")
            out[-1].examples[ex[1]] = (parts[0], parts[1])
            continue
        parts = [p.strip() for p in _BAR.split(s)]
        if len(parts) != 7:
            raise ValueError(f"{where}: cần 7 cột 'id|nhóm|từ a|nghĩa a|từ b|nghĩa b|ghi chú', có {len(parts)}")
        if by is None:
            raise ValueError(f"{where}: thiếu dòng '# by: ai' / '# by: user' phía trên")
        pid, group, ra, ga, rb, gb, note = parts
        out.append(RawPair(pid, kind, group, _member(ra, ga, where), _member(rb, gb, where), note or None, by))
    return out


# ---------------------------------------------------------------- chữ, furigana, thể từ điển


def to_ruby(word: str, kana: str) -> str:
    """閉まります + しまります → {閉|し}まります (tách kana chung ở hai đầu)."""
    if not CJK.search(word):
        return word
    end = 0
    while end < min(len(word), len(kana)) - 1 and word[-1 - end] == kana[-1 - end]:
        end += 1
    start = 0
    while start < min(len(word), len(kana)) - end - 1 and word[start] == kana[start]:
        start += 1
    w, k = len(word) - end, len(kana) - end
    return f"{word[:start]}{{{word[start:w]}|{kana[start:k]}}}{word[w:]}"


def swap_ending(word: str, kana: str, target: str) -> str | None:
    """Chữ của `target` suy từ word / kana cùng gốc: 閉まります, しまります → しまる ⇒ 閉まる. None: đuôi nằm trong chữ Hán (来ます)."""
    p = 0
    while p < min(len(kana), len(target)) and kana[p] == target[p]:
        p += 1
    tail = kana[p:]
    if not word.endswith(tail):
        return None
    return word[: len(word) - len(tail)] + target[p:]


def word_options(e: VocabEntry) -> list[tuple[str, str]]:
    """Các (chữ, kana) mà mục chứa — mục gộp '夫 /主人' + 'おっと/しゅじん' → 2; mục thường → 1."""
    kanas = _SPLIT.split(e.kana.strip())
    if not e.kanji:
        return [(k, k) for k in kanas]
    words = _SPLIT.split(e.kanji.strip())
    if len(kanas) == len(words):
        return list(zip(words, kanas, strict=True))
    return [(w, k) for w in words for k in kanas]


_KANA_ROWS = ("わいうえお", "かきくけこ", "がぎぐげご", "さしすせそ", "たちつてと", "なにぬねの", "ばびぶべぼ", "まみむめも", "らりるれろ")
# kana → (hàng, cột a i u e o); ざ・だ… cùng cách
_KANA = {c: (r, "aiueo"[i]) for r, row in enumerate([*_KANA_ROWS, "ざじずぜぞ", "だぢづでど"]) for i, c in enumerate(row)}


def pair_ending(intransitive: str, transitive: str) -> WordPairEnding:
    """Kiểu đuôi của cặp từ kana thể từ điển: しまる, しめる → aru-eru. Phần trước đuôi phải giống nhau, trừ kiểu su."""
    a, b = intransitive, transitive
    if b.endswith("す"):
        return "su"
    if a.endswith("る") and b.endswith("る") and a[:-2] == b[:-2]:
        (ra, va), (rb, vb) = _KANA.get(a[-2], (-1, "")), _KANA.get(b[-2], (-2, ""))
        if ra == rb and (va, vb) == ("a", "e"):
            return "aru-eru"

    def stretched(short: str, long: str) -> bool:  # あく → あける: chữ cuối đổi u → e rồi thêm る
        row, col = _KANA.get(short[-1], (-1, ""))
        return col == "u" and long[:-2] == short[:-1] and long.endswith("る") and _KANA.get(long[-2]) == (row, "e")

    if stretched(a, b):
        return "u-eru"
    return "eru-u" if stretched(b, a) else "other"


def _form(row: ConjEntry, form: str) -> str | None:
    return next((f.kana for f in row.forms if f.form == form), None)


# ---------------------------------------------------------------- dựng


class _Builder:
    def __init__(self, vocab: Sequence[VocabEntry], conj: Sequence[ConjEntry]) -> None:
        self.vocab: Mapping[str, VocabEntry] = {e.id: e for e in vocab}
        self.conj: dict[str, ConjEntry] = {a: r for r in conj for a in r.aliases}
        self.conj.update({r.vocab_id: r for r in conj})

    def key(self, e: VocabEntry, kana: str) -> str:
        """Cách đọc để so cùng từ: động từ quy về thể ます (N3 ghi thể từ điển)."""
        row = self.conj.get(e.id)
        return (_form(row, "masu") or kana) if row and e.pos.code in VERBS else kana

    def member(self, m: RawMember, example: tuple[str, str] | None) -> WordPairMember:
        e = self.vocab.get(m.vocab_id)
        if not e:
            raise ValueError(f"{m.vocab_id} không có trong từ vựng")
        options = word_options(e)
        if m.word and m.kana:
            if (m.word, m.kana) not in [*options, *((k, k) for _, k in options)]:
                raise ValueError(f"{e.id}: '{m.word}/{m.kana}' không có trong mục '{e.kanji or e.kana}' ({e.kana})")
            word, kana = m.word, m.kana
        elif len(options) > 1:
            raise ValueError(f"{e.id} gộp nhiều từ ('{e.kanji or e.kana}') — phải ghi '=chữ/kana'")
        else:
            word, kana = options[0]
            if e.display == "kana":
                word = kana

        key = self.key(e, kana)
        for a in m.also:
            other = self.vocab.get(a)
            if not other:
                raise ValueError(f"+{a} không có trong từ vựng")
            if a == e.id or key not in {self.key(other, k) for _, k in word_options(other)}:
                raise ValueError(f"+{a} không cùng từ với {e.id} ({key})")

        dict_form = None
        if e.pos.code in VERBS:
            row = self.conj.get(e.id)
            masu, plain = (_form(row, "masu"), _form(row, "dict")) if row else (None, None)
            if not masu or not plain:
                raise ValueError(f"{e.id}: thiếu bảng chia thể (thể ます / từ điển)")
            masu_word, plain_word = swap_ending(word, kana, masu), swap_ending(word, kana, plain)
            if plain_word is None and row:  # 来ます → 来る: đuôi nằm trong chữ Hán, lấy ruby của bảng chia thể
                plain_word = "".join(s.text for s in parse_ruby(next(f.ruby for f in row.forms if f.form == "dict"), targets=0))
            if masu_word is None or plain_word is None:
                raise ValueError(f"{e.id}: không suy được thể ます / từ điển từ {word}")
            word, kana = masu_word, masu
            dict_form = WordForm(word=plain_word, kana=plain, ruby=to_ruby(plain_word, plain))
        return WordPairMember(
            vocab_id=e.id, also=list(m.also), word=word, kana=kana, ruby=to_ruby(word, kana), dict_form=dict_form,
            gloss_vi=m.gloss, example=WordPairExample(ruby=example[0], vi=example[1]) if example else None,
        )

    def check_example(self, m: WordPairMember) -> str:
        """Câu của cặp tự / tha: [[…]] là một thể của từ. Trả về chữ ngay trước [[ (trợ từ)."""
        assert m.example
        segs = parse_ruby(m.example.ruby)
        got = reading_of([s for s in segs if s.target])
        row = self.conj[m.vocab_id]
        te = _form(row, "te")
        if got not in {f.kana for f in row.forms} and not (te and got.startswith(te)):
            raise ValueError(f"câu của {m.vocab_id}: [[{got}]] không phải thể nào của {m.kana}")
        return m.example.ruby.split("[[")[0][-1:]

    def pair(self, r: RawPair) -> WordPair:
        group = WORD_PAIR_GROUPS.get(r.group)
        if not group or group[0] != r.kind:
            raise ValueError(f"nhóm {r.group!r} không thuộc loại {r.kind}")
        if r.a.vocab_id == r.b.vocab_id:
            raise ValueError("hai vế cùng một mục từ vựng")
        trans = r.kind == "transitivity"
        if trans and set(r.examples) != {"a", "b"}:
            raise ValueError("cặp tự / tha cần đủ câu ví dụ a và b")
        if not trans and r.examples:
            raise ValueError("chỉ cặp tự / tha mới có câu ví dụ riêng")
        a, b = self.member(r.a, r.examples.get("a")), self.member(r.b, r.examples.get("b"))
        if (a.word, a.kana) == (b.word, b.kana):
            raise ValueError("hai vế là cùng một từ")

        contrast = False
        if trans:
            for m, side, want in ((a, "a", "自"), (b, "b", "他")):
                if not m.dict_form:
                    raise ValueError(f"vế {side} ({m.vocab_id}) không phải động từ")
                for vid in (m.vocab_id, *m.also):
                    have = self.vocab[vid].transitivity
                    if have and want not in have:
                        raise ValueError(f"vế {side}: {vid} là ({have}), không phải ({want})")
            contrast = (self.check_example(a), self.check_example(b)) == ("が", "を")
            if not contrast and not r.note:
                raise ValueError("câu không theo mẫu …が[[a]] / …を[[b]] → phải có ghi chú giải thích trợ từ")

        entries = [self.vocab[r.a.vocab_id], self.vocab[r.b.vocab_id]]
        n3 = [e for e in entries if e.book == "n3"]
        lesson = max(e.lesson for e in (n3 or entries))
        return WordPair(
            id=r.id, kind=r.kind, group=r.group, level="n3" if n3 else "n5" if lesson <= 25 else "n4", lesson=lesson,  # type: ignore[arg-type]
            a=a, b=b, particle_contrast=contrast,
            ending=pair_ending(a.dict_form.kana, b.dict_form.kana) if trans and a.dict_form and b.dict_form else None,
            note_vi=r.note,
            source="user" if r.by == "user" else "ai-draft", review="user" if r.by == "user" else "auto",
        )


def build_word_pairs(
    raws: Sequence[RawPair], vocab: Sequence[VocabEntry], conj: Sequence[ConjEntry]
) -> tuple[WordPairFile, WordPairReport]:
    rep = WordPairReport()
    builder = _Builder(vocab, conj)
    pairs: list[WordPair] = []
    ids: set[str] = set()
    seen: dict[tuple[str, frozenset[tuple[str, str]]], str] = {}
    for r in raws:
        if r.id in ids:
            rep.errors.append(f"{r.id}: id trùng")
            continue
        ids.add(r.id)
        try:
            p = builder.pair(r)
        except ValidationError as ex:
            rep.errors.extend(f"{r.id}: {'.'.join(map(str, e['loc']))}: {e['msg']}" for e in ex.errors())
            continue
        except (ValueError, RubyError) as ex:
            rep.errors.append(f"{r.id}: {ex}")
            continue
        words = (p.kind, frozenset({(p.a.word, p.a.kana), (p.b.word, p.b.kana)}))
        if words in seen:
            rep.errors.append(f"{r.id}: trùng hai từ với {seen[words]} (cùng loại {p.kind})")
            continue
        seen[words] = r.id
        pairs.append(p)
    order = list(WORD_PAIR_GROUPS)
    pairs.sort(key=lambda p: (KINDS.index(p.kind), order.index(p.group), _LEVELS.index(p.level), p.lesson))
    groups = [WordPairGroupDef(id=g, kind=k, name_vi=name) for g, (k, name) in WORD_PAIR_GROUPS.items()]  # type: ignore[arg-type]
    return WordPairFile(groups=groups, pairs=pairs), rep


# ---------------------------------------------------------------- đối chiếu / gợi ý từ JMdict (lệnh check-word-pairs)


def jm_transitivity(word: str, kana: str, jmdict: Mapping[str, Sequence[JmEntry]]) -> set[str]:
    """{'自', '他'} JMdict ghi cho động từ (thể từ điển); ∅ = không có mục."""
    pos = {p for e in jmdict.get(kana, []) if word in e.kanji or word == kana for p in e.pos}
    return {t for t, tag in (("自", "intransitive verb"), ("他", "transitive verb")) if tag in pos}


def check_transitivity(doc: WordPairFile, jmdict: Mapping[str, Sequence[JmEntry]]) -> list[str]:
    """Cặp tự / tha trái với JMdict (hoặc JMdict không ghi)."""
    out: list[str] = []
    for p in doc.pairs:
        if p.kind != "transitivity":
            continue
        for m, want in ((p.a, "自"), (p.b, "他")):
            assert m.dict_form
            have = jm_transitivity(m.dict_form.word, m.dict_form.kana, jmdict)
            if want not in have:
                out.append(f"{p.id}: {m.dict_form.word} — JMdict ghi {'/'.join(sorted(have)) or 'không có'}, cặp ghi {want}")
    return out


def suggest_pairs(
    doc: WordPairFile, vocab: Sequence[VocabEntry], conj: Sequence[ConjEntry],
    jmdict: Mapping[str, Sequence[JmEntry]], antonyms: Mapping[str, Sequence[str]],
) -> tuple[list[str], list[str]]:
    """Cặp đủ hai vế trong từ vựng mà chưa có: (trái nghĩa theo thẻ <ant>, tự / tha chung chữ Hán đầu). Chỉ để người chọn."""
    b = _Builder(vocab, conj)
    words: dict[str, tuple[str, str]] = {}  # chữ (động từ: thể từ điển) → (kana, id)
    verbs: list[tuple[str, str, str]] = []
    for e in vocab:
        for w, k in word_options(e):
            m = b.member(RawMember(e.id, (), w, k, "-"), None)
            form = m.dict_form or m
            if form.word not in words and m.dict_form:
                verbs.append((form.word, form.kana, e.id))
            words.setdefault(form.word, (form.kana, e.id))
    done = {frozenset({x, y}) for p in doc.pairs for x in (p.a.vocab_id, *p.a.also) for y in (p.b.vocab_id, *p.b.also)}
    ants: dict[frozenset[str], str] = {}
    for w, (_, vid) in words.items():
        for a in antonyms.get(w, []):
            if a in words and a != w and frozenset({vid, words[a][1]}) not in done:
                ants.setdefault(frozenset({w, a}), f"{w} ({vid}) – {a} ({words[a][1]})")
    trans: list[str] = []
    kinds = {w: jm_transitivity(w, k, jmdict) for w, k, _ in verbs}
    for w, k, vid in verbs:
        for w2, k2, vid2 in verbs:
            if (kinds[w], kinds[w2]) == ({"自"}, {"他"}) and CJK.match(w) and w[0] == w2[0] and k[0] == k2[0] \
                    and frozenset({vid, vid2}) not in done:
                trans.append(f"{w} ({vid}) – {w2} ({vid2})")
    return list(ants.values()), trans
