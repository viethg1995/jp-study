"""Entry point: python -m jp_pipeline <command>.

Luồng PDF:  score-pdf → extract-pdf → (status / show / export-queue)
AI chỉ đọc output của các lệnh này, KHÔNG đọc PDF trong sources/ trực tiếp.
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import time
from fnmatch import fnmatch
from pathlib import Path

from jp_pipeline import paths

# ---------------------------------------------------------------- helpers


def _nfc(text: str) -> str:
    import unicodedata

    return unicodedata.normalize("NFC", text)


def _rel(pdf: Path) -> str:
    return _nfc(pdf.relative_to(paths.SOURCES).as_posix())


def _discover_pdfs(include_grammar: bool = False) -> list[Path]:
    roots = [paths.SRC_BOOKS, paths.SRC_KANJI]
    if include_grammar:
        roots.append(paths.SRC_GRAMMAR_PDF)
    return sorted(p for root in roots for p in root.rglob("*.pdf"))


def _match(pdfs: list[Path], pattern: str | None) -> list[Path]:
    """Lọc theo tên/đường dẫn; không có ký tự đại diện thì hiểu là 'chứa chuỗi'."""
    if not pattern:
        return pdfs
    pat = _nfc(pattern).lower()
    if not any(c in pat for c in "*?["):
        pat = f"*{pat}*"
    return [p for p in pdfs if fnmatch(_rel(p).lower(), pat)]


def _one_pdf(pattern: str) -> Path | None:
    found = _match(_discover_pdfs(include_grammar=True), pattern)
    if len(found) != 1:
        print(f"'{pattern}' khớp {len(found)} file — cần đúng 1:")
        for p in found:
            print(f"  - {_rel(p)}")
        return None
    return found[0]


def _out_dir(pdf: Path) -> Path:
    from jp_pipeline.extract.pdf_to_md import output_dir_for

    return output_dir_for(pdf, paths.SOURCES, paths.EXTRACTED)


def _read_json(path: Path) -> object:
    return json.loads(path.read_text(encoding="utf-8"))


def _write_json(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        json.dumps(data, ensure_ascii=False, indent=2, sort_keys=True) + "\n", encoding="utf-8"
    )


# ---------------------------------------------------------------- check / build


def cmd_check(_: argparse.Namespace) -> int:
    """Kiểm tra cấu trúc sources/ đã sẵn sàng."""
    required = [paths.SRC_VOCABULARY, paths.SRC_GRAMMAR_MD, paths.SRC_COUNTERS, paths.SRC_KANJI]
    ok = True
    for p in required:
        exists = p.is_dir() and any(p.iterdir())
        print(f"[{'OK' if exists else 'MISSING'}] {p.relative_to(paths.ROOT)}")
        ok &= exists
    return 0 if ok else 1


def cmd_build(_: argparse.Namespace) -> int:
    """sources + enrichment → data/ (hiện có: từ vựng). Lỗi validate → không ghi gì, exit 1."""
    from jp_pipeline.dictionaries import load_kanjidic
    from jp_pipeline.schemas import VocabLesson
    from jp_pipeline.transform.vocab_auto import AutoVocab, SourceVocab
    from jp_pipeline.transform.vocab_build import build_vocab, summarize

    files = sorted(paths.SRC_VOCABULARY.glob("bai_*.json"), key=lambda p: int(p.stem.split("_")[1]))
    rows = [SourceVocab.model_validate(r) for f in files for r in _read_json(f)]  # type: ignore[union-attr]
    auto = {
        a.id: a
        for f in paths.ENRICH_VOCAB_AUTO.glob("lesson-*.json")
        for a in (AutoVocab.model_validate(r) for r in _read_json(f))  # type: ignore[union-attr]
    }
    if not auto:
        print("Chưa có enrichment/_auto — chạy: python -m jp_pipeline enrich-vocab")
        return 1
    reviewed: dict[str, dict[str, object]] = {}
    for f in sorted(paths.ENRICH_VOCAB.glob("lesson-*.json")):
        reviewed.update(_read_json(f))  # type: ignore[arg-type]
    kanjidic = load_kanjidic(paths.DICT_KANJIDIC, paths.DICT_INDEX / "kanjidic2.json")

    entries, report = build_vocab(rows, auto, reviewed, kanjidic)
    _write_json(paths.ENRICH_VOCAB_AUTO / "build-report.json", report.model_dump())
    if report.errors:
        print(f"BUILD FAIL — {len(report.errors)} lỗi (không ghi data/):")
        for e in report.errors[:20]:
            print(f"  - {e}")
        return 1

    by_lesson: dict[int, list] = {}
    for e in entries:
        by_lesson.setdefault(e.lesson, []).append(e)
    for lesson, items in sorted(by_lesson.items()):
        doc = VocabLesson(lesson=lesson, entries=items)
        _write_json(paths.OUT_VOCABULARY / f"lesson-{lesson:02d}.json", doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "vocabulary.schema.json", VocabLesson.model_json_schema())

    s = summarize(entries)
    print(f"OK — {len(entries)} từ, {len(by_lesson)} bài → {paths.OUT_VOCABULARY.relative_to(paths.ROOT)}/")
    print(f"  duyệt     : {dict(s['review'])}")
    print(f"  kanji     : {dict(s['kanji'])}")
    print(f"  Hán-Việt  : {dict(s['han_viet'])}")
    print(f"  cảnh báo  : {len(report.warnings)} | chờ duyệt: {len(report.pending_review)} "
          f"| chữ Hán nhiều âm: {len(report.han_viet_conflicts)}")
    print(f"  chi tiết  : {(paths.ENRICH_VOCAB_AUTO / 'build-report.json').relative_to(paths.ROOT)}")
    n3_entries, n3_kanji, n3_places = _build_n3(entries)
    try:
        entries, n3_entries = _attach_pitch(entries, n3_entries)
    except ValueError as ex:
        print(f"TRỌNG ÂM FAIL — {ex}")
        return 1
    if not n3_entries:  # có N3 thì nhánh dưới ghi lại cả hai sách
        for lesson in by_lesson:
            doc = VocabLesson(lesson=lesson, entries=[e for e in entries if e.lesson == lesson])
            _write_json(paths.OUT_VOCABULARY / f"lesson-{lesson:02d}.json", doc.model_dump(mode="json"))
    if n3_entries:
        from jp_pipeline.transform.vocab_build import cross_link_books

        entries, n3_entries = cross_link_books(entries, n3_entries)
        for book_entries, out_dir, book in ((entries, paths.OUT_VOCABULARY, "minna"),
                                            (n3_entries, paths.OUT_VOCABULARY / "n3", "n3")):
            grouped: dict[int, list] = {}  # type: ignore[type-arg]
            for e in book_entries:
                grouped.setdefault(e.lesson, []).append(e)
            for lesson, items in sorted(grouped.items()):
                doc = VocabLesson(book=book, lesson=lesson, entries=items)  # type: ignore[arg-type]
                _write_json(out_dir / f"lesson-{lesson:02d}.json", doc.model_dump(mode="json"))
        print(f"  liên kết Minna ↔ N3: {sum(1 for e in n3_entries if any(i.startswith('mn-') for i in e.same_word))} từ N3")
    rc = _build_kanji(entries + n3_entries, kanjidic, n3_kanji, n3_places)
    rc = rc or _build_conjugation(entries + n3_entries)
    rc = rc or _build_counters(entries)
    rc = rc or _build_shop(entries)
    rc = rc or _build_connectives(entries + n3_entries)
    rc = rc or _build_word_pairs(entries + n3_entries)
    rc = rc or _build_translation()
    return rc or _build_i18n()


def _load_accent_layers() -> tuple[dict, dict]:  # type: ignore[type-arg]
    """(enrichment/accent/_auto/, overrides.txt) — sai định dạng → ValueError."""
    from jp_pipeline.transform.accent import AutoAccent, parse_accent_overrides

    autos = {
        a.id: a
        for f in sorted(paths.ENRICH_ACCENT_AUTO.glob("*lesson-*.json"))
        for a in (AutoAccent.model_validate(r) for r in _read_json(f))  # type: ignore[union-attr]
    }
    text = paths.ENRICH_ACCENT_OVERRIDES.read_text(encoding="utf-8") if paths.ENRICH_ACCENT_OVERRIDES.exists() else ""
    return autos, parse_accent_overrides(text)


def _attach_pitch(minna: list, n3: list) -> tuple[list, list]:  # type: ignore[type-arg]
    """Gắn trọng âm vào từ vựng hai sách + ghi data/pitch-pairs.json. Lỗi override → ValueError."""
    from jp_pipeline.schemas import PitchPairFile
    from jp_pipeline.transform.accent import attach_pitch, build_pairs

    autos, overrides = _load_accent_layers()
    if not n3:  # máy thiếu dữ liệu N3 đã phân tích: bỏ qua override của N3, không coi là id sai
        overrides = {k: v for k, v in overrides.items() if not k.startswith("n3-")}
    entries, errors, stale = attach_pitch([*minna, *n3], autos, overrides)
    if errors:
        raise ValueError("\n  - ".join(errors))
    pairs = build_pairs(entries)
    _write_json(paths.OUT_PITCH_PAIRS, PitchPairFile(pairs=pairs).model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "pitch-pairs.schema.json", PitchPairFile.model_json_schema())
    have = sum(1 for e in entries if e.pitch)
    print(f"  trọng âm  : {have}/{len(entries)} từ | {len(pairs)} nhóm cùng kana khác trọng âm"
          + (f" | {len(stale)} từ đổi kana / mới — chạy enrich-accent rồi build lại: {', '.join(stale[:8])}" if stale else ""))
    return entries[: len(minna)], entries[len(minna):]


def _build_conjugation(vocab: list) -> int:  # type: ignore[type-arg]
    """Từ vựng (động từ, tính từ, danh từ ví dụ) + enrichment/conjugation/forms.json → data/conjugation.json."""
    from collections import Counter

    from jp_pipeline.schemas import ConjugationFile
    from jp_pipeline.transform.conjugation import build_conjugation

    spec = _read_json(paths.ENRICH_CONJ / "forms.json")
    try:
        doc, rep = build_conjugation(vocab, spec)  # type: ignore[arg-type]
    except ValueError as ex:
        print(f"CHIA THỂ FAIL — {ex}")
        return 1
    _write_json(paths.OUT_CONJUGATION, doc.model_dump(mode="json"))  # type: ignore[attr-defined]
    _write_json(paths.DATA_SCHEMA / "conjugation.schema.json", ConjugationFile.model_json_schema())
    kinds = Counter(e.kind for e in doc.entries)  # type: ignore[attr-defined]
    same = sum(1 for e in doc.entries if e.same_as)  # type: ignore[attr-defined]
    print(f"  chia thể  : {rep.entries} từ {dict(kinds)} | trùng bỏ qua {rep.duplicates} | N3 trùng Minna {same} "
          f"| không gắn furigana {len(rep.no_ruby or [])}{' ' + ', '.join((rep.no_ruby or [])[:10]) if rep.no_ruby else ''}")
    return 0


def _build_counters(vocab: list) -> int:  # type: ignore[type-arg]
    """enrichment/counters/ (bảng cách đọc, số đếm, biến âm, câu ví dụ) + từ vựng Minna → data/counters.json."""
    from jp_pipeline.schemas import CounterFile
    from jp_pipeline.transform.counters import build_counters, parse_examples

    root = paths.ENRICH_COUNTERS
    spec = _read_json(root / "counters.json")["counters"]  # type: ignore[index]
    numbers = {k: v for k, v in _read_json(root / "numbers.json").items() if k not in ("by", "note")}  # type: ignore[union-attr]
    rules = _read_json(root / "sound-rules.json")["rules"]  # type: ignore[index]
    text = "\n".join(f.read_text(encoding="utf-8") for f in sorted((root / "examples").glob("*.txt")))
    try:
        examples = parse_examples(text)
    except ValueError as ex:
        print(f"ĐẾM SỐ FAIL — câu ví dụ: {ex}")
        return 1
    doc, rep = build_counters(spec, numbers, rules, examples, vocab)
    _write_json(root / "_report.json", {"errors": rep.errors, "warnings": rep.warnings})
    if rep.errors:
        print(f"ĐẾM SỐ FAIL — {len(rep.errors)} lỗi (không ghi {paths.OUT_COUNTERS.name}):")
        for e in rep.errors[:30]:
            print(f"  - {e}")
        return 1
    _write_json(paths.OUT_COUNTERS, doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "counters.schema.json", CounterFile.model_json_schema())
    n_ex = sum(len(c.examples) for c in doc.counters) + sum(len(t.examples) for t in doc.numbers.tabs)
    print(f"  đếm số    : {len(doc.counters)} trợ số từ, {n_ex} câu ví dụ | cảnh báo {len(rep.warnings)} "
          f"(chi tiết: {(root / '_report.json').relative_to(paths.ROOT)})")
    return 0


def _build_translation() -> int:
    """enrichment/translation/{exercises,passages}/*.json → data/translation.json (luyện dịch, AI chấm qua worker/)."""
    from jp_pipeline.schemas import TranslationFile
    from jp_pipeline.transform.translation import build_translation

    ex_files = sorted(paths.ENRICH_TRANSLATION_EXERCISES.glob("*.json"))
    pa_files = sorted(paths.ENRICH_TRANSLATION_PASSAGES.glob("*.json"))
    try:
        doc = build_translation({f.name: _read_json(f) for f in ex_files}, {f.name: _read_json(f) for f in pa_files})
    except ValueError as ex:
        print(f"LUYỆN DỊCH FAIL — {ex}")
        return 1
    _write_json(paths.OUT_TRANSLATION, doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "translation.schema.json", TranslationFile.model_json_schema())
    drafts = sum(1 for e in doc.exercises if e.review == "auto")
    p_drafts = sum(1 for p in doc.passages if p.review == "auto")
    by_level = ", ".join(f"{lv.upper()} {sum(1 for p in doc.passages if p.level == lv)}" for lv in ("n5", "n4", "n3"))
    print(f"  luyện dịch: {len(doc.exercises)} đề câu đơn (chờ duyệt {drafts}) | "
          f"{len(doc.passages)} đoạn văn ({by_level}; chờ duyệt {p_drafts})")
    return 0


def _build_connectives(vocab: list) -> int:  # type: ignore[type-arg]
    """enrichment/connectives/ + từ vựng (câu ví dụ) + mục ngữ pháp (kiểm câu trích) → data/connectives.json."""
    from jp_pipeline.extract.grammar_md import grammar_sections
    from jp_pipeline.schemas import ConnectiveFile
    from jp_pipeline.transform.connectives import build_connectives, parse_examples

    root = paths.ENRICH_CONNECTIVES
    spec = _read_json(root / "connectives.json")["connectives"]  # type: ignore[index]
    md = [(f.name, f.read_text(encoding="utf-8")) for lv in ("N5", "N4") for f in sorted((paths.SRC_GRAMMAR_MD / lv).glob("bai*.md"))]
    try:
        examples = parse_examples("\n".join(f.read_text(encoding="utf-8") for f in sorted((root / "examples").glob("*.txt"))))
    except ValueError as ex:
        print(f"TỪ NỐI FAIL — câu ví dụ: {ex}")
        return 1
    doc, rep = build_connectives(spec, examples, vocab, grammar_sections(md))  # type: ignore[arg-type]
    _write_json(root / "_report.json", {"errors": rep.errors, "warnings": rep.warnings})
    if rep.errors:
        print(f"TỪ NỐI FAIL — {len(rep.errors)} lỗi (không ghi {paths.OUT_CONNECTIVES.name}):")
        for e in rep.errors[:40]:
            print(f"  - {e}")
        return 1
    _write_json(paths.OUT_CONNECTIVES, doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "connectives.schema.json", ConnectiveFile.model_json_schema())
    n_ex = sum(len(c.examples) for c in doc.connectives)
    by_src: dict[str, int] = {}
    for c in doc.connectives:
        for e in c.examples:
            by_src[e.source] = by_src.get(e.source, 0) + 1
    print(f"  từ nối    : {len(doc.connectives)} mục ({sum(c.type == 'sentence' for c in doc.connectives)} nối câu, "
          f"{sum(c.type == 'clause' for c in doc.connectives)} nối mệnh đề), {n_ex} câu ví dụ {by_src} | cảnh báo {len(rep.warnings)}")
    return 0


def cmd_build_connectives(_: argparse.Namespace) -> int:
    """Chỉ dựng data/connectives.json từ data/vocabulary/ đã có (không cần từ điển)."""
    from jp_pipeline.schemas import VocabLesson

    vocab = [e for d in (paths.OUT_VOCABULARY, paths.OUT_VOCAB_N3) for f in sorted(d.glob("lesson-*.json"))
             for e in VocabLesson.model_validate(_read_json(f)).entries]
    return _build_connectives(vocab)


def _build_word_pairs(vocab: list) -> int:  # type: ignore[type-arg]
    """enrichment/word-pairs/*.txt + từ vựng + data/conjugation.json (thể từ điển) → data/word-pairs.json."""
    from jp_pipeline.schemas import ConjugationFile, WordPairFile
    from jp_pipeline.transform.word_pairs import KINDS, build_word_pairs, parse_word_pairs

    conj = ConjugationFile.model_validate(_read_json(paths.OUT_CONJUGATION)).entries
    try:
        raws = [r for k in KINDS
                for r in parse_word_pairs(k, (paths.ENRICH_WORD_PAIRS / f"{k}.txt").read_text(encoding="utf-8"))]
    except (OSError, ValueError) as ex:
        print(f"CẶP TỪ FAIL — {ex}")
        return 1
    doc, rep = build_word_pairs(raws, vocab, conj)
    if rep.errors:
        print(f"CẶP TỪ FAIL — {len(rep.errors)} lỗi (không ghi {paths.OUT_WORD_PAIRS.name}):")
        for e in rep.errors[:40]:
            print(f"  - {e}")
        return 1
    _write_json(paths.OUT_WORD_PAIRS, doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "word-pairs.schema.json", WordPairFile.model_json_schema())
    counts = ", ".join(f"{k} {sum(p.kind == k for p in doc.pairs)}" for k in KINDS)
    print(f"  cặp từ    : {len(doc.pairs)} cặp ({counts}) | chờ duyệt {sum(p.review != 'user' for p in doc.pairs)}")
    return 0


def cmd_build_word_pairs(_: argparse.Namespace) -> int:
    """Chỉ dựng data/word-pairs.json từ data/vocabulary/ + data/conjugation.json đã có (không cần từ điển)."""
    from jp_pipeline.schemas import VocabLesson

    vocab = [e for d in (paths.OUT_VOCABULARY, paths.OUT_VOCAB_N3) for f in sorted(d.glob("lesson-*.json"))
             for e in VocabLesson.model_validate(_read_json(f)).entries]
    return _build_word_pairs(vocab)


def _i18n_units() -> dict[str, list]:  # type: ignore[type-arg]
    """Mọi chuỗi cần dịch, đọc từ data/ (output của các bước trước)."""
    from jp_pipeline.schemas import POS_LABELS
    from jp_pipeline.transform import i18n

    kanji = _read_json(paths.OUT_KANJI / "kanji.json")["kanji"]  # type: ignore[index,call-overload]
    radicals = _read_json(paths.OUT_KANJI / "radicals.json")["radicals"]  # type: ignore[index,call-overload]
    strokes = _read_json(paths.OUT_KANJI / "strokes.json")["kanji"]  # type: ignore[index,call-overload]
    pictures = _read_json(paths.OUT_KANJI / "pictures.json")["pictures"]  # type: ignore[index,call-overload]
    return {
        "vocabulary": i18n.vocabulary_units(_load_data_vocab() + _load_n3_vocab(), POS_LABELS),
        "kanji": i18n.kanji_units(kanji, radicals, strokes, pictures),
        "conjugation": i18n.conjugation_units(_read_json(paths.OUT_CONJUGATION)),  # type: ignore[arg-type]
        "counters": i18n.counter_units(_read_json(paths.OUT_COUNTERS)),  # type: ignore[arg-type]
        "connectives": i18n.connective_units(_read_json(paths.OUT_CONNECTIVES)),  # type: ignore[arg-type]
        "word-pairs": i18n.word_pair_units(_read_json(paths.OUT_WORD_PAIRS)),  # type: ignore[arg-type]
        "translation": i18n.translation_units(_read_json(paths.OUT_TRANSLATION)),  # type: ignore[arg-type]
        "shop": i18n.shop_units(_read_json(paths.OUT_SHOP)),  # type: ignore[arg-type]
    }


def _i18n_lines(lang: str, part: str) -> list:  # type: ignore[type-arg]
    from jp_pipeline.transform.i18n import parse_lines

    root = paths.ENRICH_I18N / lang / part
    return [x for f in sorted(root.glob("*.txt")) for x in parse_lines(f.read_text(encoding="utf-8"), f"{part}/{f.name}")]


def _i18n_meta(lang: str, part: str) -> dict:  # type: ignore[type-arg]
    from jp_pipeline.transform.i18n import Meta

    path = paths.ENRICH_I18N / lang / "_meta" / f"{part}.json"
    return {k: Meta(*v) for k, v in _read_json(path).items()} if path.exists() else {}  # type: ignore[attr-defined]


def _i18n_langs() -> list[str]:
    return sorted(p.name for p in paths.ENRICH_I18N.iterdir() if p.is_dir()) if paths.ENRICH_I18N.is_dir() else []


def _i18n_docs(lang: str, units: dict) -> dict:  # type: ignore[type-arg]
    """Dựng mọi phần của một ngôn ngữ (chưa ghi). Lỗi → ValueError."""
    from jp_pipeline.transform import i18n

    docs = {}
    for part in i18n.PARTS:
        defaults = None
        if part == "kanji":
            kanji = _read_json(paths.OUT_KANJI / "kanji.json")["kanji"]  # type: ignore[index,call-overload]
            defaults = i18n.kanji_defaults(kanji, {x.key: x for x in docs["vocabulary"].items})
        docs[part] = i18n.build_part(lang, part, units[part], _i18n_lines(lang, part), _i18n_meta(lang, part), defaults)
    return docs


def _build_i18n() -> int:
    """enrichment/i18n/<lang>/ + data/ → data/i18n/<lang>/*.json (bản dịch nội dung, plan/da-ngon-ngu Q4)."""
    from jp_pipeline.schemas import I18nFile

    units = _i18n_units()
    for lang in _i18n_langs():
        try:
            docs = _i18n_docs(lang, units)
        except ValueError as ex:
            print(f"BẢN DỊCH FAIL — [{lang}] {ex}\n(không ghi {(paths.OUT_I18N / lang).relative_to(paths.ROOT)}/)")
            return 1
        for part, doc in docs.items():
            _write_json(paths.OUT_I18N / lang / f"{part}.json", doc.model_dump(mode="json"))
        done = sum(len(d.items) for d in docs.values())
        stale = sum(i.stale for d in docs.values() for i in d.items)
        print(f"  bản dịch {lang}: {done}/{sum(map(len, units.values()))} mục | bản gốc đã đổi: {stale}")
    _write_json(paths.DATA_SCHEMA / "i18n.schema.json", I18nFile.model_json_schema())
    return 0


def cmd_build_i18n(_: argparse.Namespace) -> int:
    """Chỉ dựng data/i18n/ từ data/ đã có + enrichment/i18n/ (không cần từ điển)."""
    return _build_i18n()


def cmd_i18n_stamp(args: argparse.Namespace) -> int:
    """Ghi mã băm câu gốc + nguồn cho bản dịch mới. Bản dịch cũ giữ mã băm cũ, trừ khi --refresh (đã soát lại)."""
    from jp_pipeline.dictionaries import load_jmdict
    from jp_pipeline.transform import i18n

    units = _i18n_units()
    jmdict = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    vocab = {str(e["id"]): e for e in _load_data_vocab() + _load_n3_vocab()}

    def glosses(key: str) -> list[str]:
        e = vocab.get(key)
        kana = re.sub(r"[～。、？！\s]", "", str(e["kana"])) if e else ""
        return [g for k in {kana, kana.removesuffix("します"), kana.removesuffix("な")} for j in jmdict.get(k, []) for g in j.gloss]

    for part in i18n.PARTS:
        by_key = {u.key: u for u in units[part]}
        lines = _i18n_lines(args.lang, part)
        errors = i18n.line_errors(by_key, lines)
        if errors:
            print(f"{part}: {len(errors)} lỗi\n  - " + "\n  - ".join(errors[:20]))
            return 1
        old = _i18n_meta(args.lang, part)
        meta: dict[str, list[str]] = {}
        for x in lines:
            keep = old.get(x.key)
            refresh = args.refresh is not None and x.key.startswith(args.refresh)
            source = i18n.source_of(x.text, glosses(x.key)) if part == "vocabulary" else "ai-draft"
            meta[x.key] = [keep.hash if keep and not refresh else i18n.digest(by_key[x.key]), source]
        if meta or old:
            _write_json(paths.ENRICH_I18N / args.lang / "_meta" / f"{part}.json", meta)
        print(f"  {part}: {len(meta)} mục, mới {len(set(meta) - set(old))}")
    return 0


def cmd_i18n_status(args: argparse.Namespace) -> int:
    """Độ phủ bản dịch theo phần, theo bài; --todo: in mục chưa dịch (khóa|tiếng Nhật|tiếng Việt). Chỉ đọc."""
    units = _i18n_units()
    docs = _i18n_docs(args.lang, units)
    if args.todo:
        have = {i.key for i in docs[args.todo].items}
        rows = [u for u in units[args.todo] if (args.all or u.key not in have) and (args.group or "") in u.group]
        print("\n".join(f"{u.key}|{u.ja}|{u.vi}" for u in rows))
        return 0
    for part, doc in docs.items():
        have = {i.key: i for i in doc.items}
        groups: dict[str, list] = {}  # type: ignore[type-arg]
        for u in units[part]:
            groups.setdefault(u.group, []).append(u.key)
        print(f"{part}: {len(have)}/{len(units[part])}")
        for g, keys in groups.items():
            got = [have[k] for k in keys if k in have]
            flag = "" if len(got) == len(keys) else "  ← thiếu"
            print(f"  {g:<18} {len(got):>5}/{len(keys):<5} duyệt {sum(i.reviewed for i in got):>5}{flag}")
        for i in doc.items:
            if i.stale:
                print(f"  ! bản gốc đã đổi: {i.key} = {i.text}")
    return 0


def cmd_build_translation(_: argparse.Namespace) -> int:
    """Chỉ dựng data/translation.json (không cần từ điển/sources)."""
    return _build_translation()


def cmd_build_counters(_: argparse.Namespace) -> int:
    """Chỉ dựng data/counters.json từ data/vocabulary/ đã có (không cần từ điển)."""
    from jp_pipeline.schemas import VocabLesson

    vocab = [e for f in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json"))
             for e in VocabLesson.model_validate(_read_json(f)).entries]
    return _build_counters(vocab)


def _build_shop(vocab: list) -> int:  # type: ignore[type-arg]
    """enrichment/game/shop-items.json + từ vựng Minna + data/counters.json → data/game/shop.json (plan/cua-hang-dem)."""
    from jp_pipeline.schemas import CounterFile, ShopFile
    from jp_pipeline.transform.shop import build_shop

    counters = CounterFile.model_validate(_read_json(paths.OUT_COUNTERS)).counters
    try:
        doc = build_shop(_read_json(paths.ENRICH_SHOP), vocab, counters)  # type: ignore[arg-type]
    except ValueError as ex:
        print(f"CỬA HÀNG FAIL — {ex} (không ghi {paths.OUT_SHOP.relative_to(paths.ROOT)})")
        return 1
    _write_json(paths.OUT_SHOP, doc.model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "shop.schema.json", ShopFile.model_json_schema())
    by_counter: dict[str, int] = {}
    for i in doc.items:
        by_counter[i.counter] = by_counter.get(i.counter, 0) + 1
    drafts = sum(1 for i in doc.items if i.review == "auto") + sum(1 for t in doc.templates if t.review == "auto")
    print(f"  cửa hàng  : {len(doc.items)} món {by_counter}, {len(doc.templates)} mẫu câu | chờ duyệt {drafts}")
    return 0


def cmd_build_shop(_: argparse.Namespace) -> int:
    """Chỉ dựng data/game/shop.json từ data/vocabulary/ + data/counters.json đã có (không cần từ điển)."""
    from jp_pipeline.schemas import VocabLesson

    vocab = [e for f in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json"))
             for e in VocabLesson.model_validate(_read_json(f)).entries]
    return _build_shop(vocab)


def _build_n3(minna: list) -> tuple[list, dict[str, tuple[int, str | None]], dict[str, list[tuple[int, int]]]]:  # type: ignore[type-arg]
    """Từ vựng N3 → data/vocabulary/n3/lesson-XX.json; trả (entries, {字: (bài N3, Hán-Việt)}, {字: [(bài, thứ tự)]}) cho Kanji.
    Cần sources/_extracted/books/N3/_parsed/ (chạy parse-n3) — thiếu thì bỏ qua N3."""
    from jp_pipeline.dictionaries import load_jmdict
    from jp_pipeline.schemas import VocabLesson
    from jp_pipeline.transform.kanji_build import char_readings_from_vocab
    from jp_pipeline.transform.n3_build import build_n3_vocab, parse_fixes
    from jp_pipeline.transform.n3_kanji import N3KanjiRaw
    from jp_pipeline.transform.n3_vocab import N3VocabRaw
    from jp_pipeline.transform.vocab_auto import normalize_han_viet

    parsed = paths.EXTRACTED / "books" / "N3" / "_parsed"
    if not (parsed / "vocab.json").exists():
        print("N3: chưa có dữ liệu đã phân tích (python -m jp_pipeline parse-n3) — bỏ qua.")
        return [], {}, {}
    enrich = paths.ROOT / "pipeline" / "enrichment" / "n3"

    # Kanji N3: {字: (bài, Hán-Việt)} — chuẩn hóa dấu + sửa lỗi sách (kanji-fixes.txt: 字|ÂM, '-' = không có)
    kfix: dict[str, str | None] = {}
    kf = enrich / "kanji-fixes.txt"
    if kf.exists():
        for ln in kf.read_text(encoding="utf-8").splitlines()[1:]:
            if ln.strip() and not ln.startswith("#"):
                # 字|ÂM|ghi chú — cột 2 là âm (trước đây lấy nhầm cột 3 = ghi chú)
                ch, hv = (x.strip() for x in [*ln.split("|"), ""][:2])
                kfix[ch] = None if hv in ("-", "") else hv
    n3_kanji: dict[str, tuple[int, str | None]] = {}
    n3_places: dict[str, list[tuple[int, int]]] = {}  # {字: [(bài, thứ tự)]} — chữ có thể dạy ở nhiều bài (個: 1, 21)
    for k in (N3KanjiRaw.model_validate(x) for x in _read_json(parsed / "kanji.json")):  # type: ignore[union-attr]
        if k.char and k.order is not None:
            n3_places.setdefault(k.char, []).append((k.lesson, k.order))
        if k.char and k.char not in n3_kanji:
            hv = kfix[k.char] if k.char in kfix else normalize_han_viet(k.han_viet)
            n3_kanji[k.char] = (k.lesson, hv)

    from jp_pipeline.dictionaries import load_unihan_vi

    # Âm từng chữ (kèm nguồn): Minna > file duyệt (user/ai) > sách Kanji N3 > Unihan
    readings = char_readings_from_vocab(minna)
    char_hv: dict[str, tuple[str, str]] = {c: (cnt.most_common(1)[0][0], "minna") for c, cnt in readings.items()}
    for c, (hv, src) in _hanviet_files().items():
        if c not in char_hv and hv:
            char_hv[c] = (hv, "user" if src == "user" else "ai")
    for c, (_, hv) in n3_kanji.items():
        if c not in char_hv and hv:
            char_hv[c] = (hv, "n3book")
    for c, vals in load_unihan_vi(paths.DICT_UNIHAN, paths.DICT_INDEX / "unihan_vi.json").items():
        if c not in char_hv and vals:
            char_hv[c] = (normalize_han_viet(vals[0].upper()) or "", "unihan")

    # vocab-fixes.txt (đã duyệt) + vocab-fixes-ai.txt (đề xuất AI) — mỗi dòng mang '# by:' của file chứa nó
    fixes = [fx for name in ("vocab-fixes.txt", "vocab-fixes-ai.txt") if (enrich / name).exists()
             for fx in parse_fixes((enrich / name).read_text(encoding="utf-8"))[1]]
    raws = [N3VocabRaw.model_validate(x) for x in _read_json(parsed / "vocab.json")]  # type: ignore[union-attr]
    jm = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    from jp_pipeline.transform.n3_build import parse_examples

    ex_files = sorted((enrich / "_examples").glob("lesson-*.txt"))
    n3_examples = parse_examples([(f.name, f.read_text(encoding="utf-8")) for f in ex_files])
    entries, warnings = build_n3_vocab(raws, fixes, jm, char_hv, n3_examples)

    out_dir = paths.OUT_VOCABULARY / "n3"
    by_lesson: dict[int, list] = {}  # type: ignore[type-arg]
    for e in entries:
        by_lesson.setdefault(e.lesson, []).append(e)
    for lesson, items in sorted(by_lesson.items()):
        doc = VocabLesson(book="n3", lesson=lesson, entries=items)
        _write_json(out_dir / f"lesson-{lesson:02d}.json", doc.model_dump(mode="json"))
    _write_json(enrich / "_auto" / "build-report.json", {"warnings": warnings})
    pos_src: dict[str, int] = {}
    for e in entries:
        pos_src[e.provenance.pos] = pos_src.get(e.provenance.pos, 0) + 1
    print(f"OK — N3: {len(entries)} từ, {len(by_lesson)} bài → {out_dir.relative_to(paths.ROOT)}/ | "
          f"từ loại {pos_src} | Hán-Việt {sum(1 for e in entries if e.han_viet)}/{sum(1 for e in entries if e.kanji)} "
          f"| cảnh báo {len(warnings)}")
    return entries, n3_kanji, n3_places


def _hanviet_files() -> dict[str, tuple[str | None, str]]:
    from jp_pipeline.transform.kanji_build import parse_hanviet_files

    d = paths.ENRICH_KANJI / "hanviet"
    return parse_hanviet_files([(f.name, f.read_text(encoding="utf-8")) for f in sorted(d.glob("*.txt"))])


def _build_kanji(entries: list, kanjidic: dict, n3: dict | None = None, n3_places: dict | None = None) -> int:  # type: ignore[type-arg]
    """data/kanji/radicals.json + kanji.json (+ JSON Schema)."""
    from jp_pipeline.dictionaries import load_unihan_vi
    from jp_pipeline.schemas import KanjiFile, RadicalFile
    from jp_pipeline.transform.kanji_build import (
        apply_radical_overrides,
        build_kanji,
        parse_lesson_files,
        parse_meanings,
        parse_radicals,
        parse_stories,
    )

    rad_md = next(iter(paths.EXTRACTED.glob("kanji/214*/content.md")), None)
    if rad_md is None:
        print("Thiếu bảng 214 bộ thủ — chạy: python -m jp_pipeline extract-pdf --only 214")
        return 1
    radicals = parse_radicals(rad_md.read_text(encoding="utf-8"))
    # overrides.txt (# by: user, đã duyệt) rồi overrides-ai.txt (# by: ai, đề xuất chưa duyệt)
    for ov in (paths.ENRICH_RADICAL_OVERRIDES, paths.ENRICH_RADICAL_OVERRIDES_AI):
        if ov.exists():
            radicals = apply_radical_overrides(radicals, ov.read_text(encoding="utf-8"), ov.name)
    unihan = load_unihan_vi(paths.DICT_UNIHAN, paths.DICT_INDEX / "unihan_vi.json")
    meanings = parse_meanings(
        [(f.name, f.read_text(encoding="utf-8")) for f in sorted(paths.ENRICH_KANJI.glob("*.txt"))]
    )
    # Danh sách chữ theo bài của Ebook Kanji N5/N4 — file commit (N4: parse-kanji-ebooks, N5: AI đọc ảnh)
    ebook = parse_lesson_files(
        [(f.name, f.read_text(encoding="utf-8")) for f in sorted((paths.ENRICH_KANJI / "lessons").glob("*.txt"))]
    )
    kanji, report = build_kanji(entries, kanjidic, unihan, meanings, n3, _hanviet_files(), ebook, n3_places)
    kanji, ex_report = _kanji_examples(kanji, entries, kanjidic)
    stories = parse_stories(
        [(f.name, f.read_text(encoding="utf-8")) for f in sorted((paths.ENRICH_KANJI / "stories").glob("*.txt"))]
    )
    unknown = sorted(set(stories) - {k.char for k in kanji})
    if unknown:
        print(f"Lỗi: câu chuyện cho chữ không có trong kanji.json: {''.join(unknown)}")
        return 1
    kanji = [k.model_copy(update={"story": stories[k.char][0], "story_source": stories[k.char][1]})
             if k.char in stories else k for k in kanji]
    loaded = _load_kanjivg([k.char for k in kanji])
    if loaded is None:
        return 1
    svgs, kvg_version = loaded
    kanji, parts_report = _radical_parts(kanji, svgs, radicals)

    _write_json(paths.OUT_KANJI / "radicals.json",
                RadicalFile(source="PDF 214 bộ thủ Kanji (tự tổng hợp)", radicals=radicals).model_dump(mode="json"))
    _write_json(paths.OUT_KANJI / "kanji.json", KanjiFile(kanji=kanji).model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "radicals.schema.json", RadicalFile.model_json_schema())
    _write_json(paths.DATA_SCHEMA / "kanji.schema.json", KanjiFile.model_json_schema())
    _write_json(paths.ENRICH_VOCAB_AUTO.parent.parent / "kanji-report.json", report.model_dump())

    print(f"OK — {len(kanji)} kanji, {len(radicals)} bộ thủ → {paths.OUT_KANJI.relative_to(paths.ROOT)}/")
    m_src: dict[str, int] = {}
    for k in kanji:
        m_src[str(k.meaning_vi_source)] = m_src.get(str(k.meaning_vi_source), 0) + 1
    print(f"  nghĩa tiếng Việt: {m_src} | thừa trong file nghĩa: {''.join(report.meaning_unused)}")
    print(f"  thiếu Hán-Việt: {len(report.no_han_viet)} {''.join(report.no_han_viet[:30])}")
    print(f"  không có trong KANJIDIC2: {len(report.not_in_kanjidic)} {''.join(report.not_in_kanjidic)}")
    print(f"  nhiều âm Hán-Việt: {len(report.multi_reading)}")
    print(f"  mẹo nhớ: {sum(1 for k in kanji if k.story)}/{len(kanji)}")
    print(f"  ví dụ: +{ex_report.jmdict_added} từ JMdict | chưa dịch {ex_report.untranslated} "
          f"| không rõ On/Kun {ex_report.unclassified} | chữ < 5 ví dụ: {len(ex_report.below_min)} "
          f"{''.join(ex_report.below_min)}")
    print(f"  phủ âm: +{ex_report.readings_filled} từ | bỏ âm không có từ: "
          f"{sum(map(len, ex_report.readings_removed.values()))} dạng / {len(ex_report.readings_removed)} chữ "
          f"| âm chỉ có từ hiếm (chưa có ví dụ): {sum(map(len, ex_report.readings_without_example.values()))}")
    short = ex_report.below_per_type
    print(f"  bổ sung mỗi âm On/Kun tới 5 (JLPT trước): +{ex_report.topup_added} từ | vẫn thiếu: "
          f"On {sum('on' in v for v in short.values())} chữ, Kun {sum('kun' in v for v in short.values())} chữ")
    print(f"  bộ thủ thành phần: TB {sum(len(k.radical_parts) for k in kanji) / len(kanji):.1f} bộ/chữ "
          f"| bộ chính không có trong cây KanjiVG: {len(parts_report.primary_not_in_tree)} "
          f"{''.join(parts_report.primary_not_in_tree[:40])} | không có SVG: {len(parts_report.no_tree)}")
    return _build_strokes(kanji, radicals, svgs, kvg_version)


