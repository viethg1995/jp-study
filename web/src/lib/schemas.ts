// Schema zod của dữ liệu data/ — ĐỒNG BỘ với pipeline/jp_pipeline/schemas.py.
// Đổi schema → sửa CẢ HAI phía. Gate: `npm run check:schema` so file này với data/_schema/*.schema.json.
// File này chỉ được import "astro/zod" (không import astro:content) để chạy được bằng Node thuần.
import { z } from "astro/zod";

// ---------------------------------------------------------------- Từ vựng (VocabLesson)
export const SCHEMA_VERSION = 5; // v5: pitch (trọng âm); v4: sách N3 (book, id n3-NNN, particle/transitivity/variants/antonyms/related)

// Phải khớp POS_LABELS trong schemas.py
export const POS_CODES = [
  "N", "PN", "Pro", "V1", "V2", "V3", "Ai", "An", "Adv", "Det", "Conj",
  "Int", "QW", "QP", "Pre", "Suf", "Cnt", "Phr", "Conv", "Greet",
] as const;
const posCode = z
  .string()
  .refine((c) => c.split("/").every((p) => (POS_CODES as readonly string[]).includes(p)), "mã từ loại lạ");

const provenance = z
  .enum(["source", "jmdict", "derived", "unihan", "mixed", "ai-draft", "user", "none"])
  .nullable();
const reviewStatus = z.enum(["auto", "ai", "user"]);

export const vocabExample = z.object({
  id: z.string(),
  ruby: z.string(),
  vi: z.string(),
  max_lesson: z.number().int().min(1).max(50),
  source: z.enum(["ai-draft", "tatoeba", "user"]),
  review: reviewStatus,
});

export const vocabSense = z.object({
  text: z.string(),
  context: z.string().nullable(),
});

// Trọng âm (plan/trong-am): [n] = mora cuối còn cao giọng, 0 = không hạ
export const pitchItem = z.object({
  word: z.string().min(1), // động từ: thể từ điển (食べる)
  kana: z.string().min(1),
  accents: z.array(z.number().int().min(0)).min(1), // phổ biến trước
  also: z.array(z.number().int().min(0)).default([]), // kiểu chỉ một nguồn ghi: không hiện, không làm đáp án nhiễu
  source: z.enum(["unidic+kanjium", "unidic", "kanjium", "rule", "user"]),
});
export const pitch = z.object({
  items: z.array(pitchItem).min(1),
  dict_form: pitchItem.nullable().default(null),
  review: reviewStatus,
});

export const vocabEntry = z.object({
  id: z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/),
  legacy_id: z.string(),
  book: z.enum(["minna", "n3"]).default("minna"),
  lesson: z.number().int().min(1).max(50),
  kana: z.string().min(1),
  kanji: z.string().regex(/[㐀-䶿一-鿿豈-﫿々]/u).nullable(), // phải có chữ Hán
  display: z.enum(["kanji", "kana"]),
  han_viet: z.string().nullable(),
  meaning_vi: z.string().min(1),
  senses: z.array(vocabSense),
  pos: z.object({ code: posCode, label: z.string() }),
  kanji_refs: z.array(z.string()),
  same_word: z.array(z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/)), // liên kết cả Minna ↔ N3
  examples: z.array(vocabExample),
  particle: z.string().nullable().default(null),
  transitivity: z.string().nullable().default(null),
  variants: z.array(z.string()).default([]),
  antonyms: z.array(z.string()).default([]),
  related: z.array(z.string()).default([]),
  pitch: pitch.nullable().default(null), // null: chưa có nguồn chắc chắn → web không hiện trọng âm
  provenance: z.object({
    kanji: provenance,
    han_viet: provenance,
    pos: z.enum(["source", "jmdict", "ai-draft", "user"]),
    meaning: z.enum(["source", "ai-draft", "user"]),
  }),
  review: reviewStatus,
});

export const vocabLesson = z.object({
  schema_version: z.literal(SCHEMA_VERSION),
  book: z.enum(["minna", "n3"]).default("minna"),
  lesson: z.number().int().min(1).max(50),
  entries: z.array(vocabEntry),
});

// ---------------------------------------------------------------- Kanji & bộ thủ (KanjiFile / RadicalFile)
export const KANJI_SCHEMA_VERSION = 10; // v10: components[].name_source; v9: radical_parts; v8: n3_lessons; v7: story (mẹo nhớ), components (thành phần KanjiVG)

