"""Hợp đồng dữ liệu cho data/ — nguồn chuẩn duy nhất (CLAUDE.md rule 3).

Web phải có type/zod tương ứng. JSON Schema được xuất ra data/_schema/ mỗi lần build
để web kiểm tra đồng bộ. Đổi schema → tăng SCHEMA_VERSION.
"""

from __future__ import annotations

import re
from itertools import pairwise
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

SCHEMA_VERSION = 5  # v5: pitch (trọng âm, plan/trong-am)
# v4: thêm sách N3 (book, id n3-NNN, particle/transitivity/variants/antonyms/related)
# v3: provenance "user" + provenance.meaning, senses[], kanji phải chứa chữ Hán
# v2: pos.code theo bộ mã chuẩn + nhãn chuẩn, provenance.pos

# user = người nhập/duyệt giá trị khác gốc; ai-draft = AI tự quyết, chờ duyệt
Provenance = Literal["source", "jmdict", "derived", "unihan", "mixed", "ai-draft", "user", "none"]

# Bộ mã từ loại chuẩn → nhãn tiếng Việt chuẩn. Nhãn LUÔN sinh từ mã (không lấy từ dữ liệu gốc).
# Thêm mã mới: thêm ở đây + web/src/content.config.ts + màu ở web/src/components/WordCard.astro.
POS_LABELS: dict[str, str] = {
    "N": "Danh từ",
    "PN": "Danh từ riêng",
    "Pro": "Đại từ",
    "V1": "Động từ nhóm 1",
    "V2": "Động từ nhóm 2",
    "V3": "Động từ nhóm 3",
    "Ai": "Tính từ い",
    "An": "Tính từ な",
    "Adv": "Trạng từ",
    "Det": "Từ chỉ định (連体詞)",
    "Conj": "Từ nối",
    "Int": "Thán từ",
    "QW": "Nghi vấn từ",
    "QP": "Đại từ nghi vấn",
    "Pre": "Tiền tố",
    "Suf": "Hậu tố",
    "Cnt": "Lượng từ",
    "Phr": "Cụm từ",
    "Conv": "Cụm từ hội thoại",
    "Greet": "Cụm từ chào hỏi",
}


def pos_label(code: str) -> str:
    """'Pro/Phr' → 'Đại từ / Cụm từ'. Mã lạ → ValueError."""
    parts = code.split("/")
    bad = [p for p in parts if p not in POS_LABELS]
    if bad:
        raise ValueError(f"mã từ loại không hợp lệ: {bad} (hợp lệ: {sorted(POS_LABELS)})")
    return " / ".join(POS_LABELS[p] for p in parts)
ReviewStatus = Literal["auto", "ai", "user"]  # chưa ai duyệt | AI đã duyệt | người đã duyệt

VOCAB_ID = re.compile(r"^(mn-\d{2}-\d{3}|n3-\d{3})$")  # Minna mn-LL-NNN · N3 n3-NNN (số thứ tự sách)
Book = Literal["minna", "n3"]
KANJI_ID = re.compile(r"^k-.$")
CJK = re.compile(r"[㐀-䶿一-鿿豈-﫿々]")
# Cú pháp ruby: {漢字|かな} có furigana; [[...]] bao quanh từ đang học
RUBY_SEGMENT = re.compile(r"\{[^{}|]+\|[^{}|]+\}")


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)


class PartOfSpeech(_Strict):
    code: str = Field(description="Mã chuẩn trong POS_LABELS (có thể ghép bằng '/', vd 'Pro/Phr')")
    label: str = Field(description="Nhãn tiếng Việt chuẩn, sinh từ code bằng pos_label()")

    @field_validator("code")
    @classmethod
    def _code(cls, v: str) -> str:
        pos_label(v)
        return v

    @classmethod
    def of(cls, code: str) -> PartOfSpeech:
        return cls(code=code, label=pos_label(code))


class VocabExample(_Strict):
    id: str = Field(description="mn-LL-NNN-eK")
    ruby: str = Field(description="Câu tiếng Nhật, cú pháp {漢字|かな} và [[từ đang học]]")
    vi: str = Field(description="Bản dịch tiếng Việt")
    max_lesson: int = Field(ge=1, le=50, description="Câu chỉ dùng từ vựng từ bài 1 đến bài này")
    source: Literal["ai-draft", "tatoeba", "user"]
    review: ReviewStatus

    @field_validator("ruby")
    @classmethod
    def _has_target(cls, v: str) -> str:
        if v.count("[[") != 1 or v.count("]]") != 1:
            raise ValueError("ruby phải chứa đúng một cặp [[…]] đánh dấu từ đang học")
        return v


class VocabProvenance(_Strict):
    kanji: Provenance | None
    han_viet: Provenance | None
    pos: Literal["source", "jmdict", "ai-draft", "user"] = Field(
        description="source = như dữ liệu gốc; jmdict = sửa theo JMdict; ai-draft = AI quyết định; user = người duyệt"
    )
    meaning: Literal["source", "ai-draft", "user"] = Field(
        description="Nguồn của meaning_vi: source = như dữ liệu gốc; ai-draft / user = đã sửa"
    )


class Sense(_Strict):
    text: str = Field(description="Nghĩa (không kèm ngữ cảnh) — dùng cho quiz, tìm kiếm")
    context: str | None = Field(description="Ngữ cảnh dùng, từ [ … ] cuối nghĩa gốc, vd 'điện thoại' trong 'gọi [điện thoại]'")


PitchSource = Literal["unidic+kanjium", "unidic", "kanjium", "rule", "user"]  # rule = thể ます


def count_moras(kana: str) -> int:
    return sum(c not in "ゃゅょぁぃぅぇぉゎャュョァィゥェォヮ" for c in kana)


class PitchItem(_Strict):
    word: str = Field(min_length=1, description="Chữ của phần mang trọng âm (động từ: thể từ điển, vd 食べる)")
    kana: str = Field(min_length=1, description="Cách đọc của phần mang trọng âm (đã bỏ ～, dấu câu)")
    accents: list[int] = Field(min_length=1, description="Kiểu nhấn [n]: mora cuối còn cao giọng, 0 = không hạ; phổ biến trước")
    also: list[int] = Field(default=[], description="Kiểu chỉ một nguồn ghi — không hiện, nhưng quiz không được coi là sai")
    source: PitchSource

    @model_validator(mode="after")
    def _range(self) -> PitchItem:
        n = count_moras(self.kana)
        every = [*self.accents, *self.also]
        if any(not 0 <= a <= n for a in every) or len(set(every)) != len(every):
            raise ValueError(f"trọng âm {self.kana}: {every} trùng hoặc ngoài 0…{n}")
        return self


class Pitch(_Strict):
    items: list[PitchItem] = Field(min_length=1, description="Từ như thẻ hiện: thường 1; 'おっと/しゅじん' → 2")
    dict_form: PitchItem | None = Field(default=None, description="Động từ thể ます: trọng âm thể từ điển")
    review: ReviewStatus