def _kanji_examples(kanji: list, entries: list, kanjidic: dict):  # type: ignore[no-untyped-def,type-arg]
    """Từ ví dụ On/Kun cho từng chữ (giáo trình + JMdict) — xem transform/kanji_examples.py."""
    from jp_pipeline.dictionaries import load_jlpt, load_jmdict
    from jp_pipeline.transform.kanji_examples import build_examples, parse_example_translations, parse_pinned_examples

    jm = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    d = paths.ENRICH_KANJI / "examples"
    tr = parse_example_translations([(f.name, f.read_text(encoding="utf-8")) for f in sorted(d.glob("*.txt"))])
    pinned: dict[str, list[tuple[str, str]]] = {}
    for pf in sorted(paths.KANJI_PINNED_DIR.glob("*.txt")):
        for ch, items in parse_pinned_examples(pf.read_text(encoding="utf-8"), pf.name).items():
            pinned.setdefault(ch, []).extend(x for x in items if x not in pinned[ch])
    kanji, rep = build_examples(kanji, entries, jm, kanjidic, tr, pinned, load_jlpt(paths.DICT_JLPT))
    _write_json(paths.ENRICH_VOCAB_AUTO.parent.parent / "kanji-examples-report.json", rep.model_dump())
    return kanji, rep