export const kanjiExample = z.object({
  word: z.string().min(1),
  kana: z.string().min(1),
  reading_type: z.enum(["on", "kun"]).nullable(),
  reading: z.string().nullable(),
  meaning_vi: z.string().nullable(),
  meaning_vi_source: z.enum(["vocab", "ai-draft", "user"]).nullable(),
  meaning_en: z.string().nullable(),
  vocab_id: z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/).nullable(),
  source: z.enum(["vocab", "jmdict"]),
});

export const kanjiLessonRef = z.object({
  lesson: z.number().int().min(1).max(50),
  order: z.number().int().min(1).max(20),
});

export const kanjiEntry = z.object({
  id: z.string().regex(/^k-.$/u),
  char: z.string().length(1),
  han_viet: z.array(z.string()),
  han_viet_source: z.enum(["vocab", "n3book", "ai-draft", "user", "unihan"]).nullable(),
  meaning_vi: z.string().nullable(),
  meaning_vi_source: z.enum(["ai-draft", "user"]).nullable(),
  meanings_en: z.array(z.string()),
  on: z.array(z.string()),
  kun: z.array(z.string()),
  strokes: z.number().int().nullable(),
  grade: z.number().int().nullable(),
  jlpt_old: z.number().int().nullable(),
  radical: z.number().int().min(1).max(214).nullable(),
  radical_parts: z.array(z.number().int().min(1).max(214)).default([]),
  first_lesson: z.number().int().min(1).max(50).nullable(),
  n3_lesson: z.number().int().min(1).max(50).nullable().default(null),
  n4_lesson: z.number().int().min(1).max(50).nullable().default(null),
  n5_lesson: z.number().int().min(1).max(50).nullable().default(null),
  n4_order: z.number().int().min(1).max(20).nullable().default(null),
  n5_order: z.number().int().min(1).max(20).nullable().default(null),
  n3_lessons: z.array(kanjiLessonRef).default([]),
  vocab_refs: z.array(z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/)),
  examples: z.array(kanjiExample).default([]),
  story: z.string().nullable().default(null),
  story_source: z.enum(["ai-draft", "user"]).nullable().default(null),
});

export const radical = z.object({
  number: z.number().int().min(1).max(214),
  char: z.string(),
  variants: z.array(z.string()),
  strokes: z.number().int().min(1).max(17),
  name_vi: z.string(),
  meaning_vi: z.string().nullable(),
});

// Lớp vỏ file — content collection chỉ nạp mảng bên trong, nhưng gate cần so cả vỏ.
export const kanjiFile = z.object({
  schema_version: z.literal(KANJI_SCHEMA_VERSION),
  kanji: z.array(kanjiEntry),
});
export const radicalFile = z.object({
  schema_version: z.literal(KANJI_SCHEMA_VERSION),
  source: z.string(),
  radicals: z.array(radical),
});

// Nét viết KanjiVG (CC BY-SA 3.0) — data/kanji/strokes.json, viewBox 0 0 109 109
export const kanjiStroke = z.object({
  d: z.string().min(1),
  type: z.string().nullable(),
  num: z.array(z.number()).min(2).max(2),
});
export const kanjiComponent = z.object({
  char: z.string().min(1),
  original: z.string().nullable(),
  strokes: z.array(z.number().int()).min(1),
  name_vi: z.string().nullable(),
  meaning_vi: z.string().nullable(),
  name_source: z.enum(["ai-draft", "user"]).nullable().default(null),
});
export const kanjiStrokes = z.object({
  id: z.string().regex(/^k-.$/u),
  char: z.string().length(1),
  strokes: z.array(kanjiStroke).min(1),
  components: z.array(kanjiComponent).default([]),
});
// Hình gợi nhớ (SVG tự vẽ, pipeline đã lọc thẻ) — data/kanji/pictures.json, cùng viewBox với nét KanjiVG
export const kanjiPicture = z.object({
  char: z.string().length(1),
  label_vi: z.string().min(1),
  body: z.string().min(1),
  scene: z.boolean(), // cảnh minh họa câu chuyện, không khớp nét chữ
  source: z.enum(["ai-draft", "user"]),
});
export const pictureFile = z.object({ schema_version: z.literal(2), pictures: z.array(kanjiPicture) });
export const strokeFile = z.object({
  schema_version: z.literal(KANJI_SCHEMA_VERSION),
  source: z.string(),
  license: z.string(),
  kanji: z.array(kanjiStrokes),
});

