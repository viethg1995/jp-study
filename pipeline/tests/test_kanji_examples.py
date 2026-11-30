from jp_pipeline.dictionaries import KanjiInfo
from jp_pipeline.transform.kanji_examples import classify, parse_example_translations


def ki(c: str, on: list[str], kun: list[str]) -> KanjiInfo:
    return KanjiInfo(char=c, on=on, kun=kun, meanings_en=[], strokes=None, grade=None, jlpt_old=None, radical=None)


KD = {
    "学": ki("学", ["ガク"], ["まな.ぶ"]),
    "生": ki("生", ["セイ", "ショウ"], ["い.きる", "う.まれる"]),
    "日": ki("日", ["ニチ", "ジツ"], ["ひ", "-び"]),
    "記": ki("記", ["キ"], ["しる.す"]),
    "曜": ki("曜", ["ヨウ"], []),
    "今": ki("今", ["コン", "キン"], ["いま"]),
}


def test_on_kun_and_sound_changes() -> None:
    assert classify("学生", "がくせい", "生", KD) == ("on", "せい")
    assert classify("生まれる", "うまれる", "生", KD) == ("kun", "う")
    assert classify("日記", "にっき", "日", KD) == ("on", "にっ")  # 促音
    assert classify("曜日", "ようび", "日", KD) == ("kun", "び")


def test_jukujikun_is_unclassified() -> None:
    assert classify("今日", "きょう", "日", KD) == (None, None)


def test_parse_translations_by_header() -> None:
    tr = parse_example_translations([("01.txt", "# by: ai\n学生|がくせい|học sinh\n"), ("02.txt", "# by: user\n学生|がくせい|sinh viên\n")])
    assert tr[("学生", "がくせい")] == ("sinh viên", "user")


def test_kun_helpers() -> None:
    from jp_pipeline.transform.kanji_examples import _kun_okurigana, _okurigana, _unvoice

    assert _unvoice("づよ") == "つよ" and _unvoice("ばたら") == "はたら" and _unvoice("ぱ") == "は"
    assert _okurigana("代わる", "代") == "わる"
    assert _okurigana("身代わり", "代") is None and _okurigana("代", "代") is None and _okurigana("代表", "代") is None
    info = ki("代", ["ダイ"], ["か.わる", "かわ.る", "か.わり", "-が.わり", "か.える", "よ"])
    assert _kun_okurigana(info) == {"か": ["わる", "わり", "える"], "かわ": ["る"]}


def test_reading_groups() -> None:
    from jp_pipeline.transform.kanji_examples import ReadingGroups

    g = ReadingGroups(ki("生", ["セイ", "ショウ"], ["い.きる", "う.まれる", "うま.れる", "うまれ", "-う", "なま", "な.る"]))
    assert list(g.kun) == ["い", "う", "なま", "な"]
    assert g.kun["う"] == ["う.まれる", "うま.れる", "うまれ", "-う"]
    assert g.of("じょう", "on") == "しょう" and g.of("うま", "kun") == "う" and g.of("なま", "kun") == "なま"
    g2 = ReadingGroups(ki("行", ["コウ"], ["おこな.う", "おこ.なう", "-ゆ.き"]))
    assert list(g2.kun) == ["おこ", "ゆ"] and g2.of("おこな", "kun") == "おこ"
    g3 = ReadingGroups(ki("引", ["イン"], ["ひ.く"]))
    assert g3.of("ひっ", "kun") == "ひ"  # 促音: 引っ越す