def cmd_kanji_stories_todo(args: argparse.Namespace) -> int:
    """In chữ chưa có mẹo nhớ: 字|Hán-Việt|nghĩa|thành phần (đọc data/kanji/*.json)."""
    from jp_pipeline.schemas import KanjiFile, StrokeFile

    kf = KanjiFile.model_validate(_read_json(paths.OUT_KANJI / "kanji.json"))
    sf = StrokeFile.model_validate(_read_json(paths.OUT_KANJI / "strokes.json"))
    comps = {s.char: s.components for s in sf.kanji}
    todo = []
    for k in kf.kanji:
        if k.story:
            continue
        parts = " + ".join(
            f"{c.char}{'(' + c.original + ')' if c.original else ''}"
            f"{' ' + c.name_vi if c.name_vi else ''}{' ' + c.meaning_vi if c.meaning_vi else ''}"
            for c in comps.get(k.char, [])
        )
        todo.append(f"{k.char}|{'/'.join(k.han_viet) or '-'}|{k.meaning_vi or '-'}|{parts or '(chữ đơn)'}")
    print(f"# {len(todo)} chữ chưa có mẹo nhớ — in {args.offset}..{args.offset + args.limit}")
    for line in todo[args.offset:args.offset + args.limit]:
        print(line)
    return 0


def cmd_kanji_examples_todo(args: argparse.Namespace) -> int:
    """In các từ ví dụ JMdict chưa có nghĩa tiếng Việt (từ|kana|nghĩa EN) — đọc data/kanji/kanji.json."""
    from jp_pipeline.schemas import KanjiFile

    kf = KanjiFile.model_validate(_read_json(paths.OUT_KANJI / "kanji.json"))
    seen: set[tuple[str, str]] = set()
    todo: list[str] = []
    for k in kf.kanji:
        for e in k.examples:
            if e.source == "jmdict" and e.meaning_vi is None and (e.word, e.kana) not in seen:
                seen.add((e.word, e.kana))
                todo.append(f"{e.word}|{e.kana}|{e.meaning_en}")
    print(f"# {len(todo)} từ chưa dịch — in {args.offset}..{args.offset + args.limit}")
    for line in todo[args.offset:args.offset + args.limit]:
        print(line)
    return 0


def cmd_kanji_book_words(args: argparse.Namespace) -> int:
    """Từ ví dụ trên thẻ sách Kanji N3 (parse-n3) và Ebook Kanji N4 (parse-kanji-ebooks) → file ghim
    `pinned/02-n3-book.txt`, `pinned/03-ebook-n4.txt` (chỉ từ khớp JMdict, không chép cụm/câu của sách)."""
    from jp_pipeline.dictionaries import load_jmdict
    from jp_pipeline.extract.layout import Span
    from jp_pipeline.dictionaries import load_kanjidic
    from jp_pipeline.transform.kanji_book_words import ebook_segments, format_pinned, kun_bare, words_in
    from jp_pipeline.transform.kanji_examples import jm_candidates
    from jp_pipeline.transform.n3_kanji import N3KanjiRaw

    chars = {k["char"] for k in _read_json(paths.OUT_KANJI / "kanji.json")["kanji"]}  # type: ignore[index]
    cands = jm_candidates(load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX), chars, all_forms=True)
    kd = load_kanjidic(paths.DICT_KANJIDIC, paths.DICT_INDEX / "kanjidic2.json")
    bare = {c: kun_bare(kd[c].kun) if c in kd else set() for c in chars}
    paths.KANJI_PINNED_DIR.mkdir(parents=True, exist_ok=True)

    n3 = paths.EXTRACTED / "books" / "N3" / "_parsed" / "kanji.json"
    if n3.exists():
        rows: list[tuple[str, str, str]] = []
        miss: list[str] = []
        for card in (N3KanjiRaw.model_validate(x) for x in _read_json(n3)):  # type: ignore[union-attr]
            for ex in card.examples:
                got = words_in(card.char, ex, cands.get(card.char, []), bare.get(card.char, set()))
                rows += [(card.char, w, k) for w, k in got]
                if not got:
                    miss.append(f"{card.char}:{ex}")
        (paths.KANJI_PINNED_DIR / "02-n3-book.txt").write_text(format_pinned(
            rows, "Sách Kanji N3 — từ (khớp JMdict) trong ví dụ trên thẻ chữ, sinh bởi `kanji-book-words`."), encoding="utf-8")
        print(f"N3: {len(set(rows))} từ | cụm không tách được từ: {len(miss)}")
        for m in miss[:60]:
            print(f"  - {m}")
    else:
        print("N3: thiếu _parsed/kanji.json (chạy parse-n3) — bỏ qua")

    spans_file = paths.EXTRACTED / "kanji" / "_parsed" / "n4-spans.json"
    if spans_file.exists():
        lessons: dict[int, str] = {}
        for line in (paths.ENRICH_KANJI / "lessons" / "n4.txt").read_text(encoding="utf-8").splitlines():
            if line and not line.startswith("#"):
                les, cs, _ = line.split("|")
                lessons[int(les)] = cs
        segs = ebook_segments([Span.model_validate(x) for x in _read_json(spans_file)])  # type: ignore[union-attr]
        rows = []
        for les, texts in sorted(segs.items()):
            for t in texts:
                for ch in lessons.get(les, ""):
                    if ch in t:
                        rows += [(ch, w, k) for w, k in words_in(ch, t, cands.get(ch, []), bare.get(ch, set()))]
        no_word = [ch for les, cs in lessons.items() for ch in cs if not any(r[0] == ch for r in rows)]
        (paths.KANJI_PINNED_DIR / "03-ebook-n4.txt").write_text(format_pinned(
            rows, "Ebook Kanji N4 — từ ví dụ (chữ cỡ ~14pt, khớp JMdict), sinh bởi `kanji-book-words`."), encoding="utf-8")
        print(f"N4: {len(set(rows))} từ | chữ không có từ nào: {len(no_word)} {''.join(no_word)}")
    else:
        print("N4: thiếu n4-spans.json (chạy parse-kanji-ebooks --only N4) — bỏ qua")
    return 0


def _load_kanjivg(chars: list[str]) -> tuple[dict[str, str], str] | None:
    """KanjiVG zip mới nhất → ({字: SVG} cho các chữ có trong zip, phiên bản YYYYMMDD). Thiếu zip → None."""
    import zipfile

    from jp_pipeline.transform.kanji_strokes import kanjivg_filename

    zips = sorted(paths.DICT_KANJIVG.glob("kanjivg-*-main.zip"))
    if not zips:
        print(f"Thiếu KanjiVG — tải kanjivg-YYYYMMDD-main.zip (github.com/KanjiVG/kanjivg/releases) vào {paths.DICT_KANJIVG}")
        return None
    with zipfile.ZipFile(zips[-1]) as z:
        names = set(z.namelist())
        svgs = {c: z.read(kanjivg_filename(c)).decode("utf-8") for c in chars if kanjivg_filename(c) in names}
    return svgs, zips[-1].stem.split("-")[1]


def cmd_kanjivg_tree(args: argparse.Namespace) -> int:
    """In cây phần tử KanjiVG của vài chữ (gỡ lỗi radical_parts)."""
    from jp_pipeline.transform.kanji_strokes import parse_element_tree

    loaded = _load_kanjivg(list(dict.fromkeys(args.chars)))
    if loaded is None:
        return 1
    for c, svg in loaded[0].items():
        print(c)
        for n in parse_element_tree(svg):
            extra = "".join(f" {k}={v}" for k, v in (("original", n.original), ("radical", n.radical)) if v)
            print(f"  {'  ' * n.depth}{n.element}{extra}")
    return 0


def _radical_parts(kanji: list, svgs: dict[str, str], radicals: list):  # type: ignore[type-arg,no-untyped-def]
    """Gán radical_parts (bộ thủ thành phần theo cây KanjiVG) + ghi báo cáo."""
    from jp_pipeline.transform.kanji_parts import build_radical_parts
    from jp_pipeline.transform.kanji_strokes import parse_element_tree

    trees = {c: parse_element_tree(svg) for c, svg in svgs.items()}
    kanji, report = build_radical_parts(kanji, trees, radicals)
    _write_json(paths.ENRICH_VOCAB_AUTO.parent.parent / "kanji-parts-report.json", report.model_dump())
    return kanji, report


def _component_files():  # type: ignore[no-untyped-def]
    """enrichment/kanji/components/: splits-*.txt (tách tay) + names-*.txt (tên bổ sung); file sau ghi đè."""
    from jp_pipeline.transform.kanji_strokes import parse_component_names, parse_component_splits

    d = paths.ENRICH_KANJI / "components"
    splits: dict = {}
    names: dict = {}
    for f in sorted(d.glob("splits-*.txt")):
        splits.update(parse_component_splits(f.read_text(encoding="utf-8"), f.name))
    for f in sorted(d.glob("names-*.txt")):
        names.update(parse_component_names(f.read_text(encoding="utf-8"), f.name))
    return splits, names


def _build_pictures() -> None:
    """enrichment/kanji/pictures/<chữ>.svg → data/kanji/pictures.json."""
    from jp_pipeline.schemas import PictureFile
    from jp_pipeline.transform.kanji_pictures import parse_picture

    pics = [parse_picture(f.stem, f.read_text(encoding="utf-8"))
            for f in sorted((paths.ENRICH_KANJI / "pictures").glob("*.svg"))]
    _write_json(paths.OUT_KANJI / "pictures.json", PictureFile(pictures=pics).model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "pictures.schema.json", PictureFile.model_json_schema())
    print(f"  hình gợi nhớ: {len(pics)} {''.join(p.char for p in pics)}")