// Chia thể — data/conjugation.json (gốc thể ます; quy tắc enrichment/conjugation/forms.json)
export const CONJ_SCHEMA_VERSION = 4; // v2: aliases; v3: same_as (từ N3 trùng Minna, Q13); v4: parent (dạng con của thể)
export const conjKind = z.enum(["V1", "V2", "V3", "Ai", "An", "N"]);
export const conjGroup = z.enum(["verb", "adj-i", "adj-na", "noun"]);
export const conjRule = z.object({
  kind: z.enum(["V", "V1", "V2", "V3", "Ai", "An", "N"]),
  text: z.string(),
  examples: z.array(z.string()),
});
export const conjFormDef = z.object({
  id: z.string(),
  group: conjGroup,
  /** Thể cha cùng nhóm (masen → masu): hiện chung trang thể cha, không có trang / mục lộ trình riêng; quiz vẫn hỏi riêng. */
  parent: z.string().nullable().default(null),
  name_vi: z.string(),
  name_ja: z.string(),
  lesson: z.number().int().min(1).max(50).nullable(),
  use_vi: z.string(),
  rules: z.array(conjRule),
});
export const conjGroupDef = z.object({
  id: conjGroup,
  name_vi: z.string(),
  intro_vi: z.array(z.string()),
});
export const conjValue = z.object({
  form: z.string(),
  kana: z.string(),
  ruby: z.string(),
  rule: z.string(),
  irregular: z.boolean(),
});
export const conjEntry = z.object({
  vocab_id: z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/),
  book: z.enum(["minna", "n3"]),
  lesson: z.number().int().min(1).max(50),
  kind: conjKind,
  kana: z.string(),
  ruby: z.string(),
  meaning_vi: z.string(),
  han_viet: z.string().nullable(),
  aliases: z.array(z.string().regex(/^(mn-\d{2}-\d{3}|n3-\d{3})$/)).default([]),
  /** Từ N3 trùng từ Minna: vocab_id hàng Minna — hàng N3 riêng (quiz N3) nhưng không có trang riêng (Q13). */
  same_as: z.string().regex(/^mn-\d{2}-\d{3}$/).nullable().default(null),
  forms: z.array(conjValue),
});
export const conjugationFile = z.object({
  schema_version: z.literal(CONJ_SCHEMA_VERSION),
  groups: z.array(conjGroupDef),
  forms: z.array(conjFormDef),
  entries: z.array(conjEntry),
});

export type ConjKind = z.infer<typeof conjKind>;
export type ConjGroup = z.infer<typeof conjGroup>;
export type ConjFormDef = z.infer<typeof conjFormDef>;
export type ConjGroupDef = z.infer<typeof conjGroupDef>;
export type ConjEntry = z.infer<typeof conjEntry>;
export type ConjValue = z.infer<typeof conjValue>;
export type ConjugationFile = z.infer<typeof conjugationFile>;

export type VocabEntry = z.infer<typeof vocabEntry>;
export type VocabSense = z.infer<typeof vocabSense>;
export type VocabExample = z.infer<typeof vocabExample>;
export type KanjiEntry = z.infer<typeof kanjiEntry>;
export type Radical = z.infer<typeof radical>;
export type KanjiStroke = z.infer<typeof kanjiStroke>;
export type KanjiPicture = z.infer<typeof kanjiPicture>;
export type KanjiStrokes = z.infer<typeof kanjiStrokes>;
export type KanjiExample = z.infer<typeof kanjiExample>;
export type KanjiComponent = z.infer<typeof kanjiComponent>;

