// Quiz cặp từ (plan/cap-tu Q5): data/word-pairs.json → câu hỏi kiểu chung. Hàm thuần, chạy lúc build
// (pages/vocabulary/cap-tu/quiz.json.ts); trang /vocabulary/cap-tu/quiz/ và /luyen-tap/ (lib/quiz/mix.ts) tải cùng một file.
//   v-anto       {大|おお}きい → 小さい      hỏi cả hai chiều (:a, :b); nhiễu: từ cùng nhóm, cùng từ loại, bài gần
//   v-mate       ご主人 → 奥さん            nhiễu luôn có bản "của mình" 妻 nếu có
//   v-trans      ドア＿＿＿閉まります。 → が   2 lựa chọn; chỉ cặp phân biệt được bằng が / を (particle_contrast)
//   v-trans-verb ドアを＿＿＿。 + câu dịch    nhiễu luôn có vế kia cùng thể (閉まります), còn lại là động từ khác cùng thể
import type { Dict } from "../../i18n/vi";
import type { WordPair, WordPairFile, WordPairMember } from "../schemas";
import { normalize } from "./core";
import type { QuizItem } from "./types";
import { type DeckIssue, finalizeDeck, rubyForms } from "./validate";
import { type DeckText, meaningKeys } from "./vocab";

/** Chữ trên URL → kind. */
export const WORD_PAIR_KINDS = { "trai-nghia": "v-anto", "di-cap": "v-mate", "tro-tu": "v-trans", "dong-tu": "v-trans-verb" } as const;
export type WordPairKindSlug = keyof typeof WORD_PAIR_KINDS;

const POOL_SIZE = 6; // = NEAR ở core.ts
const BLANK = "＿＿＿";

/**
 * Từ gần nghĩa: cũng có thể là đáp án đúng (最後 cho câu 最初 → 終わり, 流れました cho câu "Nước chảy ra") nên không làm
 * nhiễu của nhau. Ghi thể từ điển. Từ có chung một ý trong gloss_vi, cùng cách đọc, hoặc nối nhau qua cặp khác đã tự loại.
 */
export const SAME_SENSE: readonly (readonly string[])[] = [
  ["わたし", "僕"], ["あなた", "君"],
  ["始め", "最初"], ["終わり", "最後"], ["午前", "朝"], ["午後", "晩"],
  ["前", "表"], ["うしろ", "裏"],
  ["難しい", "複雑"], ["易しい", "簡単", "軽い"],
  ["上手", "得意", "好き", "満足"], ["下手", "苦手", "嫌い", "不満"],
  ["いい", "気分がいい", "気持ちがいい", "うれしい", "おいしい"], ["悪い", "気分が悪い", "気持ちが悪い", "悲しい", "まずい"],
  ["暑い", "熱い", "暖かい"], ["寒い", "冷たい", "涼しい"],
  ["にぎやか", "派手"], ["静か", "地味"], ["明るい", "白い"], ["暗い", "黒い"],
  ["小さい", "狭い", "細い", "短い", "低い"], ["大きい", "広い", "太い", "長い", "高い", "厚い"],
  ["強い", "濃い", "硬い", "厳しい"], ["弱い", "薄い", "軟らかい", "優しい"],
  ["増える", "上がる", "上げる"], ["減る", "下がる", "下げる"],
  ["会う", "結婚する"], ["別れる", "離婚する"],
  ["行く", "出発する", "出る"], ["来る", "到着する", "入る"],
  ["安心する", "休む", "寝る"], ["捨てる", "脱ぐ", "出す"],
  // tự / tha động từ: câu ngắn nên một vật đi được với nhiều động từ
  ["出る", "流れる", "こぼれる"], ["出す", "流す", "こぼす"],
  ["外れる", "取れる", "落ちる", "切れる", "離れる"], ["外す", "取る", "落とす", "切る", "離す"],
  ["焼ける", "煮える", "炊ける"], ["焼く", "煮る", "炊く"],
  ["壊れる", "割れる", "破れる", "折れる", "切れる"], ["壊す", "割る", "破る", "折る", "切る"],
  ["入る", "詰まる", "埋まる", "付く"], ["入れる", "つめる", "埋める", "付ける"],
  ["立つ", "並ぶ", "重なる"], ["立てる", "並べる", "重ねる"],
  ["返る", "戻る", "届く"], ["返す", "戻す", "届ける", "渡す", "出す"],
  ["動く", "移る", "寄る", "近づく", "向く"], ["動かす", "移す", "寄せる", "近づける", "向ける"],
  ["伸びる", "生える", "育つ"], ["伸ばす", "生やす", "育てる"],
  ["続く", "延びる"], ["続ける", "延ばす"], ["集まる", "溜まる", "残る"], ["集める", "溜める", "残す"],
  ["合う", "直る"], ["合わせる", "直す"], ["なくなる", "隠れる"], ["なくなる", "取れる"], ["なくす", "隠す", "落とす"],
  ["決まる", "変わる", "済む"], ["決める", "変える", "済ませる"],
  ["見つかる", "捕まる"], ["見つける", "捕まえる"], ["助かる", "治る"], ["助ける", "治す"],
  ["消える", "止まる"], ["消す", "止める"], ["つながる", "届く"], ["冷える", "冷める"], ["冷やす", "冷ます"],
];