def _build_strokes(kanji: list, radicals: list, svgs: dict[str, str], version: str) -> int:  # type: ignore[type-arg]
    """KanjiVG (đã đọc) → data/kanji/strokes.json (chỉ các chữ trong kanji.json) + báo cáo lệch số nét."""
    from jp_pipeline.schemas import StrokeFile
    from jp_pipeline.transform.kanji_strokes import build_strokes, missing_in_story

    # Tên thành phần: chữ trong bộ Kanji (âm HV + nghĩa đầu) trước, bảng 214 bộ thủ sau
    def short(m: str | None) -> str | None:
        """Nghĩa đầu tiên, bỏ phần trong ngoặc: 'phủ (đơn vị hành chính…), …' → 'phủ'."""
        if not m:
            return None
        bare = re.sub(r"\s*[(（][^)）]*[)）]?", "", m).strip() or m.strip("()（） ")
        return re.split(r"[,;/]", bare)[0].strip() or None

    names: dict[str, tuple[str | None, str | None]] = {}
    rad_name = {r.number: (r.name_vi.upper(), short(r.meaning_vi.lower() if r.meaning_vi else None)) for r in radicals}
    for r in radicals:
        names[r.char] = rad_name[r.number]
    # biến thể không ghi đè chữ chính của bộ khác (vd 月 biến thể của 肉 ≠ bộ 74 月)
    for r in radicals:
        for c in r.variants:
            names.setdefault(c, rad_name[r.number])
    for k in kanji:
        if k.han_viet or k.meaning_vi:
            names[k.char] = (k.han_viet[0] if k.han_viet else names.get(k.char, (None, None))[0], short(k.meaning_vi))
    splits, extra = _component_files()
    strokes, rep = build_strokes(kanji, svgs, names, splits, extra)
    _write_json(paths.OUT_KANJI / "strokes.json", StrokeFile(
        source=f"KanjiVG {version} — Ulrich Apel, https://kanjivg.tagaini.net",
        license="CC BY-SA 3.0",
        kanji=strokes,
    ).model_dump(mode="json"))
    _write_json(paths.DATA_SCHEMA / "strokes.schema.json", StrokeFile.model_json_schema())
    _write_json(paths.ENRICH_VOCAB_AUTO.parent.parent / "strokes-report.json", rep.model_dump())
    print(f"OK — nét viết KanjiVG {version}: {rep.total}/{len(kanji)} chữ | thiếu {len(rep.missing)} "
          f"{''.join(rep.missing)} | lệch số nét với KANJIDIC2: {len(rep.count_mismatch)} "
          f"{' '.join(f'{c}{a}/{b}' for c, (a, b) in rep.count_mismatch.items())}")
    _build_pictures()
    course = {k.char: k for k in kanji}
    unnamed = sorted({c.char for s in strokes if s.char in course for c in s.components
                      if not (c.name_vi or c.meaning_vi)})
    lack = {s.char: m for s in strokes if s.char in course and course[s.char].story
            and (m := missing_in_story(course[s.char].story, s.components))}
    print(f"  thành phần: {sum(1 for s in strokes if s.char in course and s.components)}/{len(course)} chữ "
          f"| chưa có tên: {len(unnamed)} {''.join(unnamed)} | mẹo nhớ bỏ sót thành phần: {len(lack)} "
          f"{' '.join(f'{c}:{chr(44).join(m)}' for c, m in list(lack.items())[:40])}")
    return 0


# ---------------------------------------------------------------- score-pdf


def _ensure_score(pdf: Path, force: bool):  # -> DocScore
    from jp_pipeline.extract.pdf_score import (
        SCORER_VERSION,
        DocScore,
        load_overrides,
        score_pdf,
    )
    from jp_pipeline.extract.pdf_to_md import sha256_file

    rel = _rel(pdf)
    score_path = _out_dir(pdf) / "score.json"
    sha = sha256_file(pdf)
    overrides = load_overrides(paths.ROUTE_OVERRIDES, rel)
    if not force and score_path.exists():
        cached = DocScore.model_validate(_read_json(score_path))
        if (
            cached.sha256 == sha
            and cached.scorer_version == SCORER_VERSION
            and cached.overrides == overrides
        ):
            return cached, False
    score = score_pdf(pdf, source=rel, sha256=sha, overrides=overrides)
    _write_json(score_path, score.model_dump())
    return score, True


def _update_routing_summary(scores: list) -> None:  # list[DocScore]
    summary: dict[str, dict[str, object]] = {}
    if paths.ROUTING_SUMMARY.exists():
        summary = {r["source"]: r for r in _read_json(paths.ROUTING_SUMMARY)}  # type: ignore[union-attr]
    for s in scores:
        summary[s.source] = {
            "source": s.source,
            "pages": s.pages,
            "counts": s.counts,
            "est_ai_tokens": s.est_ai_tokens,
            "scored_on": s.scored_on,
        }
    _write_json(paths.ROUTING_SUMMARY, [summary[k] for k in sorted(summary)])


def cmd_score_pdf(args: argparse.Namespace) -> int:
    pdfs = _match(_discover_pdfs(args.include_grammar), args.only)
    if not pdfs:
        print("Không có PDF nào khớp.")
        return 1
    done = []
    for idx, pdf in enumerate(pdfs, 1):
        score, fresh = _ensure_score(pdf, args.force)
        done.append(score)
        tag = "SCORE" if fresh else "SKIP "
        print(f"[{idx}/{len(pdfs)}] {tag} {score.source}")
    _update_routing_summary(done)
    print()
    return cmd_status(args)


# ---------------------------------------------------------------- status


def cmd_status(_: argparse.Namespace) -> int:
    """In bảng tóm tắt route — nguồn thông tin rẻ nhất cho AI về sources/."""
    if not paths.ROUTING_SUMMARY.exists():
        print("Chưa có routing.json — chạy: python -m jp_pipeline score-pdf")
        return 1
    rows = _read_json(paths.ROUTING_SUMMARY)
    hdr = f"{'source':<48} {'trang':>5} {'script':>6} {'hybrid':>6} {'ocr':>5} {'ai':>4} {'skip':>4} {'~token AI':>10}"
    print(hdr)
    print("-" * len(hdr))
    tot = {"pages": 0, "script": 0, "hybrid": 0, "ocr": 0, "ai": 0, "skip": 0, "tok": 0}
    for r in rows:  # type: ignore[union-attr]
        c = r["counts"]
        name = r["source"] if len(r["source"]) <= 48 else "…" + r["source"][-47:]
        print(
            f"{name:<48} {r['pages']:>5} {c['script']:>6} {c['hybrid']:>6} {c['ocr']:>5} "
            f"{c['ai']:>4} {c['skip']:>4} {r['est_ai_tokens']:>10,}"
        )
        tot["pages"] += r["pages"]
        tot["tok"] += r["est_ai_tokens"]
        for k in ("script", "hybrid", "ocr", "ai", "skip"):
            tot[k] += c[k]
    print("-" * len(hdr))
    print(
        f"{'TỔNG':<48} {tot['pages']:>5} {tot['script']:>6} {tot['hybrid']:>6} {tot['ocr']:>5} "
        f"{tot['ai']:>4} {tot['skip']:>4} {tot['tok']:>10,}"
    )
    return 0


# ---------------------------------------------------------------- extract-pdf


def cmd_extract_pdf(args: argparse.Namespace) -> int:
    from jp_pipeline.extract.pdf_to_md import EXTRACTOR_VERSION, extract_pdf

    pdfs = _match(_discover_pdfs(args.include_grammar), args.only)
    if not pdfs:
        print("Không có PDF nào khớp.")
        return 1

    manifest: dict[str, dict[str, object]] = {}
    if paths.EXTRACTED_MANIFEST.exists():
        manifest = {r["source"]: r for r in _read_json(paths.EXTRACTED_MANIFEST)}  # type: ignore[union-attr]

    failed: list[str] = []
    scores = []
    for idx, pdf in enumerate(pdfs, 1):
        score, rescored = _ensure_score(pdf, force=False)
        scores.append(score)
        out_md = _out_dir(pdf) / "content.md"
        prev = manifest.get(score.source)
        if (
            not args.force
            and not rescored
            and out_md.exists()
            and prev is not None
            and prev.get("sha256") == score.sha256
            and prev.get("extractor") == EXTRACTOR_VERSION
            and prev.get("counts") == score.counts
        ):
            print(f"[{idx}/{len(pdfs)}] SKIP  {score.source} (không đổi)")
            continue

        print(f"[{idx}/{len(pdfs)}] ...   {score.source}", flush=True)
        t0 = time.perf_counter()
        try:
            result = extract_pdf(
                pdf,
                score,
                sources_root=paths.SOURCES,
                extracted_root=paths.EXTRACTED,
                write_images=not args.no_images,
                on_progress=lambda d, t: print(f"        {d}/{t} trang", end="\r", flush=True),
            )
        except Exception as exc:  # noqa: BLE001 — ghi nhận lỗi từng file, chạy tiếp file khác
            print(f"        LỖI: {exc!r}")
            failed.append(score.source)
            continue

        out_md.parent.mkdir(parents=True, exist_ok=True)
        out_md.write_text(result.markdown, encoding="utf-8")
        manifest[score.source] = result.record.model_dump()
        _write_json(paths.EXTRACTED_MANIFEST, [manifest[k] for k in sorted(manifest)])

        r = result.record
        c = r.counts
        print(
            f"        script {c['script']}, hybrid {c['hybrid']}, ocr {c['ocr']}, "
            f"ai {c['ai']}, skip {c['skip']} | {r.images} ảnh — {time.perf_counter() - t0:.1f}s"
        )

    _update_routing_summary(scores)
    print(f"\nXong. Output: {paths.EXTRACTED.relative_to(paths.ROOT)}")
    if failed:
        print("Lỗi:\n" + "\n".join(f"  - {f}" for f in failed))
        return 1
    return 0


# ---------------------------------------------------------------- show


def cmd_show(args: argparse.Namespace) -> int:
    """In đúng các trang cần xem từ content.md — thay cho việc đọc cả file."""
    from jp_pipeline.extract.ai_queue import split_pages
    from jp_pipeline.extract.pdf_score import parse_page_spec

    pdf = _one_pdf(args.book)
    if pdf is None:
        return 1
    content = _out_dir(pdf) / "content.md"
    if not content.exists():
        print(f"Chưa trích: {_rel(pdf)} — chạy extract-pdf trước.")
        return 1
    pages = split_pages(content.read_text(encoding="utf-8"))
    budget = args.max_chars
    for p in parse_page_spec(args.page, max(pages) if pages else 0):
        block = f"<!-- page {p} -->\n{pages.get(p, '')}\n"
        if len(block) > budget:
            print(block[:budget] + "\n…(cắt bớt, tăng --max-chars nếu cần)")
            return 0
        print(block)
        budget -= len(block)
    return 0


# ---------------------------------------------------------------- export-queue


def cmd_export_queue(args: argparse.Namespace) -> int:
    from jp_pipeline.extract.ai_queue import build_queue
    from jp_pipeline.extract.pdf_score import (
        CHARS_PER_TOKEN,
        TOKENS_PER_PAGE_IMAGE,
        TOKENS_PER_PAGE_OUTPUT,
        parse_page_spec,
    )

    pdf = _one_pdf(args.book)
    if pdf is None:
        return 1
    score, _ = _ensure_score(pdf, force=False)
    routes = {r.strip() for r in args.route.split(",")}
    pages = parse_page_spec(args.pages, score.pages) if args.pages else None
    candidates = [
        s for s in score.page_scores if s.route in routes and (pages is None or s.page in pages)
    ]
    if args.limit and len(candidates) > args.limit:
        pages = [s.page for s in candidates[: args.limit]]
        print(f"Giới hạn {args.limit}/{len(candidates)} trang (dùng --limit để đổi).")

    content = _out_dir(pdf) / "content.md"
    avg_chars = sum(s.chars for s in candidates) // max(1, len(candidates))
    per_page = TOKENS_PER_PAGE_IMAGE + TOKENS_PER_PAGE_OUTPUT + avg_chars // CHARS_PER_TOKEN
    queue_dir = _out_dir(pdf) / "ai_queue"
    queue = build_queue(
        pdf,
        score,
        queue_dir=queue_dir,
        routes=routes,  # type: ignore[arg-type]
        pages=pages,
        content_md=content.read_text(encoding="utf-8") if content.exists() else "",
        est_tokens_per_page=per_page,
        max_edge_px=args.max_px,
    )
    _write_json(queue_dir / "queue.json", queue.model_dump())
    print(f"{len(queue.items)} trang → {queue_dir.relative_to(paths.ROOT)}")
    print(f"Ước tính ~{queue.est_tokens:,} token nếu AI xử lý toàn bộ hàng đợi này.")
    return 0


# ---------------------------------------------------------------- enrich-vocab


def cmd_enrich_vocab(_: argparse.Namespace) -> int:
    """sources/vocabulary + JMdict/KANJIDIC2/Unihan → pipeline/enrichment/vocabulary/_auto/."""
    from collections import Counter

    from jp_pipeline.dictionaries import load_jmdict, load_kanjidic, load_unihan_vi
    from jp_pipeline.transform.vocab_auto import SourceVocab, enrich_entry, learn_han_viet

    for p in (paths.DICT_JMDICT, paths.DICT_KANJIDIC, paths.DICT_UNIHAN):
        if not p.exists():
            print(f"Thiếu từ điển: {p.relative_to(paths.ROOT)} — xem docstring dictionaries.py")
            return 1
    print("Đọc từ điển (lần đầu ~15s, sau đó dùng cache)…", flush=True)
    jmdict = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    kanjidic = load_kanjidic(paths.DICT_KANJIDIC, paths.DICT_INDEX / "kanjidic2.json")
    unihan = load_unihan_vi(paths.DICT_UNIHAN, paths.DICT_INDEX / "unihan_vi.json")

    files = sorted(
        paths.SRC_VOCABULARY.glob("bai_*.json"), key=lambda p: int(p.stem.split("_")[1])
    )
    rows = [SourceVocab.model_validate(r) for f in files for r in _read_json(f)]  # type: ignore[union-attr]
    learned = learn_han_viet(rows)

    auto = [enrich_entry(r, jmdict, kanjidic, learned, unihan) for r in rows]
    ids = [a.id for a in auto]
    if len(set(ids)) != len(ids):
        print("LỖI: trùng ID sau khi chuẩn hóa.")
        return 1

    by_lesson: dict[int, list[dict[str, object]]] = {}
    for a in auto:
        by_lesson.setdefault(a.lesson, []).append(a.model_dump(exclude_defaults=True))
    for lesson, items in by_lesson.items():
        _write_json(paths.ENRICH_VOCAB_AUTO / f"lesson-{lesson:02d}.json", items)

    src_by_id = {r.id: r for r in rows}
    review = [
        {
            "id": a.id,
            "jp": src_by_id[a.legacy_id].jp,
            "vn": src_by_id[a.legacy_id].vn,
            "type_code": src_by_id[a.legacy_id].type_code,
            "kanji": a.kanji,
            **({"kanji_gloss": a.kanji_gloss} if a.kanji_gloss else {}),
            "flags": a.flags,
            **({"kanji_candidates": [c.model_dump() for c in a.kanji_candidates]} if a.kanji_candidates else {}),
            **({"han_viet_candidates": a.han_viet_candidates} if a.han_viet_candidates else {}),
        }
        for a in auto
        if any(
            f in ("kanji_ambiguous", "kanji_verify", "han_viet_ambiguous") or f.startswith("kanji_not")
            for f in a.flags
        )
    ]
    _write_json(paths.ENRICH_VOCAB_AUTO / "review.json", review)

    n = len(auto)
    ksrc = Counter(a.kanji_source for a in auto)
    hsrc = Counter(a.han_viet_source for a in auto)
    flags = Counter(f.split(":")[0] for a in auto for f in a.flags)
    print(f"\n{n} từ → {paths.ENRICH_VOCAB_AUTO.relative_to(paths.ROOT)}/lesson-XX.json")
    print(f"  kanji     : có sẵn {ksrc['source']}, bổ sung từ JMdict {ksrc['jmdict']}, không có {ksrc[None]}")
    print(
        f"  Hán-Việt  : có sẵn {hsrc['source']}, suy ra {hsrc['derived']}, Unihan {hsrc['unihan']}, "
        f"kết hợp {hsrc['mixed']}, chưa có {hsrc[None]}"
    )
    print(f"  cờ        : {dict(flags)}")
    print(f"  cần duyệt : {len(review)} mục → _auto/review.json")
    return 0


