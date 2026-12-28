// Bộ lọc trang /vocabulary/cap-tu/ ↔ query (?loai=tu-tha&cap=n4&che=phai&duoi=aru-eru&nho=chua&xem=the&nhom=adjective) và link sang quiz cùng loại, cùng cấp.
// Mặc định không ghi lên URL. Hàm thuần, chạy trên trình duyệt → chỉ import type từ các module nặng.
import { type ParamDef, readFilter, writeFilter } from "./quiz/params";
import type { WordPairKindSlug } from "./quiz/word-pairs";
import type { Level } from "./levels";
import type { WordPairEnding, WordPairKind } from "./schemas";

export type PairMask = "none" | "b" | "ja" | "vi";
export interface PairFilter {
  kind: WordPairKind;
  level: Level | "all";
  mask: PairMask;
  /** Kiểu đuôi, chỉ có nghĩa với tự / tha động từ. */
  ending: WordPairEnding | "all";
  /** todo = chỉ hiện cặp chưa đánh dấu "Đã nhớ". */
  learned: "all" | "todo";
  /** single = Từng thẻ: mỗi lần một cặp, không lật. */
  view: "list" | "single";
  /** ID nhóm đang học, chỉ có nghĩa ở Từng thẻ (Danh sách: mục lục chỉ cuộn tới nhóm). Trang tự kiểm tra ID có thật. */
  group: string;
}
export const PAIR_FILTER_DEFAULT: PairFilter = { kind: "counterpart", level: "all", mask: "none", ending: "all", learned: "all", view: "list", group: "all" };

const PARAMS: readonly ParamDef[] = [
  { param: "loai", tag: "kind", type: "enum", options: { "di-cap": "counterpart", "trai-nghia": "antonym", "tu-tha": "transitivity" } },
  { param: "cap", tag: "level", type: "enum", options: { n5: "n5", n4: "n4", n3: "n3" } },
  { param: "che", tag: "mask", type: "enum", options: { phai: "b", nhat: "ja", nghia: "vi" } },
  { param: "duoi", tag: "ending", type: "enum", options: { su: "su", "aru-eru": "aru-eru", "u-eru": "u-eru", "eru-u": "eru-u", khac: "other" } },
  { param: "nho", tag: "learned", type: "enum", options: { chua: "todo" } },
  { param: "xem", tag: "view", type: "enum", options: { the: "single" } },
];

/** Tham số thiếu / lạ → mặc định. */
export function readPairFilter(search: string): PairFilter {
  const f = readFilter(search, PARAMS);
  const pick = (tag: string): object => (Array.isArray(f[tag]) ? { [tag]: f[tag][0] } : {});
  const out: PairFilter = { ...PAIR_FILTER_DEFAULT, ...pick("kind"), ...pick("level"), ...pick("mask"), ...pick("ending"), ...pick("learned"), ...pick("view") };
  const group = new URLSearchParams(search).get("nhom") ?? "";
  if (out.view === "single" && /^[a-z0-9-]+$/.test(group)) out.group = group;
  return out.kind === "transitivity" ? out : { ...out, ending: "all" };
}

/** Query không có "?"; mọi thứ mặc định → chuỗi rỗng. Kiểu đuôi bỏ khi không xem tự / tha. */
export function writePairFilter(f: PairFilter): string {
  const own: PairFilter = f.kind === "transitivity" ? f : { ...f, ending: "all" };
  const changed = Object.entries(own).filter(([tag, v]) => v !== PAIR_FILTER_DEFAULT[tag as keyof PairFilter]);
  const qs = writeFilter(Object.fromEntries(changed.map(([tag, v]) => [tag, [v]])), PARAMS);
  return f.view === "single" && f.group !== "all" ? `${qs}&nhom=${f.group}` : qs;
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
