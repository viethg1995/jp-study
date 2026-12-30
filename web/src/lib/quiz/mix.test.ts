// Trang tổng /luyen-tap/ (Q8) trên dữ liệu thật: dựng đúng "file" như endpoint sinh lúc build rồi chạy mixFiles → mixItems.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { loadConjugation, loadCounters, loadKanjiSource, loadNumbers, loadVocab, loadWordPairs } from "../../test/data.ts";
import { buildQuizItems, toQuizItems } from "../counter-quiz.ts";
import { splitByChunk } from "./chunks.ts";
import { vi } from "../../i18n/vi.ts";
import { buildConjTable, CONJ_GROUP_SLUG, CONJ_GROUPS, type ConjTable, learnedForms } from "./conjugation.ts";
import { partOf, subPartOf } from "./core.ts";
import { buildKanjiDeck, type KanjiKindSlug, type KanjiLevel } from "./kanji.ts";
import { MIX_PARTS, mixKindLabels, type MixFile, type MixOptions, mixFiles, mixItems } from "./mix.ts";
import { numberItems } from "./numbers.ts";
import { mulberry32 } from "./random.ts";
import { createSession } from "./session.ts";
import type { Deck, QuizItem } from "./types.ts";
import { checkDeck } from "./validate.ts";
import { LEVEL_LESSONS, buildVocabDeck, type VocabKindSlug, type VocabLevel } from "./vocab.ts";
import { buildWordPairDeck } from "./word-pairs.ts";

const vocab = loadVocab();
const kanji = loadKanjiSource();
const conj = loadConjugation();
const tables = new Map<string, ConjTable>(CONJ_GROUPS.map((g) => [CONJ_GROUP_SLUG[g], buildConjTable(g, conj.entries, conj.forms, vi.quiz.conj)]));
const counters: Deck = { version: 1, name: "dem-so", items: [...toQuizItems(buildQuizItems(loadCounters())), ...numberItems(loadNumbers(), vi)] };

const wordPairs: Deck = {
  version: 1,
  name: "cap-tu",
  items: buildWordPairDeck(
    loadWordPairs(),
    new Map(vocab.map((e) => [e.id, e.pos.code])),
    new Map(conj.entries.flatMap((e) => e.forms.filter((f) => f.form === "te").map((f) => [e.vocab_id, f.kana] as const))),
    vi,
  ).items,
};

const cache = new Map<string, unknown>();
const chunkCache = new Map<string, Map<number, QuizItem[]>>();
/** Deck đầy đủ dựng một lần rồi chia chunk như endpoint (Kanji `tv` cùng khoảng bài với cấp từ vựng). */
function chunked(key: string, build: () => QuizItem[], level: string): Map<number, QuizItem[]> {
  let c = chunkCache.get(key);
  if (!c) chunkCache.set(key, (c = splitByChunk(build(), level, LEVEL_LESSONS[level as VocabLevel])));
  return c;
}
/** Nội dung file như endpoint build ra (cùng hàm sinh). */
function fileData(f: MixFile): unknown {
  let d = cache.get(f.path);
  if (d !== undefined) return d;
  let m: RegExpMatchArray | null;
  // chunk (Q12): dựng deck đầy đủ như endpoint rồi lấy phần của chunk
  if ((m = f.path.match(/^vocabulary\/quiz\/(n\d)-(\w+)-(\d\d)\.json$/))) {
    const l = m[1] as VocabLevel;
    d = { version: 1, name: "", items: chunked(`v-${l}-${m[2]}`, () => buildVocabDeck(vocab, l, m![2] as VocabKindSlug, [], new Set(), vi).items, l).get(Number(m[3])) };
  } else if ((m = f.path.match(/^kanji\/quiz\/tv-(n\d)-(\w+)-(\d\d)\.json$/))) {
    const l = m[1] as KanjiLevel;
    d = { version: 1, name: "", items: chunked(`k-${l}-${m[2]}`, () => buildKanjiDeck(kanji, "tv", l, m![2] as KanjiKindSlug, vi).items, l).get(Number(m[3])) };
  } else if ((m = f.path.match(/^chia-the\/quiz\/([\w-]+)-(minna|n3)\.json$/))) {
    const t = tables.get(m[1]!);
    d = t && { ...t, rows: t.rows.filter((r) => r.book === m![2]) };
  } else if (f.path === "luyen-tap/dem-so.json") d = counters;
  else if (f.path === "vocabulary/cap-tu/quiz.json") d = wordPairs;
  assert.ok(d, `không dựng được ${f.path}`);
  cache.set(f.path, d);
  return d;
}
const mix = (o: Partial<MixOptions> = {}): QuizItem[] => {
  const opts: MixOptions = { lang: "vi", from: 1, to: 25, parts: MIX_PARTS, ...o };
  const files = mixFiles(opts);
  return mixItems(opts, files, files.map(fileData));
};
const lessonsOf = (q: QuizItem): number[] => [q.tags.lesson ?? []].flat().map(Number);