// Số đếm & trợ số từ — data/counters.json (bảng cách đọc ghi cứng ở pipeline/enrichment/counters/)
export const COUNTER_SCHEMA_VERSION = 2; // v2: số đếm chia tab, display chuỗi
export const soundGroup = z.enum(["h", "k", "s", "t", "none", "native", "special"]);
export const counterCategory = z.enum([
  "general", "people", "animals", "objects", "place", "time", "date", "frequency", "money", "age", "order",
]);
export const counterReading = z.object({
  n: z.number().int().min(1),
  kana: z.string(),
  alt: z.array(z.string()),
  irregular: z.boolean(),
  note: z.string().nullable(),
});
export const counterQuestion = z.object({
  kana: z.string(),
  alt: z.array(z.string()),
  note: z.string().nullable(),
});
export const counterExample = z.object({
  id: z.string(),
  ruby: z.string(),
  vi: z.string(),
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});
export const numberReading = z.object({
  display: z.string(),
  kanji: z.string(),
  kana: z.string(),
  alt: z.array(z.string()),
  irregular: z.boolean(),
  note: z.string().nullable(),
});
export const numberSection = z.object({
  id: z.string(),
  title_vi: z.string(),
  intro_vi: z.array(z.string()),
  items: z.array(numberReading),
});
export const numberTab = z.object({
  id: z.string(),
  label: z.string(),
  sections: z.array(numberSection),
  examples: z.array(counterExample),
});
export const numberSystem = z.object({
  intro_vi: z.array(z.string()),
  tabs: z.array(numberTab),
});
export const soundRule = z.object({
  group: soundGroup,
  name_vi: z.string(),
  summary_vi: z.string(),
  rule_vi: z.array(z.string()),
  counters: z.array(z.string()),
});
export const counter = z.object({
  id: z.string().regex(/^c-[a-z0-9]+(-[a-z0-9]+)*$/),
  char: z.string(),
  kana: z.string(),
  name_vi: z.string(),
  use_vi: z.string(),
  items_vi: z.array(z.string()),
  category: counterCategory,
  lesson: z.number().int().min(1).max(50).nullable(),
  vocab_refs: z.array(z.string()),
  kanji_refs: z.array(z.string()),
  sound_group: soundGroup,
  sound_note_vi: z.string(),
  readings: z.array(counterReading),
  question: counterQuestion,
  large_vi: z.array(z.string()),
  notes_vi: z.array(z.string()),
  examples: z.array(counterExample).min(10),
});
export const counterFile = z.object({
  schema_version: z.literal(COUNTER_SCHEMA_VERSION),
  numbers: numberSystem,
  sound_rules: z.array(soundRule),
  counters: z.array(counter),
});

export type SoundGroup = z.infer<typeof soundGroup>;
export type CounterReading = z.infer<typeof counterReading>;
export type CounterExample = z.infer<typeof counterExample>;
export type NumberSection = z.infer<typeof numberSection>;
export type NumberTab = z.infer<typeof numberTab>;
export type NumberSystem = z.infer<typeof numberSystem>;
export type SoundRule = z.infer<typeof soundRule>;
export type Counter = z.infer<typeof counter>;
export type CounterFile = z.infer<typeof counterFile>;

// ---------------------------------------------------------------- Luyện dịch (TranslationFile)
export const TRANSLATION_SCHEMA_VERSION = 2; // v2: thêm passages (đoạn văn 2 chiều)

export const translationSentence = z.object({
  prompt: z.string().min(1),
  references: z.array(z.string()).min(1),
  note_vi: z.string().nullable(),
});

export const translationExercise = z.object({
  id: z.string().regex(/^t-\d{2}-\d{2}$/),
  lesson: z.number().int().min(1).max(50),
  title_vi: z.string().min(1),
  prompt_lang: z.enum(["vi", "en"]),
  focus_vi: z.array(z.string()),
  grammar_refs: z.array(z.string()),
  sentences: z.array(translationSentence).min(1).max(12),
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});

export const passageSentence = z.object({
  ja: z.string().min(1), // ruby {漢字|かな}, không có [[…]]
  ja_text: z.string().min(1), // pipeline sinh: ja bỏ ruby
  ja_alt: z.array(z.string()),
  vi: z.string().min(1),
  vi_alt: z.array(z.string()),
  note_vi: z.string().nullable(),
  para: z.number().int().min(1),
});

export const translationPassage = z.object({
  id: z.string().regex(/^p-n[1-5]-\d{3}$/),
  level: z.enum(["n5", "n4", "n3"]),
  title_ja: z.string().min(1),
  title_vi: z.string().min(1),
  genre: z.enum(["letter", "diary", "notice", "essay", "dialogue", "email"]),
  focus_vi: z.array(z.string()),
  sentences: z.array(passageSentence).min(3).max(20),
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});

export const translationFile = z.object({
  schema_version: z.literal(TRANSLATION_SCHEMA_VERSION),
  exercises: z.array(translationExercise),
  passages: z.array(translationPassage),
});

export type TranslationSentence = z.infer<typeof translationSentence>;
export type TranslationExercise = z.infer<typeof translationExercise>;
export type PassageSentence = z.infer<typeof passageSentence>;
export type TranslationPassage = z.infer<typeof translationPassage>;
export type TranslationFile = z.infer<typeof translationFile>;

