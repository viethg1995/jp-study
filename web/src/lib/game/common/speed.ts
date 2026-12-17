// Tốc độ chơi dùng chung các game phản xạ (tách từ ship/levels.ts — plan/be-ghi-duong-ray Q1).

/**
 * Tốc độ người chơi chọn (user 2026-12-15): hệ số nhân thời gian — ×2 = chậm gấp đôi. Game tự nhân vào thời gian bay /
 * chạy của mình. Chậm hơn Vừa → tối đa 2★ (SLOW_MAX_STARS).
 */
export type GameSpeed = "rat-cham" | "cham" | "vua" | "nhanh";
export const SPEEDS: readonly { id: GameSpeed; label: string; factor: number }[] = [
  { id: "rat-cham", label: "Rất chậm", factor: 2 },
  { id: "cham", label: "Chậm", factor: 1.5 },
  { id: "vua", label: "Vừa", factor: 1 },
  { id: "nhanh", label: "Nhanh", factor: 0.75 },
];
export const DEFAULT_SPEED: GameSpeed = "vua";
export const SLOW_MAX_STARS = 2;
export const isSpeed = (x: unknown): x is GameSpeed => SPEEDS.some((s) => s.id === x);
export const speedFactor = (id: GameSpeed): number => SPEEDS.find((s) => s.id === id)?.factor ?? 1;
