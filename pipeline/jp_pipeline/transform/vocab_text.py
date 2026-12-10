"""Chuẩn hóa chuỗi kana / nghĩa từ vựng (hàm thuần, dùng trong build).

- Ký hiệu chỗ trống: nguồn viết lẫn ~ ～ ― － và '-' → thống nhất '～'.
- Nghĩa → senses: tách theo ';', mỗi nghĩa tách cụm [ngữ cảnh] ở CUỐI ('gọi [điện thoại]').
  Ngoặc ở giữa câu ('món [cơm] ca-ri', '[tiền thừa] ra') là chữ có thể lược → giữ nguyên trong text.
"""

from __future__ import annotations

import re

from jp_pipeline.schemas import Sense

SLOT = "～"
_SLOT_CHARS = re.compile(r"[~―－〜]")  # 〜 (U+301C) sách N3 hay dùng
# '-' là chỗ trống khi đứng đầu chuỗi / sau khoảng trắng hoặc '(' và trước chữ: '-giờ', '- phút', '(- lần)'
_SLOT_HYPHEN = re.compile(r"(?:(?<=^)|(?<=[\s(]))-(?=\s?[^\W\d_])")
# '-' đứng một mình cuối cụm: 'năm -', 'thứ - , số -'
_SLOT_HYPHEN_END = re.compile(r"(?<=\s)-(?=\s*(?:$|[,;()]))")
# 'ー' (trường âm) ở ĐẦU kana/kanji là chỗ trống: 'ーねん', 'ー年' (không đụng 'ー' giữa từ: コーヒー)
_SLOT_LEADING_CHOON = re.compile(r"^ー")
_TRAILING_CONTEXT = re.compile(r"^(?P<text>.*?\S)\s*(?P<ctx>(?:\[[^\[\]]*\]\s*,?\s*)+)$")


def normalize_slots(s: str) -> str:
    """'~ này' / '― tuổi' / '-giờ' → '～ này' / '～ tuổi' / '～giờ'."""
    s = _SLOT_CHARS.sub(SLOT, s)
    s = _SLOT_HYPHEN_END.sub(SLOT, _SLOT_HYPHEN.sub(SLOT, s))
    return _SLOT_LEADING_CHOON.sub(SLOT, s)


def _split_top(s: str, sep: str = ";") -> list[str]:
    """Tách theo sep, bỏ qua sep nằm trong () hoặc []."""
    parts, depth, cur = [], 0, []
    for ch in s:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        if ch == sep and depth == 0:
            parts.append("".join(cur))
            cur = []
        else:
            cur.append(ch)
    parts.append("".join(cur))
    return [p.strip() for p in parts if p.strip()]


SENSE_SEP = " / "


def join_senses(meaning: str) -> str:
    """Nghĩa khác hẳn nhau hiển thị cách bằng ' / ' (nguồn/lớp sửa viết ';'): 'Quan tâm; Hứng thú' → 'Quan tâm / Hứng thú'.
    ';' trong () hoặc [] giữ nguyên. Từ sát nghĩa vẫn cách bằng ','."""
    return SENSE_SEP.join(_split_top(meaning))


def _capitalize_one(s: str) -> str:
    """Viết hoa chữ cái đầu của một cụm nghĩa. Mở đầu bằng '(' / '[' → hoa chữ đầu bên trong ('(Tôi) đến từ ～').
    Mở đầu bằng ～, số hay ký hiệu khác → giữ nguyên ('～ tuổi', '2,3 ngày')."""
    i = 1 if s[:1] in "([" else 0
    if i < len(s) and s[i].isalpha() and s[i].islower():
        return s[:i] + s[i].upper() + s[i + 1:]
    return s


def capitalize_vi(meaning: str) -> str:
    """Viết hoa chữ cái đầu MỖI cụm nghĩa cách bằng ' / ' (bỏ qua ' / ' trong () hoặc []):
    'ngày, mặt trời / nhật bản' → 'Ngày, mặt trời / Nhật bản'. Chỉ đổi chữ đầu, phần còn lại giữ nguyên."""
    parts, depth, start = [], 0, 0
    for i, ch in enumerate(meaning):
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        elif depth == 0 and meaning.startswith(SENSE_SEP, i):
            parts.append(meaning[start:i])
            start = i + len(SENSE_SEP)
    parts.append(meaning[start:])
    return SENSE_SEP.join(_capitalize_one(p) for p in parts)


def split_senses(meaning: str) -> list[Sense]:
    """Nghĩa → senses; text mỗi nghĩa viết hoa chữ đầu (capitalize_vi), ngữ cảnh giữ nguyên."""
    out: list[Sense] = []
    for part in _split_top(meaning):
        m = _TRAILING_CONTEXT.match(part)
        if m:
            ctx = ", ".join(c.strip() for c in re.findall(r"\[([^\[\]]*)\]", m.group("ctx")) if c.strip())
            out.append(Sense(text=capitalize_vi(m.group("text").strip()), context=ctx or None))
        else:
            out.append(Sense(text=capitalize_vi(part), context=None))
    return out
