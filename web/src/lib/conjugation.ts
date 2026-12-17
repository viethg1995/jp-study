// Tiện ích chia thể dùng chung cho các trang /chia-the/ — chỉ nhận dữ liệu, không gọi getCollection.
import type { ConjEntry, ConjFormDef, ConjGroup, ConjKind } from "../content.config";
import { clip, plainRuby } from "./seo";

export const KIND_LABEL: Record<ConjKind | "V", string> = {
  V: "Cả 3 nhóm",
  V1: "Nhóm 1",
  V2: "Nhóm 2",
  V3: "Nhóm 3",
  Ai: "Tính từ い",
  An: "Tính từ な",
  N: "Danh từ",
};

export const GROUP_OF_KIND: Record<ConjKind, ConjGroup> = {
  V1: "verb",
  V2: "verb",
  V3: "verb",
  Ai: "adj-i",
  An: "adj-na",
  N: "noun",
};

/** Đường dẫn (không có "/" đầu/cuối) của từng nhóm. Danh từ chỉ có trang chi tiết cho từ ví dụ. */
export const GROUP_SLUG: Record<ConjGroup, string> = {
  verb: "dong-tu",
  "adj-i": "tinh-tu-i",
  "adj-na": "tinh-tu-na",
  noun: "danh-tu",
};

export const LIST_GROUPS: ConjGroup[] = ["verb", "adj-i", "adj-na"];

/** Trang chia thể của hàng; từ N3 trùng từ Minna (`same_as`, Q13) không có trang riêng → trang hàng Minna. */
export function entryPath(e: Pick<ConjEntry, "kind" | "vocab_id"> & { same_as?: string | null }): string {
  return `chia-the/${GROUP_SLUG[GROUP_OF_KIND[e.kind]]}/${e.same_as ?? e.vocab_id}/`;
}

export function vocabPath(e: Pick<ConjEntry, "book" | "lesson" | "vocab_id">): string {
  return e.book === "n3" ? `vocabulary/n3/${e.lesson}/#${e.vocab_id}` : `vocabulary/${e.lesson}/#${e.vocab_id}`;
}

export function sourceLabel(e: Pick<ConjEntry, "book" | "lesson">): string {
  return e.book === "n3" ? `N3 · Bài ${e.lesson}` : `Bài ${e.lesson}`;
}

/** Nhóm theo nguồn: Minna bài 1–50 rồi N3 bài 1–14 (giữ thứ tự trong data). */
export function bySource(entries: ConjEntry[]): { id: string; title: string; items: ConjEntry[] }[] {
  const out = new Map<string, { id: string; title: string; items: ConjEntry[] }>();
  for (const e of entries) {
    const id = e.book === "n3" ? `n3-${e.lesson}` : `mn-${e.lesson}`;
    const title = e.book === "n3" ? `N3 · Bài ${e.lesson}` : `Minna · Bài ${e.lesson}`;
    const g = out.get(id) ?? { id, title, items: [] };
    g.items.push(e);
    out.set(id, g);
  }
  return [...out.values()];
}

/** vocab_id (kể cả mục trùng ở bài khác) → đường dẫn trang chia thể. Dùng cho link từ thẻ từ vựng. */
export function conjLinks(entries: ConjEntry[]): Map<string, string> {
  const out = new Map<string, string>();
  for (const e of entries) {
    const path = entryPath(e);
    for (const id of [e.vocab_id, ...e.aliases]) out.set(id, path);
  }
  return out;
}

/** Trang của một thể; dạng con (`parent`, vd ません) không có trang riêng → ô của nó trong trang thể cha. */
export function formPath(f: Pick<ConjFormDef, "group" | "id"> & { parent?: string | null }): string {
  return f.parent ? `chia-the/the/${GROUP_SLUG[f.group]}/${f.parent}/#${formAnchor(f.id)}` : `chia-the/the/${GROUP_SLUG[f.group]}/${f.id}/`;
}

/** id phần tử của ô dạng con trong trang thể cha. */
export const formAnchor = (id: string): string => `dang-${id}`;

/** Thể gốc (không phải dạng con) — mục trên lộ trình, trang riêng, nút trước/sau. */
export const rootForms = <T extends Pick<ConjFormDef, "parent">>(defs: readonly T[]): T[] => defs.filter((f) => f.parent === null);

/** Dạng con của một thể, theo thứ tự trong data. */
export const childForms = <T extends Pick<ConjFormDef, "parent" | "id">>(defs: readonly T[], id: string): T[] =>
  defs.filter((f) => f.parent === id);

/** Bảng 2×2 của thể lịch sự: hàng thời (hiện tại / quá khứ) × cột khẳng định / phủ định. */
export const POLITE_GRID = {
  cols: ["Khẳng định", "Phủ định"],
  rows: [
    { label: "Hiện tại, tương lai", ids: ["masu", "masen"] },
    { label: "Quá khứ", ids: ["mashita", "masendeshita"] },
  ],
} as const;

