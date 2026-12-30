// Lớp dịch tiếng Anh trên dữ liệu thật: không sót chữ Việt, và mọi deck tiếng Anh hợp lệ (checkDeck chạy trong finalizeDeck).
import assert from "node:assert/strict";
import { test } from "node:test";
import { CONJ_GROUPS, buildConjTable, conjItems } from "../lib/quiz/conjugation";
import { KANJI_KINDS, KANJI_LEVELS, KANJI_VIEWS, RADICAL_KINDS, type RadicalKindSlug, buildKanjiDeck, buildRadicalDeck, kanjiSource } from "../lib/quiz/kanji";
import type { QuizItem } from "../lib/quiz/types";
import { checkDeck } from "../lib/quiz/validate";
import { VOCAB_KINDS, VOCAB_LEVELS, buildVocabDeck, meaningKeys, slugsFor } from "../lib/quiz/vocab";
import { buildWordPairDeck } from "../lib/quiz/word-pairs";
import { loadListenableIds } from "../test/audio-data";
import {
  loadConjugation, loadConnectives, loadCounters, loadNumbers, loadPitchPairs, loadRawKanji, loadShop, loadSoundRules, loadTr, loadTranslation, loadVocab, loadWordPairs,
} from "../test/data";
import * as c from "./content";
import { dict } from "./index";

const en = dict("en");
const audioIds = loadListenableIds();
const present = <T>(xs: readonly (T | null)[]): T[] => xs.filter((x) => x !== null);
const vocabTr = loadTr("vocabulary"), kanjiTr = loadTr("kanji"), conjTr = loadTr("conjugation"), counterTr = loadTr("counters");
const rawVocab = loadVocab();
const vocab = present(rawVocab.map((e) => c.vocabEntry(e, vocabTr)));
const raw = loadRawKanji();
const kanji = raw.kanji.map((k) => c.kanjiEntry(k, kanjiTr));
const radicals = raw.radicals.map((r) => c.radical(r, kanjiTr));
const strokes = raw.strokes.map((s) => c.kanjiStrokes(s, kanjiTr));
const source = kanjiSource(kanji, radicals, strokes, vocab.filter((e) => e.book === "n3"));
const conj = loadConjugation();
const conjForms = conj.forms.map((f) => c.conjForm(f, conjTr));
const conjEntries = present(conj.entries.map((e) => c.conjEntry(e, conjTr, vocabTr)));

/** Mọi chuỗi trong một giá trị. */
function strings(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (x !== null && typeof x === "object") for (const v of Object.values(x)) strings(v, out);
  return out;
}
function noVietnamese(name: string, xs: readonly unknown[]): void {
  const bad = strings(xs).filter((s) => c.VIETNAMESE.test(s));
  assert.deepEqual(bad.slice(0, 5), [], `${name}: ${bad.length} chuỗi còn chữ Việt`);
}

test("mọi loại dữ liệu tiếng Anh không còn chữ Việt", () => {
  noVietnamese("vocabulary", vocab);
  noVietnamese("kanji", kanji);
  noVietnamese("radicals", radicals);
  noVietnamese("strokes", strokes);
  noVietnamese("conj", [conj.groups.map((g) => c.conjGroup(g, conjTr)), conjForms, conjEntries]);
  noVietnamese("counters", [loadCounters().map((x) => c.counter(x, counterTr)), loadSoundRules().map((s) => c.soundRule(s, counterTr)), c.numberSystem(loadNumbers(), counterTr)]);
  const cn = loadConnectives(), cnTr = loadTr("connectives");
  noVietnamese("connectives", [cn.functions.map((f) => c.connectiveFunction(f, cnTr)), cn.connectives.map((x) => c.connective(x, cnTr))]);
  noVietnamese("word-pairs", [c.wordPairs(loadWordPairs(), loadTr("word-pairs"))]);
  noVietnamese("pitch-pairs", c.pitchPairs(loadPitchPairs(), vocabTr));
  const t = loadTranslation(), tTr = loadTr("translation");
  noVietnamese("translation", [t.exercises.map((x) => c.exercise(x, tTr)), t.passages.map((p) => c.passage(p, tTr))]);
  const shop = loadShop();
  noVietnamese("shop", [shop.items.map((x) => c.shopItem(x, vocabTr)), shop.templates.map((x) => c.shopTemplate(x, loadTr("shop")))]);
});

test("đủ bản dịch: không mục nào bị bỏ", () => {
  assert.equal(vocab.length, rawVocab.length);
  assert.equal(vocab.flatMap((e) => e.examples).length, rawVocab.flatMap((e) => e.examples).length);
  assert.equal(conjEntries.length, conj.entries.length);
  assert.equal(kanji.filter((k) => k.meaning_vi === null).length, 0);
});

