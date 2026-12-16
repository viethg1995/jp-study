// Content collections — schema zod nằm ở ./lib/schemas.ts (đồng bộ với pipeline/jp_pipeline/schemas.py).
import { defineCollection } from "astro:content";
import { file, glob } from "astro/loaders";
import { z } from "astro/zod";
import {
  CONJ_SCHEMA_VERSION,
  CONNECTIVE_SCHEMA_VERSION,
  connective,
  connectiveFunctionDef,
  COUNTER_SCHEMA_VERSION,
  KANJI_SCHEMA_VERSION,
  conjEntry,
  conjFormDef,
  conjGroupDef,
  counter,
  kanjiEntry,
  kanjiPicture,
  kanjiStrokes,
  pictureFile,
  numberSystem,
  radical,
  SHOP_SCHEMA_VERSION,
  shopItem,
  shopTemplate,
  soundRule,
  TRANSLATION_SCHEMA_VERSION,
  translationExercise,
  translationPassage,
  vocabLesson,
} from "./lib/schemas.ts";

export { POS_CODES, SCHEMA_VERSION, KANJI_SCHEMA_VERSION } from "./lib/schemas.ts";
export type { Counter, CounterExample, CounterReading, NumberSection, NumberSystem, NumberTab, SoundGroup, SoundRule } from "./lib/schemas.ts";
export type { ConjEntry, ConjFormDef, ConjGroup, ConjGroupDef, ConjKind, ConjValue } from "./lib/schemas.ts";
export type { PassageSentence, TranslationExercise, TranslationPassage, TranslationSentence } from "./lib/schemas.ts";
export type { Connective, ConnectiveExample, ConnectiveFunction, ConnectiveFunctionDef } from "./lib/schemas.ts";
export type { VocabEntry, VocabExample, VocabSense, KanjiComponent, KanjiEntry, KanjiExample, KanjiPicture, KanjiStroke, KanjiStrokes, Radical } from "./lib/schemas.ts";

const vocabulary = defineCollection({
  loader: glob({ pattern: "lesson-*.json", base: "../data/vocabulary" }),
  schema: vocabLesson,
});
// Từ vựng N3 (sách N3 準備 文字語彙, 14 bài) — cùng schema, book = "n3"
const vocabularyN3 = defineCollection({
  loader: glob({ pattern: "lesson-*.json", base: "../data/vocabulary/n3" }),
  schema: vocabLesson,
});

function unwrap(key: "kanji" | "radicals" | "strokes") {
  return (text: string): Record<string, unknown>[] | Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<string, Record<string, unknown>[]>;
    if (doc.schema_version !== KANJI_SCHEMA_VERSION) {
      throw new Error(`${key}: schema_version ${doc.schema_version} ≠ ${KANJI_SCHEMA_VERSION}`);
    }
    const items = doc[key === "strokes" ? "kanji" : key] ?? [];
    // bộ thủ không có trường id → dùng số thứ tự làm khóa
    return key === "radicals" ? Object.fromEntries(items.map((r) => [String(r.number), r])) : items;
  };
}

const kanji = defineCollection({
  loader: file("../data/kanji/kanji.json", { parser: unwrap("kanji") }),
  schema: kanjiEntry,
});
const radicals = defineCollection({
  loader: file("../data/kanji/radicals.json", { parser: unwrap("radicals") }),
  schema: radical,
});

// Nét viết KanjiVG — tách khỏi kanji.json (≈2,5 MB), chỉ trang /kanji/字/ dùng
const strokes = defineCollection({
  loader: file("../data/kanji/strokes.json", { parser: unwrap("strokes") }),
  schema: kanjiStrokes,
});

// Hình gợi nhớ của chữ đơn / thành phần (SVG) — khóa = chữ
const pictures = defineCollection({
  loader: file("../data/kanji/pictures.json", {
    parser: (text) => {
      const doc = pictureFile.parse(JSON.parse(text));
      return Object.fromEntries(doc.pictures.map((p) => [p.char, p]));
    },
  }),
  schema: kanjiPicture,
});

// Chia thể — 1 file, tách 3 collection: nhóm, định nghĩa thể (khóa nhóm:thể), từ (khóa vocab_id)
function conj(key: "groups" | "forms" | "entries") {
  return (text: string): Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<string, Record<string, unknown>[]>;
    if (doc.schema_version !== CONJ_SCHEMA_VERSION) {
      throw new Error(`conjugation: schema_version ${doc.schema_version} ≠ ${CONJ_SCHEMA_VERSION}`);
    }
    const id = (x: Record<string, unknown>): string =>
      key === "forms" ? `${String(x.group)}:${String(x.id)}` : key === "entries" ? String(x.vocab_id) : String(x.id);
    return Object.fromEntries((doc[key] ?? []).map((x, i) => [id(x), { ...x, order: i }]));
  };
}
const conjGroups = defineCollection({
  loader: file("../data/conjugation.json", { parser: conj("groups") }),
  schema: conjGroupDef.extend({ order: z.number().int() }),
});
const conjForms = defineCollection({
  loader: file("../data/conjugation.json", { parser: conj("forms") }),
  schema: conjFormDef.extend({ order: z.number().int() }),
});
const conjEntries = defineCollection({
  loader: file("../data/conjugation.json", { parser: conj("entries") }),
  schema: conjEntry.extend({ order: z.number().int() }),
});

