"""Đọc các từ điển mở (JMdict, KANJIDIC2, Unihan) thành index gọn, cache JSON.

Nguồn (tải về sources/dictionaries/, gitignored):
  JMdict_e.gz        — EDRDG, CC BY-SA 4.0   http://ftp.edrdg.org/pub/Nihongo/JMdict_e.gz
  kanjidic2.xml.gz   — EDRDG, CC BY-SA 4.0   http://www.edrdg.org/kanjidic/kanjidic2.xml.gz
  Unihan.zip         — Unicode, Unicode License  (trường kVietnamese = âm Hán-Việt)
  jlpt/n1.csv…n5.csv — danh sách JLPT của Jonathan Waller (tanos.co.uk, CC BY), bản gắn jmdict_seq:
                       https://github.com/stephenmk/yomitan-jlpt-vocab/tree/main/original_data
  unidic/unidic-lite-1.0.8.tar.gz — UniDic 2.1.2, © The UniDic Consortium, BSD (trọng âm, nguồn chính)
                       https://pypi.org/project/unidic-lite/1.0.8/ (sdist, ghim UNIDIC_SHA256)
  kanjium/accents.txt — Kanjium, Uros O., CC BY-SA 4.0 (trọng âm, đối chiếu), commit 685d4d7
                       https://github.com/mifunetoshiro/kanjium/blob/master/data/source_files/raw/accents.txt

Index cache ở sources/dictionaries/_index/, tự build lại khi file nguồn mới hơn.
"""

from __future__ import annotations

import csv
import gzip
import hashlib
import io
import json
import struct
import tarfile
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

from pydantic import BaseModel

from jp_pipeline.transform.accent import AccentIndex, AccentSense, parse_kanjium, parse_unidic

COMMON_PRI = {"news1", "ichi1", "spec1", "spec2", "gai1"}
UK_MISC = "word usually written using kana alone"


class JmEntry(BaseModel):
    seq: int
    kanji: list[str]  # dạng kanji áp dụng cho cách đọc này, phổ biến trước
    common_kanji: list[str] = []  # các dạng kanji có ke_pri thông dụng (代わる trong mục 変わる)
    common: bool
    common_reading: bool = False  # chính cách đọc này có re_pri thông dụng (王女 おうじょ có, おうにょ không)
    uk: bool  # JMdict đánh dấu "thường viết bằng kana"
    pos: list[str]
    gloss: list[str]  # nghĩa tiếng Anh (sense đầu), tối đa 3


class KanjiInfo(BaseModel):
    char: str
    on: list[str]
    kun: list[str]
    meanings_en: list[str]
    strokes: int | None
    grade: int | None
    jlpt_old: int | None  # thang JLPT cũ 1–4 của KANJIDIC2 (4 ≈ N5)
    radical: int | None


def nfc(s: str) -> str:
    return unicodedata.normalize("NFC", s)


# ---------------------------------------------------------------- JMdict