type Side = "a" | "b";
const dictWord = (m: WordPairMember): string => m.dict_form?.word ?? m.word;
const dictKana = (m: WordPairMember): string => m.dict_form?.kana ?? m.kana;
const shown = (ruby: string): string => normalize(rubyForms(ruby).text);
const overlaps = (a: string, b: string, lang: DeckText["lang"]): number => {
  const kb = meaningKeys(b, lang);
  return [...meaningKeys(a, lang)].filter((k) => kb.has(k)).length;
};
/** "vợ (mình)" / "vợ (người khác)" → bản của mình / của người khác; null = không phân biệt. */
const register = (gloss: string, text: DeckText): string | null => text.registers.find((r) => gloss.includes(`(${r})`)) ?? null;

const senseOf = new Map<string, Set<number>>();
SAME_SENSE.forEach((g, i) => g.forEach((w) => (senseOf.get(w) ?? senseOf.set(w, new Set()).get(w)!).add(i)));

/** Hai từ có thể thay nhau làm đáp án → không dùng từ này làm nhiễu khi từ kia là đáp án. */
export function tooClose(a: WordPairMember, b: WordPairMember, lang: DeckText["lang"]): boolean {
  if (dictWord(a) === dictWord(b) || dictKana(a) === dictKana(b) || overlaps(a.gloss_vi, b.gloss_vi, lang) > 0) return true;
  const sa = senseOf.get(dictWord(a)), sb = senseOf.get(dictWord(b));
  return !!sa && !!sb && [...sa].some((i) => sb.has(i));
}

/** Các từ nối với nhau qua cặp cùng loại (兄 – 姉 – 妹 – 弟; 濃い – 薄い – 厚い): từ → số nhóm liên thông. */
function components(pairs: readonly WordPair[]): (m: WordPairMember) => string {
  const parent = new Map<string, string>();
  const root = (w: string): string => {
    let r = w;
    while (parent.has(r) && parent.get(r) !== r) r = parent.get(r)!;
    return r;
  };
  for (const p of pairs) {
    const [x, y] = [root(dictWord(p.a)), root(dictWord(p.b))];
    parent.set(x, x);
    parent.set(y, x);
  }
  return (m) => root(dictWord(m));
}

/** Vị trí bài trên cả lộ trình N5 → N4 → N3, để chọn nhiễu ở bài gần. */
const at = (p: WordPair): number => p.lesson + (p.level === "n3" ? 50 : 0);
const describeMember = (m: WordPairMember): string => `${m.word}${m.word === m.kana ? "" : `（${m.kana}）`} — ${m.gloss_vi}`;

function baseItem(kind: string, p: WordPair, side: Side, text: DeckText): Pick<QuizItem, "id" | "kind" | "promptLang" | "info" | "href" | "tags"> {
  return {
    id: `${kind}:${p.id}:${side}`,
    kind,
    promptLang: "ja",
    info: text.lesson(p.level === "n3", String(p.lesson)),
    href: `vocabulary/cap-tu/#${p.id}`,
    tags: { level: p.level, lesson: p.lesson },
  };
}

