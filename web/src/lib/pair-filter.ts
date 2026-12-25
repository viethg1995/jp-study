// Bộ lọc trang /vocabulary/cap-tu/ ↔ query (?loai=tu-tha&cap=n4&che=phai) và link sang quiz cùng loại, cùng cấp.
// Mặc định không ghi lên URL. Hàm thuần, chạy trên trình duyệt → chỉ import type từ các module nặng.
import { type ParamDef, readFilter, writeFilter } from "./quiz/params";
import type { WordPairKindSlug } from "./quiz/word-pairs";
import type { Level } from "./levels";
import type { WordPairKind } from "./schemas";

export type PairMask = "none" | "b" | "ja" | "vi";
export interface PairFilter {
  kind: WordPairKind;
  level: Level | "all";
  mask: PairMask;
}
export const PAIR_FILTER_DEFAULT: PairFilter = { kind: "counterpart", level: "all", mask: "none" };

const PARAMS: readonly ParamDef[] = [
  { param: "loai", tag: "kind", type: "enum", options: { "di-cap": "counterpart", "trai-nghia": "antonym", "tu-tha": "transitivity" } },
  { param: "cap", tag: "level", type: "enum", options: { n5: "n5", n4: "n4", n3: "n3" } },
  { param: "che", tag: "mask", type: "enum", options: { phai: "b", nhat: "ja", nghia: "vi" } },
];

/** Tham số thiếu / lạ → mặc định. */
export function readPairFilter(search: string): PairFilter {
  const f = readFilter(search, PARAMS);
  const pick = (tag: string): object => (Array.isArray(f[tag]) ? { [tag]: f[tag][0] } : {});
  return { ...PAIR_FILTER_DEFAULT, ...pick("kind"), ...pick("level"), ...pick("mask") };
}

/** Query không có "?"; mọi thứ mặc định → chuỗi rỗng. */
export function writePairFilter(f: PairFilter): string {
  const changed = Object.entries(f).filter(([tag, v]) => v !== PAIR_FILTER_DEFAULT[tag as keyof PairFilter]);
  return writeFilter(Object.fromEntries(changed.map(([tag, v]) => [tag, [v]])), PARAMS);
}

/** Loại cặp → loại câu của quiz (tự / tha có hai loại câu). */
const QUIZ_KINDS: Record<WordPairKind, readonly WordPairKindSlug[]> = {
  counterpart: ["di-cap"],
  antonym: ["trai-nghia"],
  transitivity: ["tro-tu", "dong-tu"],
};

/** Query mở quiz đúng loại và cấp đang xem. */
export function pairQuizQuery({ kind, level }: Pick<PairFilter, "kind" | "level">): string {
  return `${level === "all" ? "" : `cap=${level}&`}loai=${QUIZ_KINDS[kind].join(",")}`;
}