describe("mixFiles: chỉ tải file của cấp có bài trong khoảng (Q8-4)", () => {
  test("bài 1–25 → chỉ N5: (3 từ vựng + 3 Kanji) × 5 chunk + 3 bảng chia Minna + đếm số + cặp từ", () => {
    const files = mixFiles({ lang: "vi", from: 1, to: 25, parts: MIX_PARTS });
    assert.equal(files.length, 35);
    // bộ lọc hẹp (Q12): bài 3–5 → 1 chunk mỗi deck, cặp từ luôn 1 file
    assert.equal(mixFiles({ lang: "vi", from: 3, to: 5, parts: ["tu-vung", "kanji"] }).length, 7);
    assert.ok(!files.some((f) => /n4/.test(f.path)), files.map((f) => f.path).join(" "));
  });
  test("bài 20–30 → cả N5 và N4; bài 26–50 → chỉ N4", () => {
    const mid = mixFiles({ lang: "vi", from: 20, to: 30, parts: MIX_PARTS }).map((f) => f.path);
    assert.ok(mid.includes("vocabulary/quiz/n5-doc-16.json") && mid.includes("kanji/quiz/tv-n4-hv-26.json") && !mid.includes("vocabulary/quiz/n5-doc-11.json"));
    assert.ok(!mixFiles({ lang: "vi", from: 26, to: 50, parts: MIX_PARTS }).some((f) => /n5/.test(f.path)));
  });
  test("chỉ chọn phần → chỉ file của phần đó; không chọn gì → không file nào", () => {
    assert.deepEqual(new Set(mixFiles({ lang: "vi", from: 1, to: 50, parts: ["kanji"] }).map((f) => f.part)), new Set(["kanji"]));
    assert.deepEqual(mixFiles({ lang: "vi", from: 1, to: 50, parts: [] }), []);
  });
});

