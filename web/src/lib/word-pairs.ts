// Cặp từ (plan/cap-tu): nhãn, nhóm, link thẻ từ, chọn file audio cho trang /vocabulary/cap-tu/. Hàm thuần.
import { vocabHref } from "./connectives";
import type { WordPair, WordPairEnding, WordPairFile, WordPairKind, WordPairMember } from "./schemas";

export const PAIR_KINDS: readonly WordPairKind[] = ["counterpart", "antonym", "transitivity"];
/** Nhãn ngắn trên nút lọc. */
export const PAIR_KIND_LABEL: Record<WordPairKind, string> = { counterpart: "Đi cặp", antonym: "Trái nghĩa", transitivity: "Tự / tha động từ" };

/** Kiểu đuôi cặp tự / tha, theo thứ tự trên trang: nhãn + cặp mẫu (thể từ điển, có trong dữ liệu). */
export const PAIR_ENDINGS: readonly { id: WordPairEnding; label: string; sample: string | null }[] = [
  { id: "su", label: "Tha động từ đuôi す", sample: "直る – 直す" },
  { id: "aru-eru", label: "-aru / -eru", sample: "閉まる – 閉める" },
  { id: "u-eru", label: "-u / -eru", sample: "開く – 開ける" },
  { id: "eru-u", label: "-eru / -u", sample: "焼ける – 焼く" },
  { id: "other", label: "Kiểu khác", sample: null },
];

export interface PairGroup {
  id: string;
  kind: WordPairKind;
  name_vi: string;
  /** Chữ trên mục lục khi ngắn hơn tên nhóm: "Bài 34–42" đứng sau "N4 bài 29–33". */
  short?: string;
  pairs: WordPair[];
}

/** Nhóm có cặp, theo thứ tự trong file. */
export function groupPairs(file: WordPairFile): PairGroup[] {
  return file.groups.map((g) => ({ ...g, pairs: file.pairs.filter((p) => p.group === g.id) })).filter((g) => g.pairs.length > 0);
}

/** Số cặp tối đa khi gộp các bài liền nhau (một bài nhiều hơn thì vẫn để nguyên). */
export const LESSON_GROUP_MAX = 11;

/**
 * Tách nhóm tự / tha (87 cặp) theo cấp và bài: gộp các bài liền nhau cùng cấp tới LESSON_GROUP_MAX cặp. Giữ thứ tự trong
 * file (đã xếp theo cấp, bài). Nhóm loại khác giữ nguyên.
 */
export function splitByLesson(groups: readonly PairGroup[]): PairGroup[] {
  return groups.flatMap((g) => {
    if (g.kind !== "transitivity") return [g];
    const runs: { level: WordPair["level"]; from: number; to: number; pairs: WordPair[] }[] = [];
    for (const [level, lesson] of new Map(g.pairs.map((p) => [`${p.level}-${p.lesson}`, [p.level, p.lesson] as const])).values()) {
      const pairs = g.pairs.filter((p) => p.level === level && p.lesson === lesson);
      const last = runs.at(-1);
      if (last?.level === level && last.pairs.length + pairs.length <= LESSON_GROUP_MAX) {
        last.to = lesson;
        last.pairs.push(...pairs);
      } else runs.push({ level, from: lesson, to: lesson, pairs });
    }
    return runs.map((r, i) => {
      const range = r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`;
      const first = runs[i - 1]?.level !== r.level;
      return { id: `${g.id}-${r.level}-${r.from}`, kind: g.kind, name_vi: `${r.level.toUpperCase()} bài ${range}`, ...(first ? {} : { short: `Bài ${range}` }), pairs: r.pairs };
    });
  });
}

/** Thẻ từ của một vế: link + "Bài 14" / "N3 bài 3". ID lạ → lỗi (build dừng). */
export function memberCard(m: Pick<WordPairMember, "vocab_id">, n3Lesson: ReadonlyMap<string, number>): { href: string; label: string } {
  const href = vocabHref(m.vocab_id, n3Lesson);
  if (href === null) throw new Error(`cặp từ: ${m.vocab_id} không có trong từ vựng`);
  const n3 = n3Lesson.get(m.vocab_id);
  return { href, label: n3 === undefined ? `Bài ${Number(m.vocab_id.slice(3, 5))}` : `N3 bài ${n3}` };
}

export interface MemberAudio {
  /** ID file mp3; null → Web Speech đọc `say`. */
  id: string | null;
  say: string;
  /** File đọc thể từ điển (từ N3: sách ghi 動かす, trang hiện 動かします) → nút nghe đặt cạnh thể từ điển. */
  dict: boolean;
}

/**
 * File audio đọc theo kana của mục từ vựng, nên chỉ dùng khi kana đó đúng là chữ đang hiện: mục gộp "おっと/しゅじん"
 * đọc cả hai từ → bỏ. Ưu tiên file đọc đúng thể ます (kể cả của mục trùng ở bài khác), rồi mới tới thể từ điển.
 */
export function memberAudio(m: WordPairMember, kanaOf: ReadonlyMap<string, string>, hasAudio: (id: string) => boolean): MemberAudio {
  const ids = [m.vocab_id, ...m.also].filter(hasAudio);
  const find = (kana: string): string | undefined => ids.find((id) => kanaOf.get(id) === kana);
  const masu = find(m.kana);
  if (masu) return { id: masu, say: m.kana, dict: false };
  const plain = m.dict_form && find(m.dict_form.kana);
  if (plain) return { id: plain, say: m.dict_form!.kana, dict: true };
  return { id: null, say: m.kana, dict: false };
}

export interface PairLink {
  /** Từ ở vế kia, thể từ điển nếu là động từ. */
  word: string;
  ruby: string;
  /** Không có "/" đầu. */
  href: string;
}
/** Một dòng trên thẻ từ: "Trái nghĩa" → các từ ở vế kia. */
export interface PairLine {
  label: string;
  links: PairLink[];
}

/** Nhãn của vế kia. Cặp tự / tha: vế a luôn là tự động từ. */
function otherLabel(p: WordPair, side: "a" | "b"): string {
  if (p.kind === "transitivity") return side === "a" ? "Tha động từ" : "Tự động từ";
  return p.kind === "antonym" ? "Trái nghĩa" : "Đi cặp với";
}

/** vocab_id (kể cả mục trong `also`) → các dòng link tới cặp ở /vocabulary/cap-tu/, theo thứ tự trong file. */
export function pairLines(file: Pick<WordPairFile, "pairs">): Map<string, PairLine[]> {
  const out = new Map<string, PairLine[]>();
  for (const p of file.pairs) {
    for (const [side, me, other] of [["a", p.a, p.b], ["b", p.b, p.a]] as const) {
      const label = otherLabel(p, side);
      const { word, ruby } = other.dict_form ?? other;
      for (const id of [me.vocab_id, ...me.also]) {
        const lines = out.get(id) ?? [];
        let line = lines.find((l) => l.label === label);
        if (!line) lines.push((line = { label, links: [] }));
        line.links.push({ word, ruby, href: `vocabulary/cap-tu/#${p.id}` });
        out.set(id, lines);
      }
    }
  }
  return out;
}
