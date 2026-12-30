// Chọn 15 câu của một màn và 3 nhánh của một câu (plan/be-ghi-duong-ray Q2). Hàm thuần, ngẫu nhiên qua `rng`.
// Câu sinh bằng conjItems của quiz chia thể: đáp án luôn từ data/, ID câu giữ nguyên.
import { CONJ_KINDS, type ConjTable, badForms, conjItems, shownText, VERB_KINDS, type VerbKind } from "../../quiz/conjugation.ts";
import { type Rng, sample, shuffle } from "../../quiz/random.ts";
import type { Options, QuizItem } from "../../quiz/types.ts";
import { rubyForms } from "../../quiz/validate.ts";
import { kindOfId, reviewItems, type WrongStore } from "../../quiz/wrong.ts";
import { clampLesson, MAX_LESSON, type RailBook, type RailGroup, type RailMode, type RailStage, RAIL_MODES, stagesOf } from "./stages.ts";

export const ROUND_SIZE = 15;
/** Nhận thể ở màn có ít thể: số câu thể của các màn trước trộn vào, để không phải câu nào cũng cùng đáp án. */
export const REVIEW_COUNT = 5;
const FEW_FORMS = 2;
/** Một từ xuất hiện tối đa bấy nhiêu lần trong màn (trừ khi không đủ câu). */
const MAX_PER_WORD = 2;
/** Nhận thể: bốc 2 nhiễu trong bấy nhiêu thể giống nhất. */
const NEAR_FORMS = 4;
/** Tỉ lệ nhóm động từ I : II : III trong màn — nhóm III ít từ và dễ nên ít hơn, nhưng luôn có mặt. */
const KIND_WEIGHT: Record<string, number> = { V1: 3, V2: 2, V3: 1 };

export interface RailQuestion extends QuizItem {
  /** Dạng chia SAI của chính từ đó (chỉ ở Chia thể) — ưu tiên làm nhánh sai. */
  bad: string[];
}

export interface WordChoice {
  book: RailBook;
  /** Minna: từ tới bài này (tự nâng lên bài của màn). N3: không dùng. */
  upTo?: number;
}

const wordOf = (q: QuizItem): string => q.id.split(":")[1]!;
const formOf = (q: QuizItem): string => String(q.tags.form ?? "");

/** Câu của `mode` với các thể `forms` (rỗng = mọi thể / Phân nhóm). */
function itemsOf(table: ConjTable, stage: RailStage, mode: RailMode, forms: readonly string[], words: WordChoice): QuizItem[] {
  const book = stage.book ?? words.book;
  const quiz = RAIL_MODES.find((m) => m.id === mode)!.quiz;
  // màn Phân nhóm có vốn từ cố định → không nới theo lựa chọn bài
  const upTo = stage.book ? stage.lesson : clampLesson(stage, words.upTo);
  return conjItems(table, { book, ...(book === "minna" ? { upTo } : {}), forms, kinds: [quiz] });
}

/** Bộ đếm dùng chung giữa phần chính và phần ôn, để giới hạn lặp từ / tỉ lệ nhóm tính trên cả màn. */
interface Tally {
  word: Map<string, number>;
  kind: Map<string, number>;
}
const bump = (m: Map<string, number>, k: string): void => void m.set(k, (m.get(k) ?? 0) + 1);

/** Bốc `n` câu: lần lượt từng thể; trong mỗi thể ưu tiên từ chưa quá số lần, nhóm động từ đang thiếu, từ chưa dùng. */
function pickBalanced(items: readonly QuizItem[], n: number, rng: Rng, tally: Tally): QuizItem[] {
  const piles = new Map<string, QuizItem[]>();
  for (const it of shuffle(items, rng)) {
    const pile = piles.get(formOf(it));
    if (pile) pile.push(it);
    else piles.set(formOf(it), [it]);
  }
  const order = shuffle([...piles.keys()], rng);
  const cost = (it: QuizItem): [number, number, number] => {
    const used = tally.word.get(wordOf(it)) ?? 0;
    const kind = String(it.tags.group);
    return [used >= MAX_PER_WORD ? 1 : 0, (tally.kind.get(kind) ?? 0) / (KIND_WEIGHT[kind] ?? 1), used];
  };
  const out: QuizItem[] = [];
  while (out.length < n && order.some((f) => piles.get(f)!.length > 0)) {
    for (const f of order) {
      const pile = piles.get(f)!;
      if (pile.length === 0 || out.length >= n) continue;
      let best = 0;
      let bestCost = cost(pile[0]!);
      for (let i = 1; i < pile.length; i++) {
        const c = cost(pile[i]!);
        const d = c[0] - bestCost[0] || c[1] - bestCost[1] || c[2] - bestCost[2];
        if (d < 0) [best, bestCost] = [i, c];
      }
      const it = pile.splice(best, 1)[0]!;
      bump(tally.word, wordOf(it));
      bump(tally.kind, String(it.tags.group));
      out.push(it);
    }
  }
  return out;
}

