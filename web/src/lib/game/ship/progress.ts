// Tiến độ game phi thuyền (plan/phi-thuyen-chu Q6, plan/phi-thuyen-kanji Q4) — key jp:game:ship (Từ vựng) /
// jp:game:ship-kanji (Kanji), lib/storage.ts, bảng ở .claude/rules/web.md. Cùng một dạng; slot Kanji có thêm cách xếp
// ở đầu (`gt-n5-3-hv`). Hàm thuần; đọc/ghi thật ở controller. Dữ liệu hỏng / sai phiên bản → rỗng.
import { LEVEL_LESSONS, type VocabLevel } from "../../quiz/vocab.ts";
import { type AnswerMode, DEFAULT_SPEED, isSpeed, type ShipSpeed } from "./levels.ts";
import { DEFAULT_SHIP, isShipModel, type ShipModelId } from "./ships.ts";
import type { LessonRange } from "./source.ts";

export const PROGRESS_VERSION = 1;

export interface ShipProgress {
  v: typeof PROGRESS_VERSION;
  /** "<cấp>-<bài>-<chế độ>" (Kanji: "<xếp>-<cấp>-<bài>-<chế độ>") → sao tốt nhất 0–3. */
  stars: Record<string, number>;
  /** "<cấp>-<bài>-<chế độ>" → điểm cao nhất. */
  best: Record<string, number>;
  /** Cách trả lời người chơi chọn; null = theo thiết bị (PC gõ, cảm ứng chọn). */
  answer: AnswerMode | null;
  /** Nhạc nền (user 2026-12-15). */
  music: boolean;
  /** Hiệu ứng: bắn / nổ / trúng tàu / thắng thua. Dữ liệu cũ lưu ở trường `sound` → vẫn đọc. */
  sfx: boolean;
  /** Đọc từ khi bắn trúng (chế độ Nghe vẫn phát câu hỏi dù tắt). */
  speakHit: boolean;
  unlockAll: boolean;
  /** Tốc độ đã chọn (user 2026-12-15); thiếu / lạ → "vua" (dữ liệu cũ không có trường này). */
  speed: ShipSpeed;
  /** Mẫu tàu đã chọn (ships.ts); thiếu / lạ → Tiên phong. */
  ship: ShipModelId;
}

export const emptyProgress = (): ShipProgress => ({
  v: PROGRESS_VERSION,
  stars: {}, best: {}, answer: null, music: true, sfx: true, speakHit: true, unlockAll: false, speed: DEFAULT_SPEED, ship: DEFAULT_SHIP,
});

/** Khóa slot: Từ vựng `n5-3-doc` (dạng gốc, giữ nguyên tiến độ đã lưu) · Kanji `gt-n5-3-hv`. */
export const slotKey = (level: string, lesson: number, mode: string, view: string | null = null): string =>
  `${view ? `${view}-` : ""}${level}-${lesson}-${mode}`;
const SLOT = /^([a-z]{2}-)?(n5|n4|n3)-\d{1,2}-[a-z]+$/;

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
    const d = JSON.parse(raw) as (Partial<ShipProgress> & { sound?: unknown }) | null;
    if (!d || d.v !== PROGRESS_VERSION) return emptyProgress();
    return {
      v: PROGRESS_VERSION,
      stars: numMap(d.stars, 0, 3),
      best: numMap(d.best, 0, Number.MAX_SAFE_INTEGER),
      answer: d.answer === "type" || d.answer === "pick" ? d.answer : null,
      music: d.music !== false,
      sfx: typeof d.sfx === "boolean" ? d.sfx : d.sound !== false,
      speakHit: d.speakHit !== false,
      unlockAll: d.unlockAll === true,
      speed: isSpeed(d.speed) ? d.speed : DEFAULT_SPEED,
      ship: isShipModel(d.ship) ? d.ship : DEFAULT_SHIP,
    };
  } catch {
    return emptyProgress();
  }
}

/** Ghi kết quả một màn (không sửa bản cũ): giữ sao / điểm tốt nhất. */
export function recordRound(
  p: ShipProgress,
  level: string,
  lesson: number,
  mode: string,
  stars: number,
  score: number,
  view: string | null = null,
): ShipProgress {
  const k = slotKey(level, lesson, mode, view);
  return {
    ...p,
    stars: { ...p.stars, [k]: Math.max(p.stars[k] ?? 0, stars) },
    best: { ...p.best, [k]: Math.max(p.best[k] ?? 0, score) },
  };
}

/** Sao cao nhất của bài (mọi chế độ, cùng cách xếp). */
export function lessonStars(p: ShipProgress, level: string, lesson: number, view: string | null = null): number {
  const prefix = slotKey(level, lesson, "", view);
  return Math.max(0, ...Object.entries(p.stars).filter(([k]) => k.startsWith(prefix)).map(([, v]) => v));
}

/**
 * Bài đầu của cấp luôn mở; bài sau mở khi bài trước (cùng cấp, cùng cách xếp) có ≥ 1 sao ở chế độ bất kỳ, hoặc
 * "Mở tất cả". `range` mặc định = khoảng bài từ vựng của cấp.
 */
export function isUnlocked(
  p: ShipProgress,
  level: string,
  lesson: number,
  range: LessonRange = LEVEL_LESSONS[level as VocabLevel],
  view: string | null = null,
): boolean {
  const r = range;
  if (lesson < r.from || lesson > r.to) return false;
  if (p.unlockAll || lesson === r.from) return true;
  return lessonStars(p, level, lesson - 1, view) >= 1;
}

/**
 * Tổng sao mọi màn của game này — mở khóa mẫu tàu (ships.ts). `modes`: chỉ tính các chế độ này (tiến độ dùng chung mọi
 * ngôn ngữ, bản tiếng Anh không tính sao của chế độ Hán-Việt); thiếu = mọi chế độ.
 */
export const totalStars = (p: ShipProgress, modes?: readonly string[]): number =>
  Object.entries(p.stars).reduce((a, [k, n]) => (modes && !modes.includes(k.slice(k.lastIndexOf("-") + 1)) ? a : a + n), 0);