def test_fill_missing_and_drop_unused_readings() -> None:
    from jp_pipeline.dictionaries import JmEntry
    from jp_pipeline.schemas import KanjiEntry
    from jp_pipeline.transform.kanji_examples import build_examples

    def jm(kanji: str, common: bool, reading_common: bool, pos: str = "noun") -> JmEntry:
        return JmEntry(seq=1, kanji=[kanji], common=common, common_reading=reading_common, uk=False,
                       pos=[pos], gloss=["x"])

    kd = {"行": ki("行", ["コウ", "ギョウ", "アン", "シャン"], ["い.く", "おこな.う", "たてまつ.る"]),
          "為": ki("為", ["イ"], []), "事": ki("事", ["ジ"], []), "列": ki("列", ["レツ"], []),
          "脚": ki("脚", ["キャク", "キャ"], []), "旅": ki("旅", ["リョ"], []), "銀": ki("銀", ["ギン"], [])}
    entry = KanjiEntry(id="k-行", char="行", han_viet=[], han_viet_source=None, meaning_vi=None, meaning_vi_source=None,
                       meanings_en=[], on=kd["行"].on, kun=kd["行"].kun, strokes=None, grade=None, jlpt_old=None,
                       radical=None, first_lesson=None, vocab_refs=[])
    dic = {
        "こうい": [jm("行為", True, True)], "ぎょうじ": [jm("行事", True, True)],
        "いく": [jm("行く", True, True, "Godan verb")], "おこなう": [jm("行う", True, True, "Godan verb")],
        "あんぎゃ": [jm("行脚", True, False)],  # cách đọc hiếm của từ thông dụng → không lấy làm ví dụ
        "ぎょうれつ": [jm("行列", True, True)],
        "りょこう": [jm("旅行", True, True)], "ぎんこう": [jm("銀行", True, True)],  # đủ 5 ví dụ trước bước (c)
    }
    (out,), rep = build_examples([entry], [], dic, kd, {})
    words = [x.word for x in out.examples]
    assert "行事" in words or "行列" in words  # ギョウ được phủ
    assert "行脚" not in words and "アン" in out.on  # âm hiếm: giữ âm, không có ví dụ
    assert rep.readings_without_example == {"行": ["あん"]}
    assert "シャン" not in out.on and "たてまつ.る" not in out.kun  # không có từ nào → bỏ
    assert rep.readings_removed == {"行": ["シャン", "たてまつ.る"]}

    # ví dụ ghim: luôn nối thêm (kể cả cách đọc không thông dụng); không có trong JMdict → lỗi
    (out2,), _ = build_examples([entry], [], dic, kd, {}, {"行": [("行脚", "あんぎゃ")]})
    assert out2.examples[-1].word == "行脚" or "行脚" in [x.word for x in out2.examples]
    import pytest
    with pytest.raises(ValueError, match="không có trong JMdict"):
        build_examples([entry], [], dic, kd, {}, {"行": [("行灯", "あんどん")]})


def test_parse_pinned_examples() -> None:
    import pytest
    from jp_pipeline.transform.kanji_examples import parse_pinned_examples

    assert parse_pinned_examples("# by: user\n待|待合|まちあい\n") == {"待": [("待合", "まちあい")]}
    with pytest.raises(ValueError):
        parse_pinned_examples("待|物置|ものおき\n")  # từ không chứa chữ


def test_masu_and_dictionary_form_not_duplicated() -> None:
    """教えます (Minna) đã có → không lấy 教える (JMdict); 生まれます giữ, bỏ 生まれる (N3);
    勉強します giữ, bỏ danh từ 勉強 (Minna bài khác / JMdict)."""
    from jp_pipeline.dictionaries import JmEntry
    from jp_pipeline.schemas import KanjiEntry, PartOfSpeech, VocabEntry, VocabProvenance
    from jp_pipeline.transform.kanji_examples import build_examples, masu_alternates

    def v(vid: str, kanji: str, kana: str, pos: str, book: str = "minna") -> VocabEntry:
        return VocabEntry(
            id=vid, legacy_id="x", book=book, lesson=1, kana=kana, kanji=kanji, display="kanji", han_viet=None,
            meaning_vi="nghĩa", senses=[], pos=PartOfSpeech.of(pos), kanji_refs=[], same_word=[],
            provenance=VocabProvenance(kanji="source", han_viet="source", pos="source", meaning="source"),
            review="user",
        )

    def jm(kanji: str, pos: str = "noun") -> JmEntry:
        return JmEntry(seq=1, kanji=[kanji], common=True, common_reading=True, uk=False, pos=[pos], gloss=["x"])

    def entry(c: str, refs: list[str]) -> KanjiEntry:
        return KanjiEntry(id=f"k-{c}", char=c, han_viet=[], han_viet_source=None, meaning_vi=None,
                          meaning_vi_source=None, meanings_en=[], on=kd[c].on, kun=kd[c].kun, strokes=None,
                          grade=None, jlpt_old=None, radical=None, first_lesson=None, vocab_refs=refs)

    kd = {"教": ki("教", ["キョウ"], ["おし.える"]), "生": KD["生"], "勉": ki("勉", ["ベン"], []),
          "強": ki("強", ["キョウ"], ["つよ.い"]), "室": ki("室", ["シツ"], [])}
    vocab = [
        v("mn-07-007", "教えます", "おしえます", "V2"),
        v("mn-22-006", "生まれます", "うまれます", "V2"),
        v("n3-134", "生まれる", "うまれる", "V2", book="n3"),
        v("mn-03-001", "勉強", "べんきょう", "N"),
        v("mn-04-005", "勉強します", "べんきょうします", "V3"),
    ]
    assert masu_alternates(vocab[0], "教えます", "おしえます") == {"教える"}
    assert masu_alternates(vocab[4], "勉強します", "べんきょうします") == {"勉強する", "勉強"}
    assert masu_alternates(vocab[2], "生まれる", "うまれる") == set()

    dic = {"おしえる": [jm("教える", "Ichidan verb")], "きょうしつ": [jm("教室")],
           "べんきょう": [jm("勉強", "noun")]}
    out, _ = build_examples([entry("教", ["mn-07-007"]), entry("生", ["mn-22-006", "n3-134"]),
                             entry("勉", ["mn-03-001", "mn-04-005"])], vocab, dic, kd, {})
    words = {o.char: [x.word for x in o.examples] for o in out}
    assert "教えます" in words["教"] and "教える" not in words["教"] and "教室" in words["教"]
    assert words["生"] == ["生まれます"]
    assert words["勉"] == ["勉強します"]


