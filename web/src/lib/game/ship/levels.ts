// Luật chơi chung của game phi thuyền (plan/phi-thuyen-chu Q2): sóng, trùm, mạng. Chế độ / cấp / bài thuộc về
// nguồn đề (source.ts, sources/vocab.ts, sources/kanji.ts — plan/phi-thuyen-kanji Q1).

export type AnswerMode = "type" | "pick";

// Tốc độ dùng chung các game (common/speed.ts): ở đây nhân thời gian bay / khoảng cách sinh / tốc độ trùm, 3 sóng vẫn
// nhanh dần như bảng WAVES.
export { DEFAULT_SPEED, isSpeed, SLOW_MAX_STARS, SPEEDS, speedFactor, type GameSpeed as ShipSpeed } from "../common/speed.ts";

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
