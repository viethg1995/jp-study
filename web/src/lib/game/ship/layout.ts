// Vị trí trên khung chơi (plan/phi-thuyen-chu Q3/Q4) — tọa độ phân số 0..1 của khung (x trái → phải, y trên → dưới).
// DOM 2D và cảnh 3D dùng cùng hàm → nhãn chữ (DOM) luôn nằm đúng trên thiên thạch 3D. Không import three.

export interface Pos {
  x: number;
  y: number;
}

/** Tàu ở giữa đáy khung. */
export const SHIP_POS: Pos = { x: 0.5, y: 0.84 };
/** Thiên thạch xuất hiện ngay trên mép trên, chạm tàu ở `HIT_Y`. */
const TOP_Y = -0.04;
const HIT_Y = 0.76;

export function rockPos(lane: number, progress: number): Pos {
  // lệch dần về phía tàu khi tới gần (đường bay chéo nhẹ)
  const p = Math.min(1, Math.max(0, progress));
  return { x: lane + (SHIP_POS.x - lane) * p * 0.35, y: TOP_Y + (HIT_Y - TOP_Y) * p };
}

export function bossPos(progress: number): Pos {
  const p = Math.min(1, Math.max(0, progress));
  return { x: 0.5, y: 0.14 + (HIT_Y - 0.14) * p };
}