describe("mixItems trên dữ liệu thật", () => {
  test("bài 1–50, đủ 4 phần: id duy nhất, checkDeck 0 lỗi, mọi loại câu có nhãn góc thẻ", () => {
    const items = mix({ to: 50 });
    assert.equal(new Set(items.map((q) => q.id)).size, items.length);
    assert.deepEqual(checkDeck(items).slice(0, 5), []);
    const kinds = new Set(items.map((q) => q.kind));
    assert.deepEqual(kinds, new Set(Object.keys(mixKindLabels(vi))));
    assert.deepEqual(new Set(items.map(partOf)), new Set(["v", "k", "c", "n"]));
  });
  test("gợi ý luôn hiện chỉ là gợi ý cần để trả lời; bài / số nét / loại từ nằm trong info (ô ⓘ)", () => {
    const items = mix({ to: 50 });
    for (const q of items) {
      assert.ok(!/Bài \d|nét$|^～/.test(q.hint ?? ""), `${q.id}: ${q.hint}`);
      assert.ok(q.info, `${q.id} thiếu info`);
    }
    assert.ok(items.some((q) => q.kind === "v-cloze" && q.hint), "câu điền từ phải có câu dịch");
  });
  test("bài 10–12: từ vựng, Kanji, chia thể chỉ có câu thuộc bài 10–12; thể chỉ gồm thể đã học tới bài 12", () => {
    const items = mix({ lang: "vi", from: 10, to: 12 });
    for (const q of items.filter((x) => !x.kind.startsWith("n-"))) assert.ok(lessonsOf(q).some((l) => l >= 10 && l <= 12), `${q.id} ${lessonsOf(q)}`);
    const learned = new Set(learnedForms(tables.get("dong-tu")!, { book: "minna", upTo: 12 }).map((f) => f.id));
    const verbForms = items.filter((q) => q.kind === "c-to" && q.href.startsWith("chia-the/dong-tu/")).map((q) => q.id.split(":")[2]!);
    assert.ok(verbForms.length > 0);
    for (const f of verbForms) assert.ok(learned.has(f), f);
  });
  test("cặp từ: chỉ cặp Minna trong khoảng bài, không lẫn bài N3 (đánh số 1–14)", () => {
    const pairs = mix({ lang: "vi", from: 1, to: 14, parts: ["tu-vung"] }).filter((q) => q.id.includes(":wp-"));
    assert.ok(pairs.length > 0 && pairs.every((q) => q.tags.level === "n5"));
    assert.equal(new Set(mix({ parts: ["tu-vung"] }).map(subPartOf)).size, 4); // đọc, nghĩa, điền từ, cặp từ
  });
  test("chia thể: thông tin ⓘ có nhóm từ; không có câu Nhóm động từ", () => {
    const items = mix({ parts: ["chia-the"] });
    assert.ok(items.length > 0 && items.every((q) => /^(Động từ|Tính từ い|Tính từ な) - .+\nBài \d+$/.test(q.info ?? "")), items[0]?.info ?? "");
    assert.ok(!items.some((q) => q.kind === "c-group"));
  });
  test("đếm số: trợ số từ nhóm 'Cần nhớ' (149) + số đếm Q7 (86), không theo bài", () => {
    const a = mix({ parts: ["dem-so"] });
    const b = mix({ lang: "vi", from: 40, to: 41, parts: ["dem-so"] });
    assert.equal(a.filter((q) => q.kind === "n-ctr").length, 149);
    assert.equal(a.filter((q) => q.kind === "n-num").length, 86);
    assert.equal(b.length, a.length);
  });
});

describe("trộn đều theo phần, trong phần theo loại câu (Q8-3)", () => {
  test("lượt 20 câu × 4 phần → 5/5/5/5; trong phần, số câu mỗi loại chênh ≤ 1", () => {
    const items = mix({ to: 50 });
    for (let seed = 1; seed <= 10; seed++) {
      const s = createSession(items, mulberry32(seed), 20, partOf, subPartOf);
      const asked: QuizItem[] = [];
      while (s.current) {
        asked.push(s.current.item);
        s.answer(0);
        s.next();
      }
      assert.equal(asked.length, 20);
      const byPart = Map.groupBy(asked, partOf);
      assert.deepEqual([...byPart.values()].map((v) => v.length), [5, 5, 5, 5]);
      for (const [p, qs] of byPart) {
        const counts = [...Map.groupBy(qs, subPartOf).values()].map((v) => v.length);
        const kindsInPart = new Set(items.filter((q) => partOf(q) === p).map(subPartOf)).size;
        assert.equal(counts.length, Math.min(kindsInPart, 5), `${p}: ${counts}`);
        assert.ok(Math.max(...counts) - Math.min(...counts) <= 1, `${p}: ${counts}`);
      }
    }
  });
});