// ---------------------------------------------------------------- Từ nối (ConnectiveFile) — data/connectives.json
export const CONNECTIVE_SCHEMA_VERSION = 1;
export const connectiveFunction = z.enum([
  "addition", "sequence", "time", "contrast", "concession", "cause", "condition", "choice", "purpose", "topic", "rephrase",
]);
export const connectiveExample = z.object({
  id: z.string(),
  ruby: z.string(),
  vi: z.string(),
  source: z.enum(["vocab", "grammar", "ai-draft", "user"]),
  ref: z.string().nullable(),
  review: reviewStatus,
});
export const connectiveFunctionDef = z.object({
  id: connectiveFunction,
  label_vi: z.string(),
  hint_vi: z.string(),
});
export const connective = z.object({
  id: z.string().regex(/^cn-[a-z0-9]+(-[a-z0-9]+)*$/),
  text: z.string(),
  ruby: z.string(),
  kana: z.string(),
  type: z.enum(["sentence", "clause"]),
  function: connectiveFunction,
  meaning_vi: z.string(),
  connects_vi: z.string().nullable(),
  level: z.enum(["n5", "n4", "n3"]),
  book: z.enum(["minna", "n3"]).nullable(),
  lesson: z.number().int().min(1).max(50).nullable(),
  forms: z.array(z.string()).min(1),
  vocab_refs: z.array(z.string()),
  grammar_refs: z.array(z.string()),
  note_vi: z.string().nullable(),
  substitutes: z.array(z.string()),
  meaning_source: z.enum(["vocab", "grammar", "ai-draft", "user"]),
  review: reviewStatus,
  examples: z.array(connectiveExample).min(3),
});
export const connectiveFile = z.object({
  schema_version: z.literal(CONNECTIVE_SCHEMA_VERSION),
  functions: z.array(connectiveFunctionDef),
  connectives: z.array(connective),
});

export type ConnectiveFunction = z.infer<typeof connectiveFunction>;
export type ConnectiveExample = z.infer<typeof connectiveExample>;
export type ConnectiveFunctionDef = z.infer<typeof connectiveFunctionDef>;
export type Connective = z.infer<typeof connective>;
export type ConnectiveFile = z.infer<typeof connectiveFile>;

// ---------------------------------------------------------------- cặp dễ nhầm trọng âm (plan/trong-am Q5) — khớp PitchPairFile
export const PITCH_PAIR_SCHEMA_VERSION = 1;
export const pitchPair = z.object({
  kana: z.string(),
  particle: z.literal("が").nullable(), // danh từ nghe kèm が
  members: z
    .array(z.object({ vocab_id: z.string(), word: z.string(), kana: z.string(), accent: z.number().int(), meaning_vi: z.string(), audio_id: z.string() }))
    .min(2),
});
export const pitchPairFile = z.object({ schema_version: z.literal(PITCH_PAIR_SCHEMA_VERSION), pairs: z.array(pitchPair) });
export type PitchPair = z.infer<typeof pitchPair>;

// ---------------------------------------------------------------- cặp từ (plan/cap-tu) — khớp WordPairFile (schemas.py)
export const WORD_PAIR_SCHEMA_VERSION = 1;
export const wordPairKind = z.enum(["counterpart", "antonym", "transitivity"]);
export const wordPairEnding = z.enum(["su", "aru-eru", "u-eru", "eru-u", "other"]); // kiểu đuôi cặp tự / tha
export const wordPairGroup = z.enum([
  "pronoun", "family-own", "family-other", "people", "position", "time", "adjective", "action", "noun", "verb-pair",
]);
export const wordForm = z.object({ word: z.string(), kana: z.string(), ruby: z.string() });
export const wordPairMember = wordForm.extend({
  vocab_id: z.string(),
  also: z.array(z.string()), // mục khác cùng từ — thẻ đó cũng link về cặp
  dict_form: wordForm.nullable(),
  gloss_vi: z.string(),
  example: z.object({ ruby: z.string(), vi: z.string() }).nullable(), // câu が / を của cặp tự / tha
});
export const wordPair = z.object({
  id: z.string().regex(/^wp-[a-z0-9]+(-[a-z0-9]+)*$/),
  kind: wordPairKind,
  group: wordPairGroup,
  level: z.enum(["n5", "n4", "n3"]),
  lesson: z.number().int().min(1).max(50),
  a: wordPairMember, // transitivity: tự động từ
  b: wordPairMember, // transitivity: tha động từ
  particle_contrast: z.boolean(), // …が[[a]] / …を[[b]] → quiz hỏi trợ từ được
  ending: wordPairEnding.nullable(), // chỉ cặp tự / tha
  note_vi: z.string().nullable(),
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});
/** Bản dịch nội dung: data/i18n/<lang>/<phần>.json (plan/da-ngon-ngu Q4). */
export const i18nText = z.object({
  key: z.string(),
  text: z.string(),
  source: z.enum(["jmdict", "kanjidic2", "ai-draft", "user"]),
  reviewed: z.boolean(),
  stale: z.boolean(),
});
export const i18nFile = z.object({
  schema_version: z.literal(1),
  lang: z.literal("en"),
  part: z.enum(["vocabulary", "kanji", "conjugation", "counters", "connectives", "word-pairs", "translation", "shop"]),
  items: z.array(i18nText),
});
export type I18nFile = z.infer<typeof i18nFile>;

