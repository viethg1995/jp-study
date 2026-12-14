// Hợp đồng giữa controller và lớp vẽ của Phi thuyền chữ (plan/phi-thuyen-chu Q4, làm lại giao diện 2026-12-14).
// Hai lớp vẽ: render2d.ts (Canvas 2D — luôn có, máy yếu / giảm chuyển động) và scene3d.ts (three, tải động).
// Không import three. Tọa độ là phân số 0..1 của khung chơi (layout.ts).
import type { ShipModel } from "./ships.ts";

export interface SceneRock {
  uid: number;
  x: number;
  y: number;
  /** Sắp chạm tàu → viền đỏ. */
  danger: boolean;
}
export interface SceneState {
  rocks: SceneRock[];
  boss: { x: number; y: number; hp: number } | null;
  ship: { x: number; y: number; bank: number };
  /** Tốc độ bay 0..1 (theo sóng) → sao trôi nhanh / vệt sáng. */
  speed: number;
}
export interface SceneOptions {
  onFail: () => void;
  state: () => SceneState;
  /** Mẫu tàu đang chọn (ships.ts) — đọc mỗi khung hình, đổi tàu không cần dựng lại cảnh. */
  ship: () => ShipModel;
}
export interface ShipScene {
  reset(): void;
  /** Bắn trúng thiên thạch `uid` (-1 = trùm): laser + nổ. */
  shoot(uid: number): void;
  /** Thiên thạch / trùm chạm tàu. */
  crash(): void;
  /** Đoạn kết khi thắng: trùm nổ tung (nhiều đợt nổ + sóng xung kích + chớp sáng), trùm biến mất. */
  bossDown(): void;
  /** Đoạn kết khi thua: phi thuyền nổ tung rồi biến mất (reset() hiện lại). */
  shipDown(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

/** Bán kính thiên thạch / trùm theo cạnh ngắn của khung (px = R × min(w, h)) — nhãn DOM đặt ngay dưới. */
export const ROCK_R = 0.06;
export const BOSS_R = 0.15;

/** Màu vật thể trong cảnh (canvas / WebGL — không phải màu giao diện; giao diện dùng token --color-space-*). */
export const SPACE = {
  top: "#070b22",
  bottom: "#1b1040",
  nebula: ["rgba(124,77,255,0.22)", "rgba(0,200,255,0.16)", "rgba(255,90,160,0.14)"],
  star: "#eaf0ff",
  laser: "#5fe3ff",
  flame: ["#fff7d6", "#ffc24b", "rgba(255,110,40,0)"],
  rock: ["#c8b29a", "#7d6656", "#3d3029"],
  boss: ["#b79cff", "#5b3f9e", "#23164a"],
  core: "#ff4d6d",
  danger: "#ff6b7a",
  spark: ["#fff3c4", "#ffb347", "#ff6b3d"],
  hull: "#e9eef8",
  hullShade: "#9aa6c4",
  wing: "#3f7cff",
  wingEdge: "#a9c6ff",
  cockpit: ["#d8fbff", "#39c6ff", "#0b3c7a"],
};

/** Phi công tự lái: lò xo giảm chấn tới `target` (phân số x), nghiêng cánh theo vận tốc. Hàm thuần. */
export class Pilot {
  x = 0.5;
  v = 0;
  bank = 0;
  private t = 0;
  reset(): void {
    this.x = 0.5;
    this.v = 0;
    this.bank = 0;
    this.t = 0;
  }
  /** `target` null → lượn nhẹ quanh giữa. */
  update(dtMs: number, target: number | null): void {
    const dt = Math.min(0.1, dtMs / 1000);
    this.t += dt;
    const goal = Math.min(0.88, Math.max(0.12, target ?? 0.5 + Math.sin(this.t * 0.7) * 0.18));
    const k = 14, c = 7; // cứng, giảm chấn (gần tới hạn)
    this.v += ((goal - this.x) * k - this.v * c) * dt;
    this.x += this.v * dt;
    this.bank = Math.max(-1, Math.min(1, this.v * 2.2));
  }
}
