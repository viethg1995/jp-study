// Luật chơi chung của game phi thuyền (plan/phi-thuyen-chu Q2): sóng, trùm, mạng. Chế độ / cấp / bài thuộc về
// nguồn đề (source.ts, sources/vocab.ts, sources/kanji.ts — plan/phi-thuyen-kanji Q1).

export type AnswerMode = "type" | "pick";

/**
 * Tốc độ người chơi chọn (user 2026-12-15): hệ số nhân thời gian bay / khoảng cách sinh / tốc độ trùm — ×2 = bay lâu
 * gấp đôi. 3 sóng vẫn nhanh dần như bảng WAVES. Chậm hơn Vừa → tối đa 2★ (SLOW_MAX_STARS).
 */
export type ShipSpeed = "rat-cham" | "cham" | "vua" | "nhanh";
export const SPEEDS: readonly { id: ShipSpeed; label: string; factor: number }[] = [
  { id: "rat-cham", label: "Rất chậm", factor: 2 },
  { id: "cham", label: "Chậm", factor: 1.5 },
  { id: "vua", label: "Vừa", factor: 1 },
  { id: "nhanh", label: "Nhanh", factor: 0.75 },
];
export const DEFAULT_SPEED: ShipSpeed = "vua";
export const SLOW_MAX_STARS = 2;
export const isSpeed = (x: unknown): x is ShipSpeed => SPEEDS.some((s) => s.id === x);
export const speedFactor = (id: ShipSpeed): number => SPEEDS.find((s) => s.id === id)?.factor ?? 1;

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
