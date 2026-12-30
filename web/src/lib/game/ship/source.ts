// "Nguồn đề" của game phi thuyền (plan/phi-thuyen-kanji Q1): mọi thứ khác nhau giữa game Từ vựng và game Kanji —
// chế độ, cấp, cách xếp bài, khoảng bài, thư mục chunk deck, key tiến độ, chữ hiển thị. Chỉ là dữ liệu (nhúng JSON vào
// trang lúc build); lõi (session, cảnh, HUD, controller) đọc qua các hàm dưới, không biết mình đang chạy game nào.
import type { Dict } from "../../../i18n/vi.ts";
import { chunkPaths } from "../../quiz/chunks.ts";
import type { RoundConfig } from "./deck.ts";
import type { KEYS } from "../../storage.ts";

/** Cách gõ: kana (romaji → kana, như quiz) · hv (âm Hán-Việt không dấu) · null = chỉ chọn. */
export type TypingKind = "kana" | "hv";

/** Luật của một chế độ; chữ hiển thị (`ShipModeDef`) lấy từ từ điển i18n khi dựng nguồn đề lúc build. */
export interface ShipModeRule {
  id: string;
  icon: string;
  /** Slug deck trong tên file chunk (`<cấp>-<deck>-<bài đầu>.json`). */
  deck: string;
  /** Loại câu quiz (`v-read`, `k-hv`…) — lọc Câu hay sai. */
  kind: string;
  typing: TypingKind | null;
  /** Đề là âm thanh (Nghe): nhãn thiên thạch 🔊, phát audio khi hỏi. */
  listen?: boolean;
  /** Tối đa số câu cùng nhóm một màn (Kanji Cách đọc: mỗi chữ 2 từ); thiếu = không giới hạn. */
  perGroup?: number;
}

export interface ShipModeDef extends ShipModeRule {
  label: string;
  /** Mô tả ngắn trên màn thiết lập. */
  desc: string;
}

/** Ghép luật chế độ với chữ trong từ điển. */
export const withText = (rules: readonly ShipModeRule[], text: Readonly<Record<string, { label: string; desc: string }>>): ShipModeDef[] =>
  rules.map((m) => {
    const t = text[m.id];
    if (!t) throw new Error(`ship: chế độ ${m.id} chưa có chữ trong từ điển`);
    return { ...m, ...t };
  });

export interface ShipChoice {
  id: string;
  label: string;
}

export interface LessonRange {
  from: number;
  to: number;
}

export interface ShipSourceData {
  id: "vocab" | "kanji";
  modes: ShipModeDef[];
  levels: ShipChoice[];
  /** Cách xếp bài (Kanji: gt / tv); null = chỉ một cách. */
  views: ShipChoice[] | null;
  /** Khoảng bài: `ranges[view ?? "-"][level]`. */
  ranges: Record<string, Record<string, LessonRange>>;
  /** Thư mục chunk deck quiz (tương đối BASE_URL). */
  chunkDir: string;
  /** Số câu tối đa / tối thiểu một màn (bài ít câu → bù từ bài trước). */
  roundWords: number;
  minWords: number;
  /** Chuỗi nói về "từ" / "chữ" (mẫu {n}). */
  text: Dict["game"]["ship"]["vocab"]["source"];
  /** Trang quiz cùng phần (link Câu hay sai), vd `vocabulary/quiz/`. */
  quizPath: string;
  progressKey: keyof typeof KEYS;
  /** ID từ vựng có mp3 (Từ vựng: đọc từ khi bắn trúng). */
  audioIds: string[];
}

export const NO_VIEW = "-";

export const findMode = (src: ShipSourceData, id: string | null | undefined): ShipModeDef | null => src.modes.find((m) => m.id === id) ?? null;
export const isLevelOf = (src: ShipSourceData, x: string | null | undefined): boolean => src.levels.some((l) => l.id === x);
export const isViewOf = (src: ShipSourceData, x: string | null | undefined): boolean => src.views?.some((v) => v.id === x) ?? false;

export function rangeOf(src: ShipSourceData, level: string, view: string | null): LessonRange {
  return src.ranges[view ?? NO_VIEW]?.[level] ?? { from: 1, to: 1 };
}

export function lessonsIn(r: LessonRange): number[] {
  return Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);
}

/** Cấu hình chọn câu một màn của chế độ. */
export function roundConfig(src: ShipSourceData, mode: ShipModeRule): RoundConfig {
  return { roundWords: src.roundWords, minWords: src.minWords, typingKind: mode.typing, perGroup: mode.perGroup ?? 0 };
}

/** Tên deck trong file chunk: `n5-doc` (Từ vựng) · `gt-n5-hv` (Kanji). */
export const deckName = (mode: ShipModeRule, level: string, view: string | null): string => [view, level, mode.deck].filter(Boolean).join("-");

/** Chunk cần cho màn bài `lesson`: gồm 4 bài trước + 4 bài sau để bù khi bài ít câu (bài đầu của cấp bù từ bài sau). */
export function lessonChunkPaths(src: ShipSourceData, mode: ShipModeRule, level: string, view: string | null, lesson: number): string[] {
  const range = rangeOf(src, level, view);
  return chunkPaths(src.chunkDir, deckName(mode, level, view), level, range, Math.max(range.from, lesson - 4), Math.min(range.to, lesson + 4));
}

/** Mọi chunk của cấp (màn Câu hay sai). */
export function levelChunkPaths(src: ShipSourceData, mode: ShipModeRule, level: string, view: string | null): string[] {
  return chunkPaths(src.chunkDir, deckName(mode, level, view), level, rangeOf(src, level, view));
}
