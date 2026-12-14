// Đề của Phi thuyền chữ (plan/phi-thuyen-chu Q2): lấy từ deck quiz từ vựng sẵn có (D1) — không sinh dữ liệu mới.
// Hàm thuần: nhận QuizItem đã tải, trả câu gọn cho game + chọn từ cho một màn.
import { chunkPaths, uniqueById } from "../../quiz/chunks.ts";
import { type Rng, shuffle } from "../../quiz/random.ts";
import { readingOf, typingForm } from "../../quiz/typing.ts";
import type { QuizItem } from "../../quiz/types.ts";
import { reviewItems, type WrongStore } from "../../quiz/wrong.ts";
import { LEVEL_LESSONS, MIN_WORDS, ROUND_WORDS, type ShipModeDef, type VocabLevel } from "./levels.ts";

export interface ShipQuestion {
  /** ID câu quiz (`v-read:mn-05-001`) — khóa lưu câu hay sai. */
  id: string;
  kind: string;
  /** Đề (ruby được); Nghe: chỉ lộ sau khi trả lời. */
  prompt: string;
  promptLang: "ja" | "vi";
  /** Gợi ý cần để trả lời (nghĩa của từ nhiều cách đọc). */
  hint: string | null;
  answer: string;
  accepted: string[];
  pool: string[];
  /** Các dạng gõ đúng (đã chuẩn hóa: kana, katakana = hiragana); rỗng = không gõ được → chỉ chọn. */
  keys: string[];
  audio: { src: string; say: string } | null;
  explain: string | null;
  href: string;
  lessons: number[];
}

const TYPABLE_FORM = /^[ぁ-ゟー]+$/u;

/** Dạng gõ của câu: phần đọc của answer + accepted; một mục không gõ được → câu không gõ được (chỉ chọn). */
export function typingKeys(it: Pick<QuizItem, "answer" | "accepted">): string[] {
  const forms = [it.answer, ...it.accepted].map((a) => typingForm(readingOf(a)));
  return forms.every((f) => TYPABLE_FORM.test(f)) ? [...new Set(forms)] : [];
}

const lessonsOfItem = (it: QuizItem): number[] => {
  const l = it.tags.lesson;
  return (Array.isArray(l) ? l : [l]).filter((x): x is number => typeof x === "number");
};

export function toQuestion(it: QuizItem): ShipQuestion {
  return {
    id: it.id,
    kind: it.kind,
    prompt: it.prompt,
    promptLang: it.promptLang,
    hint: it.hint,
    answer: it.answer,
    accepted: it.accepted,
    pool: it.pool,
    keys: typingKeys(it),
    audio: it.audio ?? null,
    explain: it.explain,
    href: it.href,
    lessons: lessonsOfItem(it),
  };
}

/** Đường dẫn chunk (tương đối BASE_URL) cần tải cho bài `lesson` (gồm bài trước để bù khi bài ít từ). */
export function lessonChunkPaths(mode: ShipModeDef, level: VocabLevel, lesson: number): string[] {
  const range = LEVEL_LESSONS[level];
  return chunkPaths("vocabulary/quiz", `${level}-${mode.deck}`, level, range, Math.max(range.from, lesson - 4), lesson);
}

/** Mọi chunk của cấp (màn "Từ hay sai"). */
export function levelChunkPaths(mode: ShipModeDef, level: VocabLevel): string[] {
  return chunkPaths("vocabulary/quiz", `${level}-${mode.deck}`, level, LEVEL_LESSONS[level]);
}

/** Câu dùng được ở cách trả lời đang chọn: chế độ gõ cần `keys`. */
export const usable = (q: ShipQuestion, typing: boolean): boolean => !typing || q.keys.length > 0;

/**
 * Từ của màn bài `lesson`: ưu tiên từ đúng bài (trộn theo seed), tối đa ROUND_WORDS; ít hơn MIN_WORDS → bù từ bài
 * gần nhất phía trước. Chế độ gõ bỏ câu không gõ được.
 */
export function pickRound(items: readonly QuizItem[], lesson: number, typing: boolean, rng: Rng): ShipQuestion[] {
  const qs = uniqueById(items).map(toQuestion).filter((q) => usable(q, typing));
  const own = shuffle(qs.filter((q) => q.lessons.includes(lesson)), rng).slice(0, ROUND_WORDS);
  if (own.length >= MIN_WORDS) return own;
  const ids = new Set(own.map((q) => q.id));
  const near = (q: ShipQuestion): number => Math.min(...q.lessons.filter((l) => l < lesson).map((l) => lesson - l), 99);
  const fill = shuffle(qs.filter((q) => !ids.has(q.id) && near(q) < 99), rng).sort((a, b) => near(a) - near(b));
  return [...own, ...fill.slice(0, MIN_WORDS - own.length)];
}

/** Màn "Từ hay sai": câu đã sai (jp:quiz:wrong) thuộc chế độ này, nhiều lần sai trước (wrong.ts reviewItems). */
export function pickWrong(items: readonly QuizItem[], store: WrongStore, typing: boolean, rng: Rng): ShipQuestion[] {
  const usableItems = uniqueById(items).filter((it) => usable(toQuestion(it), typing));
  return reviewItems(usableItems, store, rng).slice(0, ROUND_WORDS).map(toQuestion);
}
