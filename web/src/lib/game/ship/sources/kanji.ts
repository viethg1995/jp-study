// Nguồn đề game Phi thuyền Kanji (plan/phi-thuyen-kanji Q2). Đề = deck quiz Kanji sẵn có
// (kanji/quiz/<gt|tv>-<cấp>-<hv|doc|nghia|chu>-<bài đầu>.json) — không dữ liệu mới (D1).
// Khoảng bài theo cách xếp × cấp tính lúc build (lib/quiz/kanji.ts kanjiLessonRanges) rồi truyền vào kanjiShipSource.
import type { Locale } from "../../../../i18n/locales.ts";
import type { Dict } from "../../../../i18n/vi.ts";
import { type LessonRange, type ShipModeRule, type ShipSourceData, withText } from "../source.ts";

/** Bài giáo trình Kanji N5 chỉ 5 chữ → màn ngắn hơn game từ vựng, bù chữ ôn từ bài khác tới 12. */
export const KANJI_ROUND_WORDS = 15;
export const KANJI_MIN_WORDS = 12;
/** Cách đọc: mỗi chữ tối đa 2 từ một màn (màn không toàn một chữ). */
export const KANJI_READ_PER_CHAR = 2;

// Cấp / cách xếp chép từ lib/quiz/kanji.ts (KANJI_LEVELS, KANJI_VIEWS, KANJI_VIEW_LABEL) — không import file đó vì nó kéo
// cả bộ sinh deck vào bundle trình duyệt; test ship-kanji.test.ts kiểm hai bên khớp.
export const SHIP_KANJI_LEVELS = ["n5", "n4", "n3"] as const;
export const SHIP_KANJI_VIEWS = ["gt", "tv"] as const;

export const KANJI_MODES: readonly ShipModeRule[] = [
  { id: "hv", icon: "🈷️", deck: "hv", kind: "k-hv", typing: "hv" },
  {
    id: "doc",
    icon: "🈶",
    deck: "doc",
    kind: "k-read",
    typing: "kana",
    perGroup: KANJI_READ_PER_CHAR,
  },
  { id: "nghia", icon: "💬", deck: "nghia", kind: "k-mean", typing: null },
  { id: "chu", icon: "✍️", deck: "chu", kind: "k-char", typing: null },
];

/** Chế độ mở ở ngôn ngữ này: âm Hán-Việt chỉ có ở bản tiếng Việt (plan/da-ngon-ngu D4). */
export const kanjiModesOf = (lang: Locale): ShipModeRule[] => KANJI_MODES.filter((m) => lang === "vi" || m.id !== "hv");

export function kanjiShipSource(ranges: Record<string, Record<string, LessonRange>>, text: Dict["game"]["ship"]["kanji"], lang: Locale): ShipSourceData {
  return {
    id: "kanji",
    modes: withText(kanjiModesOf(lang), text.modes),
    levels: SHIP_KANJI_LEVELS.map((id) => ({ id, label: id.toUpperCase() })),
    views: SHIP_KANJI_VIEWS.map((id) => ({ id, label: text.views[id] })),
    ranges,
    chunkDir: "kanji/quiz",
    roundWords: KANJI_ROUND_WORDS,
    minWords: KANJI_MIN_WORDS,
    text: text.source,
    quizPath: "kanji/quiz/",
    progressKey: "gameShipKanji",
    audioIds: [],
  };
}

/** Âm đọc to khi bắn trúng (Hán-Việt / Nghĩa / Chữ): âm đầu tiên dòng `On:` rồi `Kun:` trong giải thích của deck. */
export function kanjiSay(explain: string | null): string | null {
  if (!explain) return null;
  for (const tag of ["On", "Kun"]) {
    const m = new RegExp(`^${tag}: (.+)$`, "m").exec(explain);
    const first = m?.[1]?.split(/[、,]/)[0]?.replace(/[（(].*$|[～〜.\-]/g, "").trim();
    if (first) return first;
  }
  return null;
}
