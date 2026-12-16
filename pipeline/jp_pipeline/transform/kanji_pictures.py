"""Hình gợi nhớ của chữ đơn / thành phần: enrichment/kanji/pictures/<chữ>.svg → data/kanji/pictures.json.

SVG vẽ trên viewBox 109×109 của KanjiVG để web chồng nét chữ lên hình. Nội dung được nhúng thẳng vào HTML
nên chỉ nhận các thẻ / thuộc tính hình học trong danh sách; màu qua class (token ở web), không màu thô.
"""

from __future__ import annotations

import re
import xml.etree.ElementTree as ET

from jp_pipeline.schemas import KanjiPicture

SVG = "{http://www.w3.org/2000/svg}"
TAGS = {"g", "path", "circle", "ellipse", "rect", "line"}
GEOMETRY = {"d", "cx", "cy", "r", "rx", "ry", "x", "y", "x1", "y1", "x2", "y2", "width", "height"}
COLORS = {"sun", "leaf", "leaf-dark", "wood", "wood-light", "water", "cloud", "red", "skin", "navy", "ground",
          "ink", "paper"}
CLASSES = {f"{p}-{c}" for p in "fs" for c in COLORS} | {"w3", "w5", "w8", "w10"}
_GEO_VALUE = re.compile(r"[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s-]+")


def _render(el: ET.Element, where: str) -> str:
    tag = el.tag.removeprefix(SVG)
    if tag not in TAGS or (el.text or "").strip() or (el.tail or "").strip():
        raise ValueError(f"{where}: thẻ không cho phép hoặc có chữ bên trong: <{tag}>")
    attrs: list[str] = []
    for k, v in el.attrib.items():
        ok = set(v.split()) <= CLASSES if k == "class" else k in GEOMETRY and _GEO_VALUE.fullmatch(v)
        if not ok:
            raise ValueError(f"{where}: thuộc tính không cho phép: {k}={v!r}")
        attrs.append(f' {k}="{v}"')
    inner = "".join(_render(c, where) for c in el)
    return f"<{tag}{''.join(attrs)}>{inner}</{tag}>"


def parse_picture(char: str, text: str) -> KanjiPicture:
    """`<svg viewBox="0 0 109 109" data-by="ai|user" data-label="…" [data-scene="true"]>` → KanjiPicture. Sai quy ước → lỗi."""
    where = f"pictures/{char}.svg"
    root = ET.fromstring(text)
    label, by = (root.get("data-label") or "").strip(), root.get("data-by")
    if root.tag != f"{SVG}svg" or root.get("viewBox") != "0 0 109 109":
        raise ValueError(f"{where}: cần <svg viewBox=\"0 0 109 109\">")
    if not label or by not in ("ai", "user") or len(char) != 1 or len(root) == 0:
        raise ValueError(f"{where}: cần tên file 1 chữ, data-label, data-by=ai|user và nội dung")
    scene = root.get("data-scene")
    if scene not in (None, "true"):
        raise ValueError(f"{where}: data-scene chỉ nhận \"true\"")
    return KanjiPicture(char=char, label_vi=label, body="".join(_render(c, where) for c in root),
                        scene=scene == "true",
                        source="user" if by == "user" else "ai-draft")
