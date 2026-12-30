// Thay chữ tiếng Việt trong dữ liệu bằng bản dịch (data/i18n/<lang>/, plan/da-ngon-ngu Q4–Q6). Hàm thuần: nhận bản ghi gốc
// + bảng dịch {khóa: chữ}, trả bản ghi CÙNG KIỂU — trường `meaning_vi`, `name_vi`… chứa chữ của ngôn ngữ trang, nên component
// và hàm sinh câu hỏi dùng chung. Khóa phải khớp pipeline/jp_pipeline/transform/i18n.py.
// Thiếu bản dịch (D5): mục học (từ, câu ví dụ, cặp từ…) → bỏ; chữ khung (tên thể, quy tắc…) → throw, build dừng.
// D4: Hán-Việt và mẹo nhớ chỉ có ở bản tiếng Việt → null / rỗng.
import type {
  ConjEntry, ConjFormDef, ConjGroupDef, Connective, ConnectiveFunctionDef, Counter, CounterExample, I18nFile, KanjiComponent, KanjiEntry,
  KanjiPicture, KanjiStrokes, NumberSystem, PitchPair, Radical, ShopItem, ShopTemplate, SoundRule, TranslationExercise, TranslationPassage,
  VocabEntry, VocabSense, WordPair, WordPairFile, WordPairMember,
} from "../lib/schemas";

export type Tr = ReadonlyMap<string, string>;
export type Part = I18nFile["part"];

export const trMap = (file: Pick<I18nFile, "items">): Tr => new Map(file.items.map((x) => [x.key, x.text]));

/** Chữ có dấu tiếng Việt (không gồm é, à, ê của từ mượn như café, fiancée, tête-à-tête). */
export const VIETNAMESE = /[ăđơưảãạẻẽẹỉĩịỏõọủũụỳỷỹỵ\u1ea0-\u1ef9]/iu;

function need(tr: Tr, key: string): string {
  const s = tr.get(key);
  if (s === undefined) throw new Error(`Thiếu bản dịch: ${key}`);
  return s;
}
const list = (tr: Tr, prefix: string, xs: readonly string[]): string[] => xs.map((_, i) => need(tr, `${prefix}/${i}`));
const orNull = (tr: Tr, key: string, original: string | null): string | null => (original === null ? null : need(tr, key));
/** Câu ví dụ có bản dịch; thiếu → bỏ câu. */
const examples = <T extends { id: string; vi: string }>(tr: Tr, xs: readonly T[]): T[] =>
  xs.flatMap((x) => (tr.has(x.id) ? [{ ...x, vi: tr.get(x.id)! }] : []));
/** Mục chỉ có ngữ cảnh ở cuối: "to smoke [a cigarette]" → { text, context }. */
export function sensesOf(text: string): VocabSense[] {
  return text.split(/\s+\/\s+/).map((s) => {
    const m = /^(.+?)\s*\[([^[\]]+)\]$/.exec(s);
    return m ? { text: m[1]!, context: m[2]! } : { text: s, context: null };
  });
}

const notVietnamese = (s: string): boolean => !VIETNAMESE.test(s);

export function vocabEntry(e: VocabEntry, tr: Tr): VocabEntry | null {
  const text = tr.get(e.id);
  if (text === undefined) return null;
  return {
    ...e,
    meaning_vi: text,
    senses: sensesOf(text),
    han_viet: null,
    pos: { ...e.pos, label: e.pos.code.split("/").map((c) => need(tr, `pos/${c}`)).join(" / ") },
    examples: examples(tr, e.examples),
    // ghi chú sách N3 lẫn chữ Việt, không có khóa dịch riêng → chỉ giữ mục toàn chữ Nhật
    related: e.related.filter(notVietnamese),
    antonyms: e.antonyms.filter(notVietnamese),
  };
}

export function kanjiEntry(k: KanjiEntry, tr: Tr): KanjiEntry {
  return {
    ...k,
    meaning_vi: tr.get(k.id) ?? null,
    meanings_en: [], // bản dịch đã rút từ đây, hiện nữa là lặp
    han_viet: [],
    story: null,
    examples: k.examples.map((x) => ({ ...x, meaning_vi: tr.get(`word/${x.word}/${x.kana}`) ?? null })),
  };
}

