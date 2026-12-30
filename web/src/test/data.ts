// Đọc data/*.json cho test — cùng schema zod với content collection (content.config.ts),
// nhưng không đi qua astro:content nên chạy được bằng `node --test`.
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { trMap, type Part, type Tr } from "../i18n/content.ts";
import { type KanjiSource, kanjiSource } from "../lib/quiz/kanji.ts";
import { type ConjugationFile, conjugationFile, type ConnectiveFile, connectiveFile, type Counter, counterFile, type NumberSystem, kanjiFile, radicalFile, strokeFile, type TranslationFile, translationFile, type VocabEntry, vocabLesson } from "../lib/schemas.ts";

import { i18nFile, type PitchPair, pitchPairFile, type ShopFile, shopFile, type WordPairFile, wordPairFile } from "../lib/schemas.ts";

const DATA = fileURLToPath(new URL("../../../data/", import.meta.url));

function readJson(rel: string): unknown {
  return JSON.parse(readFileSync(DATA + rel, "utf-8"));
}

/** Trợ số từ theo thứ tự trong file — giống collection `counterItems` (thêm `order`). */
export function loadCounters(): (Counter & { order: number })[] {
  return counterFile.parse(readJson("counters.json")).counters.map((c, order) => ({ ...c, order }));
}

/** Số đếm (data/counters.json → numbers) — như collection `numbers` (trang /dem-so/so-dem/, quiz n-num Q7). */
export function loadNumbers(): NumberSystem {
  return counterFile.parse(readJson("counters.json")).numbers;
}

/** Nhóm từ cùng kana khác trọng âm (plan/trong-am Q5). */
export function loadPitchPairs(): PitchPair[] {
  return pitchPairFile.parse(readJson("pitch-pairs.json")).pairs;
}

/** Cặp từ (data/word-pairs.json, plan/cap-tu). */
export function loadWordPairs(): WordPairFile {
  return wordPairFile.parse(readJson("word-pairs.json"));
}

/** Toàn bộ từ vựng Minna (data/vocabulary/lesson-*.json) + N3 (data/vocabulary/n3/), như collection vocabulary + vocabularyN3. */
export function loadVocab(): VocabEntry[] {
  const out: VocabEntry[] = [];
  for (const dir of ["vocabulary/", "vocabulary/n3/"]) {
    const files = readdirSync(DATA + dir).filter((f) => /^lesson-\d+\.json$/.test(f)).sort();
    for (const f of files) out.push(...vocabLesson.parse(readJson(dir + f)).entries);
  }
  return out;
}

/** Dữ liệu cho quiz Kanji/bộ thủ: kanji.json + radicals.json + thành phần (strokes.json) + bài từ vựng N3. */
export function loadKanjiSource(): KanjiSource {
  const kanji = kanjiFile.parse(readJson("kanji/kanji.json")).kanji;
  const radicals = radicalFile.parse(readJson("kanji/radicals.json")).radicals;
  const strokes = strokeFile.parse(readJson("kanji/strokes.json")).kanji;
  return kanjiSource(kanji, radicals, strokes, loadVocab().filter((e) => e.book === "n3"));
}

/** data/conjugation.json (nhóm, thể, bảng chia từng từ). */
export function loadConjugation(): ConjugationFile {
  return conjugationFile.parse(readJson("conjugation.json"));
}

/** kanji.json + radicals.json (trang bộ thủ). */
export function loadKanjiAndRadicals() {
  return {
    kanji: kanjiFile.parse(readJson("kanji/kanji.json")).kanji,
    radicals: radicalFile.parse(readJson("kanji/radicals.json")).radicals,
  };
}

/** Luyện dịch (data/translation.json): câu đơn + đoạn văn — như collection translation + translationPassages. */
export function loadTranslation(): TranslationFile {
  return translationFile.parse(readJson("translation.json"));
}

/** Từ nối (data/connectives.json) — như collection `connectiveFunctions` + `connectives` (trang /tu-noi/). */
export function loadConnectives(): ConnectiveFile {
  return connectiveFile.parse(readJson("connectives.json"));
}

/** Nét viết KanjiVG (data/kanji/strokes.json) — như collection `strokes`. */
export function loadStrokes(): ReturnType<typeof strokeFile.parse>["kanji"] {
  return strokeFile.parse(readJson("kanji/strokes.json")).kanji;
}

/** Game Cửa hàng 数え (data/game/shop.json) — trang /dem-so/cua-hang/. */
export function loadShop(): ShopFile {
  return shopFile.parse(readJson("game/shop.json"));
}

/** Bảng dịch tiếng Anh data/i18n/en/<phần>.json. */
export const loadTr = (part: Part): Tr => trMap(i18nFile.parse(readJson(`i18n/en/${part}.json`)));
/** Dữ liệu thô (đã qua zod) cho test lớp dịch. */
export const loadRawKanji = () => ({
  kanji: kanjiFile.parse(readJson("kanji/kanji.json")).kanji,
  radicals: radicalFile.parse(readJson("kanji/radicals.json")).radicals,
  strokes: strokeFile.parse(readJson("kanji/strokes.json")).kanji,
});
export const loadSoundRules = () => counterFile.parse(readJson("counters.json")).sound_rules;