def cmd_enrich_accent(_: argparse.Namespace) -> int:
    """data/vocabulary + UniDic/Kanjium → pipeline/enrichment/accent/_auto/."""
    from collections import Counter

    from jp_pipeline.dictionaries import load_kanjium, load_unidic_accent
    from jp_pipeline.schemas import ConjugationFile, VocabLesson
    from jp_pipeline.transform.accent import NEEDS_REVIEW, accent_for, worst
    from jp_pipeline.transform.examples import parse_ruby, surface

    for p in (paths.DICT_UNIDIC, paths.DICT_KANJIUM):
        if not p.exists():
            print(f"Thiếu từ điển: {p.relative_to(paths.ROOT)} — xem docstring dictionaries.py")
            return 1
    print("Đọc từ điển trọng âm…", flush=True)
    unidic = load_unidic_accent(paths.DICT_UNIDIC, paths.DICT_INDEX / "unidic-accent-v1.json")
    kanjium = load_kanjium(paths.DICT_KANJIUM, paths.DICT_INDEX / "kanjium-v1.json")

    conj = ConjugationFile.model_validate(_read_json(paths.OUT_CONJUGATION))
    dict_forms = {
        vid: (surface(parse_ruby(f.ruby, targets=0)), f.kana)
        for c in conj.entries
        for f in c.forms
        if f.form == "dict"
        for vid in (c.vocab_id, *c.aliases)
    }

    files = [
        *((p, p.name) for p in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json"))),
        *((p, f"n3-{p.name}") for p in sorted(paths.OUT_VOCAB_N3.glob("lesson-*.json"))),
    ]
    stats: dict[str, Counter[str]] = {"minna": Counter(), "n3": Counter()}
    review: list[dict[str, object]] = []
    for path, out_name in files:
        lesson = VocabLesson.model_validate(_read_json(path))
        rows = []
        for e in lesson.entries:
            is_masu = e.kana.endswith("ます")
            auto = accent_for(e, dict_forms.get(e.id) if is_masu else None, unidic, kanjium)
            rows.append(auto.model_dump(exclude_defaults=True))
            status = worst(auto)
            stats[e.book][status] += 1
            if status in NEEDS_REVIEW:
                review.append({**rows[-1], "status": status, "meaning_vi": e.meaning_vi, "pos": e.pos.code})
        _write_json(paths.ENRICH_ACCENT_AUTO / out_name, rows)
    _write_json(paths.ENRICH_ACCENT_AUTO / "review.json", review)

    print(f"\n{'':10}{'Minna':>8}{'N3':>8}{'Tổng':>8}")
    for s in ("agree", "single", "conflict", "ambiguous", "affix", "missing", "skipped"):
        a, b = stats["minna"][s], stats["n3"][s]
        print(f"{s:10}{a:>8}{b:>8}{a + b:>8}")
    print(f"cần duyệt: {len(review)} mục → {(paths.ENRICH_ACCENT_AUTO / 'review.json').relative_to(paths.ROOT)}")
    return 0


def cmd_check_accent(args: argparse.Namespace) -> int:
    """Trọng âm từ thiếu / lệch nguồn (W) và lỗi override, _auto/ cũ (E). Chỉ đọc."""
    from jp_pipeline.schemas import VocabLesson
    from jp_pipeline.transform.accent import attach_pitch, worst

    try:
        autos, overrides = _load_accent_layers()
    except ValueError as ex:
        print(f"E {ex}")
        return 1
    files = [*sorted(paths.OUT_VOCABULARY.glob("lesson-*.json")), *sorted(paths.OUT_VOCAB_N3.glob("lesson-*.json"))]
    entries = [e for f in files for e in VocabLesson.model_validate(_read_json(f)).entries]
    fresh, errors, stale = attach_pitch(entries, autos, overrides)
    errors += [f"{i}: kana khác _auto/ — chạy enrich-accent rồi build" for i in stale]
    errors += [f"{a.id}: data/ chưa khớp enrichment/accent — chạy build" for a, b in zip(entries, fresh, strict=True)
               if a.pitch != b.pitch and a.id not in stale]
    counts: dict[str, int] = {}
    rows: list[str] = []
    for e in fresh:
        if (args.book != "all" and e.book != args.book) or (args.lesson and e.lesson != args.lesson) or e.id in stale:
            continue
        status: str = worst(autos[e.id])
        if e.id in overrides:
            status = f"duyệt-{overrides[e.id].by}"
        counts[status] = counts.get(status, 0) + 1
        if status in ("conflict", "ambiguous", "missing") or (args.single and status == "single"):
            main = autos[e.id].dict_form or autos[e.id].items[0]
            rows.append(f"W {status:10} {e.id:10} {e.kanji or e.kana}（{e.kana}） {e.meaning_vi[:40]}"
                        f" | UniDic {main.unidic} Kanjium {main.kanjium} {' '.join(main.candidates)}")
    print("\n".join([*(f"E {x}" for x in errors), *rows]))
    print(f"{counts} | lỗi {len(errors)} | chờ duyệt {len(rows)}")
    return 1 if errors else 0


def cmd_apply_vocab_review(args: argparse.Namespace) -> int:
    """Gộp file quyết định duyệt vào enrichment/vocabulary/lesson-XX.json (không ghi đè trường khác)."""
    from jp_pipeline.transform.vocab_auto import AutoVocab
    from jp_pipeline.transform.vocab_review import apply_decision, parse_decisions

    decisions = parse_decisions(Path(args.file).read_text(encoding="utf-8"))
    auto: dict[str, AutoVocab] = {}
    for f in paths.ENRICH_VOCAB_AUTO.glob("lesson-*.json"):
        for r in _read_json(f):  # type: ignore[union-attr]
            a = AutoVocab.model_validate(r)
            auto[a.id] = a

    unknown = [d.id for d in decisions if d.id not in auto]
    if unknown:
        print(f"LỖI: ID không tồn tại trong _auto/: {unknown[:10]}")
        return 1

    by_lesson: dict[int, list] = {}
    for d in decisions:
        by_lesson.setdefault(auto[d.id].lesson, []).append(d)

    changed = 0
    for lesson, ds in sorted(by_lesson.items()):
        path = paths.ENRICH_VOCAB / f"lesson-{lesson:02d}.json"
        reviewed: dict[str, dict[str, object]] = _read_json(path) if path.exists() else {}  # type: ignore[assignment]
        for d in ds:
            reviewed[d.id] = apply_decision(reviewed.get(d.id, {}), auto[d.id], d, args.by)
            changed += 1
        _write_json(path, reviewed)
    print(f"Đã áp {changed} quyết định vào {len(by_lesson)} file {paths.ENRICH_VOCAB.relative_to(paths.ROOT)}/lesson-XX.json")
    return 0


def cmd_apply_pos_review(args: argparse.Namespace) -> int:
    """Áp quyết định từ loại (LL-NNN|CODE|ghi chú; '=' nhận đề xuất, '-' giữ gốc)."""
    from jp_pipeline.transform.vocab_auto import AutoVocab, SourceVocab
    from jp_pipeline.transform.vocab_review import apply_pos_decision, parse_pos_decisions

    decisions = parse_pos_decisions(Path(args.file).read_text(encoding="utf-8"))
    auto = {
        a.id: a
        for f in paths.ENRICH_VOCAB_AUTO.glob("lesson-*.json")
        for a in (AutoVocab.model_validate(r) for r in _read_json(f))  # type: ignore[union-attr]
    }
    src = {
        r.id: r
        for f in paths.SRC_VOCABULARY.glob("bai_*.json")
        for r in (SourceVocab.model_validate(x) for x in _read_json(f))  # type: ignore[union-attr]
    }
    unknown = [d.id for d in decisions if d.id not in auto]
    if unknown:
        print(f"LỖI: ID không tồn tại: {unknown[:10]}")
        return 1
    by_lesson: dict[int, list] = {}
    for d in decisions:
        by_lesson.setdefault(auto[d.id].lesson, []).append(d)
    try:
        for lesson, ds in sorted(by_lesson.items()):
            path = paths.ENRICH_VOCAB / f"lesson-{lesson:02d}.json"
            reviewed: dict[str, dict[str, object]] = _read_json(path) if path.exists() else {}  # type: ignore[assignment]
            for d in ds:
                a = auto[d.id]
                reviewed[d.id] = apply_pos_decision(
                    reviewed.get(d.id, {}), a, src[a.legacy_id].type_code, d, args.by
                )
            _write_json(path, reviewed)
    except ValueError as exc:
        print(f"LỖI: {exc}")
        return 1
    print(f"Đã áp {len(decisions)} quyết định từ loại vào {len(by_lesson)} bài.")
    return 0


def cmd_apply_meaning_review(args: argparse.Namespace) -> int:
    """Áp quyết định sửa nghĩa (LL-NNN|nghĩa mới|ghi chú) — file tên chứa '-meaning'."""
    from jp_pipeline.transform.vocab_review import (
        apply_kana_decision,
        apply_meaning_decision,
        parse_meaning_decisions,
    )

    is_kana = "-kana" in Path(args.file).stem
    apply = apply_kana_decision if is_kana else apply_meaning_decision

    decisions = parse_meaning_decisions(Path(args.file).read_text(encoding="utf-8"))
    lessons = {
        str(r["id"]): int(r["lesson"])  # type: ignore[call-overload]
        for f in paths.ENRICH_VOCAB_AUTO.glob("lesson-*.json")
        for r in _read_json(f)  # type: ignore[union-attr]
    }
    unknown = [d.id for d in decisions if d.id not in lessons]
    if unknown:
        print(f"LỖI: ID không tồn tại: {unknown[:10]}")
        return 1
    by_lesson: dict[int, list] = {}
    for d in decisions:
        by_lesson.setdefault(lessons[d.id], []).append(d)
    for lesson, ds in sorted(by_lesson.items()):
        path = paths.ENRICH_VOCAB / f"lesson-{lesson:02d}.json"
        reviewed: dict[str, dict[str, object]] = _read_json(path) if path.exists() else {}  # type: ignore[assignment]
        for d in ds:
            reviewed[d.id] = apply(reviewed.get(d.id, {}), d, args.by)
        _write_json(path, reviewed)
    print(f"Đã áp {len(decisions)} quyết định sửa {'kana' if is_kana else 'nghĩa'} vào {len(by_lesson)} bài.")
    return 0


def cmd_check_meanings(_: argparse.Namespace) -> int:
    """Lọc từ nghi sai nghĩa/kanji (đồng âm, kanji không khớp cách đọc) → _auto/meaning-check.json."""
    from jp_pipeline.dictionaries import load_jmdict
    from jp_pipeline.schemas import VocabLesson
    from jp_pipeline.transform.meaning_check import check_meanings

    entries = [
        e for f in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json"))
        for e in VocabLesson.model_validate(_read_json(f)).entries
    ]
    jm = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    ok_file = paths.ENRICH_VOCAB / "meaning-check-ok.txt"  # ID đã soát, không lỗi → không hiện lại
    ok = {
        ln.split("|")[0].strip() for ln in ok_file.read_text(encoding="utf-8").splitlines()
        if ln.strip() and not ln.startswith("#")
    } if ok_file.exists() else set()
    all_sus = check_meanings(entries, jm)
    sus = [s for s in all_sus if s.id not in ok]
    print(f"(bỏ qua {len(all_sus) - len(sus)} mục đã soát trong {ok_file.name})")
    out = paths.ENRICH_VOCAB_AUTO / "meaning-check.json"
    _write_json(out, [s.model_dump() for s in sus])
    kinds: dict[str, int] = {}
    for s in sus:
        kinds[s.kind] = kinds.get(s.kind, 0) + 1
    print(f"{len(sus)} mục nghi vấn {kinds} / {len(entries)} từ → {out.relative_to(paths.ROOT)}")
    for s in sus:
        others = " ‖ ".join(f"{'/'.join(o.kanji)}: {'; '.join(o.gloss)}" for o in s.others)
        print(f"{s.id[3:]}|{s.kind[:4]}|{s.kanji}|{s.meaning_vi}|{'; '.join(s.gloss)}|{others}")
    return 0


def _find_zips(query: str | None) -> list[Path]:
    from jp_pipeline.extract.pdf_to_md import nfc

    zips = sorted(p for d in (paths.SRC_VOCABULARY, paths.SRC_KANJI) for p in d.glob("*.zip"))
    return [z for z in zips if not query or query.lower() in nfc(z.name).lower()]


def cmd_inspect_zip(args: argparse.Namespace) -> int:
    """Liệt kê nội dung zip trong sources/vocabulary|kanji (không giải nén) — bảng tóm tắt cho AI."""
    from jp_pipeline.extract.archive import inspect_zip

    zips = _find_zips(args.query)
    if not zips:
        print("Không thấy file zip nào khớp.")
        return 1
    for z in zips:
        s = inspect_zip(z)
        print(f"== {s.archive}: {len(s.members)} file, {s.total_size / 1e6:.1f} MB giải nén | {s.by_ext}")
        dirs: dict[str, list[int]] = {}
        for m in s.members:
            d = m.name.rsplit("/", 1)[0] if "/" in m.name else "."
            dirs.setdefault(d, []).append(m.size)
        for d, sizes in sorted(dirs.items()):
            print(f"  [{len(sizes):>3} file, {sum(sizes) / 1e3:>8.0f} KB] {d}/")
        if args.files:
            for m in s.members[: args.files]:
                print(f"    {m.size / 1e3:>8.1f} KB  {m.name}")
    return 0


def cmd_extract_zip(args: argparse.Namespace) -> int:
    """Giải nén zip an toàn vào sources/books/<level>/ (gitignored, score-pdf tự quét),
    rồi chuyển zip gốc vào sources/_archives/."""
    import shutil

    from jp_pipeline.extract.archive import extract_zip
    from jp_pipeline.extract.pdf_to_md import nfc

    zips = _find_zips(args.query)
    if not zips:
        print("Không thấy file zip nào khớp.")
        return 1
    dest = paths.SRC_BOOKS / args.level
    for z in zips:
        files = extract_zip(z, dest)
        print(f"{nfc(z.name)} → {dest.relative_to(paths.ROOT)}/ ({len(files)} file)")
        if not args.keep:
            paths.SRC_ARCHIVES.mkdir(parents=True, exist_ok=True)
            shutil.move(str(z), str(paths.SRC_ARCHIVES / nfc(z.name)))
            print(f"  zip gốc → {paths.SRC_ARCHIVES.relative_to(paths.ROOT)}/")
    return 0


def cmd_layout_dump(args: argparse.Namespace) -> int:
    """In span (x, y, cỡ chữ, đậm, text) của vài trang PDF — để thiết kế parser theo bố cục."""
    from jp_pipeline.extract.layout import page_spans

    pdfs = [p for p in _discover_pdfs() if args.query.lower() in _rel(p).lower()]
    if len(pdfs) != 1:
        print(f"'{args.query}' khớp {len(pdfs)} file — cần đúng 1:")
        for p in pdfs[:10]:
            print(f"  - {_rel(p)}")
        return 1
    lo, _, hi = args.page.partition("-")
    pages = list(range(int(lo), int(hi or lo) + 1))
    if len(pages) > 3:
        print("Tối đa 3 trang mỗi lần (tiết kiệm token).")
        return 1
    spans = page_spans(pdfs[0], pages, ocr=args.ocr, tessdata=paths.DICT_TESSDATA, tesseract_dir=paths.TESSERACT_DIR)
    for s in spans:
        print(f"p{s.page} x{s.x0:>5.0f}-{s.x1:<5.0f} y{s.y0:>5.0f} {s.size:>4.1f}{'B' if s.bold else ' '} {s.text}")
    return 0


def cmd_parse_n3(args: argparse.Namespace) -> int:
    """Phân tích PDF N3 (từ vựng theo bài) theo bố cục → sources/_extracted/books/N3/_parsed/ (gitignored,
    vì có câu ví dụ nguyên văn từ sách)."""
    import re as _re

    from jp_pipeline.dictionaries import load_jmdict
    from jp_pipeline.extract.layout import page_spans
    from jp_pipeline.transform.n3_vocab import parse_lesson

    out_dir = paths.EXTRACTED / "books" / "N3" / "_parsed"
    jm_index = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    known = set(jm_index) | {k for items in jm_index.values() for it in items for k in it.kanji}

    def is_word(text: str) -> bool:
        return text in known

    pdfs = [p for p in _discover_pdfs() if _re.search(r"N3/TỪ VỰNG/N3CB mới TV Bài \d+\.pdf$", _rel(p))]
    entries = []
    for pdf in sorted(pdfs, key=lambda p: int(_re.search(r"Bài (\d+)", _rel(p)).group(1))):  # type: ignore[union-attr]
        lesson = int(_re.search(r"Bài (\d+)", _rel(pdf)).group(1))  # type: ignore[union-attr]
        got = parse_lesson(page_spans(pdf), lesson, is_word)
        nos = [e.no for e in got]
        gaps = sorted(set(range(min(nos), max(nos) + 1)) - set(nos)) if nos else []
        flagged = sum(1 for e in got if e.flags)
        print(f"Bài {lesson:>2}: {len(got):>3} từ (số {min(nos) if nos else '-'}–{max(nos) if nos else '-'}) "
              f"| thiếu số: {gaps[:8]} | cờ: {flagged}")
        entries.extend(got)
    from jp_pipeline.transform.n3_vocab import check_with_jmdict

    entries = check_with_jmdict(entries, jm_index)  # type: ignore[arg-type]
    _write_json(out_dir / "vocab.json", [e.model_dump() for e in entries])
    print(f"Tổng {len(entries)} từ → {(out_dir / 'vocab.json').relative_to(paths.ROOT)}")

    from jp_pipeline.transform.n3_kanji import _parse_cards, summary_chars
    from jp_pipeline.transform.n3_kanji import parse_lesson as parse_kanji_lesson

    kpdfs = [p for p in _discover_pdfs() if _re.search(r"N3/KANJI/N3CB mới Kanji Bài \d+\.pdf$", _rel(p))]
    kanji = []
    for pdf in sorted(kpdfs, key=lambda p: int(_re.search(r"Bài (\d+)", _rel(p)).group(1))):  # type: ignore[union-attr]
        lesson = int(_re.search(r"Bài (\d+)", _rel(pdf)).group(1))  # type: ignore[union-attr]
        spans = page_spans(pdf)
        got_k = parse_kanji_lesson(spans, lesson)
        kanji.extend(got_k)
        # đối chiếu thẻ ↔ bảng tổng hợp đầu bài (thứ tự chuẩn)
        summ = summary_chars(spans)
        cards = _parse_cards(spans, lesson)
        extra = [f"{c.no}{c.char or '?'}({c.han_viet},{len(c.examples)}vd,{c.on},{c.kun})" for c in cards if c.char not in summ]
        dup = sorted({c.char for c in cards if c.char and [x.char for x in cards].count(c.char) > 1})
        miss = [k.char for k in got_k if "card_missing" in k.flags]
        if not summ or extra or dup or miss:
            print(f"Kanji bài {lesson:>2}: bảng {''.join(summ) or '(không có)'} | thẻ thừa/loại: {extra} "
                  f"| trùng: {dup} | thiếu thẻ: {miss}")
    _write_json(out_dir / "kanji.json", [k.model_dump() for k in kanji])
    by_lesson: dict[int, int] = {}
    for k in kanji:
        by_lesson[k.lesson] = by_lesson.get(k.lesson, 0) + 1
    flagged = [k for k in kanji if k.flags]
    print(f"Kanji: {len(kanji)} chữ / {len(by_lesson)} bài {by_lesson} | cờ: {len(flagged)}")
    return 0


def _load_n3_vocab() -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    for f in sorted((paths.OUT_VOCABULARY / "n3").glob("lesson-*.json")):
        out.extend(_read_json(f)["entries"])  # type: ignore[index]
    return out


def cmd_n3_examples_pack(args: argparse.Namespace) -> int:
    """Gói gọn để AI viết câu ví dụ cho 1 bài N3 (chỉ từ chưa có câu)."""
    words = [w for w in _load_n3_vocab() if w["lesson"] == args.lesson and not w["examples"]]
    print(f"# N3 bài {args.lesson}: {len(words)} từ cần câu. Trả lời: NNN|<ruby>|<dịch>  (1 câu/từ)")
    print("# Ruby {漢字|かな} cho MỌI chữ Hán; [[…]] bao đúng từ đang học (được chia thể). Dùng từ N5–N4 + N3 bài 1–N.")
    print("# NNN|từ|cách đọc|từ loại|trợ từ|nghĩa")
    for w in words:
        print(f"{str(w['id'])[3:]}|{w['kanji'] or w['kana']}|{w['kana']}|{w['pos']['code']}|{w.get('particle') or ''}|"  # type: ignore[index]
              f"{str(w['meaning_vi'])[:40]}")
    return 0


def cmd_check_n3_examples(args: argparse.Namespace) -> int:
    """Kiểm tra câu ví dụ N3 (đã build vào data/vocabulary/n3/): cú pháp, từ đang học, furigana, phạm vi.
    Từ đã biết = toàn bộ Minna (N5–N4) + N3 bài 1…max_lesson."""
    from jp_pipeline.transform.examples import (
        check_example,
        kana_to_kanji_map,
        vocab_readings,
        word_forms,
    )

    minna, n3 = _load_data_vocab(), _load_n3_vocab()
    every = minna + n3
    forms = {str(w["id"]): word_forms(str(w["kana"]), w["kanji"], str(w["pos"]["code"])) for w in every}  # type: ignore[arg-type,index]
    readings = vocab_readings([(str(w["kana"]), w["kanji"]) for w in every])  # type: ignore[misc]
    k2k = kana_to_kanji_map([(str(w["kana"]), w["kanji"], str(w["pos"]["code"])) for w in every])  # type: ignore[misc,index]
    base: set[str] = set().union(*(forms[str(w["id"])] for w in minna))
    known_upto: dict[int, set[str]] = {}
    acc = set(base)
    for lesson in range(1, 51):
        acc |= set().union(*(forms[str(w["id"])] for w in n3 if w["lesson"] == lesson)) if n3 else set()
        known_upto[lesson] = set(acc)
    n_ex = n_err = n_warn = 0
    for w in n3:
        if args.lesson and w["lesson"] != args.lesson:
            continue
        for ex in w["examples"]:  # type: ignore[union-attr]
            n_ex += 1
            for i in check_example(ex["ruby"], forms[str(w["id"])], known_upto[ex["max_lesson"]], readings,  # type: ignore[index]
                                   w["kanji"], k2k, str(w["kana"])):  # type: ignore[arg-type]
                n_err += i.level == "E"
                n_warn += i.level == "W"
                print(f"{i.level} {ex['id']}: {i.msg}")  # type: ignore[index]
    print(f"\n{n_ex} câu — {n_err} lỗi, {n_warn} cảnh báo")
    return 1 if n_err else 0


def cmd_parse_kanji_ebooks(args: argparse.Namespace) -> int:
    """Danh sách Kanji theo bài từ Ebook Kanji N4 (lớp text) và N5 (ảnh → OCR Tesseract, có cache)
    → sources/_extracted/kanji/_parsed/ebook-kanji.json (gitignored)."""
    from jp_pipeline.dictionaries import load_kanjidic, load_unihan_vi
    from jp_pipeline.extract.layout import Span, page_spans
    from jp_pipeline.transform.kanji_ebook import no_diacritics, parse_ebook

    out_dir = paths.EXTRACTED / "kanji" / "_parsed"
    kd = load_kanjidic(paths.DICT_KANJIDIC, paths.DICT_INDEX / "kanjidic2.json")
    unihan = load_unihan_vi(paths.DICT_UNIHAN, paths.DICT_INDEX / "unihan_vi.json")
    from jp_pipeline.transform.vocab_auto import normalize_han_viet

    raw: dict[str, set[str]] = {}  # âm có dấu (chuẩn hóa) theo chữ
    kj = paths.OUT_KANJI / "kanji.json"
    if kj.exists():
        for k in _read_json(kj)["kanji"]:  # type: ignore[index]
            raw.setdefault(k["char"], set()).update(k["han_viet"])
    for c, vals in unihan.items():
        raw.setdefault(c, set()).update(normalize_han_viet(v.upper()) or "" for v in vals)
    for c, (h, _) in _hanviet_files().items():
        if h:
            raw.setdefault(c, set()).add(h)
    hv = {c: {no_diacritics(x) for x in xs if x} for c, xs in raw.items()}
    candidates = {
        c: (hv.get(c, set()), info.jlpt_old)
        for c, info in kd.items()
        if (info.jlpt_old is not None or (info.grade or 99) <= 6) and hv.get(c)
    }

    results = []
    for level, query, jlpt, ocr in (("N4", "Ebook Kanji N4", 3, False), ("N5", "EBOOK KANJI N5", 4, True)):
        if args.only and args.only.upper() != level:
            continue
        pdf = next((p for p in _discover_pdfs() if query.lower() in _rel(p).lower()), None)
        if pdf is None:
            print(f"{level}: không thấy PDF '{query}'")
            continue
        cache = out_dir / f"{level.lower()}-spans.json"
        if cache.exists() and not args.force:
            spans = [Span.model_validate(x) for x in _read_json(cache)]  # type: ignore[union-attr]
        else:
            print(f"{level}: trích {'OCR' if ocr else 'text'} {_rel(pdf)} …")
            spans = page_spans(pdf, ocr=ocr, tessdata=paths.DICT_TESSDATA, tesseract_dir=paths.TESSERACT_DIR)
            _write_json(cache, [x.model_dump() for x in spans])
        got, warnings = parse_ebook(spans, level, candidates, jlpt, raw)
        lessons: dict[int, list[str]] = {}
        for g in got:
            lessons.setdefault(g.lesson, []).append(g.char)
        print(f"{level}: {len(got)} chữ / {len(lessons)} bài | cờ {sum(1 for g in got if g.flags)} | bỏ {len(warnings)}")
        for les, chars in sorted(lessons.items()):
            print(f"  bài {les:>2}: {''.join(chars)}")
        for w in warnings[:15]:
            print(f"  ! {w}")
        results.extend(got)
    if not args.only:
        _write_json(out_dir / "ebook-kanji.json", [r.model_dump() for r in results])
    return 0


def _header_by(path: Path, default: str = "ai") -> str:
    """Đọc '# by: user|ai' trong 3 dòng đầu file."""
    head = path.read_text(encoding="utf-8").splitlines()[:3]
    return next((ln.split(":", 1)[1].strip() for ln in head if ln.lower().startswith("# by:")), default)


def cmd_apply_all_reviews(_: argparse.Namespace) -> int:
    """Áp TẤT CẢ file trong _decisions/ theo thứ tự tên (01-, 02-…). File tên chứa '-pos' là
    quyết định từ loại; người duyệt đọc từ dòng '# by: user|ai' (mặc định ai)."""
    files = sorted(paths.ENRICH_VOCAB_DECISIONS.glob("*.txt"))
    for f in files:
        by = _header_by(f)
        ns = argparse.Namespace(file=str(f), by=by)
        print(f"→ {f.name} (by {by})")
        if "-pos" in f.stem:
            rc = cmd_apply_pos_review(ns)
        elif "-meaning" in f.stem or "-kana" in f.stem:
            rc = cmd_apply_meaning_review(ns)
        else:
            rc = cmd_apply_vocab_review(ns)
        if rc:
            return rc
    return 0


# ---------------------------------------------------------------- câu ví dụ


def _load_data_vocab() -> list[dict[str, object]]:
    out: list[dict[str, object]] = []
    for f in sorted(paths.OUT_VOCABULARY.glob("lesson-*.json")):
        out.extend(_read_json(f)["entries"])  # type: ignore[index]
    return out


def cmd_examples_pack(args: argparse.Namespace) -> int:
    """In gói đầu vào gọn cho AI viết câu ví dụ của 1 bài (chỉ từ chưa có ví dụ)."""
    from jp_pipeline.transform.examples import needs_example

    words = [w for w in _load_data_vocab() if w["lesson"] == args.lesson]
    if not words:
        print(f"Không có dữ liệu bài {args.lesson} — chạy build trước.")
        return 1
    todo = [
        w for w in words
        if not w["examples"] and needs_example(str(w["pos"]["code"]), str(w["kana"]))  # type: ignore[index]
    ]
    print(f"# Bài {args.lesson}: {len(todo)}/{len(words)} từ cần câu ví dụ (bỏ qua cụm hội thoại trọn câu)")
    print(f"# Trả lời theo dạng: {args.lesson:02d}-NNN|<ruby>|<dịch tiếng Việt>   — 1 dòng / câu")
    print("# Ruby: {漢字|かな} cho MỌI chữ Hán; [[…]] bao đúng từ đang học (được chia thể).")
    print("# MỌI từ có kanji (kể cả từ đang học, kể cả khi giáo trình viết kana) → viết kanji + furigana.")
    print(f"# Chỉ dùng từ vựng của bài 1–{args.lesson} + ngữ pháp tương ứng; câu ngắn, tự nhiên.")
    print("# NNN|kana|kanji|hiển thị|từ loại|nghĩa")
    for w in todo:
        print(f"{str(w['id'])[6:]}|{w['kana']}|{w['kanji'] or ''}|{w['display']}|{w['pos']['code']}|{w['meaning_vi']}")  # type: ignore[index]
    return 0


def cmd_apply_examples(args: argparse.Namespace) -> int:
    """Gộp file câu ví dụ (LL-NNN|ruby|vi) vào enrichment/vocabulary/lesson-XX.json."""
    from jp_pipeline.transform.examples import RubyError, parse_ruby

    by = args.by or _header_by(Path(args.file))  # --by > dòng '# by:' trong file > ai
    known_ids = {str(w["id"]): int(w["lesson"]) for w in _load_data_vocab()}  # type: ignore[call-overload]
    grouped: dict[str, list[tuple[str, str]]] = {}
    errors: list[str] = []
    for n, raw in enumerate(Path(args.file).read_text(encoding="utf-8").splitlines(), 1):
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        # ruby cũng chứa "|" ({学生|がくせい}) → id = trước "|" đầu, vi = sau "|" cuối
        if line.count("|") < 2:
            errors.append(f"dòng {n}: cần 'LL-NNN|ruby|vi'")
            continue
        head, vi = line.rsplit("|", 1)
        vid_raw, ruby = head.split("|", 1)
        parts = [vid_raw.strip(), ruby.strip(), vi.strip()]
        vid = parts[0] if parts[0].startswith("mn-") else f"mn-{parts[0]}"
        if vid not in known_ids:
            errors.append(f"dòng {n}: ID không tồn tại {vid}")
            continue
        try:
            parse_ruby(parts[1])
        except RubyError as exc:
            errors.append(f"dòng {n} ({vid}): {exc}")
            continue
        grouped.setdefault(vid, []).append((parts[1], parts[2]))
    if errors:
        print("LỖI — không ghi gì:\n" + "\n".join(f"  - {e}" for e in errors[:30]))
        return 1

    by_lesson: dict[int, dict[str, list[tuple[str, str]]]] = {}
    for vid, exs in grouped.items():
        by_lesson.setdefault(known_ids[vid], {})[vid] = exs
    for lesson, items in sorted(by_lesson.items()):
        path = paths.ENRICH_VOCAB / f"lesson-{lesson:02d}.json"
        reviewed: dict[str, dict[str, object]] = _read_json(path) if path.exists() else {}  # type: ignore[assignment]
        for vid, exs in items.items():
            rec = dict(reviewed.get(vid, {}))
            rec["examples"] = [
                {"id": f"{vid}-e{i}", "ruby": ruby, "vi": vi, "max_lesson": lesson,
                 "source": "ai-draft", "review": "user" if by == "user" else "auto"}
                for i, (ruby, vi) in enumerate(exs, 1)
            ]
            reviewed[vid] = rec
        _write_json(path, reviewed)
    print(f"Đã ghi câu ví dụ cho {len(grouped)} từ ({sum(len(v) for v in grouped.values())} câu, by {by}).")
    return 0


def cmd_apply_all_examples(_: argparse.Namespace) -> int:
    """Áp lại MỌI file _examples/lesson-XX.txt; người duyệt đọc từ dòng '# by:' của từng file."""
    for f in sorted((paths.ENRICH_VOCAB / "_examples").glob("lesson-*.txt")):
        rc = cmd_apply_examples(argparse.Namespace(file=str(f), by=None))
        if rc:
            print(f"  ↑ lỗi ở {f.name}")
            return rc
    return 0


def cmd_check_examples(args: argparse.Namespace) -> int:
    """Kiểm tra câu ví dụ trong enrichment/ (cú pháp, từ đang học, furigana, phạm vi bài)."""
    from jp_pipeline.transform.examples import (
        check_example,
        kana_to_kanji_map,
        vocab_readings,
        word_forms,
    )

    vocab = _load_data_vocab()
    forms_by_id = {
        str(w["id"]): word_forms(str(w["kana"]), w["kanji"], str(w["pos"]["code"]))  # type: ignore[arg-type,index]
        for w in vocab
    }
    lesson_of = {str(w["id"]): int(w["lesson"]) for w in vocab}  # type: ignore[call-overload]
    readings = vocab_readings([(str(w["kana"]), w["kanji"]) for w in vocab])  # type: ignore[misc]
    kanji_by_id: dict[str, str | None] = {str(w["id"]): w["kanji"] for w in vocab}  # type: ignore[misc]
    kana_by_id = {str(w["id"]): str(w["kana"]) for w in vocab}
    k2k = kana_to_kanji_map([(str(w["kana"]), w["kanji"], str(w["pos"]["code"])) for w in vocab])  # type: ignore[misc,index]
    known_upto: dict[int, set[str]] = {}
    acc: set[str] = set()
    for lesson in range(1, 51):
        for vid, forms in forms_by_id.items():
            if lesson_of[vid] == lesson:
                acc |= forms
        known_upto[lesson] = set(acc)

    files = sorted(paths.ENRICH_VOCAB.glob("lesson-*.json"))
    if args.lesson:
        files = [f for f in files if f.stem == f"lesson-{args.lesson:02d}"]
    n_ex = n_err = n_warn = 0
    for f in files:
        for vid, rec in _read_json(f).items():  # type: ignore[union-attr]
            for ex in rec.get("examples", []):
                n_ex += 1
                issues = check_example(
                    ex["ruby"], forms_by_id[vid], known_upto[ex["max_lesson"]], readings, kanji_by_id[vid], k2k, kana_by_id[vid]
                )
                for i in issues:
                    n_err += i.level == "E"
                    n_warn += i.level == "W"
                    print(f"{i.level} {ex['id'][3:]}: {i.msg}")
    print(f"\n{n_ex} câu — {n_err} lỗi, {n_warn} cảnh báo")
    return 1 if n_err else 0


def cmd_check_connectives(_: argparse.Namespace) -> int:
    """Kiểm câu ví dụ từ nối (data/connectives.json): furigana khác Sudachi (W), từ có kanji trong bộ từ vựng mà viết
    kana (E), từ ngoài phạm vi cấp (W). Câu lấy từ từ vựng đã qua check-examples → bỏ qua."""
    from jp_pipeline.schemas import ConnectiveFile
    from jp_pipeline.transform.examples import check_text, kana_to_kanji_map, parse_ruby, vocab_readings, word_forms

    doc = ConnectiveFile.model_validate(_read_json(paths.OUT_CONNECTIVES))
    minna = _load_data_vocab()
    n3: list[dict[str, object]] = []
    for f in sorted(paths.OUT_VOCAB_N3.glob("lesson-*.json")):
        n3.extend(_read_json(f)["entries"])  # type: ignore[index]
    scope = {"n5": [w for w in minna if int(w["lesson"]) <= 25], "n4": minna, "n3": minna + n3}  # type: ignore[call-overload]

    def forms(words: list[dict[str, object]]) -> set[str]:
        out: set[str] = set()
        for w in words:
            out |= word_forms(str(w["kana"]), w["kanji"], str(w["pos"]["code"]))  # type: ignore[arg-type,index]
        return out

    known = {lv: forms(ws) for lv, ws in scope.items()}
    all_words = minna + n3
    readings = vocab_readings([(str(w["kana"]), w["kanji"]) for w in all_words])  # type: ignore[misc]
    k2k = kana_to_kanji_map([(str(w["kana"]), w["kanji"], str(w["pos"]["code"])) for w in all_words])  # type: ignore[misc,index]
    n_ex = n_err = n_warn = 0
    for c in doc.connectives:
        for e in c.examples:
            if e.source == "vocab":
                continue
            n_ex += 1
            segs = parse_ruby(e.ruby)
            target = "".join(s.text for s in segs if s.target)
            # câu trích ngữ pháp: giữ nguyên chữ nguồn (vd うれしい viết kana) → chỉ cảnh báo
            level = "W" if e.source == "grammar" else "E"
            for issue in check_text(segs, known[c.level], readings, k2k, target, kana_level=level):
                n_err += issue.level == "E"
                n_warn += issue.level == "W"
                print(f"{issue.level} {e.id} [{e.source}]: {issue.msg}")
    print(f"\n{n_ex} câu — {n_err} lỗi, {n_warn} cảnh báo")
    return 1 if n_err else 0


def cmd_check_word_pairs(args: argparse.Namespace) -> int:
    """Kiểm data/word-pairs.json (chỉ đọc): câu が / を (furigana, từ có kanji viết kana, phạm vi bài), tự / tha khác JMdict.
    --suggest: in cặp JMdict gợi ý mà chưa có."""
    from jp_pipeline.dictionaries import load_jmdict, load_jmdict_antonyms
    from jp_pipeline.schemas import ConjugationFile, VocabLesson, WordPairFile
    from jp_pipeline.transform.examples import check_text, kana_to_kanji_map, parse_ruby, vocab_readings, word_forms
    from jp_pipeline.transform.word_pairs import check_transitivity, suggest_pairs

    doc = WordPairFile.model_validate(_read_json(paths.OUT_WORD_PAIRS))
    vocab = [e for d in (paths.OUT_VOCABULARY, paths.OUT_VOCAB_N3) for f in sorted(d.glob("lesson-*.json"))
             for e in VocabLesson.model_validate(_read_json(f)).entries]
    jmdict = load_jmdict(paths.DICT_JMDICT, paths.JMDICT_INDEX)
    if args.suggest:
        conj = ConjugationFile.model_validate(_read_json(paths.OUT_CONJUGATION)).entries
        antonyms = load_jmdict_antonyms(paths.DICT_JMDICT, paths.JMDICT_ANTONYMS_INDEX)
        ants, trans = suggest_pairs(doc, vocab, conj, jmdict, antonyms)
        for title, rows in (("Trái nghĩa", ants), ("Tự / tha", trans)):
            print(f"{title} — {len(rows)} gợi ý:")
            for r in rows:
                print(f"  {r}")
        return 0

    minna = [e for e in vocab if e.book == "minna"]
    readings = vocab_readings([(e.kana, e.kanji) for e in vocab])
    k2k = kana_to_kanji_map([(e.kana, e.kanji, e.pos.code) for e in vocab])
    n_ex = n_err = n_warn = 0
    for p in doc.pairs:
        scope = vocab if p.level == "n3" else [e for e in minna if e.lesson <= p.lesson]
        known = {f for e in scope for f in word_forms(e.kana, e.kanji, e.pos.code)} if p.kind == "transitivity" else set()
        for m in (p.a, p.b):
            if not m.example:
                continue
            n_ex += 1
            segs = parse_ruby(m.example.ruby)
            for issue in check_text(segs, known, readings, k2k, "".join(s.text for s in segs if s.target)):
                n_err += issue.level == "E"
                n_warn += issue.level == "W"
                print(f"{issue.level} {p.id} [{m.word}]: {issue.msg}")
    diffs = check_transitivity(doc, jmdict)
    for d in diffs:
        print(f"W {d}")
    print(f"\n{len(doc.pairs)} cặp, {n_ex} câu — {n_err} lỗi, {n_warn + len(diffs)} cảnh báo")
    return 1 if n_err else 0


def cmd_check_passages(args: argparse.Namespace) -> int:
    """Kiểm đoạn văn luyện dịch (data/translation.json): furigana khác Sudachi, từ có kanji viết kana,
    từ ngoài phạm vi cấp. Chỉ cảnh báo (W) — lỗi cú pháp ruby đã chặn ở build-translation."""
    from jp_pipeline.schemas import TranslationFile
    from jp_pipeline.transform.examples import (
        check_text,
        kana_to_kanji_map,
        parse_ruby,
        vocab_readings,
        word_forms,
    )

    doc = TranslationFile.model_validate(_read_json(paths.OUT_TRANSLATION))
    minna = _load_data_vocab()
    n3: list[dict[str, object]] = []
    for f in sorted(paths.OUT_VOCAB_N3.glob("lesson-*.json")):
        n3.extend(_read_json(f)["entries"])  # type: ignore[index]
    # Phạm vi theo cấp: N5 = Minna bài 1–25, N4 = Minna 1–50, N3 = Minna 1–50 + bộ N3
    scope: dict[str, list[dict[str, object]]] = {
        "n5": [w for w in minna if int(w["lesson"]) <= 25],  # type: ignore[call-overload]
        "n4": minna,
        "n3": minna + n3,
    }

    def forms(words: list[dict[str, object]]) -> set[str]:
        out: set[str] = set()
        for w in words:
            out |= word_forms(str(w["kana"]), w["kanji"], str(w["pos"]["code"]))  # type: ignore[arg-type,index]
        return out

    known = {lv: forms(ws) for lv, ws in scope.items()}
    all_words = minna + n3
    readings = vocab_readings([(str(w["kana"]), w["kanji"]) for w in all_words])  # type: ignore[misc]
    k2k = kana_to_kanji_map([(str(w["kana"]), w["kanji"], str(w["pos"]["code"])) for w in all_words])  # type: ignore[misc,index]

    passages = [p for p in doc.passages if not args.level or p.level == args.level]
    n_sent = n_warn = 0
    for p in passages:
        for i, ruby in [(0, p.title_ja)] + [(j + 1, s.ja) for j, s in enumerate(p.sentences)]:
            n_sent += i > 0
            for issue in check_text(parse_ruby(ruby, targets=0), known[p.level], readings, k2k, kana_level="W"):
                n_warn += 1
                print(f"W {p.id} {'tiêu đề' if i == 0 else f'câu {i}'}: {issue.msg}")
    print(f"\n{len(passages)} đoạn, {n_sent} câu — {n_warn} cảnh báo")
    return 0


# ---------------------------------------------------------------- main


# ---------------------------------------------------------------- audio TTS (plan/audio-tu-vung)


def cmd_build_audio(args: argparse.Namespace) -> int:
    """data/vocabulary → data/audio/vocab/<id>.mp3 + manifest.json (VOICEVOX local, chỉ sinh mục đổi hash)."""
    from jp_pipeline.enrich.tts import TtsError, Voicevox, wav_to_mp3
    from jp_pipeline.schemas import AudioItem, AudioManifest, PitchPairFile, VocabLesson, WordPairFile
    from jp_pipeline.transform.audio_text import (
        TtsText,
        example_text,
        pair_text,
        parse_overrides,
        parse_reviewed,
        same_reading,
        source_hash,
        word_pair_texts,
        word_text,
    )

    dirs = {"minna": [paths.OUT_VOCABULARY], "n3": [paths.OUT_VOCAB_N3],
            "all": [paths.OUT_VOCABULARY, paths.OUT_VOCAB_N3]}
    entries_by_dir = {d: [e for f in sorted(d.glob("lesson-*.json"))
                          for e in VocabLesson.model_validate(_read_json(f)).entries]
                      for d in dirs["all"]}
    valid_ids = {x for es in entries_by_dir.values() for e in es
                 for x in [e.id, *(ex.id for ex in e.examples)]}
    word_pairs = (WordPairFile.model_validate(_read_json(paths.OUT_WORD_PAIRS)).pairs
                  if paths.OUT_WORD_PAIRS.exists() else [])
    valid_ids |= {t.id for p in word_pairs for t in word_pair_texts(p, {})}

    overrides = (parse_overrides(paths.ENRICH_AUDIO_OVERRIDES.read_text(encoding="utf-8"))
                 if paths.ENRICH_AUDIO_OVERRIDES.exists() else {})
    unknown = sorted(set(overrides) - valid_ids)
    if unknown:
        print(f"LỖI: overrides có id không tồn tại: {unknown}")
        return 1
    # Trọng âm sửa tự động theo từ điển (accent-audio-check --write); overrides.txt của người duyệt thắng
    if paths.ENRICH_AUDIO_ACCENT.exists():
        auto_acc = parse_overrides(paths.ENRICH_AUDIO_ACCENT.read_text(encoding="utf-8"))
        overrides = {k: v for k, v in auto_acc.items() if k in valid_ids} | overrides
    pairs = (PitchPairFile.model_validate(_read_json(paths.OUT_PITCH_PAIRS)).pairs
             if paths.OUT_PITCH_PAIRS.exists() else [])
    pair_targets = [pair_text(m, p.particle) for p in pairs for m in p.members]
    valid_ids |= {t.id for t in pair_targets}
    reviewed = (parse_reviewed(paths.ENRICH_AUDIO_REVIEWED.read_text(encoding="utf-8"))
                if paths.ENRICH_AUDIO_REVIEWED.exists() else {})

    targets: list[TtsText] = [] if args.lesson else list(pair_targets)
    if not args.lesson and not args.no_examples:
        targets.extend(t for p in word_pairs for t in word_pair_texts(p, overrides))
    for d in dirs[args.book]:
        for e in entries_by_dir[d]:
            if args.lesson and e.lesson != args.lesson:
                continue
            targets.append(word_text(e, overrides))
            if not args.no_examples:
                targets.extend(example_text(x, overrides) for x in e.examples)

    old: AudioManifest | None = None
    if paths.OUT_AUDIO_MANIFEST.exists():
        old = AudioManifest.model_validate(_read_json(paths.OUT_AUDIO_MANIFEST))
    items: dict[str, AudioItem] = {i.id: i for i in old.items} if old else {}

    tts = Voicevox(args.url, args.speaker, args.speed)
    offline: TtsError | None = None
    try:
        engine = f"VOICEVOX {tts.version()}"
        voice = tts.voice_name()
    except TtsError as e:
        # không có engine: vẫn chạy được --dry-run / cập nhật trạng thái duyệt (hash tính theo engine trong manifest)
        offline = e
        engine, voice = (old.engine, old.voice) if old else ("?", "?")
        print(f"(không có engine: tính hash theo {engine})")

    header_changed = old is not None and (old.engine, old.speaker, old.speed, old.kbps) != (
        engine, args.speaker, args.speed, args.kbps)
    partial = args.book != "all" or args.lesson is not None
    if header_changed and partial and items:
        print("LỖI: đổi engine/giọng/tốc độ/bitrate thì phải sinh lại toàn bộ: chạy với --book all, không --lesson "
              f"(manifest: {old.engine if old else ''} speaker {old.speaker if old else ''})")
        return 1

    def path_of(item_id: str) -> Path:
        return paths.OUT_AUDIO / "vocab" / f"{item_id}.mp3"

    def save() -> None:
        for k, it in items.items():  # review theo reviewed.txt: chỉ "user" khi hash file đã nghe còn khớp
            want = "user" if reviewed.get(k) == it.hash else "auto"
            if it.review != want:
                items[k] = it.model_copy(update={"review": want})
        m = AudioManifest(engine=engine, voice=voice, speaker=args.speaker, speed=args.speed,
                          kbps=args.kbps, items=[items[k] for k in sorted(items)])
        _write_json(paths.OUT_AUDIO_MANIFEST, m.model_dump(mode="json"))

    todo = [(t, source_hash(t, engine, args.speaker, args.speed, args.kbps)) for t in targets]
    todo = [(t, h) for t, h in todo
            if not (t.id in items and items[t.id].hash == h and path_of(t.id).exists())]
    orphans = sorted(set(items) - valid_ids)
    print(f"Phạm vi: {len(targets)} mục · cần sinh {len(todo)} · giữ {len(targets) - len(todo)} · "
          f"mồ côi {len(orphans)} · override {len(overrides)}")
    if args.dry_run:
        return 0
    if offline and todo:
        print(f"LỖI: {offline}")
        return 1
    if not todo and not orphans:
        save()  # chỉ cập nhật review theo reviewed.txt
        print("Không có mục cần sinh — đã cập nhật trạng thái duyệt.")
        return 0

    paths.OUT_AUDIO_VOCAB.mkdir(parents=True, exist_ok=True)
    fallbacks: list[str] = []
    t0 = time.time()
    for n, (t, h) in enumerate(todo, 1):
        q = tts.query(t.text)
        mode, sent = t.mode, t.text
        if mode == "text":
            qk = tts.query(t.kana)
            if not same_reading(q.moras, qk.moras):
                fallbacks.append(f"  {t.id}  {t.text}: engine đọc {q.kana} ≠ {t.kana} → đọc theo kana")
                q, mode, sent = qk, "kana-fallback", t.kana
        elif t.text.startswith("acc:") and not same_reading(q.moras, tts.query(t.kana).moras):
            # ép trọng âm nhưng engine đọc chữ khác kana → ép trên kana
            sent = ":".join([*t.text.split(":")[:2], t.kana])
            q = tts.query(sent)
        mp3 = wav_to_mp3(tts.synth(q), args.kbps)
        path_of(t.id).write_bytes(mp3)
        items[t.id] = AudioItem(id=t.id, file=f"vocab/{t.id}.mp3", text=sent, kana=t.kana,
                                mode=mode, hash=h, review="auto")
        if n % 100 == 0:
            save()
            print(f"  {n}/{len(todo)} ({time.time() - t0:.0f}s)", flush=True)

    for k in orphans:
        items.pop(k)
        path_of(k).unlink(missing_ok=True)
    keep = {f"{k}.mp3" for k in items}
    stray = [p for p in paths.OUT_AUDIO_VOCAB.glob("*.mp3") if p.name not in keep]
    for p in stray:
        p.unlink()
    save()
    _write_json(paths.DATA_SCHEMA / "audio.schema.json", AudioManifest.model_json_schema())

    # Kiểm: mọi mục trong phạm vi có file + manifest hợp lệ
    missing = [t.id for t in targets if t.id not in items or not path_of(t.id).exists()]
    if missing:
        print(f"LỖI: thiếu audio {len(missing)} mục: {missing[:10]}")
        return 1
    modes: dict[str, int] = {}
    for t in targets:
        modes[items[t.id].mode] = modes.get(items[t.id].mode, 0) + 1
    size = sum(path_of(t.id).stat().st_size for t in targets)
    print(f"Xong: sinh {len(todo)} · xoá {len(orphans) + len(stray)} · {size / 1e6:.1f} MB "
          f"({time.time() - t0:.0f}s) · mode {modes}")
    if fallbacks:
        print(f"Engine đọc chữ sai → đọc theo kana ({len(fallbacks)}), nghe lại ở Q5:")
        print("\n".join(fallbacks))
    return 0


def cmd_audio_review(args: argparse.Namespace) -> int:
    """Danh sách + trang HTML nghe duyệt audio (Q5): mode đáng ngờ chưa duyệt + mẫu ngẫu nhiên mỗi bài."""
    from jp_pipeline.schemas import AudioManifest, VocabLesson, WordPairFile
    from jp_pipeline.transform.audio_text import ReviewRow, parse_reviewed, pick_review, review_html

    if not paths.OUT_AUDIO_MANIFEST.exists():
        print("LỖI: chưa có data/audio/manifest.json — chạy build-audio trước")
        return 1
    manifest = AudioManifest.model_validate(_read_json(paths.OUT_AUDIO_MANIFEST))
    reviewed = (parse_reviewed(paths.ENRICH_AUDIO_REVIEWED.read_text(encoding="utf-8"))
                if paths.ENRICH_AUDIO_REVIEWED.exists() else {})
    dirs = {"minna": [paths.OUT_VOCABULARY], "n3": [paths.OUT_VOCAB_N3],
            "all": [paths.OUT_VOCABULARY, paths.OUT_VOCAB_N3]}[args.book]
    info: dict[str, tuple[str, int, str]] = {}  # id → (bài, số bài, nghĩa)
    for d in dirs:
        for f in sorted(d.glob("lesson-*.json")):
            for e in VocabLesson.model_validate(_read_json(f)).entries:
                if args.lesson and e.lesson != args.lesson:
                    continue
                label = f"{'N3' if e.book == 'n3' else 'Minna'} {e.lesson}"
                info[e.id] = (label, e.lesson, e.meaning_vi)
                info[f"{e.id}-p"] = (label, e.lesson, f"{e.meaning_vi} (cặp trọng âm)")
                for x in e.examples:
                    info[x.id] = (label, e.lesson, x.vi)
    if paths.OUT_WORD_PAIRS.exists():  # câu của cặp tự / tha
        for p in WordPairFile.model_validate(_read_json(paths.OUT_WORD_PAIRS)).pairs:
            in_book = args.book == "all" or (args.book == "n3") == (p.level == "n3")
            if in_book and args.lesson in (None, p.lesson):
                for side, m in (("a", p.a), ("b", p.b)):
                    if m.example:
                        info[f"{p.id}-{side}"] = (f"{'N3' if p.level == 'n3' else 'Minna'} {p.lesson}", p.lesson, m.example.vi)
    rows = [ReviewRow(i.id, info[i.id][0], i.mode, i.text, i.kana, info[i.id][2], i.file, i.hash)
            for i in manifest.items if i.id in info]
    rows.sort(key=lambda r: (r.lesson.split()[0], info[r.id][1], r.id))
    done = {k for k, h in reviewed.items() if any(i.id == k and i.hash == h for i in manifest.items)}
    picked = pick_review(rows, done, args.sample)
    by_mode: dict[str, int] = {}
    for r in picked:
        by_mode[r.mode] = by_mode.get(r.mode, 0) + 1
    print(f"Phạm vi {len(rows)} mục · đã duyệt {len(done & set(info))} · cần nghe {len(picked)} {by_mode}")
    for r in picked[: args.limit]:
        print(f"  {r.id:16} {r.mode:15} {r.text}  [{r.kana}]  data/audio/{r.file}")
    if len(picked) > args.limit:
        print(f"  … còn {len(picked) - args.limit} mục (xem trang HTML)")
    if args.html:
        out = Path(args.html)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(review_html(picked, paths.OUT_AUDIO.resolve().as_uri()), encoding="utf-8")
        print(f"Trang nghe duyệt: {out}")
    return 0


def cmd_accent_audio_check(args: argparse.Namespace) -> int:
    """So trọng âm VOICEVOX đang đọc với `pitch` trong data (Q4). --write: ghi bản sửa cho từ HAI từ điển khớp nhau vào
    enrichment/audio/accent-auto.txt (build-audio đọc); từ một nguồn chỉ liệt kê để người nghe quyết."""
    from jp_pipeline.enrich.tts import TtsError, Voicevox
    from jp_pipeline.schemas import AudioManifest, VocabLesson
    from jp_pipeline.transform.accent import split_moras
    from jp_pipeline.transform.audio_text import ReviewRow, clean, parse_overrides, review_html, voice_accent_ok

    manifest = {i.id: i for i in AudioManifest.model_validate(_read_json(paths.OUT_AUDIO_MANIFEST)).items}
    old = (parse_overrides(paths.ENRICH_AUDIO_ACCENT.read_text(encoding="utf-8"))
           if paths.ENRICH_AUDIO_ACCENT.exists() else {})
    files = [*sorted(paths.OUT_VOCABULARY.glob("lesson-*.json")), *sorted(paths.OUT_VOCAB_N3.glob("lesson-*.json"))]
    tts = Voicevox(args.url, args.speaker, 0.95)
    ok = 0
    fixes: dict[str, str] = dict(old)  # bản sửa cũ giữ nguyên: audio đã sinh theo nó nên so lại sẽ khớp
    rows: list[ReviewRow] = []
    split: list[str] = []
    try:
        for f in files:
            for e in VocabLesson.model_validate(_read_json(f)).entries:
                it = manifest.get(e.id)
                if it is None or e.pitch is None or len(e.pitch.items) != 1 or it.text.startswith("aq:"):
                    continue
                p = e.pitch.items[0]
                if p.kana != clean(e.kana).replace(" ", ""):
                    continue
                n = len(split_moras(p.kana))
                phrases = tts.query(it.text).raw["accent_phrases"]
                said = [int(x["accent"]) for x in phrases]  # type: ignore[attr-defined]
                if len(said) == 1 and voice_accent_ok(said[0], n, [*p.accents, *p.also]):
                    ok += 1
                    continue
                if len(said) > 1:
                    split.append(e.id)
                note = f"engine {said}, từ điển {p.accents} ({p.source})"
                # 'rule' = thể ます, quy tắc chắc chắn; hai nguồn khớp → sửa tự động
                if p.source in ("unidic+kanjium", "rule", "user") and e.id not in old:
                    base = it.text if it.mode == "text" else it.kana
                    fixes[e.id] = f"acc:{p.accents[0]}:{base}|{note}"
                else:
                    rows.append(ReviewRow(e.id, f"{e.book} {e.lesson}", it.mode, it.text, it.kana,
                                          f"{e.meaning_vi} — {note}", it.file, it.hash))
    except TtsError as ex:
        print(f"LỖI: {ex}")
        return 1
    new = {k: v for k, v in fixes.items() if k not in old}
    print(f"khớp {ok} | sửa tự động {len(new)} mới + {len(old)} cũ | cần người nghe {len(rows)} | engine tách cụm {len(split)}")
    for k, v in list(new.items())[:60]:
        print(f"  sửa {k} {v}")
    for r in rows:
        print(f"  nghe {r.id} {r.text}  {r.meaning}")
    if args.write and new:
        head = ("# SINH TỰ ĐỘNG bởi accent-audio-check --write (plan/trong-am Q4) — ép trọng âm theo từ điển.\n"
                "# id|acc:<kiểu nhấn>:<văn bản>|lý do. Muốn khác: ghi id đó vào overrides.txt (file này bị lấn át).\n")
        prev = [ln for ln in paths.ENRICH_AUDIO_ACCENT.read_text(encoding="utf-8").splitlines()
                if ln and not ln.startswith("#")] if old else []
        lines = sorted([*prev, *(f"{k}|{v}" for k, v in new.items())])
        paths.ENRICH_AUDIO_ACCENT.write_text(head + "\n".join(lines) + "\n", encoding="utf-8")
    if args.html:
        out = Path(args.html)
        out.parent.mkdir(parents=True, exist_ok=True)
        out.write_text(review_html(rows, paths.OUT_AUDIO.resolve().as_uri()), encoding="utf-8")
        print(f"Trang nghe: {out}")
    return 0


def main() -> int:
    # Console Windows mặc định cp1252 → in tiếng Việt/Nhật bị lỗi.
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")

    parser = argparse.ArgumentParser(prog="jp_pipeline")
    sub = parser.add_subparsers(dest="command", required=True)

    sub.add_parser("check", help="Kiểm tra sources/ đã đủ chưa").set_defaults(func=cmd_check)
    sub.add_parser("build", help="sources/ → data/").set_defaults(func=cmd_build)
    sub.add_parser("status", help="Bảng tóm tắt route các PDF").set_defaults(func=cmd_status)
    sub.add_parser("build-counters", help="Chỉ dựng data/counters.json (số đếm, trợ số từ)").set_defaults(
        func=cmd_build_counters)
    sub.add_parser("build-shop", help="Chỉ dựng data/game/shop.json (game Cửa hàng 数え)").set_defaults(
        func=cmd_build_shop)
    sub.add_parser("build-i18n", help="Chỉ dựng data/i18n/ (bản dịch nội dung)").set_defaults(func=cmd_build_i18n)
    p = sub.add_parser("i18n-stamp", help="Ghi mã băm câu gốc cho bản dịch mới → enrichment/i18n/<lang>/_meta/")
    p.add_argument("--lang", default="en")
    p.add_argument("--refresh", help="Đã soát lại: cập nhật mã băm cho các khóa bắt đầu bằng chuỗi này")
    p.set_defaults(func=cmd_i18n_stamp)
    p = sub.add_parser("i18n-status", help="Độ phủ bản dịch theo phần / bài (chỉ đọc)")
    p.add_argument("--lang", default="en")
    p.add_argument("--todo", help="In mục chưa dịch của một phần: khóa|tiếng Nhật|tiếng Việt")
    p.add_argument("--group", help="Lọc nhóm khi --todo, vd 'minna bài 01'")
    p.add_argument("--all", action="store_true", help="--todo in cả mục đã dịch")
    p.set_defaults(func=cmd_i18n_status)
    sub.add_parser("build-translation", help="Chỉ dựng data/translation.json (đề luyện dịch)").set_defaults(
        func=cmd_build_translation)
    sub.add_parser("build-connectives", help="Chỉ dựng data/connectives.json (từ nối)").set_defaults(
        func=cmd_build_connectives)
    sub.add_parser("build-word-pairs", help="Chỉ dựng data/word-pairs.json (cặp từ)").set_defaults(
        func=cmd_build_word_pairs)
    wp = sub.add_parser("check-word-pairs", help="Kiểm cặp từ: câu が / を, tự / tha so với JMdict")
    wp.add_argument("--suggest", action="store_true", help="In cặp JMdict gợi ý mà chưa có")
    wp.set_defaults(func=cmd_check_word_pairs)
    sub.add_parser("check-connectives", help="Kiểm câu ví dụ từ nối: furigana, kanji viết kana, phạm vi cấp").set_defaults(
        func=cmd_check_connectives)
    cp = sub.add_parser("check-passages", help="Kiểm đoạn văn luyện dịch: furigana, từ viết kana, từ vượt cấp")
    cp.add_argument("--level", choices=["n5", "n4", "n3"])
    cp.set_defaults(func=cmd_check_passages)

    def pdf_filters(p: argparse.ArgumentParser) -> None:
        p.add_argument("--only", help="Lọc theo tên/đường dẫn, vd: kanji hoặc \"books/N5/*\"")
        p.add_argument("--force", action="store_true", help="Làm lại cả file không đổi")
        p.add_argument("--include-grammar", action="store_true", help="Gồm sources/grammar/pdf")

    p = sub.add_parser("score-pdf", help="Chấm điểm từng trang PDF → route")
    pdf_filters(p)
    p.set_defaults(func=cmd_score_pdf)

    p = sub.add_parser("extract-pdf", help="PDF → Markdown theo route (tự chấm điểm nếu thiếu)")
    pdf_filters(p)
    p.add_argument("--no-images", action="store_true", help="Không tách ảnh")
    p.set_defaults(func=cmd_extract_pdf)

    p = sub.add_parser("show", help="In vài trang từ content.md (tiết kiệm token)")
    p.add_argument("book", help="Một phần tên PDF, vd: \"kanji n4\"")
    p.add_argument("--page", required=True, help="vd: 21 hoặc 20-22,30")
    p.add_argument("--max-chars", type=int, default=6000)
    p.set_defaults(func=cmd_show)

    p = sub.add_parser("export-queue", help="Render trang hybrid/ai thành ảnh cho AI")
    p.add_argument("book", help="Một phần tên PDF")
    p.add_argument("--route", default="hybrid,ai", help="vd: hybrid,ai hoặc ocr")
    p.add_argument("--pages", help="Chỉ các trang này, vd: 20-30")
    p.add_argument("--limit", type=int, default=10, help="Tối đa số trang (mặc định 10)")
    p.add_argument("--max-px", type=int, default=1568, help="Cạnh dài ảnh (px); nhỏ hơn = ít token hơn (chữ lớn: ~1100)")
    p.set_defaults(func=cmd_export_queue)

    p = sub.add_parser("enrich-vocab", help="Bổ sung kanji/Hán-Việt/ID cho từ vựng (0 token)")
    p.set_defaults(func=cmd_enrich_vocab)

    p = sub.add_parser("enrich-accent", help="Ghép trọng âm UniDic + Kanjium cho từ vựng (0 token)")
    p.set_defaults(func=cmd_enrich_accent)

    p = sub.add_parser("check-accent", help="Trọng âm: từ thiếu / lệch nguồn, lỗi override (chỉ đọc)")
    p.add_argument("--book", choices=["minna", "n3", "all"], default="all")
    p.add_argument("--lesson", type=int)
    p.add_argument("--single", action="store_true", help="In cả từ chỉ một nguồn có")
    p.set_defaults(func=cmd_check_accent)

    p = sub.add_parser("apply-vocab-review", help="Áp file quyết định duyệt vào enrichment/vocabulary/")
    p.add_argument("file", help="File quyết định: LL-NNN|kanji|han_viet|ghi chú")
    p.add_argument("--by", default="ai", help="Người duyệt: ai | user (mặc định ai)")
    p.set_defaults(func=cmd_apply_vocab_review)

    sub.add_parser(
        "apply-all-reviews", help="Áp mọi file _decisions/ theo thứ tự (đọc '# by:' trong file)"
    ).set_defaults(func=cmd_apply_all_reviews)

    p = sub.add_parser("apply-pos-review", help="Áp quyết định từ loại (LL-NNN|CODE|ghi chú)")
    p.add_argument("file")
    p.add_argument("--by", default="ai", help="ai | user (mặc định ai)")
    p.set_defaults(func=cmd_apply_pos_review)

    p = sub.add_parser("examples-pack", help="Gói đầu vào gọn để AI viết câu ví dụ cho 1 bài")
    p.add_argument("lesson", type=int)
    p.set_defaults(func=cmd_examples_pack)

    p = sub.add_parser("apply-examples", help="Gộp file câu ví dụ (LL-NNN|ruby|vi) vào enrichment/")
    p.add_argument("file")
    p.add_argument("--by", default=None, help="ai | user (mặc định: đọc '# by:' trong file, không có → ai)")
    p.set_defaults(func=cmd_apply_examples)
    sub.add_parser(
        "apply-all-examples", help="Áp lại mọi file _examples/ (đọc '# by:' từng file)"
    ).set_defaults(func=cmd_apply_all_examples)
    p = sub.add_parser("layout-dump", help="In span kèm tọa độ/cỡ chữ của ≤3 trang PDF (thiết kế parser)")
    p.add_argument("query")
    p.add_argument("--page", required=True, help="vd 2 hoặc 2-3")
    p.add_argument("--ocr", action="store_true", help="OCR trang bằng Tesseract (trang scan / ảnh)")
    p.set_defaults(func=cmd_layout_dump)
    sub.add_parser("parse-n3", help="Phân tích PDF từ vựng N3 theo bố cục → _extracted/books/N3/_parsed/").set_defaults(
        func=cmd_parse_n3
    )
    p = sub.add_parser("n3-examples-pack", help="Gói đầu vào để AI viết câu ví dụ cho 1 bài N3")
    p.add_argument("lesson", type=int)
    p.set_defaults(func=cmd_n3_examples_pack)
    p = sub.add_parser("check-n3-examples", help="Kiểm tra câu ví dụ N3 (sau build)")
    p.add_argument("--lesson", type=int)
    p.set_defaults(func=cmd_check_n3_examples)
    p = sub.add_parser("kanji-stories-todo", help="Chữ Kanji chưa có mẹo nhớ (kèm thành phần)")
    p.add_argument("--offset", type=int, default=0)
    p.add_argument("--limit", type=int, default=200)
    p.set_defaults(func=cmd_kanji_stories_todo)
    p = sub.add_parser("kanjivg-tree", help="In cây phần tử KanjiVG của các chữ (gỡ lỗi bộ thủ thành phần)")
    p.add_argument("chars")
    p.set_defaults(func=cmd_kanjivg_tree)
    p = sub.add_parser("kanji-examples-todo", help="Từ ví dụ Kanji (JMdict) chưa có nghĩa tiếng Việt")
    p.add_argument("--offset", type=int, default=0)
    p.add_argument("--limit", type=int, default=300)
    p.set_defaults(func=cmd_kanji_examples_todo)
    p = sub.add_parser("kanji-book-words", help="Từ ví dụ trong sách Kanji N3 / Ebook N4 → enrichment/kanji/pinned/")
    p.set_defaults(func=cmd_kanji_book_words)
    p = sub.add_parser("parse-kanji-ebooks", help="Kanji theo bài từ Ebook Kanji N4 (text) / N5 (OCR)")
    p.add_argument("--only", help="N4 hoặc N5")
    p.add_argument("--force", action="store_true", help="trích / OCR lại, bỏ cache")
    p.set_defaults(func=cmd_parse_kanji_ebooks)
    p = sub.add_parser("inspect-zip", help="Liệt kê nội dung zip trong sources/ (không giải nén)")
    p.add_argument("query", nargs="?", help="lọc theo tên file zip")
    p.add_argument("--files", type=int, default=0, help="in tối đa N tên file")
    p.set_defaults(func=cmd_inspect_zip)
    p = sub.add_parser("extract-zip", help="Giải nén zip an toàn → sources/books/<level>/")
    p.add_argument("query", nargs="?", help="lọc theo tên file zip")
    p.add_argument("--level", required=True, help="thư mục cấp độ trong books/, vd N3")
    p.add_argument("--keep", action="store_true", help="giữ zip tại chỗ (mặc định chuyển vào _archives/)")
    p.set_defaults(func=cmd_extract_zip)
    sub.add_parser(
        "check-meanings", help="Lọc từ nghi sai nghĩa/kanji bằng JMdict (đồng âm…)"
    ).set_defaults(func=cmd_check_meanings)
    p = sub.add_parser("apply-meaning-review", help="Áp quyết định sửa nghĩa (LL-NNN|nghĩa|ghi chú)")
    p.add_argument("file")
    p.add_argument("--by", default="ai", help="ai | user")
    p.set_defaults(func=cmd_apply_meaning_review)

    p = sub.add_parser("build-audio", help="Audio TTS từ vựng + câu ví dụ → data/audio/ (cần VOICEVOX local)")
    p.add_argument("--book", choices=["minna", "n3", "all"], default="minna")
    p.add_argument("--lesson", type=int)
    p.add_argument("--no-examples", action="store_true", help="Chỉ sinh audio từ, bỏ câu ví dụ")
    p.add_argument("--dry-run", action="store_true", help="Chỉ đếm mục cần sinh/giữ/xoá, không gọi engine")
    p.add_argument("--url", default="http://127.0.0.1:50021")
    p.add_argument("--speaker", type=int, default=30, help="30 = No.7（アナウンス）(Q1 chốt)")
    p.add_argument("--speed", type=float, default=0.95)
    p.add_argument("--kbps", type=int, default=48)
    p.set_defaults(func=cmd_build_audio)

    p = sub.add_parser("audio-review", help="Danh sách + trang HTML nghe duyệt audio TTS (mục đáng ngờ + mẫu)")
    p.add_argument("--book", choices=["minna", "n3", "all"], default="all")
    p.add_argument("--lesson", type=int)
    p.add_argument("--sample", type=float, default=0.05, help="Tỉ lệ mẫu ngẫu nhiên mỗi bài (mặc định 5%%)")
    p.add_argument("--limit", type=int, default=30, help="Số dòng in ra màn hình")
    p.add_argument("--html", help="Ghi trang nghe duyệt ra file này (ngoài repo, vd thư mục tạm)")
    p.set_defaults(func=cmd_audio_review)

    p = sub.add_parser("accent-audio-check", help="So trọng âm VOICEVOX với từ điển; --write: sửa từ hai nguồn khớp")
    p.add_argument("--write", action="store_true", help="Ghi bản sửa vào enrichment/audio/accent-auto.txt")
    p.add_argument("--html", help="Ghi trang nghe các từ cần người quyết (ngoài repo)")
    p.add_argument("--url", default="http://127.0.0.1:50021")
    p.add_argument("--speaker", type=int, default=30)
    p.set_defaults(func=cmd_accent_audio_check)

    p = sub.add_parser("check-examples", help="Kiểm tra câu ví dụ (cú pháp, furigana, phạm vi bài)")
    p.add_argument("--lesson", type=int)
    p.set_defaults(func=cmd_check_examples)

    args = parser.parse_args()
    return int(args.func(args))


if __name__ == "__main__":
    raise SystemExit(main())
