// Tiện ích hiển thị Kanji (TypeScript thuần, không phụ thuộc Astro).
import type { KanjiEntry } from "./schemas";

/** Âm Kun dạng KANJIDIC 'まか.せる' → 'まか(せる)' (phần trong ngoặc là okurigana); '-り' giữ nguyên. */
export function kunDisplay(kun: string): string {
  const [stem, okuri] = kun.split(".");
  return okuri ? `${stem}(${okuri})` : (stem ?? kun);
}

/** Danh sách âm Kun để hiển thị: KANJIDIC ghi cùng một âm theo nhiều cách cắt okurigana
 *  (か.わる, かわ.る) → gộp, giữ cách cắt okurigana dài nhất (か(わる)); '-' (đứng sau/trước từ khác) → '～'.
 *  代: ['か.わる','かわ.る','かわ.り','か.わり','-がわ.り','-が.わり','か.える','よ','しろ']
 *   → ['か(わる)','か(わり)','～が(わり)','か(える)','よ','しろ'] */
export function kunReadings(kun: readonly string[]): string[] {
  const stemLen = (core: string): number => (core.split(".")[0] ?? core).length;
  const best = new Map<string, string>(); // khóa = cách đọc đầy đủ + dấu '-' → cách cắt đã chọn
  for (const raw of kun) {
    const key = raw.replace(".", "");
    const prev = best.get(key);
    if (prev === undefined || stemLen(raw.replace(/^-/, "")) < stemLen(prev.replace(/^-/, ""))) best.set(key, raw);
  }
  return [...best.values()].map((raw) => {
    const pre = raw.startsWith("-") ? "～" : "";
    const post = raw.endsWith("-") ? "～" : "";
    return pre + kunDisplay(raw.replace(/^-|-$/g, "")) + post;
  });
}

export interface KanjiLessonGroup {
  lesson: number;
  label: string;
  items: KanjiEntry[];
}
export interface KanjiGroup {
  id: string; // neo trên trang danh sách
  title: string;
  subtitle: string;
  lessons: KanjiLessonGroup[];
}

function byLesson(
  items: KanjiEntry[],
  key: (k: KanjiEntry) => number | null,
  order?: (k: KanjiEntry) => number | null,
): KanjiLessonGroup[] {
  const m = new Map<number, KanjiEntry[]>();
  for (const k of items) {
    const n = key(k);
    if (n !== null) m.set(n, [...(m.get(n) ?? []), k]);
  }
  const rank = (k: KanjiEntry): number => order?.(k) ?? 0;
  return [...m.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([lesson, items]) => ({ lesson, label: `Bài ${lesson}`, items: [...items].sort((x, y) => rank(x) - rank(y)) }));
}

/** Như byLesson nhưng một chữ có thể thuộc nhiều bài (Kanji N3: 個 ở bài 1 và 21) — mỗi bài kèm thứ tự. */
function byLessonRefs(
  items: KanjiEntry[],
  refs: (k: KanjiEntry) => { lesson: number; order: number }[],
): KanjiLessonGroup[] {
  const m = new Map<number, { k: KanjiEntry; order: number }[]>();
  for (const k of items) {
    for (const r of refs(k)) m.set(r.lesson, [...(m.get(r.lesson) ?? []), { k, order: r.order }]);
  }
  return [...m.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([lesson, xs]) => ({
      lesson,
      label: `Bài ${lesson}`,
      items: [...xs].sort((x, y) => x.order - y.order).map((x) => x.k),
    }));
}

const count = (g: KanjiGroup): number => g.lessons.reduce((n, l) => n + l.items.length, 0);
const nonEmpty = (gs: KanjiGroup[]): KanjiGroup[] => gs.filter((g) => count(g) > 0);

/** Cách xem 1 — theo GIÁO TRÌNH KANJI của từng cấp (thứ tự bài như sách). Một chữ có thể ở nhiều cấp. */
export function groupByCurriculum(all: KanjiEntry[]): KanjiGroup[] {
  return nonEmpty([
    { id: "gt-n5", title: "N5", subtitle: "Ebook Kanji N5", lessons: byLesson(all, (k) => k.n5_lesson, (k) => k.n5_order) },
    { id: "gt-n4", title: "N4", subtitle: "Ebook Kanji N4", lessons: byLesson(all, (k) => k.n4_lesson, (k) => k.n4_order) },
    { id: "gt-n3", title: "N3", subtitle: "Sách Kanji N3", lessons: byLessonRefs(all, (k) => k.n3_lessons) },
  ]);
}

/** Cách xem 2 — theo BÀI TỪ VỰNG có chữ lần đầu: Minna 1–25 (N5), 26–50 (N4), từ vựng N3 theo bài.
 *  n3VocabLesson: {字: bài từ vựng N3 đầu tiên có chữ} (trang tính từ vocab_refs). */
