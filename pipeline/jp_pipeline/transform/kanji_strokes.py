"""KanjiVG (CC BY-SA 3.0) → thứ tự nét viết cho từng chữ trong kanji.json.

Mỗi SVG KanjiVG: các <path id="kvg:XXXXX-sN"> theo thứ tự viết (N = 1, 2, …), kèm
<g id="kvg:StrokeNumbers_XXXXX"> chứa vị trí số thứ tự nét. Chỉ giữ path + kiểu nét + vị trí số;
bỏ chú thích, DOCTYPE, nhóm thành phần (web tự vẽ SVG từ dữ liệu này).
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET

from pydantic import BaseModel

from jp_pipeline.schemas import KanjiComponent, KanjiEntry, KanjiStroke, KanjiStrokes
from jp_pipeline.transform.vocab_text import capitalize_vi

SVG_NS = "{http://www.w3.org/2000/svg}"
_STROKE_ID = re.compile(r"-s(\d+)$")
_MATRIX = re.compile(r"matrix\(\s*1\s+0\s+0\s+1\s+([-\d.]+)\s+([-\d.]+)\s*\)")
_DOCTYPE = re.compile(r"<!DOCTYPE.*?\]>", re.DOTALL)


class StrokeReport(BaseModel):
    total: int
    missing: list[str]  # chữ không có trong KanjiVG
    count_mismatch: dict[str, tuple[int, int]]  # 字: (số nét KanjiVG, số nét KANJIDIC2)


def kanjivg_filename(ch: str) -> str:
    """体 → 'kanji/04f53.svg' (mã Unicode 5 chữ số hex, chữ thường)."""
    return f"kanji/{ord(ch):05x}.svg"


def parse_kanjivg_svg(text: str) -> list[KanjiStroke]:
    """Đọc một SVG KanjiVG → danh sách nét theo thứ tự viết. Lỗi cấu trúc → ValueError (không bỏ qua)."""
    root = ET.fromstring(_DOCTYPE.sub("", text, count=1))
    paths: list[tuple[int, str, str | None]] = []
    nums: list[tuple[float, float]] = []
    for el in root.iter():
        if el.tag == f"{SVG_NS}path":
            m = _STROKE_ID.search(el.get("id", ""))
            if m is None:
                raise ValueError(f"path không có id nét: {el.get('id')!r}")
            kvg_type = next((v for k, v in el.attrib.items() if k.endswith("type")), None)
            paths.append((int(m.group(1)), el.get("d", ""), kvg_type or None))
        elif el.tag == f"{SVG_NS}text":
            m = _MATRIX.search(el.get("transform", ""))
            if m is None:
                raise ValueError(f"không đọc được vị trí số nét: {el.get('transform')!r}")
            nums.append((float(m.group(1)), float(m.group(2))))
    paths.sort(key=lambda p: p[0])
    if [p[0] for p in paths] != list(range(1, len(paths) + 1)):
        raise ValueError(f"thứ tự nét không liên tục: {[p[0] for p in paths]}")
    if len(nums) != len(paths):
        raise ValueError(f"{len(paths)} nét nhưng {len(nums)} số thứ tự")
    return [KanjiStroke(d=d, type=t, num=[x, y]) for (_, d, t), (x, y) in zip(paths, nums, strict=True)]


def _kvg(el: ET.Element, name: str) -> str | None:
    return next((v for k, v in el.attrib.items() if k.endswith("}" + name) or k == name), None)


def _stroke_nums(el: ET.Element) -> list[int]:
    out: list[int] = []
    for p in el.iter(f"{SVG_NS}path"):
        m = _STROKE_ID.search(p.get("id", ""))
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def parse_components(text: str) -> list[tuple[str, str | None, list[int]]]:
    """Thành phần của chữ: nhóm <g kvg:element> ngoài cùng; nhóm không tên (hoặc mã ngoài Unicode
    'CDP-8BC4') → đi sâu vào trong lấy nhóm có tên (親 = [立 木] 見 → 立 + 木 + 見).
    Nhóm tách đôi (`kvg:part`, vd 囗 bao quanh 玉 trong 国) gộp lại; phần tử lặp (品 = 口 口 口) giữ riêng.
    Chữ không tách được (< 2 thành phần) → []."""
    root = ET.fromstring(_DOCTYPE.sub("", text, count=1))
    top = next((g for g in root.iter(f"{SVG_NS}g") if re.fullmatch(r"kvg:[0-9a-f]+", g.get("id", ""))), None)
    if top is None:
        return []
    found: list[tuple[str, str | None, list[int]]] = []
    split: dict[tuple[str, str | None], int] = {}  # phần tử tách đôi → vị trí trong found

    def walk(parent: ET.Element) -> None:
        for g in parent:
            if g.tag != f"{SVG_NS}g":
                continue
            el = _kvg(g, "element")
            if el is None or len(el) != 1:
                walk(g)
                continue
            key, part, nums = (el, _kvg(g, "original")), _kvg(g, "part"), _stroke_nums(g)
            if part is not None and part != "1" and key in split:
                found[split[key]][2].extend(nums)
                continue
            if part is not None:
                split[key] = len(found)
            found.append((*key, nums))

    walk(top)
    comps = [(el, orig, sorted(set(nums))) for el, orig, nums in found if nums]
    return comps if len(comps) >= 2 else []


Component = tuple[str, str | None, list[int]]

# kvg:original gây hiểu nhầm (儿 ghi gốc 八, 冫 ghi gốc 二, ⺍ ghi gốc kana つ) → bỏ, lấy tên theo dạng viết
WRONG_ORIGINAL = {("儿", "八"), ("冫", "二"), ("⺍", "つ")}


def parse_component_splits(text: str, name: str = "") -> dict[str, list[Component]]:
    """enrichment/kanji/components/splits-*.txt — `字|thành phần[<gốc]:1-3,5|…` → {字: thành phần}.
    `字|` = chữ đơn. Sai cú pháp, chữ lặp, hai thành phần trùng nét → lỗi."""
    out: dict[str, list[Component]] = {}
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        ch, sep, rest = line.partition("|")
        if not sep or len(ch) != 1 or ch in out:
            raise ValueError(f"{name}:{n}: cần `字|thành phần:nét|…`, mỗi chữ một dòng: {line!r}")
        comps: list[Component] = []
        used: set[int] = set()
        for item in filter(None, rest.split("|")):
            m = re.fullmatch(r"(.)(?:<(.))?:(\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*)", item)
            if m is None:
                raise ValueError(f"{name}:{n}: thành phần sai cú pháp: {item!r}")
            nums: list[int] = []
            for r in m[3].split(","):
                lo, _, hi = r.partition("-")
                nums.extend(range(int(lo), int(hi or lo) + 1))
            if not nums or used & set(nums):
                raise ValueError(f"{name}:{n}: nét rỗng hoặc trùng giữa hai thành phần: {item!r}")
            used |= set(nums)
            comps.append((m[1], m[2], sorted(nums)))
        out[ch] = comps
    return out


def parse_component_names(text: str, name: str = "") -> dict[str, tuple[str | None, str | None, str]]:
    """enrichment/kanji/components/names-*.txt — `thành phần|TÊN|nghĩa` → {thành phần: (tên, nghĩa, nguồn)}.
    Header `# by: ai|user`. Tên / nghĩa để trống → None."""
    by = "user" if re.search(r"^# by:\s*user\s*$", text, re.M) else "ai-draft"
    out: dict[str, tuple[str | None, str | None, str]] = {}
    for n, raw in enumerate(text.splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        f = [x.strip() for x in line.split("|")]
        if len(f) != 3 or len(f[0]) != 1 or not (f[1] or f[2]) or f[0] in out:
            raise ValueError(f"{name}:{n}: cần `thành phần|TÊN|nghĩa`, mỗi thành phần một dòng: {line!r}")
        out[f[0]] = (f[1] or None, f[2] or None, by)
    return out


def missing_in_story(story: str, components: list[KanjiComponent]) -> list[str]:
    """Thành phần ≥ 2 nét mà câu chuyện không nhắc tới (dạng viết hoặc dạng gốc)."""
    return [c.char for c in components
            if len(c.strokes) >= 2 and c.char not in story and not (c.original and c.original in story)]


class TreeNode(BaseModel):
    element: str  # kvg:element (dạng viết, vd 亻)
    original: str | None  # kvg:original (dạng gốc, vd 人)
    radical: str | None  # kvg:radical: general | tradit | nelson | …
    depth: int  # 0 = chính chữ


def parse_element_tree(text: str) -> list[TreeNode]:
    """Mọi nhóm <g kvg:element> ở mọi độ sâu (duyệt trước), kể cả chính chữ (depth 0)."""
    root = ET.fromstring(_DOCTYPE.sub("", text, count=1))
    top = next((g for g in root.iter(f"{SVG_NS}g") if re.fullmatch(r"kvg:[0-9a-f]+", g.get("id", ""))), None)
    if top is None:
        return []
    out: list[TreeNode] = []

    def walk(g: ET.Element, depth: int) -> None:
        el = _kvg(g, "element")
        if el is not None:
            out.append(TreeNode(element=el, original=_kvg(g, "original"), radical=_kvg(g, "radical"), depth=depth))
        for child in g:
            if child.tag == f"{SVG_NS}g":
                walk(child, depth + (1 if el is not None else 0))

    walk(top, 0)
    return out


def build_strokes(
    kanji: list[KanjiEntry],
    svgs: dict[str, str],
    names: dict[str, tuple[str | None, str | None]] | None = None,
    splits: dict[str, list[Component]] | None = None,
    extra_names: dict[str, tuple[str | None, str | None, str]] | None = None,
) -> tuple[list[KanjiStrokes], StrokeReport]:
    """svgs: {字: nội dung SVG} (chỉ những chữ có trong KanjiVG).
    names: {thành phần: (tên Hán-Việt, nghĩa)} — tra theo dạng gốc trước (亻 → 人), rồi dạng viết.
    splits: tách tay, thay kết quả tự động. extra_names: tên bổ sung theo dạng viết, ưu tiên hơn `names`."""
    names, splits, extra_names = names or {}, splits or {}, extra_names or {}
    if unknown := sorted(set(splits) - {k.char for k in kanji}):
        raise ValueError(f"components/splits: chữ không có trong kanji.json: {''.join(unknown)}")
    out: list[KanjiStrokes] = []
    missing: list[str] = []
    mismatch: dict[str, tuple[int, int]] = {}
    for k in kanji:
        svg = svgs.get(k.char)
        if svg is None:
            missing.append(k.char)
            continue
        try:
            strokes = parse_kanjivg_svg(svg)
        except (ValueError, ET.ParseError) as e:
            raise ValueError(f"KanjiVG {k.char}: {e}") from e
        if k.strokes is not None and len(strokes) != k.strokes:
            mismatch[k.char] = (len(strokes), k.strokes)
        comps = []
        for el, orig, nums in splits[k.char] if k.char in splits else parse_components(svg):
            if nums[-1] > len(strokes):
                raise ValueError(f"components/splits {k.char}: nét {nums[-1]} vượt quá {len(strokes)} nét")
            if (el, orig) in WRONG_ORIGINAL:
                orig = None
            base = names.get(orig or el) or names.get(el) or (None, None)
            name_vi, meaning_vi, source = extra_names.get(el) or (*base, None)
            comps.append(KanjiComponent(char=el, original=orig if orig != el else None, strokes=nums,
                                        name_vi=name_vi, meaning_vi=capitalize_vi(meaning_vi) if meaning_vi else None,
                                        name_source=source))
        out.append(KanjiStrokes(id=k.id, char=k.char, strokes=strokes, components=comps))
    return out, StrokeReport(total=len(out), missing=missing, count_mismatch=mismatch)