test("thiếu bản dịch: bỏ từ / câu, không để lọt chữ Việt", () => {
  const e = rawVocab.find((x) => x.examples.length > 0)!;
  assert.equal(c.vocabEntry(e, new Map()), null);
  const partial = c.vocabEntry(e, new Map([[e.id, "word"], ...[...vocabTr].filter(([k]) => k.startsWith("pos/"))]));
  assert.deepEqual(partial?.examples, []);
  assert.throws(() => c.radical(raw.radicals[0]!, new Map()), /Thiếu bản dịch: radical\/1/);
});

test("sensesOf: tách nghĩa và ngữ cảnh cuối", () => {
  assert.deepEqual(c.sensesOf("to smoke [a cigarette]"), [{ text: "to smoke", context: "a cigarette" }]);
  assert.deepEqual(c.sensesOf("early / fast"), [{ text: "early", context: null }, { text: "fast", context: null }]);
  assert.deepEqual(c.sensesOf("many [people], much"), [{ text: "many [people], much", context: null }]);
});

test("meaningKeys tiếng Anh: bỏ to, mạo từ, ngoặc, dấu câu; tiếng Việt giữ 'to'", () => {
  assert.deepEqual(meaningKeys("to be late, the end (of a list) / Hello!", "en"), new Set(["late", "end", "hello"]));
  assert.deepEqual(meaningKeys("to, lớn", "vi"), new Set(["to", "lớn"]));
});

/** ID chung với bản Việt → câu hay sai (jp:quiz:wrong) dùng chung hai ngôn ngữ. */
function check(name: string, items: readonly QuizItem[], min: number): void {
  assert.ok(items.length >= min, `${name}: chỉ ${items.length} câu`);
  assert.deepEqual(checkDeck(items), [], name);
  noVietnamese(name, items);
}

const tables = CONJ_GROUPS.map((g) => buildConjTable(g, conjEntries, conjForms, en.quiz.conj));
const viTables = CONJ_GROUPS.map((g) => buildConjTable(g, conj.entries, conj.forms, dict("vi").quiz.conj));
for (const level of VOCAB_LEVELS) {
  test(`deck từ vựng tiếng Anh ${level}`, () => {
    for (const slug of slugsFor(VOCAB_KINDS, "en")) {
      const { items, dropped } = buildVocabDeck(vocab, level, slug, tables, audioIds, en);
      check(`${level}-${slug}`, items, 100);
      const viDeck = buildVocabDeck(rawVocab, level, slug, viTables, audioIds, dict("vi"));
      const vi = new Set(viDeck.items.map((x) => x.id));
      const lost = viDeck.items.length - items.filter((x) => vi.has(x.id)).length;
      assert.ok(lost <= viDeck.items.length * 0.05, `${level}-${slug}: ${lost}/${viDeck.items.length} câu bản Việt không có ở bản Anh (${dropped.length} câu thiếu nhiễu)`);
      if (slug === "nghia") {
        for (const q of items) for (const p of q.pool) assert.ok(![...meaningKeys(p, "en")].some((k) => meaningKeys(q.answer, "en").has(k)), `${q.id}: ${q.answer} ~ ${p}`);
      }
    }
  });
}

test("deck Kanji + bộ thủ tiếng Anh", () => {
  assert.deepEqual(slugsFor(KANJI_KINDS, "en"), ["nghia", "chu", "doc"]);
  for (const view of KANJI_VIEWS)
    for (const level of KANJI_LEVELS)
      for (const slug of slugsFor(KANJI_KINDS, "en")) {
        const { items } = buildKanjiDeck(source, view, level, slug, en);
        check(`${view}-${level}-${slug}`, items, 60);
        if (slug === "chu") for (const q of items) assert.match(q.hint ?? "", /^(On|Kun): /, `${q.id}: thiếu gợi ý âm`);
      }
  for (const slug of Object.keys(RADICAL_KINDS) as RadicalKindSlug[]) check(slug, buildRadicalDeck(source, slug, en).items, 200);
});

test("deck cặp từ + chia thể tiếng Anh", () => {
  const posOf = new Map(vocab.map((e) => [e.id, e.pos.code] as const));
  const teOf = new Map(conjEntries.flatMap((e) => e.forms.filter((f) => f.form === "te").map((f) => [e.vocab_id, f.kana] as const)));
  check("word-pairs", buildWordPairDeck(c.wordPairs(loadWordPairs(), loadTr("word-pairs")), posOf, teOf, en).items, 300);
  for (const t of tables)
    for (const book of ["minna", "n3"] as const)
      check(`conj ${t.group} ${book}`, conjItems(t, { book, from: 1, upTo: 50, kinds: t.group === "verb" ? ["chia", "the", "nhom"] : ["chia", "the"] }), 20);
});