export function groupByVocab(all: KanjiEntry[], n3VocabLesson: Map<string, number>): KanjiGroup[] {
  const minna = all.filter((k) => k.first_lesson !== null);
  return nonEmpty([
    {
      id: "tv-n5",
      title: "N5",
      subtitle: "Từ vựng Minna bài 1–25",
      lessons: byLesson(minna.filter((k) => (k.first_lesson ?? 0) <= 25), (k) => k.first_lesson),
    },
    {
      id: "tv-n4",
      title: "N4",
      subtitle: "Từ vựng Minna bài 26–50",
      lessons: byLesson(minna.filter((k) => (k.first_lesson ?? 0) > 25), (k) => k.first_lesson),
    },
    {
      id: "tv-n3",
      title: "N3",
      subtitle: "Từ vựng N3 (chữ chưa gặp ở Minna)",
      lessons: byLesson(all.filter((k) => k.first_lesson === null), (k) => n3VocabLesson.get(k.char) ?? null),
    },
  ]);
}

export function groupSize(g: KanjiGroup): number {
  return count(g);
}

/** {字: bài từ vựng N3 đầu tiên có chữ} — tính từ vocab_refs của Kanji và danh sách bài từ vựng N3. */
export function n3VocabLessonMap(
  all: KanjiEntry[],
  n3Lessons: { lesson: number; entries: { id: string }[] }[],
): Map<string, number> {
  const lessonOf = new Map<string, number>();
  for (const l of n3Lessons) for (const e of l.entries) lessonOf.set(e.id, l.lesson);
  const out = new Map<string, number>();
  for (const k of all) {
    const ls = k.vocab_refs.map((id) => lessonOf.get(id)).filter((x): x is number => x !== undefined);
    if (ls.length) out.set(k.char, Math.min(...ls));
  }
  return out;
}

/** Nhóm của một cấp cho trang /kanji/<cấp>/: theo giáo trình Kanji và theo bài từ vựng (null nếu trống). */
export function levelGroups(
  all: KanjiEntry[],
  n3VocabLesson: Map<string, number>,
  level: "n5" | "n4" | "n3",
): { book: KanjiGroup | null; vocab: KanjiGroup | null } {
  return {
    book: groupByCurriculum(all).find((g) => g.id === `gt-${level}`) ?? null,
    vocab: groupByVocab(all, n3VocabLesson).find((g) => g.id === `tv-${level}`) ?? null,
  };
}

/** Điều hướng trước/sau trên trang chi tiết, theo đúng danh sách người học đang xem.
 *  key = `<id nhóm>.<bài>` (vd "gt-n5.1", "tv-n4.27") — truyền qua `?ds=` từ trang danh sách. */
export interface KanjiNavLink {
  char: string;
  key: string;
}
export interface KanjiNav {
  key: string;
  label: string; // vd "Kanji N5 · Bài 1", "Từ vựng N5 · Bài 11"
  listHref: string; // tương đối với BASE_URL, vd "kanji/n5/#gt-n5-1"
  prev: KanjiNavLink | null;
  next: KanjiNavLink | null;
}

/** {字: các ngữ cảnh danh sách chứa chữ} — thứ tự: giáo trình N5 → N4 → N3 rồi bài từ vựng; phần tử đầu là mặc định. */
export function kanjiNavs(all: KanjiEntry[], n3VocabLesson: Map<string, number>): Map<string, KanjiNav[]> {
  const out = new Map<string, KanjiNav[]>();
  const groups = [...groupByCurriculum(all), ...groupByVocab(all, n3VocabLesson)];
  for (const g of groups) {
    const book = g.id.startsWith("gt-");
    const level = g.id.slice(3);
    const seq = g.lessons.flatMap((l) => l.items.map((k) => ({ char: k.char, lesson: l.lesson })));
    const link = (p: { char: string; lesson: number } | undefined): KanjiNavLink | null =>
      p ? { char: p.char, key: `${g.id}.${p.lesson}` } : null;
    seq.forEach((p, i) => {
      const nav: KanjiNav = {
        key: `${g.id}.${p.lesson}`,
        label: `${book ? "Kanji" : "Từ vựng"} ${g.title} · Bài ${p.lesson}`,
        listHref: `kanji/${level}/#${g.id}-${p.lesson}`,
        prev: link(seq[i - 1]),
        next: link(seq[i + 1]),
      };
      out.set(p.char, [...(out.get(p.char) ?? []), nav]);
    });
  }
  return out;
}

/** Một trang flashcard Kanji = một bài của một cách xếp (gt/tv) ở một cấp. URL `kanji/<cấp>/<gt|tv>-<bài>/`. */
export interface KanjiDeckPage {
  level: "n5" | "n4" | "n3";
  view: "gt" | "tv";
  lesson: number;
  slug: string; // "gt-3"
  title: string; // "Kanji N5 · Bài 3"
  viewLabel: string; // "Giáo trình Kanji" | "Bài từ vựng"
  items: KanjiEntry[];
  listHref: string; // tương đối với BASE_URL, vd "kanji/n5/#gt-n5-3"
  quizHref: string; // quiz lọc đúng bài, vd "kanji/quiz/?cap=n5&xep=gt&tu=3&den=3"
  prev: string | null; // slug bài trước cùng cách xếp + cấp
  next: string | null;
}