/** Bộ thủ: tiếng Anh không có tên riêng kiểu "Thủy" → dùng nghĩa làm tên. */
export const radical = (r: Radical, tr: Tr): Radical => ({ ...r, name_vi: need(tr, `radical/${r.number}`), meaning_vi: null });

const component = (c: KanjiComponent, tr: Tr): KanjiComponent => ({ ...c, name_vi: null, meaning_vi: tr.get(`part/${c.original ?? c.char}`) ?? null });
export const kanjiStrokes = (s: KanjiStrokes, tr: Tr): KanjiStrokes => ({ ...s, components: s.components.map((c) => component(c, tr)) });
export const kanjiPicture = (p: KanjiPicture, tr: Tr): KanjiPicture => ({ ...p, label_vi: need(tr, `picture/${p.char}`) });

export const conjGroup = <T extends ConjGroupDef>(g: T, tr: Tr): T => ({
  ...g,
  name_vi: need(tr, `group/${g.id}/name`),
  intro_vi: list(tr, `group/${g.id}/intro`, g.intro_vi),
});
export function conjForm<T extends ConjFormDef>(f: T, tr: Tr): T {
  const base = `form/${f.group}/${f.id}`;
  return {
    ...f,
    name_vi: need(tr, `${base}/name`),
    use_vi: need(tr, `${base}/use`),
    rules: f.rules.map((r, i) => ({ ...r, text: need(tr, `${base}/rule/${i}`) })),
  };
}
/** Quy tắc toàn chữ Nhật (き → か + ない) dùng chung mọi ngôn ngữ nên không có khóa dịch. */
export function conjEntry<T extends ConjEntry>(e: T, tr: Tr, vocab: Tr): T | null {
  const meaning = vocab.get(e.vocab_id);
  if (meaning === undefined) return null;
  return {
    ...e,
    meaning_vi: meaning,
    han_viet: null,
    forms: e.forms.map((v) => ({ ...v, rule: tr.get(`rule/${v.rule}`) ?? v.rule })),
  };
}

export function counter<T extends Counter>(c: T, tr: Tr): T {
  return {
    ...c,
    name_vi: need(tr, `${c.id}/name`),
    use_vi: need(tr, `${c.id}/use`),
    sound_note_vi: need(tr, `${c.id}/sound`),
    items_vi: list(tr, `${c.id}/item`, c.items_vi),
    large_vi: list(tr, `${c.id}/large`, c.large_vi),
    notes_vi: list(tr, `${c.id}/note`, c.notes_vi),
    question: { ...c.question, note: orNull(tr, `${c.id}/question`, c.question.note) },
    readings: c.readings.map((r) => ({ ...r, note: orNull(tr, `${c.id}/reading/${r.n}`, r.note) })),
    examples: examples(tr, c.examples),
  };
}
export const soundRule = <T extends SoundRule>(s: T, tr: Tr): T => ({
  ...s,
  name_vi: need(tr, `sound/${s.group}/name`),
  summary_vi: need(tr, `sound/${s.group}/summary`),
  rule_vi: list(tr, `sound/${s.group}/rule`, s.rule_vi),
});
export const numberSystem = (n: NumberSystem, tr: Tr): NumberSystem => ({
  ...n,
  intro_vi: list(tr, "num/intro", n.intro_vi),
  tabs: n.tabs.map((t) => ({
    ...t,
    label: need(tr, `num/${t.id}/label`),
    examples: examples<CounterExample>(tr, t.examples),
    sections: t.sections.map((s) => {
      const base = `num/${t.id}/${s.id}`;
      return {
        ...s,
        title_vi: need(tr, `${base}/title`),
        intro_vi: list(tr, `${base}/intro`, s.intro_vi),
        items: s.items.map((x) => ({ ...x, note: orNull(tr, `${base}/item/${x.display}`, x.note) })),
      };
    }),
  })),
});

export const connectiveFunction = <T extends ConnectiveFunctionDef>(f: T, tr: Tr): T => ({
  ...f,
  label_vi: need(tr, `fn/${f.id}/label`),
  hint_vi: need(tr, `fn/${f.id}/hint`),
});
export function connective<T extends Connective>(c: T, tr: Tr): T | null {
  const meaning = tr.get(`${c.id}/meaning`);
  if (meaning === undefined) return null;
  return {
    ...c,
    meaning_vi: meaning,
    connects_vi: tr.get(`${c.id}/connects`) ?? c.connects_vi, // khung câu toàn chữ Nhật dùng chung
    note_vi: tr.get(`${c.id}/note`) ?? null,
    examples: examples(tr, c.examples),
  };
}