export const wordPairFile = z.object({
  schema_version: z.literal(WORD_PAIR_SCHEMA_VERSION),
  groups: z.array(z.object({ id: wordPairGroup, kind: wordPairKind, name_vi: z.string() })),
  pairs: z.array(wordPair),
});
export type WordPairKind = z.infer<typeof wordPairKind>;
export type WordPairEnding = z.infer<typeof wordPairEnding>;
export type WordPairMember = z.infer<typeof wordPairMember>;
export type WordPair = z.infer<typeof wordPair>;
export type WordPairFile = z.infer<typeof wordPairFile>;

// ---------------------------------------------------------------- audio TTS (plan/audio-tu-vung) — khớp AudioManifest (schemas.py)
export const AUDIO_SCHEMA_VERSION = 1;
export const audioMode = z.enum(["text", "text-unchecked", "kana", "kana-fallback", "override"]);
export const audioItem = z.object({
  id: z.string(), // id từ vựng mn-LL-NNN / n3-NNN, id câu ví dụ …-eK, câu cặp tự / tha wp-…-a / -b
  file: z.string(), // tương đối trong data/audio/, vd "vocab/mn-01-001.mp3"
  text: z.string(),
  kana: z.string(),
  mode: audioMode,
  hash: z.string(),
  source: z.literal("tts").default("tts"),
  review: reviewStatus,
});
export const audioManifest = z.object({
  schema_version: z.literal(AUDIO_SCHEMA_VERSION),
  engine: z.string(),
  voice: z.string(),
  speaker: z.number().int(),
  speed: z.number(),
  kbps: z.number().int(),
  items: z.array(audioItem),
});
export type AudioItem = z.infer<typeof audioItem>;
export type AudioManifest = z.infer<typeof audioManifest>;

// ---------------------------------------------------------------- game Cửa hàng 数え (plan/cua-hang-dem)
// Khớp ShopFile trong pipeline/jp_pipeline/schemas.py (gate check:schema).
export const SHOP_SCHEMA_VERSION = 1;
export const SHOP_MODELS = [
  "apple", "mandarin", "egg", "cake", "eraser", "box", "ball",
  "pencil", "pen", "umbrella", "bottle", "necktie", "trousers",
  "stamp", "ticket", "photo", "postcard", "shirt", "handkerchief",
  "car", "bicycle", "tv", "laptop", "fridge",
  "coffee", "tea", "juice",
  "book", "dictionary", "magazine", "notebook",
  "dog", "cat", "fish",
  "jacket", "sweater", "suit",
  "shoes", "socks",
] as const;
export const shopModel = z.enum(SHOP_MODELS);
export const shopMode = z.enum(["sell", "stock", "pay"]);
export const shopItem = z.object({
  id: z.string().regex(/^si-[a-z0-9]+(-[a-z0-9]+)*$/),
  vocab: z.string(),
  kana: z.string(),
  kanji: z.string().nullable(),
  display: z.enum(["kanji", "kana"]),
  meaning_vi: z.string(),
  vocab_lesson: z.number().int().min(1).max(50),
  counter: z.string(),
  also: z.array(z.string()),
  model: shopModel,
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});
export const shopTemplate = z.object({
  id: z.string(),
  mode: shopMode,
  ja: z.string(),
  vi: z.string(),
  source: z.enum(["ai-draft", "user"]),
  review: reviewStatus,
});
export const shopFile = z.object({
  schema_version: z.literal(SHOP_SCHEMA_VERSION),
  items: z.array(shopItem),
  templates: z.array(shopTemplate),
});
export type ShopModel = z.infer<typeof shopModel>;
export type ShopItem = z.infer<typeof shopItem>;
export type ShopTemplate = z.infer<typeof shopTemplate>;
export type ShopFile = z.infer<typeof shopFile>;