// Số đếm & trợ số từ — 1 file, tách 3 collection: số đếm (1 mục "numbers"), quy tắc biến âm (khóa group), trợ số từ (khóa id)
function counters(key: "numbers" | "sound_rules" | "counters") {
  return (text: string): Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<string, unknown>;
    if (doc.schema_version !== COUNTER_SCHEMA_VERSION) {
      throw new Error(`counters: schema_version ${doc.schema_version} ≠ ${COUNTER_SCHEMA_VERSION}`);
    }
    if (key === "numbers") return { numbers: doc.numbers as Record<string, unknown> };
    const items = (doc[key] ?? []) as Record<string, unknown>[];
    const id = (x: Record<string, unknown>): string => String(key === "sound_rules" ? x.group : x.id);
    return Object.fromEntries(items.map((x, i) => [id(x), { ...x, order: i }]));
  };
}
const numbers = defineCollection({
  loader: file("../data/counters.json", { parser: counters("numbers") }),
  schema: numberSystem,
});
const soundRules = defineCollection({
  loader: file("../data/counters.json", { parser: counters("sound_rules") }),
  schema: soundRule.extend({ order: z.number().int() }),
});
const counterItems = defineCollection({
  loader: file("../data/counters.json", { parser: counters("counters") }),
  schema: counter.extend({ order: z.number().int() }),
});

// Luyện dịch — câu đơn (t-LL-NN) và đoạn văn (p-nX-NNN) cùng nằm trong data/translation.json.
// AI chấm qua Cloudflare Worker (thư mục worker/), không qua build.
function translationPart(key: "exercises" | "passages") {
  return (text: string): Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<typeof key, Record<string, unknown>[]>;
    if (doc.schema_version !== TRANSLATION_SCHEMA_VERSION) {
      throw new Error(`translation: schema_version ${doc.schema_version} ≠ ${TRANSLATION_SCHEMA_VERSION}`);
    }
    return Object.fromEntries(doc[key].map((x) => [String(x.id), x]));
  };
}
const translation = defineCollection({
  loader: file("../data/translation.json", { parser: translationPart("exercises") }),
  schema: translationExercise,
});
const translationPassages = defineCollection({
  loader: file("../data/translation.json", { parser: translationPart("passages") }),
  schema: translationPassage,
});

// Từ nối (STATUS mục 8) — data/connectives.json: nhóm chức năng (khóa id) + từ nối (khóa id, giữ thứ tự file)
function connectivesPart(key: "functions" | "connectives") {
  return (text: string): Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<typeof key, Record<string, unknown>[]>;
    if (doc.schema_version !== CONNECTIVE_SCHEMA_VERSION) {
      throw new Error(`connectives: schema_version ${doc.schema_version} ≠ ${CONNECTIVE_SCHEMA_VERSION}`);
    }
    return Object.fromEntries(doc[key].map((x, i) => [String(x.id), { ...x, order: i }]));
  };
}
const connectiveFunctions = defineCollection({
  loader: file("../data/connectives.json", { parser: connectivesPart("functions") }),
  schema: connectiveFunctionDef.extend({ order: z.number().int() }),
});
const connectives = defineCollection({
  loader: file("../data/connectives.json", { parser: connectivesPart("connectives") }),
  schema: connective.extend({ order: z.number().int() }),
});

// Game Cửa hàng 数え (plan/cua-hang-dem) — data/game/shop.json: món hàng (khóa id, giữ thứ tự) + mẫu câu
function shopPart(key: "items" | "templates") {
  return (text: string): Record<string, Record<string, unknown>> => {
    const doc = JSON.parse(text) as { schema_version: number } & Record<typeof key, Record<string, unknown>[]>;
    if (doc.schema_version !== SHOP_SCHEMA_VERSION) {
      throw new Error(`shop: schema_version ${doc.schema_version} ≠ ${SHOP_SCHEMA_VERSION}`);
    }
    return Object.fromEntries(doc[key].map((x, i) => [String(x.id), { ...x, order: i }]));
  };
}
const shopItems = defineCollection({
  loader: file("../data/game/shop.json", { parser: shopPart("items") }),
  schema: shopItem.extend({ order: z.number().int() }),
});
const shopTemplates = defineCollection({
  loader: file("../data/game/shop.json", { parser: shopPart("templates") }),
  schema: shopTemplate.extend({ order: z.number().int() }),
});

export const collections = {
  vocabulary, vocabularyN3, kanji, radicals, strokes, pictures, conjGroups, conjForms, conjEntries, numbers, soundRules, counterItems,
  translation, translationPassages, connectiveFunctions, connectives, shopItems, shopTemplates,
};