/** Chọn nhiễu theo điểm (thấp trước), bỏ trùng chữ. `first` = nhiễu bắt buộc, đứng đầu. */
function rank(cands: readonly { ruby: string; score: number }[], answer: string, first: string | null): string[] {
  const seen = new Set([shown(answer)]);
  const out: string[] = [];
  for (const ruby of [...(first ? [first] : []), ...[...cands].sort((x, y) => x.score - y.score).map((c) => c.ruby)]) {
    if (seen.has(shown(ruby))) continue;
    seen.add(shown(ruby));
    out.push(ruby);
    if (out.length === POOL_SIZE) break;
  }
  return out;
}

interface Cand {
  m: WordPairMember;
  p: WordPair;
}
const members = (pairs: readonly WordPair[]): Cand[] => pairs.flatMap((p) => [{ m: p.a, p }, { m: p.b, p }]);

/** Trái nghĩa / đi cặp: cho một từ, chọn từ ở vế kia. */
function matchItems(file: Pick<WordPairFile, "pairs">, kind: "antonym" | "counterpart", posOf: ReadonlyMap<string, string>, text: DeckText): QuizItem[] {
  const pairs = file.pairs.filter((p) => p.kind === kind);
  const all = members(file.pairs);
  const mine = members(pairs);
  const comp = components(pairs);
  const verbs = components(file.pairs.filter((p) => p.kind === "transitivity"));
  const pos = (m: WordPairMember): string => (posOf.get(m.vocab_id) ?? "").replace(/^V[123]$/, "V");
  const mate = kind === "counterpart";

  return pairs.flatMap((p) =>
    (["a", "b"] as const).map((side): QuizItem => {
      const asked = p[side], right = p[side === "a" ? "b" : "a"];
      // Từ này còn ở cặp khác cùng loại: cùng nghĩa (兄 → 姉 / 弟) → cũng đúng; khác nghĩa (高い: 安い / 低い) → gợi ý nghĩa
      const twins = pairs.filter((x) => x !== p).flatMap((x) => [
        ...(dictWord(x.a) === dictWord(asked) ? [{ me: x.a, other: x.b }] : []),
        ...(dictWord(x.b) === dictWord(asked) ? [{ me: x.b, other: x.a }] : []),
      ]);
      const otherSense =
        twins.some((t) => t.me.gloss_vi !== asked.gloss_vi) ||
        all.some((c) => dictWord(c.m) === dictWord(asked) && overlaps(c.m.gloss_vi, asked.gloss_vi, text.lang) === 0);
      const accepted = [...new Set(twins.filter((t) => t.me.gloss_vi === asked.gloss_vi && t.other.word !== right.word).map((t) => t.other.ruby))];

      const reg = register(right.gloss_vi, text);
      const cross = mate && reg
        ? mine
            .filter((c) => (register(c.m.gloss_vi, text) ?? reg) !== reg && overlaps(c.m.gloss_vi, right.gloss_vi, text.lang) > 0)
            .sort((x, y) => overlaps(y.m.gloss_vi, right.gloss_vi, text.lang) - overlaps(x.m.gloss_vi, right.gloss_vi, text.lang))[0]?.m.ruby ?? null
        : null;
      const cands = mine
        .filter((c) => comp(c.m) !== comp(asked) && !tooClose(c.m, right, text.lang) && !tooClose(c.m, asked, text.lang) && verbs(c.m) !== verbs(right))
        .map((c) => ({
          ruby: c.m.ruby,
          score: (c.p.group === p.group ? 0 : 1e6) + (pos(c.m) === pos(right) ? 0 : 1e4) + Math.abs(at(c.p) - at(p)),
        }));
      return {
        ...baseItem(mate ? "v-mate" : "v-anto", p, side, text),
        prompt: asked.ruby,
        question: mate ? text.ask.counterpart : text.ask.antonym,
        hint: otherSense || (mate && register(asked.gloss_vi, text)) ? text.meaning(asked.gloss_vi) : null,
        answer: right.ruby,
        accepted,
        pool: rank(cands, right.ruby, cross),
        ...(cross ? { pin: cross } : {}),
        explain: [describeMember(asked), describeMember(right), ...(p.note_vi ? [p.note_vi] : [])].join("\n"),
      };
    }),
  );
}

