// Bố cục vật trong cảnh 3D (plan/cua-hang-dem Q4) — hàm thuần, không import three → test được dưới Node.
import { type Rng, shuffle } from "../../quiz/random.ts";

export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Góc xoay quanh trục đứng (radian). */
  rot: number;
}

/** Kệ hàng: 2 tầng (mặt trên ở y = 1 và 2.1), rộng 4.8, sâu 0.9, tâm z = -1. */
export const SHELF = { width: 4.8, depth: 0.9, z: -1, tiers: [1, 2.1] as const };
/** Ô kệ ở chế độ Bán hàng: 3 cột × 2 tầng. */
export const SELL_COLS = 3;
/** Kích thước tối đa một vật sau khi chuẩn hóa (cạnh lớn nhất). */
export const ITEM_SIZE = 0.72;

/** Vị trí 6 ô bày món ở chế độ Bán hàng (theo thứ tự kệ: hàng trên trái → phải, rồi hàng dưới). */
export function sellSpots(count: number): Spot[] {
  const out: Spot[] = [];
  const step = SHELF.width / SELL_COLS;
  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / SELL_COLS);
    const col = i % SELL_COLS;
    out.push({ x: -SHELF.width / 2 + step * (col + 0.5), y: SHELF.tiers[row === 0 ? 1 : 0], z: SHELF.z, rot: 0 });
  }
  return out;
}

/**
 * N vật giống nhau trên kệ (Kiểm kho): lưới 5 cột × 2 tầng, chọn ngẫu nhiên N ô, lệch nhẹ trong ô
 * (≤ 15% cạnh ô) → không chồng lên nhau, đếm được.
 */
export function stockSpots(n: number, rng: Rng): Spot[] {
  const cols = 5;
  const cellW = SHELF.width / cols;
  const cells = shuffle(Array.from({ length: cols * SHELF.tiers.length }, (_, i) => i), rng).slice(0, n);
  return cells
    .sort((a, b) => a - b)
    .map((c) => {
      const row = Math.floor(c / cols);
      const col = c % cols;
      return {
        x: -SHELF.width / 2 + cellW * (col + 0.5) + (rng() - 0.5) * cellW * 0.3,
        y: SHELF.tiers[row]!,
        z: SHELF.z + (rng() - 0.5) * SHELF.depth * 0.3,
        rot: (rng() - 0.5) * 0.8,
      };
    });
}

/** Cạnh ô của Kiểm kho (để thu nhỏ vật cho vừa ô). */
export const STOCK_CELL = SHELF.width / 5;

/** Giỏ trên quầy (góc phải phía trước): tối đa 10 vật nhỏ, 5 cột × 2 lớp. */
export const BASKET = { x: 1.7, y: 0.95, z: 1.3, cell: 0.26 };
export function basketSpots(count: number): Spot[] {
  return Array.from({ length: count }, (_, i) => {
    const layer = Math.floor(i / 5);
    const col = i % 5;
    return { x: BASKET.x + (col - 2) * BASKET.cell, y: BASKET.y + 0.05 + layer * 0.22, z: BASKET.z + (layer % 2 ? 0.05 : -0.05), rot: col * 0.4 };
  });
}

/** Hai vật có chồng lên nhau không (so khoảng cách tâm trên mặt phẳng ngang cùng tầng). */
export function overlaps(a: Spot, b: Spot, minDist: number): boolean {
  return a.y === b.y && Math.hypot(a.x - b.x, a.z - b.z) < minDist;
}