export function kanjiDeckHref(level: string, slug: string): string {
  return `kanji/${level}/${slug}/`;
}

/** Trang luyện viết cả bài (plan/luyen-viet Q4), tương đối với BASE_URL, vd "kanji/n5/gt-3/luyen-viet/". */
export function kanjiWritingHref(level: string, slug: string): string {
  return `${kanjiDeckHref(level, slug)}luyen-viet/`;
}

/** Mọi trang flashcard Kanji — chữ mỗi bài lấy đúng từ levelGroups (khớp trang /kanji/<cấp>/). */
export function kanjiDeckPages(all: KanjiEntry[], n3VocabLesson: Map<string, number>): KanjiDeckPage[] {
  const out: KanjiDeckPage[] = [];
  for (const level of ["n5", "n4", "n3"] as const) {
    const { book, vocab } = levelGroups(all, n3VocabLesson, level);
    for (const [view, g] of [["gt", book], ["tv", vocab]] as const) {
      if (!g) continue;
      const lessons = g.lessons.filter((l) => l.items.length > 0);
      lessons.forEach((l, i) => {
        out.push({
          level,
          view,
          lesson: l.lesson,
          slug: `${view}-${l.lesson}`,
          title: `${view === "gt" ? "Kanji" : "Từ vựng"} ${g.title} · Bài ${l.lesson}`,
          viewLabel: view === "gt" ? "Giáo trình Kanji" : "Bài từ vựng",
          items: l.items,
          listHref: `kanji/${level}/#${g.id}-${l.lesson}`,
          quizHref: `kanji/quiz/?cap=${level}&xep=${view}&tu=${l.lesson}&den=${l.lesson}`,
          prev: lessons[i - 1] ? `${view}-${lessons[i - 1]!.lesson}` : null,
          next: lessons[i + 1] ? `${view}-${lessons[i + 1]!.lesson}` : null,
        });
      });
    }
  }
  return out;
}

/** Từ ví dụ trên mặt sau thẻ Kanji: tối đa `max` từ, ưu tiên từ giáo trình (có vocab_id) rồi giữ thứ tự dữ liệu. */
export function deckExamples(k: KanjiEntry, max = 3): KanjiEntry["examples"] {
  const withMeaning = k.examples.filter((x) => (x.meaning_vi ?? x.meaning_en) !== null);
  return [...withMeaning.filter((x) => x.vocab_id !== null), ...withMeaning.filter((x) => x.vocab_id === null)].slice(0, max);
}

export type DeckReadingType = "on" | "kun" | "other";
export interface DeckExampleGroup {
  type: DeckReadingType;
  title: string; // "Âm On" | "Âm Kun" | "Cách đọc đặc biệt"
  readings: string; // "ニン", "まか(せる)、まか(す)", "" (nhóm đặc biệt)
  items: KanjiEntry["examples"];
}

/** Nghĩa ngắn cho một dòng ví dụ: nghĩa đầu tiên (trước " / "); `full` = nghĩa đầy đủ khi bị rút gọn, không thì null. */
export function shortMeaning(m: string): { text: string; full: string | null } {
  const text = m.split(" / ")[0] ?? m;
  return { text, full: text === m ? null : m };
}

/**
 * Ví dụ trên mặt sau thẻ Kanji (bố cục 2 cột, PC): tối đa `max` từ, nhóm theo âm On → Kun → đặc biệt.
 * Mỗi nhóm có trước tối đa `minPerGroup` từ (âm Kun không bị âm On chiếm hết chỗ), phần còn lại theo thứ tự ưu tiên
 * chung. Trong nhóm (và thứ tự ưu tiên): từ giáo trình (có vocab_id) trước, rồi giữ thứ tự dữ liệu. Chỉ từ có nghĩa.
 */
export function deckExampleGroups(k: KanjiEntry, max = 8, minPerGroup = 2): DeckExampleGroup[] {
  const typeOf = (x: KanjiEntry["examples"][number]): DeckReadingType => x.reading_type ?? "other";
  const ranked = deckExamples(k, Number.POSITIVE_INFINITY);
  const picked = new Set<KanjiEntry["examples"][number]>();
  const types: DeckReadingType[] = ["on", "kun", "other"];
  for (const t of types) for (const x of ranked.filter((e) => typeOf(e) === t).slice(0, minPerGroup)) if (picked.size < max) picked.add(x);
  for (const x of ranked) if (picked.size < max) picked.add(x);
  const meta: Record<DeckReadingType, { title: string; readings: string }> = {
    on: { title: "Âm On", readings: k.on.join("、") },
    kun: { title: "Âm Kun", readings: kunReadings(k.kun).join("、") },
    other: { title: "Cách đọc đặc biệt", readings: "" },
  };
  return types
    .map((t) => ({ type: t, ...meta[t], items: ranked.filter((x) => picked.has(x) && typeOf(x) === t) }))
    .filter((g) => g.items.length > 0);
}
