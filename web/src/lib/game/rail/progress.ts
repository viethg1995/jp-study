// Tiến độ game Bẻ ghi đường ray (plan/be-ghi-duong-ray Q3) — key jp:game:rail (lib/storage.ts, bảng ở .claude/rules/web.md).
// Hàm thuần; đọc/ghi thật ở controller. Dữ liệu hỏng / sai phiên bản → rỗng, slot lạ → bỏ.
import { CONJ_GROUP_SLUG } from "../../quiz/conjugation.ts";
import { DEFAULT_SPEED, type GameSpeed, isSpeed } from "../common/speed.ts";
import { modesOf, RAIL_GROUPS, type RailGroup, type RailMode, type RailStage, stagesOf } from "./stages.ts";

export const PROGRESS_VERSION = 1;

export interface RailProgress {
  v: typeof PROGRESS_VERSION;
  /** "<nhóm từ>-<màn>-<chế độ>" → sao tốt nhất 0–3. */
  stars: Record<string, number>;
  /** Cùng khóa → điểm cao nhất. */
  best: Record<string, number>;
  music: boolean;
  sfx: boolean;
  speakHit: boolean;
  unlockAll: boolean;
  speed: GameSpeed;
}

export const emptyProgress = (): RailProgress => ({
  v: PROGRESS_VERSION, stars: {}, best: {}, music: true, sfx: true, speakHit: true, unlockAll: false, speed: DEFAULT_SPEED,
});

/** vd "dong-tu-te-chia", "dong-tu-nhom-14-nhom". Từ N3 / giới hạn bài khác vẫn cùng slot. */
export const slotKey = (group: RailGroup, stage: string, mode: RailMode): string => `${CONJ_GROUP_SLUG[group]}-${stage}-${mode}`;

const SLOTS: ReadonlySet<string> = new Set(
  RAIL_GROUPS.flatMap((g) => modesOf(g).flatMap((m) => stagesOf(g, m.id).map((s) => slotKey(g, s.id, m.id)))),
);

const numMap = (x: unknown, hi: number): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!x || typeof x !== "object") return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (SLOTS.has(k) && typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(0, Math.floor(v)));
  }
  return out;
};

export function parseProgress(raw: string | null): RailProgress {
  if (!raw) return emptyProgress();
  try {
    const d = JSON.parse(raw) as Partial<RailProgress> | null;
    if (!d || d.v !== PROGRESS_VERSION) return emptyProgress();
    return {
      v: PROGRESS_VERSION,
      stars: numMap(d.stars, 3),
      best: numMap(d.best, Number.MAX_SAFE_INTEGER),
      music: d.music !== false,
      sfx: d.sfx !== false,
      speakHit: d.speakHit !== false,
      unlockAll: d.unlockAll === true,
      speed: isSpeed(d.speed) ? d.speed : DEFAULT_SPEED,
    };
  } catch {
    return emptyProgress();
  }
}

/** Ghi kết quả một màn (không sửa bản cũ): giữ sao / điểm tốt nhất. */
export function recordRound(p: RailProgress, group: RailGroup, stage: string, mode: RailMode, stars: number, score: number): RailProgress {
  const k = slotKey(group, stage, mode);
  return {
    ...p,
    stars: { ...p.stars, [k]: Math.max(p.stars[k] ?? 0, stars) },
    best: { ...p.best, [k]: Math.max(p.best[k] ?? 0, score) },
  };
}

export const starsAt = (p: RailProgress, group: RailGroup, stage: string, mode: RailMode): number => p.stars[slotKey(group, stage, mode)] ?? 0;

/**
 * Màn đầu luôn mở; màn sau mở khi màn trước có ≥ 1★ (Chia thể và Nhận thể dùng chung một chuỗi, Phân nhóm chuỗi riêng).
 * Màn từ N3 của Phân nhóm nằm ngoài chuỗi, luôn mở.
 */
export function isUnlocked(p: RailProgress, group: RailGroup, stage: RailStage, mode: RailMode): boolean {
  const stages = stagesOf(group, mode);
  const i = stages.findIndex((s) => s.id === stage.id);
  if (i < 0) return false;
  if (p.unlockAll || i === 0 || stage.book === "n3") return true;
  const before = stages[i - 1]!.id;
  return (mode === "nhom" ? (["nhom"] as const) : (["chia", "nhan"] as const)).some((m) => starsAt(p, group, before, m) >= 1);
}
