// Bộ lọc trang cặp từ ↔ URL, link sang quiz; tách trợ từ が / を trong câu ví dụ (dữ liệu thật).
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadWordPairs } from "../test/data.ts";
import { PAIR_FILTER_DEFAULT, type PairFilter, pairQuizQuery, readPairFilter, writePairFilter } from "./pair-filter.ts";
import { WORD_PAIR_KINDS } from "./quiz/word-pairs.ts";
import { groupByTarget, parseRuby, splitParticle, splitTail } from "./ruby.ts";
import { PAIR_ENDINGS, PAIR_KINDS } from "./word-pairs.ts";

describe("bộ lọc ↔ URL", () => {
  test("mặc định → URL trống; thiếu / lạ → mặc định", () => {
    assert.equal(writePairFilter(PAIR_FILTER_DEFAULT), "");
    assert.deepEqual(readPairFilter(""), PAIR_FILTER_DEFAULT);
    assert.deepEqual(readPairFilter("?loai=xyz&cap=n9&che=1"), PAIR_FILTER_DEFAULT);
  });

  test("ghi rồi đọc lại ra đúng bộ lọc, mọi tổ hợp", () => {
    for (const kind of PAIR_KINDS)
      for (const level of ["all", "n5", "n4", "n3"] as const)
        for (const mask of ["none", "b", "ja", "vi"] as const)
          for (const learned of ["all", "todo"] as const)
            for (const ending of ["all", ...PAIR_ENDINGS.map((e) => e.id)] as const)
              for (const [view, group] of [["list", "all"], ["single", "all"], ["single", "verb-pair-n3-7"]] as const) {
                const f: PairFilter = { kind, level, mask, ending, learned, view, group };
                const want = kind === "transitivity" ? f : { ...f, ending: "all" }; // kiểu đuôi chỉ của tự / tha
                assert.deepEqual(readPairFilter(writePairFilter(f)), want);
              }
    const f: PairFilter = { kind: "transitivity", level: "n4", mask: "b", ending: "other", learned: "todo", view: "single", group: "all" };
    assert.equal(writePairFilter(f), "loai=tu-tha&cap=n4&che=phai&duoi=khac&nho=chua&xem=the");
    // Nhóm chỉ dùng ở Từng thẻ
    assert.equal(writePairFilter({ ...PAIR_FILTER_DEFAULT, group: "adjective" }), "");
    assert.equal(readPairFilter("?nhom=adjective").group, "all");
    assert.equal(readPairFilter("?xem=the&nhom=%22x").group, "all");
  });

  test("link quiz: chỉ dùng loại câu quiz có thật, ba loại cặp phủ đủ mọi loại câu", () => {
    const slugs = PAIR_KINDS.flatMap((kind) => new URLSearchParams(pairQuizQuery({ kind, level: "all" })).get("loai")!.split(","));
    assert.deepEqual([...slugs].sort(), Object.keys(WORD_PAIR_KINDS).sort());
    assert.equal(pairQuizQuery({ kind: "antonym", level: "n4" }), "cap=n4&loai=trai-nghia");
  });
});

describe("splitParticle", () => {
  const groups = (ruby: string) => splitParticle(groupByTarget(parseRuby(ruby)), ["が", "を"]);

  test("mọi câu tự / tha: tách đúng một trợ từ ngay trước động từ, không đổi chữ", () => {
    for (const p of loadWordPairs().pairs.filter((x) => x.kind === "transitivity")) {
      for (const [side, m] of [["a", p.a], ["b", p.b]] as const) {
        const ruby = m.example!.ruby;
        const out = groups(ruby);
        const marked = out.filter((g) => g.particle);
        assert.equal(marked.length, 1, `${p.id} ${side}`);
        if (p.particle_contrast) assert.equal(marked[0]!.segs[0]!.text, side === "a" ? "が" : "を", p.id);
        const text = (segs: { text: string }[]): string => segs.map((s) => s.text).join("");
        assert.equal(text(out.flatMap((g) => g.segs)), text(parseRuby(ruby)));
      }
    }
  });

  test("không có が / を ngay trước từ đang học → giữ nguyên", () => {
    const g = groupByTarget(parseRuby("{部屋|へや}に[[{入|はい}ります]]。"));
    assert.deepEqual(splitParticle(g, ["が", "を"]), g);
  });
});

describe("splitTail", () => {
  const groups = (ruby: string) => groupByTarget(parseRuby(ruby));
  test("tách chữ cuối, phần còn lại giữ nguyên", () => {
    const a = splitTail(groups("ドアが[[{閉|し}まります]]。"));
    assert.equal(a.tail, "。");
    assert.deepEqual(a.groups, groups("ドアが[[{閉|し}まります]]"));
    const b = splitTail(groups("[[{入|はい}って]]います。"));
    assert.equal(b.tail, "。");
    assert.deepEqual(b.groups, groups("[[{入|はい}って]]います"));
  });
  test("kết thúc bằng từ đang học hoặc chữ có furigana → giữ nguyên", () => {
    for (const ruby of ["ドアが[[{閉|し}まります]]", "これは{本|ほん}", ""]) assert.deepEqual(splitTail(groups(ruby)), { groups: groups(ruby), tail: "" });
  });
});