function pairMember(p: WordPair, side: "a" | "b", tr: Tr): WordPairMember | null {
  const m = p[side];
  const gloss = tr.get(`${p.id}/${side}`);
  if (gloss === undefined) return null;
  const line = tr.get(`${p.id}-${side}`);
  return { ...m, gloss_vi: gloss, example: m.example && line !== undefined ? { ...m.example, vi: line } : null };
}
export function wordPairs(file: WordPairFile, tr: Tr): WordPairFile {
  return {
    ...file,
    groups: file.groups.map((g) => ({ ...g, name_vi: need(tr, `group/${g.id}`) })),
    pairs: file.pairs.flatMap((p) => {
      const a = pairMember(p, "a", tr), b = pairMember(p, "b", tr);
      return a && b ? [{ ...p, a, b, note_vi: tr.get(`${p.id}/note`) ?? null }] : [];
    }),
  };
}
/** Cặp dễ nhầm trọng âm: nghĩa theo từ vựng; còn dưới 2 từ có bản dịch → bỏ cặp. */
export function pitchPairs(pairs: readonly PitchPair[], vocab: Tr): PitchPair[] {
  return pairs.flatMap((p) => {
    const members = p.members.flatMap((m) => (vocab.has(m.vocab_id) ? [{ ...m, meaning_vi: vocab.get(m.vocab_id)! }] : []));
    return members.length >= 2 ? [{ ...p, members }] : [];
  });
}

/** Bài dịch câu đơn / đoạn văn: thiếu một câu thì bài không làm được → bỏ cả bài. */
export function exercise(x: TranslationExercise, tr: Tr): TranslationExercise | null {
  const title = tr.get(`${x.id}/title`);
  const vi = x.prompt_lang === "vi";
  if (title === undefined || (vi && x.sentences.some((_, i) => !tr.has(`${x.id}/prompt/${i}`)))) return null;
  return {
    ...x,
    title_vi: title,
    prompt_lang: "en",
    focus_vi: list(tr, `${x.id}/focus`, x.focus_vi),
    sentences: x.sentences.map((s, i) => ({
      ...s,
      prompt: vi ? tr.get(`${x.id}/prompt/${i}`)! : s.prompt,
      note_vi: s.note_vi === null ? null : (tr.get(`${x.id}/note/${i}`) ?? null),
    })),
  };
}
export function passage(p: TranslationPassage, tr: Tr): TranslationPassage | null {
  const title = tr.get(`${p.id}/title`);
  if (title === undefined || p.sentences.some((_, i) => !tr.has(`${p.id}/s/${i}`))) return null;
  return {
    ...p,
    title_vi: title,
    focus_vi: list(tr, `${p.id}/focus`, p.focus_vi),
    sentences: p.sentences.map((s, i) => ({
      ...s,
      vi: tr.get(`${p.id}/s/${i}`)!,
      vi_alt: [], // bản dịch thay thế chỉ có tiếng Việt
      note_vi: s.note_vi === null ? null : (tr.get(`${p.id}/note/${i}`) ?? null),
    })),
  };
}

export function shopItem<T extends ShopItem>(x: T, vocab: Tr): T | null {
  const meaning = vocab.get(x.vocab);
  return meaning === undefined ? null : { ...x, meaning_vi: meaning };
}
/** Tên món khi đếm: "si-hon/count" → "book ; books" → ["book", "books"]. */
export const shopCounts = (tr: Tr): Map<string, readonly [string, string]> =>
  new Map(
    [...tr].flatMap(([k, text]) => {
      const id = /^(.+)\/count$/.exec(k)?.[1];
      if (id === undefined) return [];
      const [one, many] = text.split(" ; ");
      if (!one || !many) throw new Error(`${k}: cần "số ít ; số nhiều"`);
      return [[id, [one, many]] as const];
    }),
  );
export const shopTemplate = <T extends ShopTemplate>(t: T, tr: Tr): T => ({ ...t, vi: need(tr, t.id) });