def test_variant_spelling_and_na_ni_not_duplicated() -> None:
    """暑い, 熱い (tách dấu phẩy) · 引っ越し/引越し, 届/届け (cùng mục JMdict) · 自由に/自由な/自由 (đuôi な/に)."""
    from jp_pipeline.dictionaries import JmEntry
    from jp_pipeline.schemas import KanjiEntry, PartOfSpeech, VocabEntry, VocabProvenance
    from jp_pipeline.transform.kanji_examples import build_examples

    def v(vid: str, kanji: str, kana: str, pos: str = "N", book: str = "minna") -> VocabEntry:
        return VocabEntry(
            id=vid, legacy_id="x", book=book, lesson=1, kana=kana, kanji=kanji, display="kanji", han_viet=None,
            meaning_vi="nghĩa", senses=[], pos=PartOfSpeech.of(pos), kanji_refs=[], same_word=[],
            provenance=VocabProvenance(kanji="source", han_viet="source", pos="source", meaning="source"),
            review="user",
        )

    def jm(forms: list[str], seq: int, pos: str = "noun") -> JmEntry:
        return JmEntry(seq=seq, kanji=forms, common=True, common_reading=True, uk=False, pos=[pos], gloss=["x"])

    def entry(c: str, refs: list[str]) -> KanjiEntry:
        return KanjiEntry(id=f"k-{c}", char=c, han_viet=[], han_viet_source=None, meaning_vi=None,
                          meaning_vi_source=None, meanings_en=[], on=kd[c].on, kun=kd[c].kun, strokes=None,
                          grade=None, jlpt_old=None, radical=None, first_lesson=None, vocab_refs=refs)

    kd = {"暑": ki("暑", ["ショ"], ["あつ.い"]), "熱": ki("熱", ["ネツ"], ["あつ.い"]),
          "引": ki("引", ["イン"], ["ひ.く"]), "越": ki("越", ["エツ"], ["こ.す"]),
          "届": ki("届", [], ["とど.ける"]), "由": ki("由", ["ユ", "ユウ"], ["よし"]),
          "自": ki("自", ["ジ", "シ"], ["みずか.ら"])}
    vocab = [
        v("mn-08-017", "暑い, 熱い", "あつい", "Ai"),
        v("mn-24-012", "引っ越し", "ひっこし"),
        v("n3-043", "引越し", "ひっこし", book="n3"),
        v("mn-48-009", "自由に", "じゆうに"),
        v("n3-225", "自由な", "じゆうな", book="n3"),
    ]
    dic = {"あつい": [jm(["暑い"], 1, "adjective (keiyoushi)"), jm(["熱い"], 2, "adjective (keiyoushi)")],
           "ひっこし": [jm(["引っ越し", "引越し", "引越"], 3)], "とどけ": [jm(["届け", "届"], 4)],
           "じゆう": [jm(["自由"], 5)]}
    out, _ = build_examples([entry("暑", ["mn-08-017"]), entry("熱", ["mn-08-017"]),
                             entry("引", ["mn-24-012", "n3-043"]), entry("届", []),
                             entry("由", ["mn-48-009", "n3-225"])], vocab, dic, kd, {})
    words = {o.char: [x.word for x in o.examples] for o in out}
    assert words["暑"] == ["暑い"] and words["熱"] == ["熱い"]
    assert words["引"] == ["引っ越し"]
    assert words["届"] == ["届け"]
    assert words["由"] == ["自由に"]


