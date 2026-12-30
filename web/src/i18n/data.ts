// Dữ liệu theo ngôn ngữ của trang — chỉ dùng lúc build, trong pages/ (thay cho getCollection ở trang song ngữ).
// `getData(locale, "vocabulary")` trả mảng `{ id, data }` như getCollection; tiếng Việt là dữ liệu gốc, ngôn ngữ khác đã thay
// chữ bằng data/i18n/<lang>/ (hàm ở content.ts) và bỏ mục chưa có bản dịch.
import { getCollection } from "astro:content";
import type { CollectionEntry, CollectionKey } from "astro:content";
import rawPairs from "../../../data/word-pairs.json";
import rawPitchPairs from "../../../data/pitch-pairs.json";
import enConjugation from "../../../data/i18n/en/conjugation.json";
import enConnectives from "../../../data/i18n/en/connectives.json";
import enCounters from "../../../data/i18n/en/counters.json";
import enKanji from "../../../data/i18n/en/kanji.json";
import enShop from "../../../data/i18n/en/shop.json";
import enTranslation from "../../../data/i18n/en/translation.json";
import enVocabulary from "../../../data/i18n/en/vocabulary.json";
import enWordPairs from "../../../data/i18n/en/word-pairs.json";
import { i18nFile, type PitchPair, pitchPairFile, type WordPairFile, wordPairFile } from "../lib/schemas";
import * as c from "./content";
import { DEFAULT_LOCALE, type Locale } from "./locales";

type Other = Exclude<Locale, typeof DEFAULT_LOCALE>;
const RAW: Readonly<Record<Other, Readonly<Record<c.Part, unknown>>>> = {
  en: {
    vocabulary: enVocabulary,
    kanji: enKanji,
    conjugation: enConjugation,
    counters: enCounters,
    connectives: enConnectives,
    "word-pairs": enWordPairs,
    translation: enTranslation,
    shop: enShop,
  },
};

const cache = new Map<string, unknown>();
function once<T>(key: string, make: () => T): T {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key) as T;
}

const tr = (locale: Other, part: c.Part): c.Tr => once(`tr/${locale}/${part}`, () => c.trMap(i18nFile.parse(RAW[locale][part])));

type Data<K extends CollectionKey> = CollectionEntry<K>["data"];
type Localizers = { [K in CollectionKey]: (data: Data<K>, l: Other) => Data<K> | null };
const lesson = (d: Data<"vocabulary">, l: Other): Data<"vocabulary"> => ({
  ...d,
  entries: d.entries.map((e) => c.vocabEntry(e, tr(l, "vocabulary"))).filter((e) => e !== null),
});
const LOCALIZE: Localizers = {
  vocabulary: lesson,
  vocabularyN3: lesson,
  kanji: (d, l) => c.kanjiEntry(d, tr(l, "kanji")),
  radicals: (d, l) => c.radical(d, tr(l, "kanji")),
  strokes: (d, l) => c.kanjiStrokes(d, tr(l, "kanji")),
  pictures: (d, l) => c.kanjiPicture(d, tr(l, "kanji")),
  conjGroups: (d, l) => c.conjGroup(d, tr(l, "conjugation")),
  conjForms: (d, l) => c.conjForm(d, tr(l, "conjugation")),
  conjEntries: (d, l) => c.conjEntry(d, tr(l, "conjugation"), tr(l, "vocabulary")),
  numbers: (d, l) => c.numberSystem(d, tr(l, "counters")),
  soundRules: (d, l) => c.soundRule(d, tr(l, "counters")),
  counterItems: (d, l) => c.counter(d, tr(l, "counters")),
  translation: (d, l) => c.exercise(d, tr(l, "translation")),
  translationPassages: (d, l) => c.passage(d, tr(l, "translation")),
  connectiveFunctions: (d, l) => c.connectiveFunction(d, tr(l, "connectives")),
  connectives: (d, l) => c.connective(d, tr(l, "connectives")),
  shopItems: (d, l) => c.shopItem(d, tr(l, "vocabulary")),
  shopTemplates: (d, l) => c.shopTemplate(d, tr(l, "shop")),
};

/** Mục của một collection theo ngôn ngữ. Kết quả dùng chung cho mọi trang trong lượt build — không sửa tại chỗ. */
export function getData<K extends CollectionKey>(locale: Locale, name: K): Promise<{ id: string; data: Data<K> }[]> {
  if (locale === DEFAULT_LOCALE) return getCollection(name);
  // dev: không nhớ đệm, để sửa data/ thấy ngay
  const load = async (): Promise<{ id: string; data: Data<K> }[]> => {
    const localize = LOCALIZE[name] as (data: Data<K>, l: Other) => Data<K> | null;
    return (await getCollection(name)).flatMap((e) => {
      const data = localize(e.data, locale);
      return data === null ? [] : [{ id: e.id, data }];
    });
  };
  return import.meta.env.DEV ? load() : once(`${locale}/${name}`, load);
}

/** data/word-pairs.json theo ngôn ngữ. */
export const getWordPairs = (locale: Locale): WordPairFile =>
  once(`pairs/${locale}`, () => {
    const file = wordPairFile.parse(rawPairs);
    return locale === DEFAULT_LOCALE ? file : c.wordPairs(file, tr(locale, "word-pairs"));
  });

/** data/pitch-pairs.json theo ngôn ngữ. */
export const getPitchPairs = (locale: Locale): PitchPair[] =>
  once(`pitch/${locale}`, () => {
    const { pairs } = pitchPairFile.parse(rawPitchPairs);
    return locale === DEFAULT_LOCALE ? pairs : c.pitchPairs(pairs, tr(locale, "vocabulary"));
  });

/** Tên món của game Cửa hàng 数え khi đếm (số ít / số nhiều); tiếng Việt không cần → rỗng. */
export const getShopCounts = (locale: Locale): ReadonlyMap<string, readonly [string, string]> =>
  locale === DEFAULT_LOCALE ? new Map() : c.shopCounts(tr(locale, "shop"));