class VocabEntry(_Strict):
    id: str = Field(description="mn-LL-NNN (Minna) | n3-NNN (N3) — khóa localStorage, KHÔNG được đổi")
    legacy_id: str = Field(description="ID gốc trong nguồn (Minna: lessonL_N · N3: n3cb-NNN)")
    book: Book = "minna"
    lesson: int = Field(ge=1, le=50)
    kana: str = Field(description="Cách viết kana như giáo trình (có thể kèm ～)")
    kanji: str | None = Field(description="Dạng kanji; null nếu từ viết bằng kana")
    display: Literal["kanji", "kana"] = Field(description="Giáo trình viết dạng nào → mặc định hiển thị")
    han_viet: str | None = Field(description="Âm Hán-Việt viết hoa, vd 'HỘI XÃ VIÊN'")
    meaning_vi: str = Field(description="Nghĩa hiển thị đầy đủ (giữ [ngữ cảnh]); chỗ trống viết '～'")
    senses: list[Sense] = Field(description="meaning_vi tách theo ';' — mỗi nghĩa tách phần ngữ cảnh cuối")
    pos: PartOfSpeech
    kanji_refs: list[str] = Field(description="ID kanji (k-字) theo thứ tự xuất hiện, không trùng")
    same_word: list[str] = Field(
        description="ID các mục cùng kana + kanji ở bài khác (thường là nghĩa/cách dùng mới) — liên kết 2 chiều"
    )
    examples: list[VocabExample] = []
    particle: str | None = Field(default=None, description="Trợ từ đi kèm (が, を, が/を…) — N3")
    transitivity: str | None = Field(default=None, description="(自) tự động từ / (他) tha động từ — N3")
    variants: list[str] = Field(default=[], description="Cách viết khác: 降りる/下りる — N3")
    antonyms: list[str] = Field(default=[], description="Từ trái nghĩa (対) — N3")
    related: list[str] = Field(default=[], description="Từ/cụm liên quan (高齢化社会…) — N3")
    pitch: Pitch | None = Field(default=None, description="Trọng âm; null = chưa có nguồn chắc chắn")
    provenance: VocabProvenance
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _vid(cls, v: str) -> str:
        if not VOCAB_ID.match(v):
            raise ValueError(f"id không đúng dạng mn-LL-NNN / n3-NNN: {v!r}")
        return v

    @field_validator("kanji")
    @classmethod
    def _kanji_has_cjk(cls, v: str | None) -> str | None:
        if v is not None and not CJK.search(v):
            raise ValueError(f"kanji phải chứa ít nhất một chữ Hán (không có thì để null): {v!r}")
        return v

    @field_validator("kanji_refs")
    @classmethod
    def _krefs(cls, v: list[str]) -> list[str]:
        bad = [k for k in v if not KANJI_ID.match(k)]
        if bad or len(set(v)) != len(v):
            raise ValueError(f"kanji_refs không hợp lệ hoặc trùng: {v}")
        return v

    @field_validator("meaning_vi", "kana")
    @classmethod
    def _non_empty(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("không được rỗng")
        return v


class VocabLesson(_Strict):
    schema_version: int = SCHEMA_VERSION
    book: Book = "minna"
    lesson: int = Field(ge=1, le=50)
    entries: list[VocabEntry]


# ---------------------------------------------------------------- Kanji & bộ thủ

KANJI_SCHEMA_VERSION = 10  # v10: components[].name_source (tên thành phần AI nháp)
# v9: radical_parts (mọi bộ thủ có trong chữ, theo cây KanjiVG)
# v8: n3_lessons (mọi bài Kanji N3 có chữ + thứ tự trong bài, theo bảng tổng hợp đầu bài)
# v7: story (mẹo nhớ), components (thành phần KanjiVG trong strokes.json)
# v6: examples (từ ví dụ chia Âm On / Âm Kun, ≥5/chữ)
# v5: n4_order, n5_order (thứ tự chữ trong bài như sách)
# v4: n4_lesson, n5_lesson (ebook Kanji theo cấp)
# v3: n3_lesson, first_lesson tùy chọn, Hán-Việt từ sách N3
# v2: meaning_vi_source
HanVietSource = Literal["vocab", "n3book", "ai-draft", "user", "unihan"]  # ai-draft/user: enrichment/kanji/hanviet/
MeaningSource = Literal["ai-draft", "user"]


class Radical(_Strict):
    number: int = Field(ge=1, le=214, description="Số thứ tự bộ thủ Khang Hy")
    char: str = Field(description="Chữ bộ thủ (dạng chính)")
    variants: list[str] = Field(description="Dạng biến thể, vd 龍 → ['龙']")
    strokes: int = Field(ge=1, le=17)
    name_vi: str = Field(description="Tên Hán-Việt, vd 'Nhân'")
    meaning_vi: str | None = Field(description="Nghĩa tiếng Việt (null nếu nguồn bỏ trống)")


class RadicalFile(_Strict):
    schema_version: int = KANJI_SCHEMA_VERSION
    source: str
    radicals: list[Radical]


ReadingType = Literal["on", "kun"]


class KanjiExample(_Strict):
    word: str = Field(min_length=1, description="Từ (dạng chữ Hán), vd 学生")
    kana: str = Field(min_length=1, description="Cách đọc cả từ, hiragana/katakana")
    reading_type: ReadingType | None = Field(description="Chữ đang xét đọc theo âm On hay Kun (null: âm đặc biệt/không xác định)")
    reading: str | None = Field(description="Cách đọc của riêng chữ đang xét trong từ (hiragana), vd がく")
    meaning_vi: str | None = Field(description="Nghĩa tiếng Việt (null: chưa dịch — web hiện meaning_en)")
    meaning_vi_source: Literal["vocab", "ai-draft", "user"] | None
    meaning_en: str | None = Field(description="Nghĩa tiếng Anh JMdict (null với từ giáo trình)")
    vocab_id: str | None = Field(pattern=r"^(mn-\d{2}-\d{3}|n3-\d{3})$", description="Từ trong giáo trình → link thẻ")
    source: Literal["vocab", "jmdict"]


class KanjiLessonRef(_Strict):
    lesson: int = Field(ge=1, le=50, description="Số bài")
    order: int = Field(ge=1, le=20, description="Thứ tự chữ trong bài (như sách)")


class KanjiEntry(_Strict):
    id: str = Field(description="k-字 — khóa localStorage, KHÔNG được đổi")
    char: str
    han_viet: list[str] = Field(description="Âm Hán-Việt viết hoa, âm dùng nhiều nhất trước")
    han_viet_source: HanVietSource | None
    meaning_vi: str | None = Field(description="Nghĩa tiếng Việt — null khi chưa có nguồn (rule 5)")
    meaning_vi_source: MeaningSource | None = Field(
        description="ai-draft = AI viết nháp, chờ duyệt; user = người đã duyệt; null khi meaning_vi null"
    )
    meanings_en: list[str] = Field(description="Nghĩa tiếng Anh (KANJIDIC2)")
    on: list[str] = Field(description="Âm On (katakana)")
    kun: list[str] = Field(description="Âm Kun (hiragana, '.' tách okurigana)")
    strokes: int | None
    grade: int | None = Field(description="Cấp lớp giáo dục Nhật (KANJIDIC2)")
    jlpt_old: int | None = Field(description="JLPT thang cũ 1–4 của KANJIDIC2 (4 ≈ N5, 3 ≈ N4)")
    radical: int | None = Field(description="Số bộ thủ → radicals.json")
    radical_parts: list[int] = Field(
        default_factory=list,
        description="Mọi bộ thủ có trong chữ (cây KanjiVG, gồm bộ chính, bỏ bộ 1 nét) — số tăng dần",
    )
    first_lesson: int | None = Field(ge=1, le=50, description="Bài Minna đầu tiên có chữ này (null: chỉ có ở N3)")
    n3_lesson: int | None = Field(default=None, ge=1, le=50, description="Bài Kanji N3 dạy chữ này (null: không có trong N3)")
    n4_lesson: int | None = Field(default=None, ge=1, le=50, description="Bài Ebook Kanji N4 dạy chữ này")
    n5_lesson: int | None = Field(default=None, ge=1, le=50, description="Bài Ebook Kanji N5 dạy chữ này")
    n4_order: int | None = Field(default=None, ge=1, le=20, description="Thứ tự chữ trong bài Ebook Kanji N4")
    n5_order: int | None = Field(default=None, ge=1, le=20, description="Thứ tự chữ trong bài Ebook Kanji N5")
    n3_lessons: list[KanjiLessonRef] = Field(default_factory=list, description="Mọi bài Kanji N3 có chữ này (1 chữ có thể dạy ở 2 bài, vd 個: 1 và 21), tăng dần; n3_lesson = bài đầu")
    vocab_refs: list[str] = Field(description="ID từ vựng chứa chữ này (mn-LL-NNN, n3-NNN), Minna trước")
    examples: list[KanjiExample] = Field(default_factory=list, description="Từ ví dụ: từ giáo trình trước, bổ sung JMdict cho đủ ≥5")
    story: str | None = Field(default=None, description="Mẹo nhớ (câu chuyện gợi hình từ thành phần) — không phải từ nguyên")
    story_source: Literal["ai-draft", "user"] | None = None

    @field_validator("id")
    @classmethod
    def _kid(cls, v: str) -> str:
        if not KANJI_ID.match(v):
            raise ValueError(f"id không đúng dạng k-字: {v!r}")
        return v


class KanjiFile(_Strict):
    schema_version: int = KANJI_SCHEMA_VERSION
    kanji: list[KanjiEntry]


class KanjiStroke(_Strict):
    d: str = Field(min_length=1, description="SVG path (viewBox 0 0 109 109), theo thứ tự viết")
    type: str | None = Field(description="Kiểu nét KanjiVG, vd '㇐' (null nếu nguồn bỏ trống)")
    num: list[float] = Field(min_length=2, max_length=2, description="Vị trí đặt số thứ tự nét (x, y)")


class KanjiComponent(_Strict):
    char: str = Field(min_length=1, description="Thành phần như viết trong chữ, vd 亻")
    original: str | None = Field(description="Dạng gốc nếu là biến thể, vd 亻 → 人")
    strokes: list[int] = Field(min_length=1, description="Số thứ tự nét (từ 1) thuộc thành phần")
    name_vi: str | None = Field(description="Tên Hán-Việt (bộ thủ hoặc âm Hán-Việt), vd 'Nhân'")
    meaning_vi: str | None = Field(description="Nghĩa ngắn, vd 'người'")
    name_source: MeaningSource | None = Field(
        default=None, description="Tên / nghĩa từ enrichment/kanji/components/names-*; null = từ bảng Kanji / 214 bộ thủ")


class KanjiStrokes(_Strict):
    id: str = Field(pattern=r"^k-.$", description="Trùng id trong kanji.json")
    char: str = Field(min_length=1, max_length=1)
    strokes: list[KanjiStroke] = Field(min_length=1)
    components: list[KanjiComponent] = Field(default_factory=list, description="Thành phần cấp 1 (KanjiVG); chữ đơn → []")


class KanjiPicture(_Strict):
    char: str = Field(min_length=1, max_length=1, description="Chữ đơn / thành phần (dạng gốc, vd 人 cho 亻)")
    label_vi: str = Field(min_length=1, description="Hình vẽ gì, vd 'mặt trời'")
    body: str = Field(min_length=1, description="Nội dung SVG đã lọc (viewBox 0 0 109 109, trùng hệ tọa độ nét KanjiVG)")
    scene: bool = Field(description="true = cảnh minh họa câu chuyện, không khớp nét chữ → web không chồng nét, không dùng làm hình thành phần")
    source: MeaningSource


class PictureFile(_Strict):
    schema_version: int = 2  # v2: scene
    pictures: list[KanjiPicture]


class StrokeFile(_Strict):
    schema_version: int = KANJI_SCHEMA_VERSION
    source: str
    license: str
    kanji: list[KanjiStrokes]


# ── Chia thể ──────────────────────────────────────────────────────────────────────────────────────
CONJ_SCHEMA_VERSION = 4  # v2: aliases (từ trùng ở bài khác → cùng trang chia thể); v3: same_as (từ N3 trùng Minna, Q13);
#                        v4: ConjFormDef.parent (ません/ました/ませんでした là dạng của thể lịch sự ます)

ConjKind = Literal["V1", "V2", "V3", "Ai", "An", "N"]
ConjGroup = Literal["verb", "adj-i", "adj-na", "noun"]


class ConjRule(_Strict):
    kind: Literal["V", "V1", "V2", "V3", "Ai", "An", "N"] = Field(description="V = chung cho cả 3 nhóm động từ")
    text: str = Field(description="Quy tắc (tiếng Việt), tính từ thể ます / dạng gốc")
    examples: list[str] = Field(description="vocab_id của từ minh họa (có trong entries)")


class ConjFormDef(_Strict):
    id: str = Field(description="Mã thể, duy nhất trong nhóm (nai, te, past…)")
    group: ConjGroup
    parent: str | None = Field(default=None, description="Thể cha cùng nhóm (masen → masu): dạng con hiện chung trang thể cha, "
                               "không có trang / mục lộ trình riêng; quiz vẫn hỏi riêng")
    name_vi: str
    name_ja: str
    lesson: int | None = Field(ge=1, le=50, description="Bài みんなの日本語 học thể này; null = ngoài giáo trình")
    use_vi: str = Field(description="Dùng để làm gì")
    rules: list[ConjRule]


class ConjGroupDef(_Strict):
    id: ConjGroup
    name_vi: str
    intro_vi: list[str] = Field(description="Đoạn giới thiệu: cách nhận biết nhóm, gốc để chia")


class ConjValue(_Strict):
    form: str = Field(description="ConjFormDef.id")
    kana: str
    ruby: str = Field(description="Cú pháp {漢字|かな}; từ viết kana thì giống kana")
    rule: str = Field(description="Quy tắc đã áp dụng cho từ này, vd 'き → か + ない'")
    irregular: bool


class ConjEntry(_Strict):
    vocab_id: str = Field(description="ID từ vựng (mn-LL-NNN | n3-NNN)")
    book: Book
    lesson: int = Field(ge=1, le=50)
    kind: ConjKind
    kana: str = Field(description="Dạng gốc: thể ます (động từ), dạng い, gốc bỏ な, danh từ")
    ruby: str
    meaning_vi: str
    han_viet: str | None
    aliases: list[str] = Field(default=[], description="vocab_id các mục trùng (cùng loại + gốc) ở bài khác CÙNG SÁCH — dùng chung trang này")
    same_as: str | None = Field(default=None, description="Từ N3 trùng (loại + gốc) một từ Minna: vocab_id hàng Minna — "
                                "hàng N3 riêng (bài N3, quiz N3) nhưng không có trang riêng, link về trang hàng Minna")
    forms: list[ConjValue] = Field(description="Theo thứ tự ConjFormDef của nhóm; thể không dùng được thì vắng")


class ConjugationFile(_Strict):
    schema_version: int = CONJ_SCHEMA_VERSION
    groups: list[ConjGroupDef]
    forms: list[ConjFormDef]
    entries: list[ConjEntry]


# ── Số đếm & trợ số từ ────────────────────────────────────────────────────────────────────────────
COUNTER_SCHEMA_VERSION = 2  # v2: số đếm chia tab; NumberReading.display (chuỗi) thay value — có thập phân, phân số, %, số âm

# Nhóm biến âm theo âm đầu của trợ số từ — quyết định cách đọc 1, 3, 6, 8, 10, 100…
#   h: は行 (本, 匹, 杯, 分) · k: か行 (個, 回, 階, 軒) · s: さ行 (冊, 歳, 足) · t: た行 (着)
#   none: không biến âm (枚, 台, 人…) · native: số đếm thuần Nhật (～つ) · special: lịch (日, 月)
SoundGroup = Literal["h", "k", "s", "t", "none", "native", "special"]
CounterCategory = Literal["general", "people", "animals", "objects", "place", "time", "date", "frequency", "money", "age", "order"]
COUNTER_ID = re.compile(r"^c-[a-z0-9]+(-[a-z0-9]+)*$")
COUNTER_EXAMPLE_ID = re.compile(r"^(c-[a-z0-9]+(-[a-z0-9]+)*|num)-e\d{2}$")
KANA = re.compile(r"^[ぁ-ゖー]+$")


class CounterReading(_Strict):
    n: int = Field(ge=1, description="Số được đếm (1–10 bắt buộc; thêm 11, 14, 20, 100, 1000, 10000…)")
    kana: str = Field(description="Cách đọc chuẩn (hiragana)")
    alt: list[str] = Field(description="Cách đọc khác cũng đúng (hiragana)")
    irregular: bool = Field(description="Bất quy tắc — không suy ra được từ quy tắc biến âm của nhóm")
    note: str | None = Field(description="Ghi chú ngắn cho ô này (tiếng Việt)")

    @field_validator("kana")
    @classmethod
    def _kana(cls, v: str) -> str:
        if not KANA.match(v):
            raise ValueError(f"cách đọc phải là hiragana: {v!r}")
        return v

    @field_validator("alt")
    @classmethod
    def _alt(cls, v: list[str]) -> list[str]:
        bad = [a for a in v if not KANA.match(a)]
        if bad:
            raise ValueError(f"cách đọc khác phải là hiragana: {bad}")
        return v


class CounterQuestion(_Strict):
    kana: str = Field(description="なんぼん, いくつ… (hiragana)")
    alt: list[str]
    note: str | None


class CounterExample(_Strict):
    id: str = Field(description="c-{slug}-eNN | num-eNN — ghi cứng, không sinh từ vị trí")
    ruby: str = Field(description="Câu tiếng Nhật, cú pháp {漢字|かな}; [[…]] bao cụm số + trợ số từ")
    vi: str
    source: Literal["ai-draft", "user"]
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _eid(cls, v: str) -> str:
        if not COUNTER_EXAMPLE_ID.match(v):
            raise ValueError(f"id ví dụ không đúng dạng c-slug-eNN / num-eNN: {v!r}")
        return v

    @field_validator("ruby")
    @classmethod
    def _target(cls, v: str) -> str:
        if v.count("[[") != 1 or v.count("]]") != 1:
            raise ValueError("ruby phải chứa đúng một cặp [[…]]")
        return v


class NumberReading(_Strict):
    display: str = Field(description="Số viết theo kiểu Nhật: 10,000 · 2.5 · 1/2 · 50% · -5 · 090-1234-5678 · 第1")
    kanji: str = Field(description="Cách viết chữ Hán / cách viết trong câu, vd 三百, 2分の1")
    kana: str
    alt: list[str]
    irregular: bool = Field(description="Biến âm / ngoại lệ cần học thuộc")
    note: str | None


class NumberSection(_Strict):
    id: str
    title_vi: str
    intro_vi: list[str]
    items: list[NumberReading]


class NumberTab(_Strict):
    id: str = Field(description="basic | hundreds | large | fraction | other")
    label: str = Field(description="Nhãn tab ngắn")
    sections: list[NumberSection]
    examples: list[CounterExample] = Field(description="Câu ví dụ của tab (id num-eNN)")


class NumberSystem(_Strict):
    intro_vi: list[str]
    tabs: list[NumberTab]


class SoundRule(_Strict):
    group: SoundGroup
    name_vi: str
    summary_vi: str = Field(description="Một dòng: 1, 6, 8, 10 → っ …")
    rule_vi: list[str]
    counters: list[str] = Field(description="ID trợ số từ thuộc nhóm (pipeline tính)")


class Counter(_Strict):
    id: str = Field(description="c-{slug} — khóa localStorage, KHÔNG được đổi")
    char: str = Field(description="Trợ số từ (chữ Hán hoặc kana), vd 本, つ, か月")
    kana: str = Field(description="Cách đọc gốc, vd ほん")
    name_vi: str = Field(description="Tên ngắn: 'Vật dài, thon'")
    use_vi: str = Field(description="Dùng để đếm gì")
    items_vi: list[str] = Field(description="Ví dụ vật được đếm: bút, chai, cây…")
    category: CounterCategory
    lesson: int | None = Field(ge=1, le=50, description="Bài みんなの日本語 có trợ số từ này trong từ vựng; null = ngoài danh sách từ")
    vocab_refs: list[str] = Field(description="ID từ vựng ～X tương ứng (mn-LL-NNN)")
    kanji_refs: list[str] = Field(description="ID kanji (k-字) trong trợ số từ")
    sound_group: SoundGroup
    sound_note_vi: str = Field(description="Biến âm của riêng trợ số từ này")
    readings: list[CounterReading] = Field(description="Bảng cách đọc, tăng dần theo n; có đủ 1–10")
    question: CounterQuestion = Field(description="Từ để hỏi số lượng: なんぼん, いくつ…")
    large_vi: list[str] = Field(description="Cách đếm hàng chục, trăm, nghìn, vạn với trợ số từ này")
    notes_vi: list[str]
    examples: list[CounterExample] = Field(min_length=10)

    @field_validator("id")
    @classmethod
    def _cid(cls, v: str) -> str:
        if not COUNTER_ID.match(v):
            raise ValueError(f"id không đúng dạng c-slug: {v!r}")
        return v

    @field_validator("vocab_refs")
    @classmethod
    def _vrefs(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if not VOCAB_ID.match(x)]
        if bad:
            raise ValueError(f"vocab_refs không hợp lệ: {bad}")
        return v

    @field_validator("kanji_refs")
    @classmethod
    def _krefs(cls, v: list[str]) -> list[str]:
        bad = [k for k in v if not KANJI_ID.match(k)]
        if bad or len(set(v)) != len(v):
            raise ValueError(f"kanji_refs không hợp lệ hoặc trùng: {v}")
        return v


class CounterFile(_Strict):
    schema_version: int = COUNTER_SCHEMA_VERSION
    numbers: NumberSystem
    sound_rules: list[SoundRule]
    counters: list[Counter]


# ── Luyện dịch (đề dịch Việt/Anh → Nhật, chấm bằng AI qua Cloudflare Worker) ────────────────────────
TRANSLATION_SCHEMA_VERSION = 2  # v2: thêm passages (đoạn văn 2 chiều)

TRANSLATION_ID = re.compile(r"^t-\d{2}-\d{2}$")  # t-LL-NN: bài LL, đề thứ NN — ghi cứng, không sinh từ vị trí
GRAMMAR_ID = re.compile(r"^g-\d{2}-\d+$")


class TranslationSentence(_Strict):
    prompt: str = Field(min_length=1, description="Câu đề (tiếng Việt hoặc tiếng Anh, theo prompt_lang của đề)")
    references: list[str] = Field(min_length=1, description="Bản dịch mẫu tiếng Nhật (chữ thường, không ruby); nhiều cách đúng → nhiều mục")
    note_vi: str | None = Field(description="Ghi chú cho AI chấm và người học (vd: chấp nhận cả thể thường)")

    @field_validator("references")
    @classmethod
    def _refs(cls, v: list[str]) -> list[str]:
        bad = [r for r in v if not r.strip() or "{" in r or "[[" in r]
        if bad:
            raise ValueError(f"bản dịch mẫu rỗng hoặc chứa cú pháp ruby: {bad}")
        return v


class TranslationExercise(_Strict):
    id: str = Field(description="t-LL-NN — khóa cache/localStorage, KHÔNG được đổi")
    lesson: int = Field(ge=1, le=50, description="Bài みんなの日本語 mà đề luyện")
    title_vi: str = Field(min_length=1)
    prompt_lang: Literal["vi", "en"] = Field(description="Ngôn ngữ của câu đề")
    focus_vi: list[str] = Field(description="Điểm ngữ pháp/từ vựng đề nhắm tới — hiện cho người học và gửi cho AI")
    grammar_refs: list[str] = Field(description="ID ngữ pháp g-LL-N liên quan")
    sentences: list[TranslationSentence] = Field(min_length=1, max_length=12)
    source: Literal["ai-draft", "user"]
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _tid(cls, v: str) -> str:
        if not TRANSLATION_ID.match(v):
            raise ValueError(f"id không đúng dạng t-LL-NN: {v!r}")
        return v

    @field_validator("grammar_refs")
    @classmethod
    def _grefs(cls, v: list[str]) -> list[str]:
        bad = [g for g in v if not GRAMMAR_ID.match(g)]
        if bad:
            raise ValueError(f"grammar_refs không hợp lệ: {bad}")
        return v


PASSAGE_ID = re.compile(r"^p-n[1-5]-\d{3}$")  # p-n5-001: cấp, số thứ tự — ghi cứng, không sinh từ vị trí
PASSAGE_MAX_JA = 400  # ký tự tiếng Nhật (bỏ ruby) mỗi đoạn — bản dịch phải vừa MAX_ANSWER_CHARS 1000
PASSAGE_MAX_VI = 900  # ký tự tiếng Việt mỗi đoạn
JlptLevel = Literal["n5", "n4", "n3"]
PassageGenre = Literal["letter", "diary", "notice", "essay", "dialogue", "email"]


def _no_ruby(items: list[str], field: str) -> list[str]:
    bad = [r for r in items if not r.strip() or "{" in r or "[[" in r]
    if bad:
        raise ValueError(f"{field} rỗng hoặc chứa cú pháp ruby: {bad}")
    return items


class PassageSentence(_Strict):
    ja: str = Field(min_length=1, description="Câu tiếng Nhật, ruby {漢字|かな} cho mọi chữ Hán, không có [[…]]")
    ja_text: str = Field(min_length=1, description="Pipeline sinh: ja bỏ ruby (chữ thường)")
    ja_alt: list[str] = Field(description="Cách dịch tiếng Nhật khác cũng đúng (chữ thường) — chiều Việt → Nhật")
    vi: str = Field(min_length=1, description="Bản dịch tiếng Việt chuẩn")
    vi_alt: list[str] = Field(description="Cách dịch tiếng Việt khác cũng đúng — chiều Nhật → Việt")
    note_vi: str | None = Field(description="Ghi chú cho AI chấm và người học")
    para: int = Field(ge=1, description="Số đoạn (1, 2, …) để xuống đoạn khi hiển thị")

    @field_validator("ja_alt")
    @classmethod
    def _ja_alt(cls, v: list[str]) -> list[str]:
        return _no_ruby(v, "ja_alt")

    @field_validator("vi_alt")
    @classmethod
    def _vi_alt(cls, v: list[str]) -> list[str]:
        return _no_ruby(v, "vi_alt")


class TranslationPassage(_Strict):
    id: str = Field(description="p-nX-NNN — khóa cache, KHÔNG được đổi")
    level: JlptLevel
    title_ja: str = Field(min_length=1, description="Tiêu đề tiếng Nhật (ruby như ja)")
    title_vi: str = Field(min_length=1)
    genre: PassageGenre = Field(description="Kiểu bài đọc hiểu JLPT: thư, nhật ký, thông báo, bài viết, hội thoại, email")
    focus_vi: list[str] = Field(description="Điểm ngữ pháp/từ vựng đáng chú ý")
    sentences: list[PassageSentence] = Field(min_length=3, max_length=20)
    source: Literal["ai-draft", "user"]
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _pid(cls, v: str) -> str:
        if not PASSAGE_ID.match(v):
            raise ValueError(f"id không đúng dạng p-nX-NNN: {v!r}")
        return v

    @model_validator(mode="after")
    def _check(self) -> TranslationPassage:
        if self.id[2:4] != self.level:
            raise ValueError(f"{self.id} lệch cấp (level={self.level})")
        paras = [s.para for s in self.sentences]
        if paras[0] != 1 or any(b not in (a, a + 1) for a, b in pairwise(paras)):
            raise ValueError(f"{self.id}: para phải bắt đầu 1 và tăng dần từng bước: {paras}")
        ja = sum(len(s.ja_text) for s in self.sentences)
        vi = sum(len(s.vi) for s in self.sentences)
        if ja > PASSAGE_MAX_JA or vi > PASSAGE_MAX_VI:
            raise ValueError(f"{self.id} quá dài: {ja} ký tự Nhật (tối đa {PASSAGE_MAX_JA}), {vi} ký tự Việt (tối đa {PASSAGE_MAX_VI})")
        return self


class TranslationFile(_Strict):
    schema_version: int = TRANSLATION_SCHEMA_VERSION
    exercises: list[TranslationExercise]
    passages: list[TranslationPassage]


# ── Từ nối (接続詞 nối câu + mẫu nối mệnh đề 接続助詞) — STATUS mục 8, plan/quiz/q11-conjunctions.md ─────
CONNECTIVE_SCHEMA_VERSION = 1

CONNECTIVE_ID = re.compile(r"^cn-[a-z0-9]+(-[a-z0-9]+)*$")  # cn-{slug} — khóa localStorage (quiz), KHÔNG được đổi
CONNECTIVE_EXAMPLE_ID = re.compile(r"^cn-[a-z0-9]+(-[a-z0-9]+)*-e\d{2}$")
ConnectiveType = Literal["sentence", "clause"]  # nối hai câu (そして) | nối hai vế trong câu (のに)
# Nhóm chức năng — nhãn ở CONNECTIVE_FUNCTIONS (data/connectives.json → functions)
ConnectiveFunction = Literal[
    "addition", "sequence", "time", "contrast", "concession", "cause", "condition", "choice", "purpose", "topic", "rephrase"
]
CONNECTIVE_FUNCTIONS: dict[str, tuple[str, str]] = {
    "addition": ("Thêm ý, liệt kê", "và, hơn nữa, ngoài ra"),
    "sequence": ("Trình tự", "rồi, sau đó, thế là"),
    "time": ("Thời điểm", "khi, trước khi, sau khi, trong lúc"),
    "contrast": ("Đối lập", "nhưng, thế mà"),
    "concession": ("Nhượng bộ", "dù… vẫn"),
    "cause": ("Nguyên nhân – kết quả", "vì, nên, vì vậy"),
    "condition": ("Điều kiện", "nếu, hễ, trong trường hợp"),
    "choice": ("Lựa chọn", "hoặc, hay là"),
    "purpose": ("Mục đích", "để, sao cho"),
    "topic": ("Chuyển chủ đề", "nhân tiện, vậy thì"),
    "rephrase": ("Giải thích, tóm tắt, ví dụ", "tóm lại, rốt cuộc, chẳng hạn"),
}
ConnectiveExampleSource = Literal["vocab", "grammar", "ai-draft", "user"]


class ConnectiveExample(_Strict):
    id: str = Field(description="cn-{slug}-eNN — ghi cứng, không sinh từ vị trí")
    ruby: str = Field(description="Câu tiếng Nhật, cú pháp {漢字|かな}; [[…]] bao đúng phần từ nối")
    vi: str
    source: ConnectiveExampleSource = Field(
        description="vocab = câu ví dụ của từ vựng (ref = id câu) · grammar = câu trong bài ngữ pháp (ref = g-LL-N, "
        "pipeline kiểm chữ khớp nguồn) · ai-draft = AI viết, chờ duyệt · user = người viết/duyệt"
    )
    ref: str | None = Field(description="id câu ví dụ từ vựng (vocab) | g-LL-N (grammar) | null")
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _eid(cls, v: str) -> str:
        if not CONNECTIVE_EXAMPLE_ID.match(v):
            raise ValueError(f"id ví dụ không đúng dạng cn-slug-eNN: {v!r}")
        return v

    @field_validator("ruby")
    @classmethod
    def _target(cls, v: str) -> str:
        if v.count("[[") != 1 or v.count("]]") != 1:
            raise ValueError("ruby phải chứa đúng một cặp [[…]]")
        return v


class ConnectiveFunctionDef(_Strict):
    id: ConnectiveFunction
    label_vi: str
    hint_vi: str = Field(description="Gợi nghĩa ngắn: 'và, hơn nữa'")


class Connective(_Strict):
    id: str = Field(description="cn-{slug} — khóa localStorage (quiz), KHÔNG được đổi")
    text: str = Field(description="Dạng hiển thị không ruby: そして, のに, 場合は")
    ruby: str = Field(description="Dạng hiển thị có ruby: {場合|ばあい}は")
    kana: str
    type: ConnectiveType
    function: ConnectiveFunction
    meaning_vi: str
    connects_vi: str | None = Field(
        description="Cấu trúc: 'khung câu · quy tắc gắn' — vd '〜のに、〜。 · V / Aい thể thông thường + のに', "
        "'〜。そして、〜。'; web in đậm phần khung (trước ' · ')"
    )
    level: Literal["n5", "n4", "n3"]
    book: Book | None = Field(description="Sách có từ / mẫu này; null = ngoài giáo trình (AI tổng hợp)")
    lesson: int | None = Field(ge=1, le=50, description="Bài giới thiệu trong `book`; null = ngoài giáo trình")
    forms: list[str] = Field(min_length=1, description="Các dạng được bao trong [[…]] của câu ví dụ (chữ hoặc kana)")
    vocab_refs: list[str] = Field(description="ID từ vựng tương ứng (pipeline kiểm tồn tại)")
    grammar_refs: list[str] = Field(description="Mục ngữ pháp g-LL-N (sources/grammar/md, bài LL mục N)")
    note_vi: str | None = Field(description="Ghi chú phân biệt cách dùng")
    substitutes: list[str] = Field(description="ID từ nối thay được cho nhau trong cùng chỗ (đối xứng) — quiz không dùng làm nhiễu")
    meaning_source: Literal["vocab", "grammar", "ai-draft", "user"]
    review: ReviewStatus
    examples: list[ConnectiveExample] = Field(min_length=3)

    @field_validator("id")
    @classmethod
    def _cid(cls, v: str) -> str:
        if not CONNECTIVE_ID.match(v):
            raise ValueError(f"id không đúng dạng cn-slug: {v!r}")
        return v

    @field_validator("vocab_refs")
    @classmethod
    def _vrefs(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if not VOCAB_ID.match(x)]
        if bad:
            raise ValueError(f"vocab_refs không hợp lệ: {bad}")
        return v

    @field_validator("grammar_refs")
    @classmethod
    def _grefs(cls, v: list[str]) -> list[str]:
        bad = [x for x in v if not GRAMMAR_ID.match(x)]
        if bad:
            raise ValueError(f"grammar_refs không hợp lệ: {bad}")
        return v

    @model_validator(mode="after")
    def _ids(self) -> Connective:
        bad = [e.id for e in self.examples if not e.id.startswith(self.id + "-e")]
        if bad:
            raise ValueError(f"{self.id}: id ví dụ phải bắt đầu bằng {self.id}-e: {bad}")
        if (self.book is None) != (self.lesson is None):
            raise ValueError(f"{self.id}: book và lesson phải cùng null hoặc cùng có")
        if self.id in self.substitutes:
            raise ValueError(f"{self.id}: substitutes chứa chính nó")
        return self


class ConnectiveFile(_Strict):
    schema_version: int = CONNECTIVE_SCHEMA_VERSION
    functions: list[ConnectiveFunctionDef]
    connectives: list[Connective]


# ---------------------------------------------------------------- audio TTS (plan/audio-tu-vung)

AUDIO_SCHEMA_VERSION = 1
# id từ vựng, câu ví dụ, -p: cặp trọng âm (pitch-pairs) · wp-…-a / -b: câu của cặp tự / tha (word-pairs)
AUDIO_ID = re.compile(r"^((mn-\d{2}-\d{3}|n3-\d{3})(-e\d+|-p)?|wp-[a-z0-9]+(-[a-z0-9]+)*-[ab])$")
# text = gửi chữ như data (đã đối chiếu cách đọc với kana) · text-unchecked = không đối chiếu được
# (kana có số/chữ Latin) · kana = từ không có kanji · kana-fallback = engine đọc chữ sai → đọc theo kana
# override = văn bản ép trong enrichment/audio/overrides.txt, accent-auto.txt hoặc mục cặp trọng âm (-p)
AudioMode = Literal["text", "text-unchecked", "kana", "kana-fallback", "override"]


class AudioItem(_Strict):
    id: str = Field(description="ID từ vựng (mn-LL-NNN) hoặc câu ví dụ (mn-LL-NNN-eK) — trùng ID trong data/vocabulary; câu cặp tự / tha: {id cặp}-a / -b")
    file: str = Field(description="Đường dẫn tương đối trong data/audio/, vd 'vocab/mn-01-001.mp3'")
    text: str = Field(description="Văn bản thực sự gửi engine TTS")
    kana: str = Field(description="Cách đọc kỳ vọng (kana trong data, câu ví dụ ghép từ furigana)")
    mode: AudioMode
    hash: str = Field(description="sha1 rút gọn của nguồn + giọng + engine — đổi thì sinh lại file")
    source: Literal["tts"] = "tts"
    review: ReviewStatus = Field(description="auto = chưa ai nghe; user = người đã nghe duyệt")

    @field_validator("id")
    @classmethod
    def _aid(cls, v: str) -> str:
        if not AUDIO_ID.match(v):
            raise ValueError(f"id audio không đúng dạng: {v!r}")
        return v


class AudioManifest(_Strict):
    schema_version: int = AUDIO_SCHEMA_VERSION
    engine: str = Field(description="Tên + phiên bản engine, vd 'VOICEVOX 0.26.2'")
    voice: str = Field(description="Tên giọng để ghi credit, vd 'No.7（アナウンス）'")
    speaker: int = Field(description="ID style của engine")
    speed: float
    kbps: int
    items: list[AudioItem] = Field(description="Sắp theo id, không trùng")

    @model_validator(mode="after")
    def _sorted_unique(self) -> AudioManifest:
        ids = [i.id for i in self.items]
        if ids != sorted(set(ids)):
            raise ValueError("items phải sắp theo id và không trùng")
        return self


# ---------------------------------------------------------------- cặp dễ nhầm trọng âm (plan/trong-am Q5)

PITCH_PAIR_SCHEMA_VERSION = 1


class PitchPairMember(_Strict):
    vocab_id: str = Field(description="ID từ vựng")
    word: str = Field(description="Chữ hiện (động từ: thể từ điển), vd 切る")
    kana: str
    accent: int = Field(ge=0)
    meaning_vi: str
    audio_id: str = Field(description="ID file audio (<vocab_id>-p): từ + が, hoặc thể từ điển")


class PitchPair(_Strict):
    kana: str = Field(description="Cách đọc chung (hiragana)")
    particle: Literal["が"] | None = Field(description="Trợ từ đọc kèm (danh từ) để nghe ra 平板 / 尾高")
    members: list[PitchPairMember] = Field(min_length=2)


class PitchPairFile(_Strict):
    schema_version: int = PITCH_PAIR_SCHEMA_VERSION
    pairs: list[PitchPair]


# ---------------------------------------------------------------- cặp từ (plan/cap-tu)

WORD_PAIR_SCHEMA_VERSION = 1
WORD_PAIR_ID = re.compile(r"^wp-[a-z0-9]+(-[a-z0-9]+)*$")  # wp-{slug} — khóa localStorage (quiz), KHÔNG được đổi
WordPairKind = Literal["counterpart", "antonym", "transitivity"]  # đối ứng · trái nghĩa · tự / tha động từ
WordPairGroup = Literal[
    "pronoun", "family-own", "family-other", "people", "position", "time", "adjective", "action", "noun", "verb-pair"
]
# Kiểu đuôi của cặp tự / tha (thể từ điển), máy suy từ kana: su = tha động từ đuôi す (直る/直す) · aru-eru (閉まる/閉める)
# · u-eru (開く/開ける) · eru-u (焼ける/焼く) · other
WordPairEnding = Literal["su", "aru-eru", "u-eru", "eru-u", "other"]
# Nhóm hiển thị theo thứ tự trên trang → (loại cặp, nhãn). Thêm nhóm: thêm ở đây, WordPairGroup và zod (web/src/lib/schemas.ts).
WORD_PAIR_GROUPS: dict[str, tuple[str, str]] = {
    "pronoun": ("counterpart", "Đại từ"),
    "family-own": ("counterpart", "Gia đình mình"),
    "family-other": ("counterpart", "Gia đình người khác"),
    "people": ("counterpart", "Người"),
    "position": ("antonym", "Vị trí, phương hướng"),
    "time": ("antonym", "Thời gian"),
    "adjective": ("antonym", "Tính từ"),
    "action": ("antonym", "Động từ"),
    "noun": ("antonym", "Từ khác"),
    "verb-pair": ("transitivity", "Tự động từ – tha động từ"),
}


class WordForm(_Strict):
    word: str = Field(min_length=1)
    kana: str = Field(min_length=1)
    ruby: str = Field(description="Cú pháp {漢字|かな}; từ viết kana thì giống kana")


class WordPairExample(_Strict):
    ruby: str = Field(description="Câu ngắn, [[…]] bao từ của vế này")
    vi: str = Field(min_length=1)


class WordPairMember(WordForm):
    """word / kana / ruby: chữ hiện của riêng vế này (động từ: thể ます)."""

    vocab_id: str = Field(description="ID từ vựng chính (mn-LL-NNN | n3-NNN)")
    also: list[str] = Field(description="ID mục khác cùng từ (bài khác / sách khác) — thẻ đó cũng link về cặp")
    dict_form: WordForm | None = Field(description="Động từ: thể từ điển; từ loại khác null")
    gloss_vi: str = Field(min_length=1, description="Nghĩa ngắn trong cặp, vd 'cửa đóng (lại)' / 'đóng cửa'")
    example: WordPairExample | None = Field(description="Câu が / を của cặp tự / tha; loại khác null (web lấy câu của từ)")


class WordPair(_Strict):
    id: str = Field(description="wp-{slug}")
    kind: WordPairKind
    group: WordPairGroup
    level: Literal["n5", "n4", "n3"] = Field(description="Theo bài lớn hơn trong hai vế; có vế N3 → n3")
    lesson: int = Field(ge=1, le=50, description="Bài lớn hơn trong hai vế (có vế N3 → bài sách N3)")
    a: WordPairMember = Field(description="transitivity: tự động từ")
    b: WordPairMember = Field(description="transitivity: tha động từ")
    particle_contrast: bool = Field(
        description="Hai câu đúng mẫu …が[[a]] / …を[[b]] → hỏi được trợ từ; false: động từ di chuyển (橋を渡る) hoặc loại khác")
    ending: WordPairEnding | None = Field(description="Kiểu đuôi của cặp tự / tha; loại khác null")
    note_vi: str | None
    source: Literal["ai-draft", "user"]
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _wid(cls, v: str) -> str:
        if not WORD_PAIR_ID.match(v):
            raise ValueError(f"id không đúng dạng wp-{{slug}}: {v!r}")
        return v


class WordPairGroupDef(_Strict):
    id: WordPairGroup
    kind: WordPairKind
    name_vi: str


class WordPairFile(_Strict):
    schema_version: int = WORD_PAIR_SCHEMA_VERSION
    groups: list[WordPairGroupDef] = Field(description="Theo thứ tự hiển thị")
    pairs: list[WordPair] = Field(description="Xếp theo loại, nhóm, cấp, bài")


# ---------------------------------------------------------------- game Cửa hàng 数え (plan/cua-hang-dem)

SHOP_SCHEMA_VERSION = 1
SHOP_ITEM_ID = re.compile(r"^si-[a-z0-9]+(-[a-z0-9]+)*$")  # si-ringo — khóa tiến độ, KHÔNG được đổi
SHOP_TEMPLATE_ID = re.compile(r"^tp-[a-z0-9]+(-[a-z0-9]+)*$")
# Khóa mẫu 3D low-poly (web dựng bằng code, plan/cua-hang-dem/q04-canh-3d.md) — thêm mẫu: thêm ở đây + zod
ShopModel = Literal[
    "apple", "mandarin", "egg", "cake", "eraser", "box", "ball",
    "pencil", "pen", "umbrella", "bottle", "necktie", "trousers",
    "stamp", "ticket", "photo", "postcard", "shirt", "handkerchief",
    "car", "bicycle", "tv", "laptop", "fridge",
    "coffee", "tea", "juice",
    "book", "dictionary", "magazine", "notebook",
    "dog", "cat", "fish",
    "jacket", "sweater", "suit",
    "shoes", "socks",
]
# sell = khách gọi món ({item}, {count}) · stock = hỏi số lượng trên kệ ({item}, {question})
# pay = khách hỏi tổng tiền ở quầy thu ngân (Q7, không có chỗ trống — tổng tiền hiện bằng số)
ShopMode = Literal["sell", "stock", "pay"]
SHOP_SLOTS: dict[str, tuple[set[str], set[str]]] = {  # mode → (chỗ trống câu Nhật, chỗ trống câu Việt)
    "sell": ({"item", "count"}, {"item", "n"}),
    "stock": ({"item", "question"}, {"item"}),
    "pay": (set(), set()),
}
SLOT = re.compile(r"\{([a-z]+)\}")  # chỗ trống {item}; khác ruby {漢字|かな} vì không có '|'


class ShopItem(_Strict):
    id: str = Field(description="si-{slug} — khóa lưu tiến độ, KHÔNG được đổi")
    vocab: str = Field(description="ID từ vựng Minna (mn-LL-NNN) — chữ, kana, nghĩa lấy từ đây")
    kana: str
    kanji: str | None
    display: Literal["kanji", "kana"]
    meaning_vi: str = Field(description="Nghĩa đầu tiên của từ (senses[0].text)")
    vocab_lesson: int = Field(ge=1, le=50)
    counter: str = Field(description="Trợ số từ chính (c-…) — đơn hàng dùng trợ số từ này")
    also: list[str] = Field(description="Trợ số từ khác cũng đúng (りんご: c-ko) — chấm chế độ Chọn trợ số từ")
    model: ShopModel
    source: Literal["ai-draft", "user"] = Field(description="Ai chọn trợ số từ cho món")
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _sid(cls, v: str) -> str:
        if not SHOP_ITEM_ID.match(v):
            raise ValueError(f"id món không đúng dạng si-slug: {v!r}")
        return v

    @field_validator("vocab")
    @classmethod
    def _vocab(cls, v: str) -> str:
        if not re.match(r"^mn-\d{2}-\d{3}$", v):
            raise ValueError(f"vocab phải là ID từ vựng Minna mn-LL-NNN: {v!r}")
        return v

    @model_validator(mode="after")
    def _counters(self) -> ShopItem:
        for c in (self.counter, *self.also):
            if not COUNTER_ID.match(c):
                raise ValueError(f"trợ số từ không đúng dạng c-…: {c!r}")
        if self.counter in self.also or len(set(self.also)) != len(self.also):
            raise ValueError(f"{self.id}: also trùng trợ số từ chính hoặc trùng nhau")
        return self


class ShopTemplate(_Strict):
    id: str = Field(description="tp-{slug}")
    mode: ShopMode
    ja: str = Field(description="Câu mẫu, ruby {漢字|かな}; chỗ trống {item} {count} (sell) / {item} {question} (stock)")
    vi: str = Field(description="Bản dịch; chỗ trống {item} (nghĩa món), {n} (số, chỉ sell)")
    source: Literal["ai-draft", "user"]
    review: ReviewStatus

    @field_validator("id")
    @classmethod
    def _tid(cls, v: str) -> str:
        if not SHOP_TEMPLATE_ID.match(v):
            raise ValueError(f"id mẫu câu không đúng dạng tp-slug: {v!r}")
        return v

    @model_validator(mode="after")
    def _slots(self) -> ShopTemplate:
        ja_want, vi_want = SHOP_SLOTS[self.mode]
        ja = SLOT.findall(self.ja)
        vi = SLOT.findall(self.vi)
        if sorted(ja) != sorted(ja_want):
            raise ValueError(f"{self.id}: câu Nhật cần đúng mỗi chỗ trống {sorted(ja_want)} một lần, có {ja}")
        if sorted(vi) != sorted(vi_want):
            raise ValueError(f"{self.id}: câu Việt cần đúng mỗi chỗ trống {sorted(vi_want)} một lần, có {vi}")
        return self


class ShopFile(_Strict):
    schema_version: int = SHOP_SCHEMA_VERSION
    items: list[ShopItem] = Field(description="Sắp theo id, không trùng")
    templates: list[ShopTemplate] = Field(description="Sắp theo id, không trùng")

    @model_validator(mode="after")
    def _sorted_unique(self) -> ShopFile:
        for name, ids in (("items", [i.id for i in self.items]), ("templates", [t.id for t in self.templates])):
            if ids != sorted(set(ids)):
                raise ValueError(f"{name} phải sắp theo id và không trùng")
        return self


# ── Bản dịch giao diện nội dung (plan/da-ngon-ngu Q4) ─────────────────────────────────────────────
I18N_SCHEMA_VERSION = 1

I18nLang = Literal["en"]
I18nPart = Literal["vocabulary", "kanji", "conjugation", "counters", "connectives", "word-pairs", "translation", "shop"]


class I18nText(_Strict):
    key: str = Field(min_length=1, description="ID sẵn có (mn-01-001, mn-01-001-e1, k-日…) hoặc đường dẫn ngắn trong phần — "
                                               "xem transform/i18n.py")
    text: str = Field(min_length=1)
    source: Literal["jmdict", "kanjidic2", "ai-draft", "user"] = Field(
        description="jmdict / kanjidic2 = mọi nghĩa đều có trong từ điển; ai-draft = AI dịch; user = người viết")
    reviewed: bool = Field(description="Người đã duyệt (file dịch có '# by: user')")
    stale: bool = Field(description="Bản gốc đã đổi sau khi dịch → cần soát lại")


class I18nFile(_Strict):
    schema_version: int = I18N_SCHEMA_VERSION
    lang: I18nLang
    part: I18nPart
    items: list[I18nText] = Field(description="Sắp theo key, không trùng")

    @model_validator(mode="after")
    def _unique(self) -> I18nFile:
        keys = [i.key for i in self.items]
        if keys != sorted(set(keys)):
            raise ValueError("items phải sắp theo key và không trùng")
        return self