/** Thêm dạng chia sai của từ vào câu Chia thể. */
export function toRailQuestion(table: ConjTable, item: QuizItem): RailQuestion {
  const row = item.kind === "c-to" ? table.rows.find((r) => r.id === wordOf(item)) : undefined;
  return { ...item, bad: row ? badForms(row, formOf(item)) : [] };
}

/** 15 câu của màn (ít hơn chỉ khi dữ liệu không đủ). Cùng seed → cùng câu, cùng thứ tự. */
export function pickRound(table: ConjTable, stage: RailStage, mode: RailMode, words: WordChoice, rng: Rng): RailQuestion[] {
  const tally: Tally = { word: new Map(), kind: new Map() };
  const main = itemsOf(table, stage, mode, stage.forms, words);
  let review: QuizItem[] = [];
  if (mode === "nhan" && stage.forms.length <= FEW_FORMS) {
    const stages = stagesOf(table.group, mode);
    const before = stages.slice(0, stages.findIndex((s) => s.id === stage.id)).flatMap((s) => s.forms);
    // forms rỗng nghĩa là "mọi thể" với conjItems → màn đầu tuyến không có gì để ôn
    if (before.length > 0) review = pickBalanced(itemsOf(table, stage, mode, before, words), REVIEW_COUNT, rng, tally);
  }
  const picked = [...pickBalanced(main, ROUND_SIZE - review.length, rng, tally), ...review];
  return shuffle(picked, rng).map((it) => toRailQuestion(table, it));
}

const quizKind = (mode: RailMode): string => CONJ_KINDS[RAIL_MODES.find((m) => m.id === mode)!.quiz];

/** Số câu hay sai của nhóm từ × chế độ, đếm từ ID (chưa cần bảng chia). `adj`: ID tính từ → nhóm; không có = động từ. */
export function countRailWrong(store: WrongStore, group: RailGroup, mode: RailMode, adj: Readonly<Record<string, RailGroup>>): number {
  const kind = quizKind(mode);
  return Object.keys(store.items).filter((id) => kindOfId(id) === kind && (adj[id.split(":")[1] ?? ""] ?? "verb") === group).length;
}

/** Màn "Câu hay sai": tối đa 15 câu đã lưu, sai nhiều trước; từ cả hai sách, mọi bài. `tables` = bảng Minna + N3 của nhóm từ. */
export function pickWrong(tables: readonly ConjTable[], mode: RailMode, store: WrongStore, rng: Rng): RailQuestion[] {
  const quiz = RAIL_MODES.find((m) => m.id === mode)!.quiz;
  const all = tables.flatMap((table) =>
    (["minna", "n3"] as const)
      .flatMap((book) => conjItems(table, { book, ...(book === "minna" ? { upTo: MAX_LESSON } : {}), kinds: [quiz] }))
      .map((item) => ({ table, item })),
  );
  const tableOf = new Map(all.map((x) => [x.item.id, x.table]));
  const picked = reviewItems(all.map((x) => x.item), store, rng).slice(0, ROUND_SIZE);
  return shuffle(picked, rng).map((it) => toRailQuestion(tableOf.get(it.id)!, it));
}

/** Tiếng Nhật cần đọc sau khi trả lời (kana): Chia thể = dạng đúng; Nhận thể, Phân nhóm = phần đề. */
export const sayOf = (q: RailQuestion): string => rubyForms(q.kind === "c-to" ? q.answer : q.prompt).reading;

/**
 * 3 nhánh trái / giữa / phải. Chia thể: ưu tiên dạng chia sai, thiếu thì bù thể khác của chính từ (đầu `pool`). Nhận thể:
 * 2 trong 4 thể giống nhất. Phân nhóm: luôn I / II / III.
 */
export function branches(q: RailQuestion, rng: Rng): Options {
  if (q.kind === "c-group") {
    // pool = 2 nhóm còn lại theo thứ tự I / II / III → chèn đáp án vào đúng chỗ
    const correct = VERB_KINDS.indexOf(q.tags.group as VerbKind);
    return { options: q.pool.toSpliced(correct, 0, q.answer), correct };
  }
  let wrong: string[];
  if (q.kind === "c-which") wrong = sample(q.pool.slice(0, NEAR_FORMS), 2, rng);
  else {
    wrong = sample(q.bad, 2, rng);
    const seen = new Set([q.answer, ...wrong].map(shownText));
    for (const p of q.pool) {
      if (wrong.length >= 2) break;
      if (seen.has(shownText(p))) continue;
      seen.add(shownText(p));
      wrong.push(p);
    }
  }
  const options = shuffle([q.answer, ...wrong], rng);
  return { options, correct: options.indexOf(q.answer) };
}
