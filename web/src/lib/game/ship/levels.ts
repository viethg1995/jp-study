// Chế độ + màn của Phi thuyền chữ (plan/phi-thuyen-chu Q2). Màn = một bài của một cấp (N5 = Minna 1–25,
// N4 = Minna 26–50, N3 = sách N3 1–14 — cùng khoảng bài với quiz từ vựng, lib/quiz/vocab.ts LEVEL_LESSONS).
import { LEVEL_LESSONS, VOCAB_LEVELS, type VocabKindSlug, type VocabLevel } from "../../quiz/vocab.ts";

export type ShipModeId = "doc" | "nghia" | "nghe";
export type AnswerMode = "type" | "pick";

export interface ShipModeDef {
  id: ShipModeId;
  label: string;
  /** Mô tả ngắn trên màn thiết lập. */
  desc: string;
  /** Deck quiz từ vựng dùng làm đề (tên file chunk `<cấp>-<deck>-<bài đầu>.json`). */
  deck: VocabKindSlug;
  kind: "v-read" | "v-word" | "v-listen";
  /** Gõ được không (Nghe: chỉ chọn). */
  typable: boolean;
}

export const SHIP_MODES: readonly ShipModeDef[] = [
  { id: "doc", label: "Đọc chữ", desc: "Thiên thạch mang chữ Hán — trả lời cách đọc", deck: "doc", kind: "v-read", typable: true },
  { id: "nghia", label: "Nghĩa → từ", desc: "Thiên thạch mang nghĩa tiếng Việt — trả lời từ tiếng Nhật", deck: "tu", kind: "v-word", typable: true },
  { id: "nghe", label: "Nghe", desc: "Nghe từ — bắn thiên thạch mang nghĩa đúng", deck: "nghe", kind: "v-listen", typable: false },
];

export const shipMode = (id: string | null | undefined): ShipModeDef | null => SHIP_MODES.find((m) => m.id === id) ?? null;
export const SHIP_KINDS: readonly string[] = SHIP_MODES.map((m) => m.kind);

export { LEVEL_LESSONS, VOCAB_LEVELS, type VocabLevel };
export const isLevel = (x: string | null | undefined): x is VocabLevel => VOCAB_LEVELS.includes(x as VocabLevel);

/** Số từ một màn (ít hơn nếu bài không đủ — bù từ bài trước tới MIN_WORDS). */
export const ROUND_WORDS = 20;
export const MIN_WORDS = 10;
/** Số từ trùm cuối khi không sai từ nào. */
export const BOSS_FALLBACK = 5;
export const START_LIVES = 3;

export interface WaveDef {
  /** Thời gian thiên thạch bay từ mép trên tới tàu (ms). */
  travelMs: number;
  /** Khoảng cách giữa hai thiên thạch (ms) — chế độ gõ. */
  gapMs: number;
  /** Số thiên thạch cùng lúc tối đa — chế độ gõ (chế độ chọn luôn 1). */
  maxActive: number;
}

/** 3 sóng, nhanh dần. Chế độ chọn bay nhanh hơn chế độ gõ (bấm nhanh hơn gõ). */
export const WAVES: Record<AnswerMode, readonly WaveDef[]> = {
  type: [
    { travelMs: 14000, gapMs: 3000, maxActive: 3 },
    { travelMs: 12000, gapMs: 2500, maxActive: 4 },
    { travelMs: 10000, gapMs: 2000, maxActive: 5 },
  ],
  pick: [
    { travelMs: 9000, gapMs: 600, maxActive: 1 },
    { travelMs: 7500, gapMs: 500, maxActive: 1 },
    { travelMs: 6000, gapMs: 400, maxActive: 1 },
  ],
};

/** Trùm: thời gian bay hết đường (ms) cho mỗi câu còn lại; đúng một câu → lùi lại BOSS_PUSH. */
export const BOSS = { travelMs: { type: 12000, pick: 9000 } as Record<AnswerMode, number>, push: 0.3, crashReset: 0.35 };

/** Danh sách bài của cấp. */
export function lessonsOf(level: VocabLevel): number[] {
  const r = LEVEL_LESSONS[level];
  return Array.from({ length: r.to - r.from + 1 }, (_, i) => r.from + i);
}
