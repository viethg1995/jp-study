// Hợp đồng giữa controller và lớp vẽ của Bẻ ghi đường ray (plan/be-ghi-duong-ray Q3): render2d.ts (Canvas 2D, luôn có) và
// scene3d.ts (three, Q4). Không import three. Biển chữ là DOM treo cố định phía trên khung, cảnh chỉ vẽ tàu và đường ray.
//
// Tọa độ thế giới tính theo chiều cao khung (1 = một màn hình), y giảm dần về phía trước. Đoạn i: đường thẳng dài RUN_LEN
// tới ghi, rồi 3 nhánh tách ra trong FAN_LEN. Tàu đứng yên trên màn hình, thế giới trôi.
import type { Branch } from "./session.ts";

export interface SceneState {
  /** 0..1 tới ghi của ngã rẽ hiện tại. */
  progress: number;
  selected: Branch | null;
}
export interface SceneOptions {
  /** Cảnh hỏng (mất WebGL…) → controller đổi sang 2D. */
  onFail: () => void;
  state: () => SceneState;
}
export interface RailScene {
  /** Ván mới: tàu ở đầu đoạn thứ nhất. */
  reset(): void;
  /** Ngã rẽ mới (sau pass hoặc sau khi trật ray); `newLeg` = sang chặng mới (3D: đường hầm). */
  junction(newLeg: boolean): void;
  /** Đúng: tàu đi vào nhánh, hết sau PASS_MS. */
  pass(branch: Branch): void;
  /** Sai: tàu đâm ụ chắn ở nhánh đã chọn; null = chưa bẻ ghi, tàu phanh ngay trước ghi. */
  derail(branch: Branch | null, correct: Branch): void;
  /** Vào ga, hết sau ARRIVE_MS. */
  arrive(): void;
  pause(): void;
  resume(): void;
  dispose(): void;
}

export const RUN_LEN = 1.6;
export const FAN_LEN = 0.45;
/** Quãng tàu đi trong nhánh khi đúng. */
export const PASS_LEN = 0.6;
/** Vị trí ụ chắn trên nhánh sai (đường đã thẳng lại). */
export const BUFFER_AT = 0.52;
/** Vị trí đầu tàu trên màn hình (phân số chiều cao). */
export const TRAIN_Y = 0.74;

/** Bề ngang lớn nhất của hàng biển (px) — CSS .rail-signs. */
export const SIGNS_MAX_PX = 960;
/** Khoảng lệch ngang của nhánh trái / phải, theo chiều cao khung: thẳng hàng với biển, nhưng không quá gắt. */
export const spreadOf = (w: number, h: number): number => Math.min(Math.min(w, SIGNS_MAX_PX) / 3 / h, 0.42);

const smooth = (t: number): number => {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
};
/** Độ lệch ngang của nhánh tại quãng `s` sau ghi. */
export const branchX = (branch: Branch, s: number, spread: number): number => (branch - 1) * spread * smooth(s / FAN_LEN);
