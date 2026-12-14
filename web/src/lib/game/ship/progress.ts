// Tiến độ Phi thuyền chữ (plan/phi-thuyen-chu Q6) — key jp:game:ship (lib/storage.ts, bảng ở .claude/rules/web.md).
// Hàm thuần; đọc/ghi thật ở controller. Dữ liệu hỏng / sai phiên bản → rỗng.
import { type AnswerMode, LEVEL_LESSONS, type ShipModeId, type VocabLevel } from "./levels.ts";

export const PROGRESS_VERSION = 1;

export interface ShipProgress {
  v: typeof PROGRESS_VERSION;
  /** "<cấp>-<bài>-<chế độ>" → sao tốt nhất 0–3. */
  stars: Record<string, number>;
  /** "<cấp>-<bài>-<chế độ>" → điểm cao nhất. */
  best: Record<string, number>;
  /** Cách trả lời người chơi chọn; null = theo thiết bị (PC gõ, cảm ứng chọn). */
  answer: AnswerMode | null;
  sound: boolean;
  /** Đọc từ (audio) khi bắn trúng. */
  speakHit: boolean;
  unlockAll: boolean;
}

export const emptyProgress = (): ShipProgress => ({ v: PROGRESS_VERSION, stars: {}, best: {}, answer: null, sound: true, speakHit: true, unlockAll: false });

export const slotKey = (level: VocabLevel, lesson: number, mode: ShipModeId): string => `${level}-${lesson}-${mode}`;
const SLOT = /^(n5|n4|n3)-\d{1,2}-(doc|nghia|nghe)$/;

const numMap = (x: unknown, lo: number, hi: number): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!x || typeof x !== "object") return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (SLOT.test(k) && typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, Math.floor(v)));
  }
  return out;
};

export function parseProgress(raw: string | null): ShipProgress {
  if (!raw) return emptyProgress();
  try {
    const d = JSON.parse(raw) as Partial<ShipProgress> | null;
    if (!d || d.v !== PROGRESS_VERSION) return emptyProgress();
    return {
      v: PROGRESS_VERSION,
      stars: numMap(d.stars, 0, 3),
      best: numMap(d.best, 0, Number.MAX_SAFE_INTEGER),
      answer: d.answer === "type" || d.answer === "pick" ? d.answer : null,
      sound: d.sound !== false,
      speakHit: d.speakHit !== false,
      unlockAll: d.unlockAll === true,
    };
  } catch {
    return emptyProgress();
  }
}

/** Ghi kết quả một màn (không sửa bản cũ): giữ sao / điểm tốt nhất. */
export function recordRound(p: ShipProgress, level: VocabLevel, lesson: number, mode: ShipModeId, stars: number, score: number): ShipProgress {
  const k = slotKey(level, lesson, mode);
  return {
    ...p,
    stars: { ...p.stars, [k]: Math.max(p.stars[k] ?? 0, stars) },
    best: { ...p.best, [k]: Math.max(p.best[k] ?? 0, score) },
  };
}

/** Sao cao nhất của bài (mọi chế độ). */
export const lessonStars = (p: ShipProgress, level: VocabLevel, lesson: number): number =>
  Math.max(0, ...Object.entries(p.stars).filter(([k]) => k.startsWith(`${level}-${lesson}-`)).map(([, v]) => v));

/** Bài đầu của cấp luôn mở; bài sau mở khi bài trước (cùng cấp) có ≥ 1 sao ở chế độ bất kỳ, hoặc "Mở tất cả". */
export function isUnlocked(p: ShipProgress, level: VocabLevel, lesson: number): boolean {
  const r = LEVEL_LESSONS[level];
  if (lesson < r.from || lesson > r.to) return false;
  if (p.unlockAll || lesson === r.from) return true;
  return lessonStars(p, level, lesson - 1) >= 1;
}
