// Tiến độ Cửa hàng 数え (plan/cua-hang-dem Q6) — key jp:game:shop (lib/storage.ts, bảng ở .claude/rules/web.md).
// Hàm thuần trên cấu trúc dữ liệu; đọc/ghi thật ở controller. Dữ liệu hỏng / sai phiên bản → rỗng.
import { LEVELS } from "./levels.ts";
import type { ShopModeId } from "./levels.ts";

export const PROGRESS_VERSION = 1;

export interface ShopProgress {
  v: typeof PROGRESS_VERSION;
  /** "<màn>-<chế độ>" → sao tốt nhất 0–3. */
  stars: Record<string, number>;
  /** "<màn>-<chế độ>" → số xu nhiều nhất một ca. */
  best: Record<string, number>;
  /** Tổng xu kiếm được. */
  coins: number;
  sound: boolean;
  /** Nhạc nền khi chơi (plan/cua-hang-dem-v2 Q1). Thiếu trường (dữ liệu cũ) → bật. */
  music: boolean;
  /** Người chơi bấm "Mở tất cả màn". */
  unlockAll: boolean;
}

export const emptyProgress = (): ShopProgress => ({ v: PROGRESS_VERSION, stars: {}, best: {}, coins: 0, sound: true, music: true, unlockAll: false });

export const slotKey = (level: number, mode: ShopModeId): string => `${level}-${mode}`;

const numMap = (x: unknown, lo: number, hi: number): Record<string, number> => {
  const out: Record<string, number> = {};
  if (!x || typeof x !== "object") return out;
  for (const [k, v] of Object.entries(x as Record<string, unknown>)) {
    if (/^\d+-(sell|stock|counter|pay)$/.test(k) && typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, Math.floor(v)));
  }
  return out;
};

export function parseProgress(raw: string | null): ShopProgress {
  if (!raw) return emptyProgress();
  try {
    const d = JSON.parse(raw) as Partial<ShopProgress> | null;
    if (!d || d.v !== PROGRESS_VERSION) return emptyProgress();
    return {
      v: PROGRESS_VERSION,
      stars: numMap(d.stars, 0, 3),
      best: numMap(d.best, 0, Number.MAX_SAFE_INTEGER),
      coins: typeof d.coins === "number" && Number.isFinite(d.coins) && d.coins > 0 ? Math.floor(d.coins) : 0,
      sound: d.sound !== false,
      music: d.music !== false,
      unlockAll: d.unlockAll === true,
    };
  } catch {
    return emptyProgress();
  }
}

/** Ghi kết quả một ca (không sửa bản cũ): giữ sao / xu tốt nhất, cộng dồn xu. */
export function recordRound(p: ShopProgress, level: number, mode: ShopModeId, stars: number, coins: number): ShopProgress {
  const k = slotKey(level, mode);
  return {
    ...p,
    stars: { ...p.stars, [k]: Math.max(p.stars[k] ?? 0, stars) },
    best: { ...p.best, [k]: Math.max(p.best[k] ?? 0, coins) },
    coins: p.coins + coins,
  };
}

/** Sao cao nhất của màn (mọi chế độ). */
export const levelStars = (p: ShopProgress, level: number): number =>
  Math.max(0, ...Object.entries(p.stars).filter(([k]) => k.startsWith(`${level}-`)).map(([, v]) => v));

/** Màn 1 luôn mở; màn sau mở khi màn trước có ≥ 1 sao ở bất kỳ chế độ nào, hoặc đã "Mở tất cả". */
export function isUnlocked(p: ShopProgress, level: number): boolean {
  if (p.unlockAll || level === LEVELS[0]!.id) return true;
  const idx = LEVELS.findIndex((l) => l.id === level);
  if (idx <= 0) return idx === 0;
  return levelStars(p, LEVELS[idx - 1]!.id) >= 1;
}
