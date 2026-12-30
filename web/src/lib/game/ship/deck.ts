// Đề của game phi thuyền (plan/phi-thuyen-chu Q2, plan/phi-thuyen-kanji Q2): lấy từ deck quiz sẵn có (D1) — không
// sinh dữ liệu mới. Hàm thuần: nhận QuizItem đã tải, trả câu gọn cho game + chọn câu cho một màn.
import { uniqueById } from "../../quiz/chunks.ts";
import { type Rng, shuffle } from "../../quiz/random.ts";
import { readingOf, typedKey, typingForm } from "../../quiz/typing.ts";
import type { QuizItem } from "../../quiz/types.ts";
import { reviewItems, type WrongStore } from "../../quiz/wrong.ts";
import type { TypingKind } from "./source.ts";
import { VOCAB_MIN_WORDS, VOCAB_ROUND_WORDS } from "./sources/vocab.ts";

export interface ShipQuestion {
  /** ID câu quiz (`v-read:mn-05-001`) — khóa lưu câu hay sai. */
  id: string;
  kind: string;
  /** Đề (ruby được); Nghe: chỉ lộ sau khi trả lời. */
  prompt: string;
  promptLang: QuizItem["promptLang"];
  /** Gợi ý cần để trả lời (nghĩa của từ nhiều cách đọc). */
  hint: string | null;
  answer: string;
  accepted: string[];
  pool: string[];
  /** Các dạng gõ đúng (đã chuẩn hóa: kana, katakana = hiragana / âm Hán-Việt không dấu); rỗng = chỉ chọn. */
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

/**
 * Khóa gõ âm Hán-Việt (plan/phi-thuyen-kanji D3): bỏ dấu, đ → d, chữ thường, bỏ khoảng trắng / gạch nối.
 * "HỌC" → "hoc", "Đông" → "dong". Rỗng → null.
 */
export function hvKey(input: string): string | null {
  const k = input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .replace(/[\s\-·.]/g, "");
  return k === "" ? null : k;
}

const HV_FORM = /^[a-z]+$/;

/** Dạng gõ Hán-Việt của câu: mọi âm trong answer + accepted; một âm không đổi được → câu chỉ chọn. */
export function hvKeys(it: Pick<QuizItem, "answer" | "accepted">): string[] {
  const forms = [it.answer, ...it.accepted].map((a) => hvKey(a) ?? "");
  return forms.every((f) => HV_FORM.test(f)) ? [...new Set(forms)] : [];
}

/** Khóa của chuỗi người chơi gõ, theo cách gõ của chế độ. */
export const inputKey = (input: string, typing: TypingKind): string | null => (typing === "hv" ? hvKey(input) : typedKey(input));

const lessonsOfItem = (it: QuizItem): number[] => {
  const l = it.tags.lesson;
  return (Array.isArray(l) ? l : [l]).filter((x): x is number => typeof x === "number");
};

export function toQuestion(it: QuizItem, typing: TypingKind | null = "kana"): ShipQuestion {
  return {
    id: it.id,
    kind: it.kind,
    prompt: it.prompt,
    promptLang: it.promptLang,
    hint: it.hint,
    answer: it.answer,
    accepted: it.accepted,
    pool: it.pool,
    keys: typing === "hv" ? hvKeys(it) : typing === "kana" ? typingKeys(it) : [],
    audio: it.audio ?? null,
    explain: it.explain,
    href: it.href,
    lessons: lessonsOfItem(it),
  };
}

/** Câu dùng được ở cách trả lời đang chọn: chế độ gõ cần `keys`. */
export const usable = (q: ShipQuestion, typing: boolean): boolean => !typing || q.keys.length > 0;

export interface RoundConfig {
  roundWords: number;
  minWords: number;
  /** Cách gõ của chế độ (chế độ gõ bỏ câu không có khóa). */
  typingKind: TypingKind | null;
  /** Tối đa số câu cùng nhóm trong một màn (Kanji Cách đọc: nhóm = chữ, `k-read:k-一:…`); 0 = không giới hạn. */
  perGroup: number;
}

export const VOCAB_ROUND: RoundConfig = { roundWords: VOCAB_ROUND_WORDS, minWords: VOCAB_MIN_WORDS, typingKind: "kana", perGroup: 0 };

/** Nhóm của câu: phần giữa ID 3 đoạn (`k-read:k-一:一昨日` → `k-一`); ID 2 đoạn → chính ID. */
const groupOf = (id: string): string => {
  const parts = id.split(":");
  return parts.length >= 3 ? parts[1]! : id;
};

/** Giữ thứ tự, bỏ câu vượt `perGroup` câu cùng nhóm (tính cả `taken`). */
function capGroups(qs: readonly ShipQuestion[], perGroup: number, taken: readonly ShipQuestion[] = []): ShipQuestion[] {
  if (perGroup <= 0) return [...qs];
  const n = new Map<string, number>();
  for (const q of taken) n.set(groupOf(q.id), (n.get(groupOf(q.id)) ?? 0) + 1);
  return qs.filter((q) => {
    const g = groupOf(q.id);
    const c = n.get(g) ?? 0;
    if (c >= perGroup) return false;
    n.set(g, c + 1);
    return true;
  });
}

/**
 * Câu của màn bài `lesson`: ưu tiên câu đúng bài (trộn theo seed), tối đa `roundWords`; ít hơn `minWords` → bù từ bài
 * gần nhất phía trước, vẫn thiếu (bài đầu của cấp) → bù từ bài gần nhất phía sau. Chế độ gõ bỏ câu không gõ được.
 */
export function pickRound(items: readonly QuizItem[], lesson: number, typing: boolean, rng: Rng, cfg: RoundConfig = VOCAB_ROUND): ShipQuestion[] {
  const qs = uniqueById(items)
    .map((it) => toQuestion(it, cfg.typingKind))
    .filter((q) => usable(q, typing));
  const own = capGroups(shuffle(qs.filter((q) => q.lessons.includes(lesson)), rng), cfg.perGroup).slice(0, cfg.roundWords);
  if (own.length >= cfg.minWords) return own;
  const ids = new Set(own.map((q) => q.id));
  const dist = (q: ShipQuestion, before: boolean): number =>
    Math.min(...q.lessons.filter((l) => (before ? l < lesson : l > lesson)).map((l) => Math.abs(lesson - l)), 99);
  // (thứ tự trộn giữ như bản đầu: cùng seed → cùng màn cho game Từ vựng)
  const back = shuffle(qs.filter((q) => !ids.has(q.id) && dist(q, true) < 99), rng).sort((a, b) => dist(a, true) - dist(b, true));
  let fill = capGroups(back, cfg.perGroup, own);
  if (own.length + fill.length < cfg.minWords) {
    const fwd = shuffle(qs.filter((q) => !ids.has(q.id) && dist(q, true) === 99 && dist(q, false) < 99), rng).sort((a, b) => dist(a, false) - dist(b, false));
    fill = [...fill, ...capGroups(fwd, cfg.perGroup, [...own, ...fill])];
  }
  return [...own, ...fill.slice(0, cfg.minWords - own.length)];
}

/** Màn "Câu hay sai": câu đã sai (jp:quiz:wrong) thuộc chế độ này, nhiều lần sai trước (wrong.ts reviewItems). */
export function pickWrong(items: readonly QuizItem[], store: WrongStore, typing: boolean, rng: Rng, cfg: RoundConfig = VOCAB_ROUND): ShipQuestion[] {
  const usableItems = uniqueById(items).filter((it) => usable(toQuestion(it, cfg.typingKind), typing));
  return reviewItems(usableItems, store, rng)
    .slice(0, cfg.roundWords)
    .map((it) => toQuestion(it, cfg.typingKind));
}