/** Thể của một nhóm theo thứ tự bài học (ngoài giáo trình xếp cuối), gom theo bài. */
export function byLesson(defs: ConjFormDef[]): { lesson: number | null; forms: ConjFormDef[] }[] {
  const sorted = [...defs].sort((a, b) => (a.lesson ?? 99) - (b.lesson ?? 99));
  const out: { lesson: number | null; forms: ConjFormDef[] }[] = [];
  for (const f of sorted) {
    const last = out.at(-1);
    if (last && last.lesson === f.lesson) last.forms.push(f);
    else out.push({ lesson: f.lesson, forms: [f] });
  }
  return out;
}

/** Tách quy tắc để hiển thị từng dòng: mỗi câu một khối; câu có "; " → dòng dẫn (trước dấu ":") + từng trường hợp.
 *  "Theo âm cuối…: い・ち・り → って; み・び・に → んで. Ngoại lệ: …" → [{head, items:[…]}, {head:"Ngoại lệ: …"}] */
export function ruleLines(text: string): { head: string | null; items: string[] }[] {
  return text
    .split(/(?<=\.)\s+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((s) => {
      if (!s.includes("; ")) return { head: s, items: [] };
      const colon = s.indexOf(": ");
      const head = colon >= 0 && colon < s.indexOf("; ") ? s.slice(0, colon + 1) : null;
      const body = head ? s.slice(colon + 2) : s;
      return { head, items: body.replace(/\.$/, "").split("; ") };
    });
}

/** Nhóm hiển thị các thể động từ: dùng cho trang chi tiết từ và dropdown chọn thể. Nhóm khác: một nhóm duy nhất. */
export const VERB_FORM_SECTIONS: { title: string; ids: string[] }[] = [
  { title: "Thể lịch sự (ます)", ids: ["masu", "masen", "mashita", "masendeshita", "mashou"] },
  { title: "Thể thường", ids: ["dict", "nai", "ta", "nakatta", "te"] },
  { title: "Điều kiện", ids: ["tara", "ba"] },
  { title: "Thể khác", ids: ["tai", "potential", "volitional", "imperative", "prohibitive", "passive", "causative", "causative_passive"] },
];

/** Các thể nêu trong meta description của trang một từ (nhãn ngắn + id thể) — chỉ lấy thể từ đó thật sự có. */
const SEO_FORMS: Record<ConjGroup, [id: string, label: string][]> = {
  verb: [["dict", "thể từ điển"], ["te", "thể て"], ["nai", "thể ない"], ["ta", "thể た"], ["potential", "khả năng"], ["passive", "bị động"]],
  "adj-i": [["neg", "phủ định"], ["past", "quá khứ"], ["past_neg", "quá khứ phủ định"], ["te", "thể て"], ["ba", "điều kiện"]],
  "adj-na": [["neg", "phủ định"], ["past", "quá khứ"], ["past_neg", "quá khứ phủ định"], ["te", "thể て"], ["nara", "điều kiện"]],
  noun: [["neg", "phủ định"], ["past", "quá khứ"], ["past_neg", "quá khứ phủ định"], ["te", "thể て"], ["nara", "điều kiện"]],
};

type SeoEntry = Pick<ConjEntry, "ruby" | "meaning_vi" | "kind" | "forms">;

/** "Động từ nhóm 1" / "Tính từ い"… — KIND_LABEL của động từ chỉ ghi "Nhóm 1", đứng riêng thì khó hiểu. */
const seoKind = (kind: ConjKind): string =>
  GROUP_OF_KIND[kind] === "verb" ? `Động từ ${KIND_LABEL[kind].toLowerCase()}` : KIND_LABEL[kind];

/** Nghĩa đầu tiên (các nghĩa ngăn bằng " / "), cắt ngắn cho vừa tiêu đề; nằm trong ngoặc nên viết thường chữ đầu. */
function seoMeaning(meaning: string): string {
  const m = clip(meaning.split(" / ")[0] ?? meaning, 40);
  return m.charAt(0).toLowerCase() + m.slice(1);
}

/** Tiêu đề trang chia của một từ: "Cách chia 重い (nặng) · Tính từ い". */
export const entryTitle = (e: SeoEntry): string =>
  `Cách chia ${plainRuby(e.ruby)} (${seoMeaning(e.meaning_vi)}) · ${seoKind(e.kind)}`;

/** Meta description: kết quả chia thật của từ, vd "phủ định 重くない, quá khứ 重かった…". */
export function entryDescription(e: SeoEntry): string {
  const ruby = new Map(e.forms.map((f) => [f.form, f.ruby]));
  const parts = SEO_FORMS[GROUP_OF_KIND[e.kind]].flatMap(([id, label]) => {
    const r = ruby.get(id);
    return r ? [`${label} ${plainRuby(r)}`] : [];
  });
  const word = `${plainRuby(e.ruby)} (${seoMeaning(e.meaning_vi)})`;
  return clip(`Cách chia ${word}, ${seoKind(e.kind).toLowerCase()}: ${parts.join(", ")}. Có furigana và quy tắc chia.`);
}