def build_jmdict_index(gz_path: Path) -> dict[str, list[JmEntry]]:
    """reading (kana) → danh sách entry có cách đọc đó."""
    index: dict[str, list[JmEntry]] = {}
    with gzip.open(gz_path, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag != "entry":
                continue
            seq = int(el.findtext("ent_seq") or 0)
            k_eles = [
                (k.findtext("keb") or "", {p.text for p in k.findall("ke_pri")})
                for k in el.findall("k_ele")
            ]
            senses = el.findall("sense")
            pos = [p.text or "" for s in senses for p in s.findall("pos")]
            first = senses[0] if senses else None
            uk = first is not None and any(m.text == UK_MISC for m in first.findall("misc"))
            gloss = [g.text or "" for g in first.findall("gloss")][:3] if first is not None else []

            for r in el.findall("r_ele"):
                reb = nfc(r.findtext("reb") or "")
                if r.find("re_nokanji") is not None:
                    kanji_forms: list[tuple[str, set[str | None]]] = []
                else:
                    restr = {x.text for x in r.findall("re_restr")}
                    kanji_forms = [k for k in k_eles if not restr or k[0] in restr]
                r_pri = {p.text for p in r.findall("re_pri")}
                common = bool(r_pri & COMMON_PRI) or any(pri & COMMON_PRI for _, pri in kanji_forms)
                ordered = sorted(kanji_forms, key=lambda k: not (k[1] & COMMON_PRI))
                index.setdefault(reb, []).append(
                    JmEntry(
                        seq=seq,
                        kanji=[nfc(k) for k, _ in ordered],
                        common_kanji=[nfc(k) for k, pri in ordered if pri & COMMON_PRI],
                        common=common,
                        common_reading=bool(r_pri & COMMON_PRI),
                        uk=uk,
                        pos=pos,
                        gloss=gloss,
                    )
                )
            el.clear()
    return index


def build_jmdict_antonyms(gz_path: Path) -> dict[str, list[str]]:
    """từ (kanji hoặc kana) → từ trái nghĩa JMdict ghi (thẻ <ant>, dạng '閉まる・しまる・1' → '閉まる')."""
    out: dict[str, set[str]] = {}
    with gzip.open(gz_path, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag != "entry":
                continue
            ants = {nfc((a.text or "").split("・")[0]) for a in el.iter("ant")} - {""}
            if ants:
                for form in [*el.iter("keb"), *el.iter("reb")]:
                    out.setdefault(nfc(form.text or ""), set()).update(ants)
            el.clear()
    return {k: sorted(v) for k, v in out.items()}


# ---------------------------------------------------------------- KANJIDIC2


def build_kanjidic_index(gz_path: Path) -> dict[str, KanjiInfo]:
    out: dict[str, KanjiInfo] = {}
    with gzip.open(gz_path, "rb") as f:
        for _, el in ET.iterparse(f, events=("end",)):
            if el.tag != "character":
                continue
            raw = el.findtext("literal") or ""
            char = nfc(raw)
            if char != raw:
                # chữ tương thích CJK (U+F900–FAFF, dạng cũ: 者 U+FA5B) → NFC thành chữ thường, mục chữ thường
                # đã có riêng; nếu không bỏ thì ghi đè số nét / On-Kun đúng (者 8 nét → 9)
                el.clear()
                continue
            rm = el.find("reading_meaning")
            on: list[str] = []
            kun: list[str] = []
            meanings: list[str] = []
            if rm is not None:
                for g in rm.findall("rmgroup"):
                    for r in g.findall("reading"):
                        if r.get("r_type") == "ja_on":
                            on.append(r.text or "")
                        elif r.get("r_type") == "ja_kun":
                            kun.append(r.text or "")
                    meanings += [m.text or "" for m in g.findall("meaning") if m.get("m_lang") is None]

            def num(path: str, node: ET.Element = el) -> int | None:
                t = node.findtext(path)
                return int(t) if t and t.isdigit() else None

            rad = next(
                (int(r.text) for r in el.findall("radical/rad_value") if r.get("rad_type") == "classical" and r.text),
                None,
            )
            out[char] = KanjiInfo(
                char=char,
                on=on,
                kun=kun,
                meanings_en=meanings,
                strokes=num("misc/stroke_count"),
                grade=num("misc/grade"),
                jlpt_old=num("misc/jlpt"),
                radical=rad,
            )
            el.clear()
    return out


# ---------------------------------------------------------------- Unihan


def build_unihan_vi_index(zip_path: Path) -> dict[str, list[str]]:
    """chữ Hán → các âm Hán-Việt (kVietnamese), giữ thứ tự Unihan."""
    out: dict[str, list[str]] = {}
    with zipfile.ZipFile(zip_path) as z, z.open("Unihan_Readings.txt") as f:
        for raw in f:
            line = raw.decode("utf-8")
            if "\tkVietnamese\t" not in line:
                continue
            code, _, value = line.rstrip("\n").split("\t")
            char = chr(int(code[2:], 16))  # noqa: FURB166 — "U+79C1" không parse được bằng base=0
            out[char] = [nfc(v) for v in value.split()]
    return out


# ---------------------------------------------------------------- trọng âm

UNIDIC_SHA256 = "db9d4572d9fdd4d00a97949d4b0741ec480ee05a7e7e2e32f547500dae27b245"
UNIDIC_MEMBER = "unidic-lite-1.0.8/unidic_lite/dicdir/sys.dic"


def unidic_features(dic: bytes) -> list[str]:
    """Phần chuỗi đặc trưng của sys.dic (MeCab v102, utf8). Cấu trúc khác → ValueError."""
    head = 72  # 10 số uint32 + tên charset 32 byte
    if len(dic) < head:
        raise ValueError("sys.dic quá ngắn")
    _, version, _, _, _, _, dsize, tsize, fsize, _ = struct.unpack("<10I", dic[:40])
    charset = dic[40:head].rstrip(b"\0")
    if version != 102 or charset != b"utf8" or head + dsize + tsize + fsize != len(dic):
        raise ValueError(f"sys.dic lạ: version={version}, charset={charset!r}")
    return dic[head + dsize + tsize :].decode("utf-8").split("\0")


def build_unidic_accent_index(tar_path: Path) -> AccentIndex:
    raw = tar_path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != UNIDIC_SHA256:
        raise ValueError(f"{tar_path.name}: sai SHA-256, cần đúng unidic-lite 1.0.8")
    with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as t:
        member = t.extractfile(UNIDIC_MEMBER)
        if member is None:
            raise ValueError(f"không có {UNIDIC_MEMBER}")
        features = unidic_features(member.read())
    return parse_unidic(features, lambda s: next(csv.reader([s]), []))


def build_kanjium_index(path: Path) -> AccentIndex:
    return parse_kanjium(path.read_text(encoding="utf-8-sig").splitlines())


# ---------------------------------------------------------------- cache


def _cached(src: Path, cache: Path, build, encode, decode):  # type: ignore[no-untyped-def]
    # máy chỉ có index (không có file nguồn) vẫn build được
    if cache.exists() and (not src.exists() or cache.stat().st_mtime >= src.stat().st_mtime):
        return decode(json.loads(cache.read_text(encoding="utf-8")))
    data = build(src)
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(encode(data), ensure_ascii=False), encoding="utf-8")
    return data


def load_jmdict(src: Path, cache: Path) -> dict[str, list[JmEntry]]:
    return _cached(
        src,
        cache,
        build_jmdict_index,
        lambda d: {k: [e.model_dump() for e in v] for k, v in d.items()},
        lambda d: {k: [JmEntry.model_validate(e) for e in v] for k, v in d.items()},
    )


def load_jmdict_antonyms(src: Path, cache: Path) -> dict[str, list[str]]:
    return _cached(src, cache, build_jmdict_antonyms, lambda d: d, lambda d: d)


def load_kanjidic(src: Path, cache: Path) -> dict[str, KanjiInfo]:
    return _cached(
        src,
        cache,
        build_kanjidic_index,
        lambda d: {k: v.model_dump() for k, v in d.items()},
        lambda d: {k: KanjiInfo.model_validate(v) for k, v in d.items()},
    )


def load_jlpt(src_dir: Path) -> dict[tuple[int, str], int]:
    """{(jmdict_seq, kana): cấp JLPT 5..1} — theo cả cách đọc (石炭 せきたん, không phải いしずみ) — từ có ở nhiều cấp lấy cấp dễ nhất (số lớn nhất). Thiếu file → lỗi."""
    out: dict[tuple[int, str], int] = {}
    for level in range(1, 6):
        path = src_dir / f"n{level}.csv"
        if not path.exists():
            raise FileNotFoundError(f"Thiếu {path} — tải từ github.com/stephenmk/yomitan-jlpt-vocab/original_data")
        with path.open(encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                if not row["jmdict_seq"]:  # vài mục N1 chưa gắn được JMdict (依, 於…) → bỏ
                    continue
                key = (int(row["jmdict_seq"]), row["kana"])
                out[key] = max(out.get(key, 0), level)
    return out


def load_unihan_vi(src: Path, cache: Path) -> dict[str, list[str]]:
    return _cached(src, cache, build_unihan_vi_index, lambda d: d, lambda d: d)


def _load_accent(src: Path, cache: Path, build) -> AccentIndex:  # type: ignore[no-untyped-def]
    return _cached(
        src,
        cache,
        build,
        lambda d: {k: [[s.lemma, s.pos, s.accents] for s in v] for k, v in d.items()},
        lambda d: {k: [AccentSense(lemma=s[0], pos=s[1], accents=s[2]) for s in v] for k, v in d.items()},
    )


def load_unidic_accent(src: Path, cache: Path) -> AccentIndex:
    return _load_accent(src, cache, build_unidic_accent_index)


def load_kanjium(src: Path, cache: Path) -> AccentIndex:
    return _load_accent(src, cache, build_kanjium_index)