def test_topup_per_reading_type_appends_only() -> None:
    """Bước (e): ví dụ cũ giữ nguyên (chỉ nối thêm); mỗi loại âm tới 5; JLPT trước; không lấy từ hiếm; không trùng."""
    from jp_pipeline.dictionaries import JmEntry
    from jp_pipeline.schemas import KanjiEntry
    from jp_pipeline.transform.kanji_examples import build_examples

    def jm(kanji: str, seq: int, common: bool = True, pos: str = "noun") -> JmEntry:
        return JmEntry(seq=seq, kanji=[kanji], common=common, common_reading=common, uk=False, pos=[pos],
                       gloss=["x"])

    kd = {"学": KD["学"], "生": KD["生"], "校": ki("校", ["コウ"], []), "大": ki("大", ["ダイ"], []),
          "文": ki("文", ["ブン"], []), "化": ki("化", ["カ"], []), "見": ki("見", ["ケン"], []),
          "科": ki("科", ["カ"], []), "部": ki("部", ["ブ"], []), "問": ki("問", ["モン"], []),
          "位": ki("位", ["イ"], ["くらい"])}
    entry = KanjiEntry(id="k-学", char="学", han_viet=[], han_viet_source=None, meaning_vi=None,
                       meaning_vi_source=None, meanings_en=[], on=["ガク"], kun=["まな.ぶ"], strokes=None, grade=None,
                       jlpt_old=None, radical=None, first_lesson=None, vocab_refs=[])
    dic = {
        "がっこう": [jm("学校", 1)], "がくせい": [jm("学生", 2)], "だいがく": [jm("大学", 3)],
        "ぶんがく": [jm("文学", 4)], "かがく": [jm("化学", 5)], "けんがく": [jm("見学", 6)],
        "がっか": [jm("学科", 7)], "がくぶ": [jm("学部", 8)], "がくもん": [jm("学問", 9)],
        "まなぶ": [jm("学ぶ", 10, pos="Godan verb")], "がくい": [jm("学位", 11, common=False)],
    }
    (base,), _ = build_examples([entry], [], dic, kd, {})
    before = [x.word for x in base.examples]
    (out,), rep = build_examples([entry], [], dic, kd, {}, None, {(9, "がくもん"): 5, (6, "けんがく"): 4, (11, "がくい"): 3})
    words = [x.word for x in out.examples]
    assert words[:len(before)] == before  # ví dụ cũ giữ nguyên thứ tự
    added = words[len(before):]
    on = [x for x in out.examples if x.reading_type == "on"]
    assert len(on) == 5 and len(set(words)) == len(words)
    assert added == ["学問"]  # cần thêm 1 On: JLPT N5 trước JLPT N4 (見学), trước từ ngoài JLPT
    assert rep.topup_added == 1 and rep.below_per_type == {"学": {"kun": 1}}  # Kun chỉ có 学ぶ → báo thiếu
    (out2,), _ = build_examples([entry], [], dic, kd, {}, None, {})
    assert "学位" not in [x.word for x in out2.examples]  # ngoài JLPT + không thông dụng → không lấy
    (out3,), _ = build_examples([entry], [], dic, kd, {}, None, {(11, "がくい"): 5})
    assert [x.word for x in out3.examples][len(before):] == ["学位"]  # có trong JLPT → lấy được


def test_topup_skips_rare_reading() -> None:
    """Bước (e): mục từ thông dụng nhưng cách đọc hiếm (石炭 いしずみ) → không lấy; JLPT đúng cách đọc → lấy."""
    from jp_pipeline.dictionaries import JmEntry
    from jp_pipeline.schemas import KanjiEntry
    from jp_pipeline.transform.kanji_examples import build_examples

    kd = {"炭": ki("炭", ["タン"], ["すみ"]), "石": ki("石", ["セキ", "シャク", "コク"], ["いし"])}
    entry = KanjiEntry(id="k-石", char="石", han_viet=[], han_viet_source=None, meaning_vi=None,
                       meaning_vi_source=None, meanings_en=[], on=kd["石"].on, kun=kd["石"].kun, strokes=None,
                       grade=None, jlpt_old=None, radical=None, first_lesson=None, vocab_refs=[])

    def e(common_reading: bool) -> JmEntry:
        return JmEntry(seq=1, kanji=["石炭"], common=True, common_reading=common_reading, uk=False, pos=["noun"],
                       gloss=["coal"])

    dic = {"せきたん": [e(True)], "いしずみ": [e(False)]}
    (out,), _ = build_examples([entry], [], dic, kd, {}, None, {(1, "せきたん"): 2})
    kana = [x.kana for x in out.examples if x.word == "石炭"]
    assert kana == ["せきたん"]