const VERB = /\[\[(.+)\]\]/u;
type Form = "masu" | "mashita" | "te";

/** Động từ của vế ở thể cần dùng, giữ cách viết trên trang: {濡|ぬ}れます + ぬれて → {濡|ぬ}れて. */
export function inflect(m: WordPairMember, form: Form, teOf: ReadonlyMap<string, string>): string {
  if (form === "masu") return m.ruby;
  if (form === "mashita") return m.ruby.replace(/ます$/, "ました");
  const te = [m.vocab_id, ...m.also].map((id) => teOf.get(id)).find((t) => t !== undefined);
  if (!te) throw new Error(`cặp từ: ${m.vocab_id} (${m.word}) không có thể て trong bảng chia`);
  const head = m.ruby.slice(0, m.ruby.lastIndexOf("}") + 1);
  return head + te.slice(rubyForms(head).reading.length);
}

const formOf = (ruby: string): Form => (ruby.endsWith("ます") ? "masu" : ruby.endsWith("ました") ? "mashita" : "te");

/** Tự / tha động từ: điền が / を, và điền động từ theo trợ từ + câu dịch. */
function transItems(file: Pick<WordPairFile, "pairs">, teOf: ReadonlyMap<string, string>, text: DeckText): QuizItem[] {
  const pairs = file.pairs.filter((p) => p.kind === "transitivity");
  const comp = components(pairs);
  return pairs.flatMap((p) => {
    const role = (s: Side): string =>
      `${describeMember(p[s])} · ${text.verbRole(s === "a", p.particle_contrast ? (s === "a" ? "が" : "を") : null)}`;
    return (["a", "b"] as const).flatMap((side): QuizItem[] => {
      const me = p[side], ex = me.example;
      if (!ex) throw new Error(`cặp từ: ${p.id} vế ${side} thiếu câu が / を`);
      const answer = VERB.exec(ex.ruby)![1]!;
      const form = formOf(answer);
      const partner = inflect(p[side === "a" ? "b" : "a"], form, teOf);
      const cands = pairs
        .filter((x) => comp(x[side]) !== comp(me) && !tooClose(x[side], me, text.lang))
        .map((x) => ({ ruby: inflect(x[side], form, teOf), score: Math.abs(at(x) - at(p)) }));
      const verb: QuizItem = {
        ...baseItem("v-trans-verb", p, side, text),
        prompt: ex.ruby.replace(VERB, BLANK),
        question: text.ask.verb,
        hint: ex.vi,
        answer,
        accepted: [],
        pool: rank(cands, answer, partner),
        pin: partner,
        explain: [role("a"), role("b"), ...(p.note_vi ? [p.note_vi] : [])].join("\n"),
      };
      if (!p.particle_contrast) return [verb];
      const particle = side === "a" ? "が" : "を";
      const prompt = ex.ruby.replace(`${particle}[[`, `${BLANK}[[`);
      if (prompt === ex.ruby) throw new Error(`cặp từ: ${p.id} vế ${side}: động từ không đứng ngay sau ${particle}`);
      return [
        verb,
        {
          ...baseItem("v-trans", p, side, text),
          prompt,
          question: text.ask.particle,
          hint: null,
          answer: particle,
          accepted: [],
          pool: [side === "a" ? "を" : "が"],
          explain: [ex.vi, role("a"), role("b")].join("\n"),
        },
      ];
    });
  });
}

/** `posOf`: vocab_id → mã từ loại; `teOf`: vocab_id → kana thể て (data/conjugation.json). */
export function buildWordPairDeck(
  file: Pick<WordPairFile, "pairs">,
  posOf: ReadonlyMap<string, string>,
  teOf: ReadonlyMap<string, string>,
  { quiz: { deck: text } }: Dict,
): { items: QuizItem[]; dropped: DeckIssue[] } {
  return finalizeDeck([...matchItems(file, "antonym", posOf, text), ...matchItems(file, "counterpart", posOf, text), ...transItems(file, teOf, text)]);
}
