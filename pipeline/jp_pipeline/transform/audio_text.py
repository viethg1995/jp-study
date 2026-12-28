"""Chuẩn hoá văn bản đưa vào TTS và so cách đọc (hàm thuần — plan/audio-tu-vung Q2).

Từ: gửi chữ như data (kanji nếu có) để engine chọn đúng ngữ điệu theo từ điển (箸 ハ'シ / 橋 ハシ'),
rồi so cách đọc engine hiểu với `kana`. Lệch → đọc theo kana (`kana-fallback`).
Câu ví dụ: bỏ [[ ]] và furigana; kana kỳ vọng ghép từ phần furigana.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass

from jp_pipeline.schemas import AudioMode, PitchPairMember, VocabEntry, VocabExample, WordPair
from jp_pipeline.transform.examples import parse_ruby, reading_of, surface

# Mora âm vị: (phụ âm, nguyên âm) — engine trả về mỗi mora; nguyên âm vô thanh viết hoa (I, U).
Mora = tuple[str, str]

_SLOT = re.compile(r"[～〜~]")
_SEP = re.compile(r"\s*[/／]\s*")  # 夫/主人, おじいさん／おじいちゃん → đọc lần lượt, ngắt bằng 、
_SPACES = re.compile(r"[\s　]+")
# Ký tự không phải kana / dấu câu → engine tự đọc (số, chữ Latin…), kana không còn là "cách đọc chuẩn"
_NON_KANA = re.compile(r"[^ぁ-ゖァ-ヺー・、。，．・！？!?「」『』（）()…\s]")
_EDGE_PUNCT = re.compile(r"^[、，,\s]+|[、，,\s]+$")


@dataclass(frozen=True)
class TtsText:
    id: str
    text: str  # gửi engine (chữ như data)
    kana: str  # cách đọc kỳ vọng
    mode: AudioMode  # mode dự kiến trước khi đối chiếu: text | text-unchecked | kana | override


def clean(s: str) -> str:
    """Bỏ ký hiệu chỗ trống ～, gộp khoảng trắng, '/' → '、'."""
    s = _SLOT.sub("", s)
    s = _SEP.sub("、", s)
    s = _SPACES.sub(" ", s).strip()
    s = _EDGE_PUNCT.sub("", s)
    return s.replace(" 、", "、").replace("、 ", "、")


def checkable(kana: str) -> bool:
    """Kana kỳ vọng chỉ gồm kana/dấu câu → đối chiếu được với cách đọc engine."""
    return not _NON_KANA.search(kana)


def word_text(entry: VocabEntry, overrides: dict[str, str]) -> TtsText:
    kana = clean(entry.kana)
    if entry.id in overrides:
        return TtsText(entry.id, overrides[entry.id], kana, "override")
    if not entry.kanji:
        return TtsText(entry.id, kana, kana, "kana")
    text = clean(entry.kanji)
    return TtsText(entry.id, text, kana, "text" if checkable(kana) else "text-unchecked")


def _sentence(item_id: str, ruby: str, overrides: dict[str, str]) -> TtsText:
    segs = parse_ruby(ruby)
    text, kana = surface(segs), reading_of(segs)
    if item_id in overrides:
        return TtsText(item_id, overrides[item_id], kana, "override")
    return TtsText(item_id, text, kana, "text" if checkable(kana) else "text-unchecked")


def example_text(example: VocabExample, overrides: dict[str, str]) -> TtsText:
    return _sentence(example.id, example.ruby, overrides)


def word_pair_texts(pair: WordPair, overrides: dict[str, str]) -> list[TtsText]:
    """Câu ví dụ của cặp tự / tha (plan/cap-tu): <id cặp>-a / -b. Loại cặp khác không có câu → rỗng."""
    return [_sentence(f"{pair.id}-{side}", m.example.ruby, overrides)
            for side, m in (("a", pair.a), ("b", pair.b)) if m.example]


def pair_text(member: PitchPairMember, particle: str | None) -> TtsText:
    """Mục nghe phân biệt trọng âm (<id>-p): từ + が (danh từ) hoặc thể từ điển, trọng âm ép theo từ điển."""
    tail = particle or ""
    return TtsText(member.audio_id, f"acc:{member.accent}:{member.word}{tail}", member.kana + tail, "override")


def source_hash(t: TtsText, engine: str, speaker: int, speed: float, kbps: int) -> str:
    """Hash nguồn: đổi chữ/kana/override/giọng/engine/tốc độ/bitrate → sinh lại file."""
    key = "|".join([t.text, t.kana, t.mode, engine, str(speaker), f"{speed:.3f}", str(kbps)])
    return hashlib.sha1(key.encode("utf-8")).hexdigest()[:16]


def _norm(moras: list[Mora]) -> list[Mora]:
    """Đưa về dạng so được: nguyên âm thường; は/へ/を trợ từ ≡ わ/え/お; âm dài えい≡ええ, おう≡おお."""
    out: list[Mora] = []
    for c, v in moras:
        c, v = c or "", v.lower()
        if (c, v) == ("h", "a"):
            c = "w"
        elif (c, v) in {("h", "e"), ("w", "o")}:
            c = ""
        if not c and out and (out[-1][1], v) in {("e", "i"), ("o", "u")}:
            v = out[-1][1]
        out.append((c, v))
    return out


def same_reading(a: list[Mora], b: list[Mora]) -> bool:
    return _norm(a) == _norm(b)


def voice_accent_ok(said: int, moras: int, allowed: list[int]) -> bool:
    """Trọng âm engine (1…số mora; 平板 và 尾高 đều ghi = số mora) có nằm trong các kiểu từ điển không."""
    return bool(({0, moras} if said == moras else {said}) & set(allowed))


def parse_overrides(text: str) -> dict[str, str]:
    """'id|văn bản|ghi chú' mỗi dòng; '#' là chú thích. Lỗi định dạng / trùng id → ValueError."""
    out: dict[str, str] = {}
    for n, line in enumerate(text.splitlines(), 1):
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        parts = [p.strip() for p in line.split("|")]
        if len(parts) < 2 or not parts[0] or not parts[1]:
            raise ValueError(f"overrides dòng {n}: cần 'id|văn bản|ghi chú': {line!r}")
        if parts[0] in out:
            raise ValueError(f"overrides dòng {n}: trùng id {parts[0]}")
        out[parts[0]] = parts[1]
    return out


# ---------------------------------------------------------------- nghe duyệt (Q5)

NEEDS_REVIEW: frozenset[str] = frozenset({"kana-fallback", "text-unchecked", "override"})


@dataclass(frozen=True)
class ReviewRow:
    id: str
    lesson: str  # "Minna 5" / "N3 2"
    mode: str
    text: str
    kana: str
    meaning: str
    file: str  # đường dẫn tương đối trong data/audio/
    hash: str


def pick_review(rows: list[ReviewRow], reviewed: set[str], rate: float, seed: int = 0) -> list[ReviewRow]:
    """Mục cần nghe: mọi mode đáng ngờ chưa duyệt + mẫu ngẫu nhiên `rate` mỗi bài (cố định theo seed, ≥ 1 mục/bài)."""
    import random

    must = [r for r in rows if r.mode in NEEDS_REVIEW and r.id not in reviewed]
    rest: dict[str, list[ReviewRow]] = {}
    for r in rows:
        if r.mode not in NEEDS_REVIEW and r.id not in reviewed:
            rest.setdefault(r.lesson, []).append(r)
    rng = random.Random(seed)
    sample = [x for lesson in sorted(rest) for x in rng.sample(rest[lesson], max(1, round(len(rest[lesson]) * rate)))]
    keep = {r.id for r in must} | {r.id for r in sample}
    return [r for r in rows if r.id in keep]


def parse_reviewed(text: str) -> dict[str, str]:
    """enrichment/audio/reviewed.txt: mỗi dòng 'id hash' — file có hash đó đã nghe, đọc đúng ('#' chú thích).
    Ghi kèm hash để file sinh lại (đổi chữ / giọng) tự về chưa duyệt. Thiếu hash / trùng id → ValueError."""
    out: dict[str, str] = {}
    for n, line in enumerate(text.splitlines(), 1):
        line = line.split("#", 1)[0].strip()
        if not line:
            continue
        parts = line.split()
        if len(parts) != 2 or parts[0] in out:
            raise ValueError(f"reviewed dòng {n}: cần 'id hash' và không trùng id: {line!r}")
        out[parts[0]] = parts[1]
    return out


def review_html(rows: list[ReviewRow], audio_root: str) -> str:
    """Trang nghe duyệt (mở bằng trình duyệt): bảng id · chữ · kana · nghĩa · lý do · nút nghe."""
    from html import escape

    why = {"kana-fallback": "engine đọc chữ sai → đọc theo kana", "text-unchecked": "có số / chữ Latin, chưa đối chiếu",
           "override": "văn bản ép (overrides.txt)", "text": "mẫu ngẫu nhiên", "kana": "mẫu ngẫu nhiên"}
    out = [
        "<!doctype html><meta charset=utf-8><title>Nghe duyệt audio từ vựng</title>",
        "<style>body{font:15px sans-serif;margin:1rem}td{border-bottom:1px solid #ddd;padding:4px 6px;vertical-align:middle}"
        ".ja{font-size:1.1rem}</style>",
        f"<h1>Nghe duyệt audio ({len(rows)} mục)</h1>",
        "<p>Đúng → chép cột cuối (<code>id hash</code>) vào <code>pipeline/enrichment/audio/reviewed.txt</code>. Sai → thêm dòng "
        "<code>id|văn bản đúng|ghi chú</code> vào <code>overrides.txt</code> rồi chạy lại <code>build-audio</code>.</p><table>",
    ]
    for r in rows:
        out.append(
            f"<tr><td>{escape(r.id)}</td><td>{escape(r.lesson)}</td><td class=ja>{escape(r.text)}</td>"
            f"<td class=ja>{escape(r.kana)}</td><td>{escape(r.meaning)}</td><td>{escape(why.get(r.mode, r.mode))}</td>"
            f"<td><audio controls preload=none src='{escape(audio_root)}/{escape(r.file)}'></audio></td>"
            f"<td><code>{escape(r.id)} {escape(r.hash)}</code></td></tr>"
        )
    out.append("</table>")
    return "\n".join(out) + "\n"
